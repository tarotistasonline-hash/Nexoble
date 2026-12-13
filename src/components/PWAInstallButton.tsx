import { useState } from 'react';
import { Check, Copy, Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

function isStudioPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname;
  return host.startsWith('ais-dev-') || host.startsWith('ais-pre-') || host === 'localhost';
}

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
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
          <span>Instalar app en este dispositivo</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-slate-100 bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.09] rounded-lg transition-colors duration-150 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-blue-400" />
          <span>{isIOS ? 'Instalar en iPhone / iPad' : 'Descargar en el celular'}</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4">
          <div className="w-full max-w-sm rounded-xl bg-[#0e1219] border border-white/[0.1] p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-100">
                {isIOS ? 'Instalar en iPhone / iPad' : 'Instalar NexoBLE en tu celular'}
              </h3>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía"
                className="p-1 text-slate-400 hover:text-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <p className="text-xs text-slate-300 leading-relaxed">
                1. Abre la app en una pestaña completa de <strong>Safari</strong>.<br />
                2. Toca <strong>Compartir</strong> y elige <strong>Agregar a inicio</strong>.
              </p>
            ) : (
              <div className="text-xs text-slate-300 leading-relaxed space-y-2">
                <p>
                  En <strong>Chrome</strong> del celular, toca el menú de tres puntos (⋮) arriba a la derecha y elige{' '}
                  <strong>Agregar a la pantalla principal</strong> (o <strong>Instalar aplicación</strong>) para
                  tener el ícono directo en tu teléfono.
                </p>
                {inPreview && (
                  <p className="text-slate-400">
                    Si no te aparece &ldquo;Instalar aplicación&rdquo;, usa <strong>Agregar a la pantalla principal</strong>{' '}
                    para crear el acceso directo, o activa <em>Sitio para computadoras</em> en el menú ⋮ si quieres ver la
                    barra completa de vista previa.
                  </p>
                )}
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
                  <span>{copied ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full py-2 text-xs font-medium text-slate-100 bg-white/[0.07] hover:bg-white/[0.12] rounded-lg transition-colors cursor-pointer"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
