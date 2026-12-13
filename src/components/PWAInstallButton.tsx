import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { useI18n } from '../i18n/I18nContext';

function isStudioPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host.startsWith('ais-dev-') || host.startsWith('ais-pre-') || host === 'localhost';
}

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const { dict } = useI18n();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);
  const inPreview = isStudioPreviewHost();
  const liveOrigin = typeof window !== 'undefined' ? window.location.origin : '';

  if (isInstalled) {
    return null;
  }

  return (
    <div className="p-4 border-t border-white/[0.07] space-y-2 bg-[#0b0e14]">
      {isInstallable ? (
        <button
          type="button"
          onClick={() => void install()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors duration-150 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{dict.pwa.installDirect}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-100 bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.09] rounded-lg transition-colors duration-150 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-blue-400" />
          <span>{isIOS ? dict.pwa.installIos : dict.pwa.downloadPhone}</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#0e1219] border border-white/[0.1] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {isIOS ? dict.pwa.guideTitleIos : dict.pwa.guideTitleAndroid}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label={dict.pwa.closeGuide}
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <p className="text-xs text-slate-300 leading-relaxed">
                {dict.pwa.iosSteps1}
                <br />
                {dict.pwa.iosSteps2}
              </p>
            ) : (
              <div className="text-xs text-slate-300 leading-relaxed space-y-2">
                <p>{dict.pwa.androidSteps}</p>
                {inPreview && <p className="text-slate-400">{dict.pwa.previewNote}</p>}
              </div>
            )}

            {!inPreview && (
              <div className="bg-[#090c11] border border-white/[0.08] rounded-lg p-2.5 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono text-blue-400 truncate">{liveOrigin}</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(liveOrigin);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 2000);
                  }}
                  className="inline-flex items-center gap-1 text-xs text-slate-200 hover:text-white shrink-0 cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? dict.common.copied : dict.common.copy}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-medium text-slate-100 bg-white/[0.07] hover:bg-white/[0.12] rounded-lg transition-colors cursor-pointer"
            >
              {dict.pwa.understood}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
