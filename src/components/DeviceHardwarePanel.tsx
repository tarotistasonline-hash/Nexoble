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
  RotateCw,
  Sliders,
  Sparkles,
  Sun,
  Trash2,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { BluetoothDeviceModel, DeviceState } from '../types/bluetooth';

interface DeviceHardwarePanelProps {
  device: BluetoothDeviceModel;
  onUpdateState: (deviceId: string, changes: Partial<DeviceState>, sourceLabel?: string) => void;
  onToggleConnection: (deviceId: string) => void;
  onRestartDevice: (deviceId: string) => void;
  onRemoveDevice: (deviceId: string) => void;
  onRunAutonomous: () => void;
  onOpenDialogue: () => void;
  onOpenControl: () => void;
  onAssignDelegatedAI: (deviceId: string, aiName: string, persona: string) => void;
  isOptimizing: boolean;
  isRestarting: boolean;
}

const TV_MODES = ['Estándar', 'Cine', 'Deporte', 'Noche'] as const;
const TV_SOURCES = ['Netflix', 'YouTube', 'HDMI 1', 'Spotify', 'TV Abierta'] as const;
const PHONE_MODES = ['Normal', 'Enfoque', 'Cine', 'Ahorro'] as const;
const AUDIO_MODES = ['Vocal', 'Cine', 'Graves', 'Plano'] as const;
const LIGHT_MODES = ['Lectura', 'Cálido', 'Cine', 'Energía'] as const;

export function DeviceHardwarePanel({
  device,
  onUpdateState,
  onToggleConnection,
  onRestartDevice,
  onRemoveDevice,
  onRunAutonomous,
  onOpenDialogue,
  onOpenControl,
  onAssignDelegatedAI,
  isOptimizing,
  isRestarting,
}: DeviceHardwarePanelProps) {
  const { dict, fmt } = useI18n();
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

  const translateMode = (mode?: string) => {
    if (!mode) return dict.hardware.modes.Estándar;
    return (dict.hardware.modes as Record<string, string>)[mode] || mode;
  };

  const translateSource = (src?: string) => {
    if (!src) return 'HDMI 1';
    return (dict.hardware.sources as Record<string, string>)[src] || src;
  };

  const originSummary = device.isDemo
    ? dict.hardware.simOrigin
    : device.isPhysicalBLE
      ? dict.hardware.bleOrigin
      : device.isClassicSerial
        ? dict.hardware.sppOrigin
        : dict.hardware.netOrigin;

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
              {device.connected ? dict.hardware.linked : dict.hardware.offline}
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
              <span>{dict.hardware.openDialogue}</span>
            </button>
          ) : (
            <button
              type="button"
              disabled={!device.connected}
              onClick={() => {
                onAssignDelegatedAI(
                  device.id,
                  `${dict.common.assistantPrefix} ${device.name}`,
                  fmt(dict.origins.delegatedPersona, { name: device.name })
                );
                onOpenDialogue();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors duration-150 shadow-sm shadow-blue-950/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Bot className="w-4 h-4" />
              <span>{dict.hardware.activateAi}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onOpenControl}
            disabled={!device.connected}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-slate-200 bg-[#0e1219] border border-white/[0.1] rounded-lg hover:bg-white/[0.06] disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sliders className="w-4 h-4 text-slate-400" />
            <span>{dict.hardware.controlAi}</span>
          </button>
          <button
            type="button"
            onClick={onRunAutonomous}
            disabled={isOptimizing || !device.connected}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-slate-200 bg-[#0e1219] border border-white/[0.1] rounded-lg hover:bg-white/[0.06] disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-blue-400" />
            <span>{isOptimizing ? dict.hardware.analyzing : dict.hardware.autoOptimize}</span>
          </button>
          <button
            type="button"
            onClick={() => onRestartDevice(device.id)}
            disabled={isRestarting}
            title={dict.hardware.restartTitle}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-200 bg-[#0e1219] border border-white/[0.1] hover:bg-white/[0.06] rounded-lg disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCw className={`w-4 h-4 text-amber-300 ${isRestarting ? 'animate-spin' : ''}`} />
            <span>{isRestarting ? dict.hardware.restarting : dict.hardware.restartBtn}</span>
          </button>
          <button
            type="button"
            onClick={() => onRemoveDevice(device.id)}
            title={dict.hardware.removeTitle}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-400 hover:text-rose-300 bg-[#0e1219] border border-white/[0.08] hover:border-rose-900 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>{dict.common.remove}</span>
          </button>
        </div>
      </div>

      {!device.connected ? (
        <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 sm:p-8 text-left shadow-lg shadow-black/20 space-y-3">
          <p className="font-display text-lg font-medium text-white">{dict.hardware.disconnectedTitle}</p>
          <p className="text-sm text-slate-400 leading-relaxed text-justify">
            {dict.hardware.disconnectedBody}
          </p>
          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => onToggleConnection(device.id)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              {dict.hardware.connectBt}
            </button>
            <button
              type="button"
              disabled={isRestarting}
              onClick={() => onRestartDevice(device.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-200 bg-[#090c11] border border-white/[0.1] rounded-lg hover:bg-white/[0.06] disabled:opacity-50 transition-colors duration-150 cursor-pointer whitespace-nowrap"
            >
              <RotateCw className={`w-4 h-4 text-amber-300 ${isRestarting ? 'animate-spin' : ''}`} />
              <span>{isRestarting ? dict.hardware.restarting : dict.hardware.restartLinkBtn}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-stretch">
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
                  {s.power ? dict.hardware.active : dict.hardware.standby}
                </span>
              </div>

              <div className="my-6">
                {!s.power ? (
                  <div className="py-10 text-center space-y-1">
                    {isRestarting ? (
                      <RotateCw className="w-8 h-8 text-amber-300 mx-auto mb-2 animate-spin" />
                    ) : (
                      <Power className="w-8 h-8 text-slate-600 mx-auto mb-2" />
                    )}
                    <p className="text-sm text-slate-400">
                      {isRestarting ? dict.hardware.restarting : dict.hardware.waitingMode}
                    </p>
                  </div>
                ) : device.kind === 'tv' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">{dict.hardware.activeSource}</p>
                        <p className="text-2xl font-display font-semibold text-white mt-0.5">
                          {translateSource(s.source)}
                        </p>
                      </div>
                      <Tv className="w-8 h-8 text-blue-400" />
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.volume}</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.mute ? dict.hardware.muteWord : `${s.volume ?? 0}%`}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.brightness}</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.brightness ?? 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.picture}</p>
                        <p className="text-lg font-display font-semibold text-white truncate">
                          {translateMode(s.mode)}
                        </p>
                      </div>
                    </div>
                    {typeof s.sleepTimer === 'number' && s.sleepTimer > 0 && (
                      <p className="text-xs text-amber-300 font-mono">
                        {fmt(dict.hardware.sleepTimerText, { min: s.sleepTimer })}
                      </p>
                    )}
                  </div>
                ) : device.kind === 'phone' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">{dict.hardware.phoneProfile}</p>
                        <p className="text-2xl font-display font-semibold text-white mt-0.5">
                          {translateMode(s.mode || 'Normal')}
                        </p>
                      </div>
                      <div className="text-right font-mono">
                        <div className="flex items-center justify-end gap-1.5 text-sm text-white tabular-nums">
                          <Battery className="w-4 h-4 text-amber-400" />
                          <span>{s.batteryLevel ?? 50}%</span>
                        </div>
                        <p className="text-[11px] text-slate-400 mt-0.5">
                          {s.batterySaver ? dict.hardware.batterySaver : dict.hardware.performance}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.notifications}</p>
                        <p className="text-sm font-medium text-white mt-1">
                          {s.doNotDisturb ? dict.hardware.dnd : dict.hardware.alertsActive}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.brightness}</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.brightness ?? 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.audio}</p>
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
                        <p className="text-xs text-slate-400">{dict.hardware.lightScene}</p>
                        <p className="text-2xl font-display font-semibold text-white mt-0.5">
                          {translateMode(s.mode || 'Lectura')}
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
                        <p className="text-[11px] text-slate-400">{dict.hardware.intensity}</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.brightness ?? 0}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.colorTemp}</p>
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
                        <p className="text-xs text-slate-400">{dict.hardware.inputState}</p>
                        <p className="text-2xl font-display font-semibold text-white mt-0.5">
                          {s.source ? translateSource(s.source) : s.mode ? translateMode(s.mode) : 'Bluetooth GATT'}
                        </p>
                      </div>
                      <Volume2 className="w-8 h-8 text-blue-400" />
                    </div>
                    <div className="grid grid-cols-3 gap-3 pt-4 border-t border-white/[0.08]">
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.volume}</p>
                        <p className="text-lg font-mono font-semibold text-white tabular-nums">
                          {s.mute ? dict.hardware.muteWord : `${s.volume ?? 0}%`}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.eq}</p>
                        <p className="text-sm font-medium text-white mt-1">{translateMode(s.mode)}</p>
                      </div>
                      <div>
                        <p className="text-[11px] text-slate-400">{dict.hardware.spatial}</p>
                        <p className="text-sm font-medium text-white mt-1">
                          {s.spatialAudio ? dict.hardware.spatialActive : dict.hardware.stereo}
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
                      ? fmt(dict.hardware.aiAvailable, { aiName: device.aiProfile?.name || dict.common.remoteAiDefault })
                      : dict.hardware.noAiDirect}
                  </span>
                </div>
                <span className="font-mono tabular-nums shrink-0">{device.lastSyncAt}</span>
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 space-y-6 shadow-xl shadow-black/20">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-slate-400" />
                <h2 className="font-display text-base font-semibold text-slate-100">{dict.hardware.controlsTitle}</h2>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => onUpdateState(device.id, { power: !s.power }, dict.origins.manual)}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                  s.power
                    ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/70 hover:bg-emerald-950/80'
                    : 'bg-white/[0.05] text-slate-300 border-white/[0.1] hover:bg-white/[0.1]'
                }`}
              >
                <Power className="w-3.5 h-3.5" />
                <span>{s.power ? dict.hardware.powerOn : dict.hardware.powerOff}</span>
              </button>
            </div>

            <div className="space-y-5">
              {typeof s.volume === 'number' && (
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-slate-300">{dict.hardware.volume}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-slate-100 tabular-nums">{s.volume}%</span>
                      <button
                        type="button"
                        onClick={() => onUpdateState(device.id, { mute: !s.mute }, dict.origins.manual)}
                        className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-slate-100 cursor-pointer"
                      >
                        {s.mute ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5" />}
                        <span>{s.mute ? dict.hardware.unmute : dict.hardware.muteBtn}</span>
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
                      onUpdateState(device.id, { volume: Number(e.target.value), mute: false }, dict.origins.manual)
                    }
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              )}

              {typeof s.brightness === 'number' && (
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-slate-300">{dict.hardware.brightnessLabel}</span>
                    <span className="font-mono text-slate-100 tabular-nums">{s.brightness}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={100}
                    value={s.brightness}
                    disabled={disabled || !s.power}
                    onChange={(e) =>
                      onUpdateState(device.id, { brightness: Number(e.target.value) }, dict.origins.manual)
                    }
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              )}

              {typeof s.colorTemp === 'number' && (
                <div>
                  <div className="flex items-center justify-between text-sm mb-2">
                    <span className="font-medium text-slate-300">{dict.hardware.colorTempLabel}</span>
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
                      onUpdateState(device.id, { colorTemp: Number(e.target.value) }, dict.origins.manual)
                    }
                    className="w-full accent-blue-500 cursor-pointer"
                  />
                </div>
              )}

              <div>
                <p className="text-sm font-medium text-slate-300 mb-2">{dict.hardware.operatingMode}</p>
                <div className="flex flex-wrap gap-2">
                  {modes.map((m) => (
                    <button
                      key={m}
                      type="button"
                      disabled={disabled || !s.power}
                      onClick={() => onUpdateState(device.id, { mode: m }, dict.origins.manual)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                        s.mode === m
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                      }`}
                    >
                      {translateMode(m)}
                    </button>
                  ))}
                </div>
              </div>

              {device.kind === 'tv' && (
                <div>
                  <p className="text-sm font-medium text-slate-300 mb-2">{dict.hardware.sourceApp}</p>
                  <div className="flex flex-wrap gap-2">
                    {TV_SOURCES.map((src) => (
                      <button
                        key={src}
                        type="button"
                        disabled={disabled || !s.power}
                        onClick={() => onUpdateState(device.id, { source: src }, dict.origins.manual)}
                        className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                          s.source === src
                            ? 'bg-blue-600 text-white border-blue-500'
                            : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                        }`}
                      >
                        {translateSource(src)}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pt-4 border-t border-white/[0.08] flex flex-wrap gap-2.5">
                {typeof s.doNotDisturb === 'boolean' && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onUpdateState(device.id, { doNotDisturb: !s.doNotDisturb }, dict.origins.manual)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer ${
                      s.doNotDisturb
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                    }`}
                  >
                    <BellOff className="w-3.5 h-3.5" />
                    <span>
                      {dict.hardware.dndLabel}: {s.doNotDisturb ? dict.hardware.yes : dict.hardware.no}
                    </span>
                  </button>
                )}

                {typeof s.batterySaver === 'boolean' && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onUpdateState(device.id, { batterySaver: !s.batterySaver }, dict.origins.manual)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer ${
                      s.batterySaver
                        ? 'bg-amber-950/60 text-amber-300 border-amber-800'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                    }`}
                  >
                    <Battery className="w-3.5 h-3.5" />
                    <span>
                      {dict.hardware.batterySaverLabel}: {s.batterySaver ? dict.hardware.yes : dict.hardware.no}
                    </span>
                  </button>
                )}

                {typeof s.spatialAudio === 'boolean' && (
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() =>
                      onUpdateState(device.id, { spatialAudio: !s.spatialAudio }, dict.origins.manual)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer ${
                      s.spatialAudio
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                    }`}
                  >
                    <Sun className="w-3.5 h-3.5" />
                    <span>
                      {dict.hardware.spatialLabel}: {s.spatialAudio ? dict.hardware.spatialActive : dict.hardware.offWord}
                    </span>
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
                        dict.origins.manual
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-white/[0.08] bg-[#090c11] text-slate-300 hover:bg-white/[0.06] cursor-pointer"
                  >
                    {s.playback === 'playing' ? (
                      <>
                        <Pause className="w-3.5 h-3.5" />
                        <span>{dict.hardware.pausePlayback}</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" />
                        <span>{dict.hardware.resumePlayback}</span>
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
                        dict.origins.manual
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer ${
                      s.sleepTimer
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.06]'
                    }`}
                  >
                    <Moon className="w-3.5 h-3.5" />
                    <span>
                      {s.sleepTimer ? fmt(dict.hardware.timerActive, { min: s.sleepTimer }) : dict.hardware.timerBtn}
                    </span>
                  </button>
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-white/[0.08]">
              <p className="text-xs font-medium text-slate-400 mb-1.5">{dict.hardware.gattChannels}</p>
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
