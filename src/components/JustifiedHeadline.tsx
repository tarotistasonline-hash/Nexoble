import { useCallback, useLayoutEffect, useRef, useState } from 'react';

interface JustifiedHeadlineProps {
  text: string;
  as?: 'h1' | 'h2' | 'h3';
  className?: string;
}

interface ComputedLine {
  text: string;
  letterSpacingPx: number;
  wordSpacingPx: number;
}

interface ComputedLayout {
  fontSizePx: number;
  lines: ComputedLine[];
  containerWidth: number;
}

let measureCanvas: HTMLCanvasElement | null = null;

function getMeasureContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!measureCanvas) {
    measureCanvas = document.createElement('canvas');
  }
  return measureCanvas.getContext('2d');
}

function measureTextWidth(
  ctx: CanvasRenderingContext2D,
  font: string,
  value: string
): number {
  ctx.font = font;
  return ctx.measureText(value).width;
}

function tokenizeHeadline(text: string): { tokens: string[]; joiner: string } {
  const trimmed = text.trim();
  if (trimmed.includes(' ')) {
    return {
      tokens: trimmed.split(/\s+/),
      joiner: ' ',
    };
  }
  return {
    tokens: Array.from(trimmed),
    joiner: '',
  };
}

function findBalancedPartition(
  tokens: string[],
  joiner: string,
  lineCount: number,
  maxLineWidth: number,
  measure: (str: string) => number
): { lines: string[]; widths: number[] } | null {
  const n = tokens.length;
  if (lineCount <= 0 || n < lineCount) return null;

  if (lineCount === 1) {
    const full = tokens.join(joiner);
    const w = measure(full);
    if (w > maxLineWidth) return null;
    return { lines: [full], widths: [w] };
  }

  // Precompute line string and width for slice [i..j)
  const sliceText: string[][] = Array.from({ length: n }, () => Array(n + 1).fill(''));
  const sliceWidth: number[][] = Array.from({ length: n }, () => Array(n + 1).fill(Infinity));

  for (let i = 0; i < n; i++) {
    let acc = '';
    for (let j = i + 1; j <= n; j++) {
      acc = j === i + 1 ? tokens[i] : `${acc}${joiner}${tokens[j - 1]}`;
      sliceText[i][j] = acc;
      sliceWidth[i][j] = measure(acc);
    }
  }

  const totalNatural = sliceWidth[0][n];
  const idealWidth = totalNatural / lineCount;

  // DP: dp[k][j] = min cost to split tokens[0..j) into k lines
  const dp: number[][] = Array.from({ length: lineCount + 1 }, () =>
    Array(n + 1).fill(Infinity)
  );
  const prevIdx: number[][] = Array.from({ length: lineCount + 1 }, () =>
    Array(n + 1).fill(-1)
  );

  dp[0][0] = 0;

  for (let k = 1; k <= lineCount; k++) {
    for (let j = k; j <= n; j++) {
      for (let i = k - 1; i < j; i++) {
        if (!Number.isFinite(dp[k - 1][i])) continue;
        const w = sliceWidth[i][j];
        // Allow single giant token even if it slightly exceeds maxLineWidth
        const isSingleToken = j - i === 1;
        if (w > maxLineWidth && !isSingleToken) continue;

        const diff = w - idealWidth;
        // Penalize unbalanced variance + penalize tiny orphan single-word line at the end
        const orphanPenalty =
          k === lineCount && isSingleToken && tokens.length >= 4 ? idealWidth * idealWidth * 0.65 : 0;
        const cost = dp[k - 1][i] + diff * diff + orphanPenalty;

        if (cost < dp[k][j]) {
          dp[k][j] = cost;
          prevIdx[k][j] = i;
        }
      }
    }
  }

  if (!Number.isFinite(dp[lineCount][n])) return null;

  const lines: string[] = [];
  const widths: number[] = [];
  let cursor = n;
  for (let k = lineCount; k >= 1; k--) {
    const start = prevIdx[k][cursor];
    if (start < 0) return null;
    lines.unshift(sliceText[start][cursor]);
    widths.unshift(sliceWidth[start][cursor]);
    cursor = start;
  }

  return { lines, widths };
}

function buildLineSpacing(
  line: string,
  naturalWidth: number,
  containerWidth: number,
  fontSizePx: number
): ComputedLine {
  const chars = Array.from(line);
  const charGaps = Math.max(1, chars.length - 1);
  const spaceCount = (line.match(/ /g) || []).length;
  const deficit = Math.max(0, containerWidth - naturalWidth);

  if (deficit <= 1 || charGaps === 0) {
    return {
      text: line,
      letterSpacingPx: 0,
      wordSpacingPx: 0,
    };
  }

  // Aim to cover ~94% of the deficit via word/letter spacing, leaving a clean micro-scale (~1.01-1.05) for flush right alignment
  const targetGapFill = Math.max(0, deficit - containerWidth * 0.035);
  const maxTracking = Math.min(fontSizePx * 0.28, 7.5);
  const rawLetterSpacing = Math.min(maxTracking, (targetGapFill * 0.45) / charGaps);
  const letterSpacingPx = Math.max(0, rawLetterSpacing);

  const usedByTracking = letterSpacingPx * charGaps;
  const remainingForWords = Math.max(0, targetGapFill - usedByTracking);
  const maxWordSpacing = Math.min(fontSizePx * 0.85, 22);
  const wordSpacingPx =
    spaceCount > 0
      ? Math.max(0, Math.min(maxWordSpacing, remainingForWords / spaceCount))
      : 0;

  return {
    text: line,
    letterSpacingPx,
    wordSpacingPx,
  };
}

export function JustifiedHeadline({
  text,
  as = 'h1',
  className = '',
}: JustifiedHeadlineProps) {
  const containerRef = useRef<HTMLHeadingElement>(null);
  const lineRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const [layout, setLayout] = useState<ComputedLayout | null>(null);

  const recalculate = useCallback(() => {
    const el = containerRef.current;
    const ctx = getMeasureContext();
    if (!el || !ctx) return;

    const containerWidth = el.clientWidth;
    if (containerWidth < 120) return;

    // Temporarily clear inline fontSize so we read the true responsive CSS base size
    const prevInlineFontSize = el.style.fontSize;
    el.style.fontSize = '';
    const computed = getComputedStyle(el);
    const baseFontSize = parseFloat(computed.fontSize) || 28;
    const fontStyle = computed.fontStyle || 'normal';
    const fontWeight = computed.fontWeight || '600';
    const fontFamily = computed.fontFamily || 'Playfair Display, Georgia, serif';
    el.style.fontSize = prevInlineFontSize;

    const { tokens, joiner } = tokenizeHeadline(text);
    const makeFont = (size: number) => `${fontStyle} ${fontWeight} ${size}px ${fontFamily}`;

    const fullWidthAtBase = measureTextWidth(ctx, makeFont(baseFontSize), text.trim());

    // Choose minimal comfortable line count at baseFontSize
    let chosenFontSize = baseFontSize;
    let bestPartition: { lines: string[]; widths: number[] } | null = null;
    let fallbackPartition: { lines: string[]; widths: number[] } | null = null;

    const singleLineThreshold = as === 'h1' ? 0.99 : 1.06;

    if (fullWidthAtBase <= containerWidth * singleLineThreshold) {
      bestPartition = { lines: [text.trim()], widths: [fullWidthAtBase] };
    } else {
      const maxLines = Math.min(tokens.length, 8);
      for (let k = 2; k <= maxLines; k++) {
        const candidate = findBalancedPartition(
          tokens,
          joiner,
          k,
          containerWidth * 0.985,
          (s) => measureTextWidth(ctx, makeFont(baseFontSize), s)
        );
        if (candidate) {
          if (!fallbackPartition) {
            fallbackPartition = candidate;
          }
          const minW = Math.min(...candidate.widths);
          // Accept k lines if shortest line is at least 58% of width, or if it's our last option
          if (minW >= containerWidth * 0.58 || k === maxLines) {
            bestPartition = candidate;
            break;
          }
        }
      }

      if (!bestPartition && fallbackPartition) {
        bestPartition = fallbackPartition;
      }

      // Gently nudge font size up slightly if multi-line fills <84% of container so no line stretches awkwardly
      if (bestPartition && bestPartition.lines.length >= 2) {
        const targetK = bestPartition.lines.length;
        const maxAllowedFont = Math.min(as === 'h1' ? 40 : 24, Math.round(baseFontSize * 1.24));
        for (let fs = Math.round(baseFontSize) + 1; fs <= maxAllowedFont; fs++) {
          const upscaled = findBalancedPartition(
            tokens,
            joiner,
            targetK,
            containerWidth * 0.96,
            (s) => measureTextWidth(ctx, makeFont(fs), s)
          );
          if (!upscaled) break;
          const maxFill = Math.max(...upscaled.widths) / containerWidth;
          bestPartition = upscaled;
          chosenFontSize = fs;
          if (maxFill >= 0.88) break;
        }
      }
    }

    if (!bestPartition) {
      setLayout(null);
      return;
    }

    const lines = bestPartition.lines.map((lineText, idx) =>
      buildLineSpacing(lineText, bestPartition!.widths[idx], containerWidth, chosenFontSize)
    );

    setLayout({
      fontSizePx: chosenFontSize,
      lines,
      containerWidth,
    });
  }, [text, as]);

  useLayoutEffect(() => {
    recalculate();

    const el = containerRef.current;
    if (!el) return;

    const observer = new ResizeObserver(() => {
      recalculate();
    });
    observer.observe(el);

    let active = true;
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (active) recalculate();
      });
    }

    return () => {
      active = false;
      observer.disconnect();
    };
  }, [recalculate]);

  // Apply subpixel-exact horizontal fit per line right before paint
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el || !layout) return;

    const cs = getComputedStyle(el);
    const targetW =
      el.clientWidth - (parseFloat(cs.paddingLeft) || 0) - (parseFloat(cs.paddingRight) || 0);
    if (targetW < 120) return;

    layout.lines.forEach((_line, idx) => {
      const span = lineRefs.current[idx];
      if (!span) return;
      span.style.transform = 'scaleX(1)';
      const measuredW = span.getBoundingClientRect().width;
      if (measuredW > 0) {
        const scaleX = targetW / measuredW;
        // Guarantee flush right margin without excessive distortion
        const safeScale = Math.max(0.85, Math.min(1.6, scaleX));
        span.style.transform = `scaleX(${safeScale.toFixed(5)})`;
      }
    });
  }, [layout]);

  const Tag = as;

  return (
    <Tag
      ref={containerRef}
      aria-label={text}
      className={`${className} w-full`}
      style={
        layout
          ? {
              fontSize: `${layout.fontSizePx}px`,
              textWrap: 'normal',
            }
          : { textWrap: 'normal' }
      }
    >
      {layout ? (
        <span className="flex flex-col w-full" aria-hidden="true">
          {layout.lines.map((line, idx) => {
            const chars = Array.from(line.text);
            const head = chars.slice(0, -1).join('');
            const tail = chars[chars.length - 1] ?? '';

            return (
              <span key={`${idx}-${line.text}`} className="block w-full overflow-visible">
                <span
                  ref={(node) => {
                    lineRefs.current[idx] = node;
                  }}
                  className="inline-block whitespace-nowrap origin-left will-change-transform"
                  style={{
                    letterSpacing: `${line.letterSpacingPx.toFixed(3)}px`,
                    wordSpacing: `${line.wordSpacingPx.toFixed(3)}px`,
                  }}
                >
                  {head}
                  <span style={{ letterSpacing: '0px' }}>{tail}</span>
                </span>
              </span>
            );
          })}
        </span>
      ) : (
        text
      )}
    </Tag>
  );
}
