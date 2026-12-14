import { useEffect, useRef, useState } from 'react';
import { Loader2, Mic, Square } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';

interface VoiceMicButtonProps {
  disabled?: boolean;
  onBeforeStop?: () => void;
  onTranscript: (text: string) => void | Promise<void>;
  onError?: (message: string | null) => void;
}

const MAX_RECORDING_SECONDS = 45;

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('FileReader failed'));
    reader.readAsDataURL(blob);
  });
}

function pickSupportedMimeType(): string {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }
  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus',
  ];
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || '';
}

export function VoiceMicButton({
  disabled = false,
  onBeforeStop,
  onTranscript,
  onError,
}: VoiceMicButtonProps) {
  const { lang, dict, fmt } = useI18n();
  const [status, setStatus] = useState<'idle' | 'recording' | 'transcribing'>('idle');
  const [seconds, setSeconds] = useState(0);

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const mountedRef = useRef(true);

  function cleanupMedia() {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // Ignorar al liberar pistas de audio
        }
      });
      streamRef.current = null;
    }
    recorderRef.current = null;
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        try {
          recorderRef.current.stop();
        } catch {
          // Ignorar al desmontar
        }
      }
      cleanupMedia();
    };
  }, []);

  async function transcribeAudioBlob(blob: Blob, mimeType: string) {
    if (!mountedRef.current) return;
    if (blob.size < 300) {
      setStatus('idle');
      onError?.(dict.voiceInput.micEmpty);
      return;
    }

    setStatus('transcribing');
    try {
      const audioBase64 = await blobToBase64(blob);
      const res = await fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          audioBase64,
          mimeType: mimeType || blob.type || 'audio/webm',
          lang,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || dict.voiceInput.micFailed);
      }

      const transcript = typeof data?.transcript === 'string' ? data.transcript.trim() : '';
      if (!transcript) {
        onError?.(dict.voiceInput.micEmpty);
        return;
      }

      onError?.(null);
      await onTranscript(transcript);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      onError?.(
        rawMsg && !rawMsg.toLowerCase().includes('failed to fetch')
          ? rawMsg
          : dict.voiceInput.micFailed
      );
    } finally {
      if (mountedRef.current) {
        setStatus('idle');
        setSeconds(0);
      }
    }
  }

  function stopRecording() {
    onBeforeStop?.();
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const rec = recorderRef.current;
    if (rec && rec.state === 'recording') {
      try {
        rec.stop();
      } catch {
        cleanupMedia();
        setStatus('idle');
      }
    } else {
      cleanupMedia();
      setStatus('idle');
    }
  }

  async function startRecording() {
    onError?.(null);
    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      onError?.(dict.voiceInput.micUnavailable);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mountedRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const chosenMime = pickSupportedMimeType();
      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      streamRef.current = stream;
      recorderRef.current = recorder;
      chunksRef.current = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) {
          chunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = () => {
        const finalMime = recorder.mimeType || chosenMime || 'audio/webm';
        const blob = new Blob(chunksRef.current, { type: finalMime });
        chunksRef.current = [];
        cleanupMedia();
        void transcribeAudioBlob(blob, finalMime);
      };

      recorder.start(250);
      setSeconds(0);
      setStatus('recording');

      const startedAt = Date.now();
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setSeconds(elapsed);
        if (elapsed >= MAX_RECORDING_SECONDS) {
          stopRecording();
        }
      }, 250);
    } catch (err) {
      cleanupMedia();
      setStatus('idle');
      const name = err instanceof DOMException ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        onError?.(dict.voiceInput.micDenied);
      } else {
        onError?.(dict.voiceInput.micUnavailable);
      }
    }
  }

  function handleClick() {
    if (status === 'recording') {
      stopRecording();
      return;
    }
    if (status === 'idle' && !disabled) {
      void startRecording();
    }
  }

  const isBusy = status === 'transcribing';
  const isRecording = status === 'recording';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isBusy || (disabled && !isRecording)}
      aria-label={
        isRecording ? dict.voiceInput.micStopAria : dict.voiceInput.micStartAria
      }
      title={isRecording ? dict.voiceInput.micStopAria : dict.voiceInput.micStartAria}
      className={`inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2.5 text-sm font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 ${
        isRecording
          ? 'bg-rose-600 hover:bg-rose-500 text-white border-rose-500'
          : isBusy
            ? 'bg-[#090c11] text-slate-300 border-white/[0.1]'
            : 'bg-[#090c11] hover:bg-white/[0.06] text-slate-200 border-white/[0.1]'
      }`}
    >
      {isBusy ? (
        <Loader2 className="w-4 h-4 animate-spin text-blue-400" />
      ) : isRecording ? (
        <Square className="w-3.5 h-3.5 fill-current" />
      ) : (
        <Mic className="w-4 h-4 text-blue-400" />
      )}
      <span className={isRecording || isBusy ? 'tabular-nums' : 'hidden sm:inline'}>
        {isBusy
          ? dict.voiceInput.micBusy
          : isRecording
            ? fmt(dict.voiceInput.micStop, { seconds })
            : dict.voiceInput.micStart}
      </span>
    </button>
  );
}
