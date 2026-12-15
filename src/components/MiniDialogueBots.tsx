import { useI18n } from '../i18n/I18nContext';

interface MiniDialogueBotsProps {
  onInteract?: () => void;
}

export function MiniDialogueBots({ onInteract }: MiniDialogueBotsProps) {
  const { dict } = useI18n();

  return (
    <div
      onClick={onInteract}
      role={onInteract ? 'button' : undefined}
      tabIndex={onInteract ? 0 : undefined}
      onKeyDown={(e) => {
        if (onInteract && (e.key === 'Enter' || e.key === ' ')) {
          e.preventDefault();
          onInteract();
        }
      }}
      title={dict.hero.dialogueEyebrow}
      className={`relative group inline-flex items-center justify-center bg-[#040917] hover:bg-[#071029] border border-blue-400/25 hover:border-blue-400/45 rounded-xl px-5 py-3 shadow-lg shadow-blue-950/50 select-none transition-all duration-200 ${
        onInteract ? 'cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500' : ''
      }`}
    >
      <style>{`
        @keyframes botA-bob {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          20% { transform: translateY(-2.5px) rotate(-3deg); }
          40% { transform: translateY(0) rotate(1deg); }
          60% { transform: translateY(-1.5px) rotate(-1deg); }
          80% { transform: translateY(0) rotate(0deg); }
        }
        @keyframes botB-bob {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          25% { transform: translateY(0) rotate(0deg); }
          45% { transform: translateY(-2.5px) rotate(3deg); }
          65% { transform: translateY(-0.5px) rotate(-1deg); }
          85% { transform: translateY(-2px) rotate(2deg); }
        }
        @keyframes eye-blink {
          0%, 90%, 100% { transform: scaleY(1); }
          95% { transform: scaleY(0.15); }
        }
        @keyframes beacon-pulse-blue {
          0%, 100% { opacity: 0.35; transform: scale(0.9); }
          50% { opacity: 1; transform: scale(1.3); }
        }
        @keyframes beacon-pulse-green {
          0%, 100% { opacity: 1; transform: scale(1.3); }
          50% { opacity: 0.35; transform: scale(0.9); }
        }
        @keyframes wave-bounce-1 {
          0%, 100% { height: 4px; }
          40% { height: 14px; }
          70% { height: 6px; }
        }
        @keyframes wave-bounce-2 {
          0%, 100% { height: 8px; }
          30% { height: 18px; }
          80% { height: 5px; }
        }
        @keyframes wave-bounce-3 {
          0%, 100% { height: 5px; }
          55% { height: 16px; }
          85% { height: 7px; }
        }
        @keyframes speech-ping-a {
          0% { opacity: 0; transform: scale(0.5) translateX(-3px); }
          30% { opacity: 0.9; transform: scale(1) translateX(0); }
          60%, 100% { opacity: 0; transform: scale(1.2) translateX(3px); }
        }
        @keyframes speech-ping-b {
          0%, 40% { opacity: 0; transform: scale(0.5) translateX(3px); }
          70% { opacity: 0.9; transform: scale(1) translateX(0); }
          95%, 100% { opacity: 0; transform: scale(1.2) translateX(-3px); }
        }
        .anim-bot-a {
          animation: botA-bob 3.2s ease-in-out infinite;
          transform-origin: bottom center;
        }
        .anim-bot-b {
          animation: botB-bob 3.2s ease-in-out infinite;
          transform-origin: bottom center;
        }
        .anim-blink {
          animation: eye-blink 3.8s ease-in-out infinite;
          transform-origin: center;
        }
        .anim-beacon-a {
          animation: beacon-pulse-blue 1.8s ease-in-out infinite;
          transform-origin: center;
        }
        .anim-beacon-b {
          animation: beacon-pulse-green 1.8s ease-in-out infinite;
          transform-origin: center;
        }
        .anim-wave-1 {
          animation: wave-bounce-1 1.2s ease-in-out infinite;
        }
        .anim-wave-2 {
          animation: wave-bounce-2 1.2s ease-in-out infinite 0.2s;
        }
        .anim-wave-3 {
          animation: wave-bounce-3 1.2s ease-in-out infinite 0.4s;
        }
        .anim-ping-a {
          animation: speech-ping-a 2.6s ease-in-out infinite;
        }
        .anim-ping-b {
          animation: speech-ping-b 2.6s ease-in-out infinite;
        }
      `}</style>

      {/* Cabezas de robots dialogando */}
      <div className="flex items-center justify-center gap-4">
        {/* Robot 1: Nexo IA (Azul / Cian) */}
        <div className="anim-bot-a flex flex-col items-center">
          <svg
            width="34"
            height="34"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="drop-shadow-[0_2px_8px_rgba(59,130,246,0.35)]"
            aria-hidden="true"
          >
            {/* Antena y luz pulsante */}
            <line x1="18" y1="2" x2="18" y2="8" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round" />
            <circle cx="18" cy="2.5" r="2.5" fill="#60a5fa" className="anim-beacon-a" />

            {/* Cabeza del robot */}
            <rect x="5" y="8" width="26" height="22" rx="6" fill="#131b2b" stroke="#3b82f6" strokeWidth="1.5" />

            {/* Orejeras / conectores laterales */}
            <rect x="2" y="14" width="3" height="8" rx="1.5" fill="#2563eb" />
            <rect x="31" y="14" width="3" height="8" rx="1.5" fill="#2563eb" />

            {/* Pantalla / visor oscuro */}
            <rect x="8" y="11" width="20" height="12" rx="3" fill="#070b12" />

            {/* Ojos expresivos con parpadeo */}
            <g className="anim-blink">
              <circle cx="13" cy="17" r="2.5" fill="#38bdf8" />
              <circle cx="14" cy="16" r="0.8" fill="#ffffff" />
              <circle cx="23" cy="17" r="2.5" fill="#38bdf8" />
              <circle cx="24" cy="16" r="0.8" fill="#ffffff" />
            </g>

            {/* Boca / ecualizador de voz LED */}
            <g opacity="0.9">
              <line x1="12" y1="26" x2="14" y2="26" stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="17" y1="26" x2="19" y2="26" stroke="#38bdf8" strokeWidth="1.5" strokeLinecap="round" />
              <line x1="22" y1="26" x2="24" y2="26" stroke="#60a5fa" strokeWidth="1.5" strokeLinecap="round" />
            </g>
          </svg>
          <span className="text-[10px] font-mono font-medium text-blue-400 mt-0.5 tracking-tight">Nexo</span>
        </div>

        {/* Diálogo / Ondas de audio en el medio */}
        <div className="flex flex-col items-center justify-center px-1">
          {/* Ondas sonoras / pulsos de diálogo */}
          <div className="relative flex items-center justify-center gap-1 h-6 w-9">
            {/* Pequeña partícula de diálogo yendo de Nexo a Remoto */}
            <span className="anim-ping-a absolute -top-1 w-1.5 h-1.5 rounded-full bg-blue-400 shadow-[0_0_6px_#38bdf8]" />
            {/* Pequeña partícula de diálogo volviendo de Remoto a Nexo */}
            <span className="anim-ping-b absolute -bottom-1 w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#34d399]" />

            {/* Barras de ecualizador en vivo */}
            <span className="anim-wave-1 w-1 bg-gradient-to-t from-blue-500 to-cyan-400 rounded-full" />
            <span className="anim-wave-2 w-1 bg-gradient-to-t from-cyan-400 to-emerald-400 rounded-full" />
            <span className="anim-wave-3 w-1 bg-gradient-to-t from-emerald-400 to-teal-300 rounded-full" />
          </div>
          <span className="text-[9px] font-semibold text-slate-400 uppercase tracking-wider mt-0.5 whitespace-nowrap">
            IA ↔ IA
          </span>
        </div>

        {/* Robot 2: Asistente Remoto / Equipo (Esmeralda / Menta) */}
        <div className="anim-bot-b flex flex-col items-center">
          <svg
            width="34"
            height="34"
            viewBox="0 0 36 36"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="drop-shadow-[0_2px_8px_rgba(16,185,129,0.35)]"
            aria-hidden="true"
          >
            {/* Doble antena estilizada tipo TV / celular */}
            <line x1="14" y1="2" x2="16" y2="8" stroke="#10b981" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="22" y1="2" x2="20" y2="8" stroke="#10b981" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="14" cy="2" r="2" fill="#34d399" className="anim-beacon-b" />
            <circle cx="22" cy="2" r="2" fill="#34d399" className="anim-beacon-b" />

            {/* Cabeza del robot (forma de monitor curvado) */}
            <rect x="5" y="8" width="26" height="22" rx="5" fill="#11221c" stroke="#10b981" strokeWidth="1.5" />

            {/* Orejeras laterales */}
            <rect x="2" y="14" width="3" height="7" rx="1.5" fill="#059669" />
            <rect x="31" y="14" width="3" height="7" rx="1.5" fill="#059669" />

            {/* Pantalla */}
            <rect x="8" y="11" width="20" height="12" rx="3" fill="#06120d" />

            {/* Ojos expresivos curiosos */}
            <g className="anim-blink">
              <circle cx="13" cy="17" r="2.5" fill="#34d399" />
              <circle cx="14" cy="16" r="0.8" fill="#ffffff" />
              <circle cx="23" cy="17" r="2.5" fill="#34d399" />
              <circle cx="24" cy="16" r="0.8" fill="#ffffff" />
            </g>

            {/* Sonrisa / LED receptivo */}
            <path
              d="M13 25.5C15 27 21 27 23 25.5"
              stroke="#6ee7b7"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[10px] font-mono font-medium text-emerald-400 mt-0.5 tracking-tight">Remoto</span>
        </div>
      </div>
    </div>
  );
}
