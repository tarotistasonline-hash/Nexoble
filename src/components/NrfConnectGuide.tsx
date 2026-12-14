import { useState } from 'react';
import { Check, Copy, ExternalLink, Globe, Smartphone } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface NrfConnectGuideProps {
  compact?: boolean;
  onSwitchToInternet?: () => void;
}

const NRF_COMPATIBLE_UUIDS = [
  {
    id: 'nus',
    uuid: '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
  },
  {
    id: 'hm10',
    uuid: '0000ffe0-0000-1000-8000-00805f9b34fb',
  },
] as const;

export function NrfConnectGuide({
  compact = false,
  onSwitchToInternet,
}: NrfConnectGuideProps) {
  const { dict } = useI18n();
  const [copiedUuid, setCopiedUuid] = useState<string | null>(null);

  const steps = [
    { title: dict.nrfGuide.step1Title, body: dict.nrfGuide.step1Body },
    { title: dict.nrfGuide.step2Title, body: dict.nrfGuide.step2Body },
    { title: dict.nrfGuide.step3Title, body: dict.nrfGuide.step3Body },
    { title: dict.nrfGuide.step4Title, body: dict.nrfGuide.step4Body },
  ];

  function handleCopyUuid(uuid: string) {
    if (typeof navigator === 'undefined' || !navigator.clipboard) return;
    void navigator.clipboard.writeText(uuid).then(() => {
      setCopiedUuid(uuid);
      setTimeout(() => setCopiedUuid((prev) => (prev === uuid ? null : prev)), 2000);
    });
  }

  return (
    <section
      aria-label={dict.nrfGuide.title}
      className={`bg-[#090c11] border border-white/[0.08] rounded-xl ${
        compact ? 'p-4 space-y-3.5' : 'p-5 sm:p-6 space-y-5'
      }`}
    >
      <div className="flex items-start justify-between gap-4 pb-3 border-b border-white/[0.07]">
        <div className="space-y-1">
          <h2
            className={`font-display font-semibold text-white tracking-tight ${
              compact ? 'text-sm' : 'text-base sm:text-lg'
            }`}
          >
            {dict.nrfGuide.title}
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">{dict.nrfGuide.subtitle}</p>
        </div>
        <Smartphone className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
      </div>

      <ol className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {steps.map((step) => (
          <li
            key={step.title}
            className="bg-[#0e1219] border border-white/[0.07] rounded-lg p-3.5 space-y-1.5"
          >
            <h3 className="text-xs font-semibold text-slate-100">{step.title}</h3>
            <p className="text-xs text-slate-400 leading-relaxed text-justify">{step.body}</p>
          </li>
        ))}
      </ol>

      <div className="space-y-2 pt-1">
        <p className="text-xs font-medium text-slate-300">{dict.nrfGuide.uuidsTitle}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {NRF_COMPATIBLE_UUIDS.map((item) => {
            const label =
              item.id === 'nus' ? dict.nrfGuide.uuidNusLabel : dict.nrfGuide.uuidHm10Label;
            const isCopied = copiedUuid === item.uuid;
            return (
              <div
                key={item.id}
                className="flex items-center justify-between gap-3 bg-[#0e1219] border border-white/[0.07] rounded-lg px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400 truncate">{label}</p>
                  <p className="text-xs font-mono tabular-nums text-blue-300 truncate">
                    {item.uuid}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyUuid(item.uuid)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.12] rounded-md transition-colors duration-150 shrink-0 whitespace-nowrap cursor-pointer"
                >
                  {isCopied ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  <span>{isCopied ? dict.common.copied : dict.common.copy}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-white/[0.07]">
        <p className="text-[11px] text-slate-400 leading-relaxed max-w-2xl">
          {dict.nrfGuide.noteFallback}
        </p>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href="https://play.google.com/store/apps/details?id=no.nordicsemi.android.mcp"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-200 bg-emerald-950/50 hover:bg-emerald-950/80 border border-emerald-800/70 rounded-md transition-colors duration-150 whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>{dict.nrfGuide.openPlayBtn}</span>
          </a>
          {onSwitchToInternet && (
            <button
              type="button"
              onClick={onSwitchToInternet}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors duration-150 whitespace-nowrap cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{dict.nrfGuide.switchNetBtn}</span>
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
