import {
  Battery,
  BellOff,
  Bot,
  Lightbulb,
  MessageSquare,
  Moon,
  Pause,
  Play,
  Power,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { BluetoothDeviceModel, DeviceState } from '../types/bluetooth';

interface DeviceHardwarePanelProps {
  device: BluetoothDeviceModel;
  onUpdateState: (deviceId: string, changes: Partial<DeviceState>, sourceLabel?: string) => void;
  onToggleConnection: (deviceId: string) => void;
  onRemoveDevice: (deviceId: string) => void;
  onRunAutonomous: () => void;
  onOpenDialogue: () => void;
  onOpenControl: () => void;
  onAssignDelegatedAI: (deviceId: string, aiName: string, persona: string) => void;
  isOptimizing: boolean;
}

const TV_MODES = ['Estándar', 'Cine', 'Deporte', 'Noche'];
const TV_SOURCES = ['Netflix', 'YouTube', 'HDMI 1', 'Spotify', 'TV Abierta'];
const PHONE_MODES = ['Normal', 'Enfoque', 'Cine', 'Ahorro'];
const AUDIO_MODES = ['Vocal', 'Cine', 'Graves', 'Plano'];
const LIGHT_MODES = ['Lectura', 'Cálido', 'Cine', 'Energía'];

export function DeviceHardwarePanel({
  device,
  onUpdateState,
  onToggleConnection,
  onRemoveDevice,
  onRunAutonomous,
  onOpenDialogue,
  onOpenControl,
  onAssignDelegatedAI,
  isOptimizing,
}: DeviceHardwarePanelProps) {
  const s = device.state;
  const disabled = !device.connected;

  const modes =
    device.kind === 'tv'
      ? TV_MODES
      : device.kind === 'phone'
        ? PHONE_MODES
        : device.kind === 'audio'
          ? AUDIO_MODES
          : LIGHT_MODES;

  const originSummary = device.isDemo
    ? 'Simulador local de prueba (no afecta equipos reales)'
    : device.isPhysicalBLE
      ? 'Bluetooth BLE físico enlazado'
      : device.isClassicSerial
        ? 'Bluetooth Clásico SPP enlazado'
        : 'Enlace privado por Internet';

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className={device.isDemo ? 'text-amber-300' : 'text-blue-400 font-medium'}>
              {originSummary}
            </span>
            {device.brandModel && !device.isDemo && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-slate-200 font-medium">{device.brandModel}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono">{device.address}</span>
            <span aria-hidden="true">·</span>
            <span className={device.connected ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
              {device.connected ? 'Enlazado' : 'Sin conexión'}
            </span>
          </div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white mt-1.5 tracking-tight">
            {device.name}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {device.hasInstalledAI ? (
            <button
              type="button"
              onClick={onOpenDialogue}
              disabled={!device.connected}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors duration-150 shadow-sm shadow-blue-950/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>Abrir Diálogo IA ↔ IA</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!device.connected}
              onClick={() => {
                onAssignDelegatedAI(
                  device.id,
                  `Asistente ${device.name}`,
                  `IA delegada asignada a ${device.name} para gestionar sus ajustes y dialogar con Nexo IA.`
                );
                onOpenDialogue();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors duration-150 shadow-sm shadow-blue-950/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              <span>Activar IA para dialogar</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenControl}
            disabled={!device.connected}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-200 bg-[#0e1219] border border-white/[0.1] rounded-lg hover:bg-white/[0.06] disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-slate-400" />
            <span>Control IA</span>
          </button>
          <button
            type="button"
            onClick={onRunAutonomous}
            disabled={isOptimizing || !device.connected}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-200 bg-[#0e1219] border border-white/[0.1] rounded-lg hover:bg-white/[0.06] disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-blue-400" />
            <span>{isOptimizing ? 'Analizando...' : 'Optimización autónoma'}</span>
          </button>
          <button
            type="button"
            onClick={() => onRemoveDevice(device.id)}
            title="Quitar este dispositivo del panel"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-400 hover:text-rose-300 bg-[#0e1219] border border-white/[0.08] hover:border-rose-900 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Quitar</span>
          </button>
        </div>
      </div>

      {!device.connected ? (
        <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 sm:p-8 text-left shadow-lg shadow-black/20 space-y-3">
          <p className="font-display text-lg font-medium text-white">Dispositivo desconectado</p>
          <p className="text-sm text-slate-400 leading-relaxed text-justify">
            Restablece el enlace para ajustar sus controles o iniciar un intercambio en voz alta entre sus inteligencias
            artificiales.
          </p>
          <button
            type="button"
            onClick={() => onToggleConnection(device.id)}
            className="mt-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors duration-150 cursor-pointer"
          >
            Conectar por Bluetooth
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
          {/* Simulación visual del hardware conectado */}
          <div className="xl:col-span-5 flex flex-col">
            <div className="bg-gradient-to-b from-[#131823] to-[#0c1017] text-slate-100 rounded-xl border border-white/[0.09] p-6 flex-1 flex flex-col justify-between min-h-[300px] shadow-xl shadow-black/25">
              <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                <span className="font-mono tracking-wide">
                  {device.kind === 'tv'
                    ? 'OLED PANEL · GATT'
                    : device.kind === 'phone'
                      ? 'MOBILE OS · BLE'
                      : device.kind === 'audio'
                        ? 'DSP AUDIO · A2DP'
                        : 'AMBIENT IO · BLE'}
                </span>
                <span className={`font-mono tabular-nums ${s.power ? 'text-emerald-400' : 'text-slate-500'}`}>
                  {s.power ? 'ACTIVO' : 'STANDBY'}
                </span>
              </div>

              <div className="my-6">
                {!s.power ? (
                  <div className="py-10 text-center">
                    <Power className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">Equipo en modo de espera</p>
                  </div>
                ) : device.kind === 'tv' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">Fuente activa</p>
                        <p className="text-2xl font-display font-semibold text-white mt-0.5">
                          {s.source || 'HDMI 1'}
                        </p>
                      </div>
                      <Tv className="w-8 h-8 text-blue-400" />
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
                      <div>
                        <p className="text-[11px] text-slate-400">Volumen</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.mute ? 'Silencio' : `${s.volume ?? 0}%`}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Brillo</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.brightness ?? 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Imagen</p>
                        <p className="text-lg font-display font-semibold text-white truncate">
                          {s.mode || 'Estándar'}
                        </p>
                      </div>
                    </div>
                    {typeof s.sleepTimer === 'number' && s.sleepTimer > 0 && (
                      <p className="text-xs text-amber-300 font-mono">
                        Temporizador de apagado: {s.sleepTimer} min
                      </p>
                    )}
                  </div>
                ) : device.kind === 'phone' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">Perfil del teléfono</p>
                        <p className="text-2xl font-display font-semibold text-white mt-0.5">
                          {s.mode || 'Normal'}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <div className="flex items-center justify-end gap-1.5 text-sm text-white tabular-nums">
                          <Battery className="w-4 h-4 text-amber-400" />
                          <span>{s.batteryLevel ?? 50}%</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {s.batterySaver ? 'Ahorro activo' : 'Rendimiento'}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
                      <div>
                        <p className="text-[11px] text-slate-400">Notificaciones</p>
                        <p className="text-sm font-medium text-white mt-1">
                          {s.doNotDisturb ? 'No Molestar' : 'Activas'}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Brillo</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.brightness ?? 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Audio</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.mute ? '0%' : `${s.volume ?? 0}%`}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : device.kind === 'light' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">Escena de iluminación</p>
                        <p className="text-2xl font-display font-semibold text-white mt-0.5">
                          {s.mode || 'Lectura'}
                        </p>
                      </div>
                      <Lightbulb
                        className="w-8 h-8"
                        style={{
                          color: (s.colorTemp ?? 4000) < 3400 ? '#FBBF24' : '#E2E8F0',
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/[0.08]">
                      <div>
                        <p className="text-[11px] text-slate-400">Intensidad</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.brightness ?? 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Temperatura</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.colorTemp ?? 4000} K
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">Entrada / Estado</p>
                        <p className="text-2xl font-display font-semibold text-white mt-0.5">
                          {s.source || s.mode || 'Bluetooth GATT'}
                        </p>
                      </div>
                      <Volume2 className="w-8 h-8 text-blue-400" />
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
                      <div>
                        <p className="text-[11px] text-slate-400">Volumen</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.mute ? 'Silencio' : `${s.volume ?? 0}%`}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Ecualizador</p>
                        <p className="text-sm font-medium text-white mt-1">{s.mode || 'Estándar'}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">Espacial</p>
                        <p className="text-sm font-medium text-white mt-1">
                          {s.spatialAudio ? 'Activo' : 'Estéreo'}
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-3 text-xs text-slate-400">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Bot className="w-3.5 h-3.5 text-slate-300 shrink-0" />
                  <span className="truncate">
                    {device.hasInstalledAI
                      ? `${device.aiProfile?.name} disponible`
                      : 'Sin IA propia · Control directo de ajustes'}
                  </span>
                </div>
                <span className="font-mono tabular-nums shrink-0">{device.lastSyncAt}</span>
              </div>
            </div>
          </div>

          {/* Panel de Controles directos */}
          <div className="xl:col-span-7 bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 space-y-6 shadow-xl shadow-black/20">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-slate-400" />
                <h2 className="font-display text-base font-semibold text-slate-100">Controles del dispositivo</h2>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onUpdateState(device.id, { power: !s.power }, 'Control manual')}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  s.power
                    ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/70 hover:bg-emerald-950/80'
                    : 'bg-white/[0.05] text-slate-300 border-white/[0.1] hover:bg-white/[0.1]'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{s.power ? 'Encendido' : 'Apagado'}</span>
              </button>
            </div>

            <div className="space-y-5">
              {typeof s.volume === 'number' && (
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-slate-300">Volumen</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-slate-100 tabular-nums">{s.volume}%</span>
                      <button
                        type="button"
                        onClick={() => onUpdateState(device.id, { mute: !s.mute }, 'Control manual')}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
                      >
                        {s.mute ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                        <span>{s.mute ? 'Reactivar' : 'Silenciar'}</span>
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={s.volume}
                    disabled={disabled || !s.power}
                    onChange={(e) =>
                      onUpdateState(device.id, { volume: Number(e.target.value), mute: false }, 'Control manual')
                    }
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              )}

              {typeof s.brightness === 'number' && (
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-slate-300">Brillo / Intensidad</span>
                    <span className="font-mono text-slate-100 tabular-nums">{s.brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={s.brightness}
                    disabled={disabled || !s.power}
                    onChange={(e) =>
                      onUpdateState(device.id, { brightness: Number(e.target.value) }, 'Control manual')
                    }
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              )}

              {typeof s.colorTemp === 'number' && (
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-slate-300">Temperatura de color</span>
                    <span className="font-mono text-slate-100 tabular-nums">{s.colorTemp} K</span>
                  </div>
                  <input
                    type="range"
                    min={2700}
                    max={6500}
                    step={100}
                    value={s.colorTemp}
                    disabled={disabled || !s.power}
                    onChange={(e) =>
                      onUpdateState(device.id, { colorTemp: Number(e.target.value) }, 'Control manual')
                    }
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              )}

              {/* Modos */}
              <div>
                <p className="text-sm font-medium text-slate-300 mb-2">Modo operativo</p>
                <div className="flex flex-wrap gap-2">
                  {modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={disabled || !s.power}
                      onClick={() => onUpdateState(device.id, { mode: m }, 'Control manual')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        s.mode === m
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Fuente TV */}
              {device.kind === 'tv' && (
                <div>
                  <p className="text-sm font-medium text-slate-300 mb-2">Fuente / Aplicación</p>
                  <div className="flex flex-wrap gap-2">
                    {TV_SOURCES.map((src) => (
                      <button
                        key={src}
                        type="button"
                        disabled={disabled || !s.power}
                        onClick={() => onUpdateState(device.id, { source: src }, 'Control manual')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                          s.source === src
                            ? 'bg-blue-600 text-white border-blue-500'
                            : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                        }`}
                      >
                        {src}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Controles específicos de Smartphone / Audio / TV */}
              <div className="pt-4 border-t border-white/[0.08] flex flex-wrap gap-2.5">
                {typeof s.doNotDisturb === 'boolean' && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onUpdateState(device.id, { doNotDisturb: !s.doNotDisturb }, 'Control manual')
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer ${
                      s.doNotDisturb
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                    }`}
                  >
                    <BellOff className="w-3.5 h-3.5" />
                    <span>No Molestar: {s.doNotDisturb ? 'Sí' : 'No'}</span>
                  </button>
                )}

                {typeof s.batterySaver === 'boolean' && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onUpdateState(device.id, { batterySaver: !s.batterySaver }, 'Control manual')
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer ${
                      s.batterySaver
                        ? 'bg-amber-950/60 text-amber-300 border-amber-800'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                    }`}
                  >
                    <Battery className="w-3.5 h-3.5" />
                    <span>Ahorro batería: {s.batterySaver ? 'Sí' : 'No'}</span>
                  </button>
                )}

                {typeof s.spatialAudio === 'boolean' && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onUpdateState(device.id, { spatialAudio: !s.spatialAudio }, 'Control manual')
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer ${
                      s.spatialAudio
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>Audio Espacial: {s.spatialAudio ? 'Activo' : 'Off'}</span>
                  </button>
                )}

                {s.playback !== undefined && (
                  <button
                    type="button"
                    disabled={disabled || !s.power}
                    onClick={() =>
                      onUpdateState(
                        device.id,
                        { playback: s.playback === 'playing' ? 'paused' : 'playing' },
                        'Control manual'
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#090c11] text-slate-300 hover:bg-white/[0.06] cursor-pointer"
                  >
                    {s.playback === 'playing' ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>Pausar reproducción</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>Reanudar reproducción</span>
                      </>
                    )}
                  </button>
                )}

                {device.kind === 'tv' && (
                  <button
                    type="button"
                    disabled={disabled || !s.power}
                    onClick={() =>
                      onUpdateState(
                        device.id,
                        { sleepTimer: s.sleepTimer ? 0 : 45 },
                        'Control manual'
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer ${
                      s.sleepTimer
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>{s.sleepTimer ? `Apagado: ${s.sleepTimer}m` : 'Temporizador 45m'}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.08]">
              <p className="text-xs font-medium text-slate-400 mb-1.5">Canales de conexión detectados (GATT)</p>
              <p className="text-xs font-mono text-slate-400 break-all">
                {device.gattServices.join(' · ')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
