import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, Globe, Laptop, Power, ShieldCheck, Smartphone, Tv, Volume2, Wifi } from 'lucide-react';
import { detectBrowserDeviceIdentity } from '../services/webBluetooth';
import { DeviceState } from '../types/bluetooth';
import { LanguageSelector, useI18n } from '../i18n/I18nContext';

interface RemoteBridgeViewProps {
  initialCode: string;
  onExitRemoteMode: () => void;
}

interface IncomingLog {
  id: string;
  origin: string;
  changes: Record<string, unknown>;
  timestamp: string;
}

const REMOTE_SESSION_KEY = 'nexoble_remote_session_v1';

interface RememberedRemoteSession {
  code: string;
  remoteToken: string;
  deviceName: string;
  brandModel: string;
  kind: 'phone' | 'tv' | 'audio' | 'ble_real';
  hasInstalledAI: boolean;
  aiName: string;
  autoReconnect: boolean;
}

function loadRememberedSession(): RememberedRemoteSession | null {
  try {
    const raw = localStorage.getItem(REMOTE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RememberedRemoteSession>;
    if (!parsed.code || !parsed.remoteToken) return null;
    return {
      code: parsed.code.toUpperCase(),
      remoteToken: parsed.remoteToken,
      deviceName: parsed.deviceName || 'Mi Equipo',
      brandModel: parsed.brandModel || 'Dispositivo Web',
      kind:
        parsed.kind === 'tv'
          ? 'tv'
          : parsed.kind === 'audio'
            ? 'audio'
            : parsed.kind === 'ble_real'
              ? 'ble_real'
              : 'phone',
      hasInstalledAI: typeof parsed.hasInstalledAI === 'boolean' ? parsed.hasInstalledAI : true,
      aiName: parsed.aiName || 'Asistente Remoto IA',
      autoReconnect: parsed.autoReconnect !== false,
    };
  } catch {
    return null;
  }
}

export function RemoteBridgeView({ initialCode, onExitRemoteMode }: RemoteBridgeViewProps) {
  const { dict, fmt } = useI18n();
  const initialUpper = initialCode.trim().toUpperCase();
  const [remembered] = useState<RememberedRemoteSession | null>(() => loadRememberedSession());
  const matchesRemembered = Boolean(remembered && (!initialUpper || remembered.code === initialUpper));

  const [code, setCode] = useState(initialUpper || remembered?.code || '');
  const [deviceName, setDeviceName] = useState(matchesRemembered && remembered ? remembered.deviceName : '');
  const [brandModel, setBrandModel] = useState(
    matchesRemembered && remembered ? remembered.brandModel : dict.remote.brandDetecting
  );
  const [kind, setKind] = useState<'phone' | 'tv' | 'audio' | 'ble_real'>(
    matchesRemembered && remembered ? remembered.kind : 'phone'
  );
  const [hasInstalledAI, setHasInstalledAI] = useState(
    matchesRemembered && remembered ? remembered.hasInstalledAI : true
  );
  const [aiName, setAiName] = useState(
    matchesRemembered && remembered ? remembered.aiName : dict.common.remoteAiDefault
  );
  const [joined, setJoined] = useState(false);
  const [joining, setJoining] = useState(false);
  const [waitingForHost, setWaitingForHost] = useState(false);
  const [remoteToken, setRemoteToken] = useState<string | null>(
    matchesRemembered && remembered ? remembered.remoteToken : null
  );
  const [approvedByHost, setApprovedByHost] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [state, setState] = useState<DeviceState>({
    power: true,
    volume: 50,
    mute: false,
    brightness: 75,
    mode: 'Normal',
    doNotDisturb: false,
    batterySaver: false,
    batteryLevel: 84,
    source: 'HDMI 1',
  });
  const [incomingCommands, setIncomingCommands] = useState<IncomingLog[]>([]);
  const [dialogueFeed, setDialogueFeed] = useState<
    Array<{ id: string; speakerName: string; message: string; timestamp: string }>
  >([]);
  const stateRef = useRef(state);
  stateRef.current = state;

  useEffect(() => {
    if (matchesRemembered) return;
    let mounted = true;
    void detectBrowserDeviceIdentity().then((info) => {
      if (!mounted) return;
      setKind(info.suggestedKind);
      setBrandModel(info.brandModel);
      setDeviceName((prev) => prev || info.suggestedName);
    });
    return () => {
      mounted = false;
    };
  }, [matchesRemembered]);

  async function joinWithParams(params: {
    targetCode: string;
    token: string | null;
    name: string;
    brand: string;
    targetKind: 'phone' | 'tv' | 'audio' | 'ble_real';
    aiEnabled: boolean;
    targetAiName: string;
    silentWaitOn404?: boolean;
  }) {
    const cleanCode = params.targetCode.trim().toUpperCase();
    if (!cleanCode) return;

    setJoining(true);
    setErrorMsg(null);
    try {
      const resolvedName =
        params.name.trim() ||
        (params.targetKind === 'tv'
          ? dict.common.myTv
          : params.targetKind === 'audio'
            ? dict.pair.kindAudio
            : params.targetKind === 'ble_real'
              ? dict.pair.kindOther
              : dict.common.myPhone);
      const resolvedBrand = params.brand.trim() || dict.common.webDevice;
      const resolvedAiName = params.targetAiName.trim() || dict.common.remoteAiDefault;
      const res = await fetch('/api/bridge/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: cleanCode,
          remoteToken: params.token || undefined,
          deviceName: resolvedName,
          brandModel: resolvedBrand,
          kind: params.targetKind,
          hasInstalledAI: params.aiEnabled,
          aiName: resolvedAiName,
          state: stateRef.current,
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 404 && params.silentWaitOn404 && params.token) {
        setWaitingForHost(true);
        return;
      }
      if (!res.ok || !data) {
        throw new Error(data?.error || dict.remote.connError);
      }
      if (data.room?.state) {
        stateRef.current = data.room.state;
        setState(data.room.state);
      }
      const nextToken = data.remoteToken || params.token || null;
      setRemoteToken(nextToken);
      setApprovedByHost(Boolean(data.room?.approvedByHost));
      setDeviceName(resolvedName);
      setBrandModel(resolvedBrand);
      setCode(cleanCode);
      setWaitingForHost(false);
      setJoined(true);

      if (nextToken) {
        localStorage.setItem(
          REMOTE_SESSION_KEY,
          JSON.stringify({
            code: cleanCode,
            remoteToken: nextToken,
            deviceName: resolvedName,
            brandModel: resolvedBrand,
            kind: params.targetKind,
            hasInstalledAI: params.aiEnabled,
            aiName: resolvedAiName,
            autoReconnect: true,
          })
        );
      }
    } catch (err) {
      if (params.silentWaitOn404 && params.token) {
        setWaitingForHost(true);
        return;
      }
      setWaitingForHost(false);
      const rawMsg = err instanceof Error ? err.message : '';
      const friendlyMsg =
        rawMsg && !rawMsg.toLowerCase().includes('failed to fetch')
          ? rawMsg
          : dict.remote.serverError;
      setErrorMsg(friendlyMsg);
    } finally {
      setJoining(false);
    }
  }

  async function handleJoin(e?: React.FormEvent) {
    if (e) e.preventDefault();
    await joinWithParams({
      targetCode: code,
      token: remoteToken,
      name: deviceName,
      brand: brandModel,
      targetKind: kind,
      aiEnabled: hasInstalledAI,
      targetAiName: aiName,
      silentWaitOn404: false,
    });
  }

  // Reconexión automática al abrir el dispositivo recordado
  useEffect(() => {
    if (!matchesRemembered || !remembered || joined) return;

    void joinWithParams({
      targetCode: remembered.code,
      token: remembered.remoteToken,
      name: remembered.deviceName,
      brand: remembered.brandModel,
      targetKind: remembered.kind,
      aiEnabled: remembered.hasInstalledAI,
      targetAiName: remembered.aiName,
      silentWaitOn404: true,
    });

    const retryTimer = setInterval(() => {
      void joinWithParams({
        targetCode: remembered.code,
        token: remembered.remoteToken,
        name: remembered.deviceName,
        brand: remembered.brandModel,
        targetKind: remembered.kind,
        aiEnabled: remembered.hasInstalledAI,
        targetAiName: remembered.aiName,
        silentWaitOn404: true,
      });
    }, 4000);

    return () => clearInterval(retryTimer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchesRemembered, joined]);

  function handleForgetLink() {
    localStorage.removeItem(REMOTE_SESSION_KEY);
    setRemoteToken(null);
    setJoined(false);
    setWaitingForHost(false);
    setApprovedByHost(false);
    setErrorMsg(null);
    setCode('');
  }

  useEffect(() => {
    if (!joined || !remoteToken) return;
    let active = true;
    let inFlight = false;

    const syncOnce = async () => {
      if (!active || inFlight) return;
      inFlight = true;
      try {
        const res = await fetch('/api/bridge/remote-sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code, remoteToken, state: stateRef.current }),
        });
        if (!active) return;
        if (res.status === 404) {
          setJoined(false);
          setApprovedByHost(false);
          setWaitingForHost(true);
          return;
        }
        if (res.status === 403) {
          localStorage.removeItem(REMOTE_SESSION_KEY);
          setJoined(false);
          setRemoteToken(null);
          setApprovedByHost(false);
          setErrorMsg(dict.remote.revokedError);
          return;
        }
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (!data || !active) return;
        setApprovedByHost(Boolean(data.approvedByHost));

        if (Array.isArray(data.pendingCommands) && data.pendingCommands.length > 0) {
          const ackIds = data.pendingCommands.map((c: { id: string }) => c.id);
          setIncomingCommands((prev) => [...data.pendingCommands.reverse(), ...prev].slice(0, 20));
          if (data.state) {
            stateRef.current = data.state;
            setState(data.state);
          }
          await fetch('/api/bridge/remote-sync', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ code, remoteToken, ackCommandIds: ackIds }),
          });
        }

        if (Array.isArray(data.dialogueFeed)) {
          setDialogueFeed(data.dialogueFeed);
        }
        if (typeof data.hasInstalledAI === 'boolean') {
          setHasInstalledAI(data.hasInstalledAI);
        }
        if (typeof data.aiName === 'string' && data.aiName) {
          setAiName(data.aiName);
        }
      } catch {
        // Reintento automático en el siguiente ciclo
      } finally {
        inFlight = false;
      }
    };

    const interval = setInterval(() => {
      void syncOnce();
    }, 2000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [joined, code, remoteToken]);

  return (
    <div className="min-h-screen text-slate-100 flex flex-col">
      <header className="bg-[#0c0f16]/90 backdrop-blur-md border-b border-white/[0.08] px-6 py-3.5 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <span className="font-display text-lg font-bold tracking-tight text-white">DialogIA</span>
          <span className="text-xs text-slate-400">{dict.remote.subtitle}</span>
        </div>
        <div className="flex items-center gap-2.5">
          <LanguageSelector compact />
          <button
            type="button"
            onClick={onExitRemoteMode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] rounded-lg transition-colors duration-150 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{dict.remote.backToHost}</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-6 space-y-6">
        {!joined ? (
          <form onSubmit={handleJoin} className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 space-y-5 shadow-xl shadow-black/25">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-blue-950/50 text-blue-400 border border-blue-800/70">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-semibold text-white">{dict.remote.title}</h1>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                  {dict.remote.intro}
                </p>
              </div>
            </div>

            {waitingForHost && (
              <div className="text-xs text-blue-200 bg-blue-950/40 border border-blue-800/70 rounded-lg px-3 py-2.5 flex items-center justify-between gap-2">
                <span>
                  {fmt(dict.remote.waitingNotice, { code })}
                </span>
                <button
                  type="button"
                  onClick={handleForgetLink}
                  className="underline text-blue-300 hover:text-white shrink-0 cursor-pointer"
                >
                  {dict.remote.changeCode}
                </button>
              </div>
            )}

            {errorMsg && (
              <p className="text-xs text-rose-200 bg-rose-950/50 border border-rose-800/70 rounded-lg px-3 py-2">
                {errorMsg}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">{dict.remote.codeLabel}</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder={dict.remote.codePlaceholder}
                  required
                  className="w-full px-3 py-2 text-sm font-mono uppercase bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">{dict.remote.nameLabel}</label>
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder={dict.remote.namePlaceholder}
                  className="w-full px-3 py-2 text-sm bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                {dict.remote.brandLabel}
              </label>
              <input
                type="text"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                placeholder={dict.remote.brandPlaceholder}
                className="w-full px-3 py-2 text-sm bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {['Samsung Galaxy', 'Xiaomi', 'Motorola', 'iPhone', 'LG Smart TV', 'Samsung TV', 'JBL / Sony Audio', 'Tablet / PC'].map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => {
                      setBrandModel(brand);
                      if (!deviceName || deviceName === dict.common.myPhone || deviceName === dict.common.myTv) {
                        setDeviceName(brand);
                      }
                      if (brand.includes('TV')) setKind('tv');
                      else if (brand.includes('Audio')) setKind('audio');
                      else if (brand.includes('Tablet')) setKind('ble_real');
                      else setKind('phone');
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-white/[0.08] bg-[#090c11] text-slate-300 hover:bg-white/[0.06] cursor-pointer"
                  >
                    {brand}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                {dict.remote.brandHint}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <p className="text-xs font-medium text-slate-300 mb-1.5">{dict.remote.kindLabel}</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setKind('phone');
                      if (deviceName === dict.common.myTv || deviceName === 'Mi Smart TV') {
                        setDeviceName(dict.common.myPhone);
                      }
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      kind === 'phone'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.1]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>{dict.remote.kindPhone}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setKind('tv');
                      if (deviceName === dict.common.myPhone || deviceName === 'Mi Celular') {
                        setDeviceName(dict.common.myTv);
                      }
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      kind === 'tv'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.1]'
                    }`}
                  >
                    <Tv className="w-3.5 h-3.5" />
                    <span>{dict.remote.kindTv}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setKind('audio')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      kind === 'audio'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.1]'
                    }`}
                  >
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>{dict.pair.kindAudio}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setKind('ble_real')}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      kind === 'ble_real'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.1]'
                    }`}
                  >
                    <Laptop className="w-3.5 h-3.5" />
                    <span>{dict.pair.kindOther}</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasInstalledAI}
                    onChange={(e) => setHasInstalledAI(e.target.checked)}
                    className="rounded border-slate-700 bg-[#090c11] text-blue-600 focus:ring-blue-500"
                  />
                  <span>{dict.remote.hasAiCheck}</span>
                </label>
                {hasInstalledAI && (
                  <input
                    type="text"
                    value={aiName}
                    onChange={(e) => setAiName(e.target.value)}
                    placeholder={dict.remote.aiNamePlaceholder}
                    className="w-full px-3 py-1.5 text-xs bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-lg"
                  />
                )}
              </div>
            </div>

            <div className="bg-[#090c11] border border-white/[0.08] rounded-lg p-3 flex items-start gap-2.5 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                {fmt(dict.remote.privateRoomNote, { code: code || '---' })}
              </span>
            </div>

            <button
              type="submit"
              disabled={joining || !code.trim()}
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors duration-150 disabled:opacity-50 cursor-pointer"
            >
              {joining ? dict.remote.connecting : dict.remote.confirmConnect}
            </button>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 space-y-4 shadow-xl shadow-black/20">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-400 font-medium">
                    <Wifi className="w-3.5 h-3.5" />
                    <span>
                      {approvedByHost
                        ? fmt(dict.remote.linkedRoom, { code })
                        : fmt(dict.remote.waitingApproval, { code })}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-300">{brandModel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-300">
                      {hasInstalledAI ? aiName : dict.remote.noAiActive}
                    </span>
                  </div>
                  <h1 className="font-display text-xl font-semibold text-white mt-1">{deviceName}</h1>
                  {!approvedByHost && (
                    <p className="text-xs text-amber-300 mt-1">
                      {dict.remote.approvalWarn}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleForgetLink}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-rose-300 bg-[#090c11] border border-white/[0.08] rounded-lg cursor-pointer"
                  >
                    {dict.remote.forgetLink}
                  </button>
                  {!hasInstalledAI && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextName = `${dict.common.assistantPrefix} ${deviceName}`;
                        setHasInstalledAI(true);
                        setAiName(nextName);
                        void fetch('/api/bridge/remote-sync', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            code,
                            remoteToken,
                            hasInstalledAI: true,
                            aiName: nextName,
                          }),
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer"
                    >
                      <Bot className="w-3.5 h-3.5" />
                      <span>{dict.remote.activateDelegated}</span>
                    </button>
                  )}
                  <Laptop className="w-6 h-6 text-slate-400" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/[0.08]">
                <div className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">{dict.remote.powerLabel}</p>
                  <p className="text-sm font-semibold text-white mt-1 flex items-center gap-1.5">
                    <Power className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{state.power ? dict.remote.powerOn : dict.remote.powerStandby}</span>
                  </p>
                </div>
                <div className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">{dict.remote.volumeLabel}</p>
                  <p className="text-sm font-mono font-semibold text-white mt-1 flex items-center gap-1.5 tabular-nums">
                    <Volume2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>{state.mute ? dict.hardware.muteWord : `${state.volume ?? 0}%`}</span>
                  </p>
                </div>
                <div className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">{dict.remote.brightnessLabel}</p>
                  <p className="text-sm font-mono font-semibold text-white mt-1 tabular-nums">
                    {state.brightness ?? 0}%
                  </p>
                </div>
                <div className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">{dict.remote.modeSourceLabel}</p>
                  <p className="text-sm font-semibold text-white mt-1 truncate">
                    {(state.mode && dict.hardware.modes[state.mode as keyof typeof dict.hardware.modes]) ||
                      state.mode ||
                      state.source ||
                      dict.hardware.modes.Estándar}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-5 space-y-3 shadow-lg shadow-black/20">
                <h2 className="font-display text-sm font-semibold text-white">{dict.remote.ordersTitle}</h2>
                {incomingCommands.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {dict.remote.ordersEmpty}
                  </p>
                ) : (
                  <div className="space-y-2">
                    {incomingCommands.map((cmd) => (
                      <div key={cmd.id} className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3 text-xs">
                        <div className="flex items-center justify-between text-slate-400 mb-1">
                          <span>{cmd.origin}</span>
                          <span className="font-mono">{cmd.timestamp}</span>
                        </div>
                        <p className="font-mono text-blue-400">
                          {Object.entries(cmd.changes)
                            .map(([k, v]) => `${k}=${String(v)}`)
                            .join(' · ')}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-5 space-y-3 shadow-lg shadow-black/20">
                <h2 className="font-display text-sm font-semibold text-white">{dict.remote.dialogueTitle}</h2>
                {dialogueFeed.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    {dict.remote.dialogueEmpty}
                  </p>
                ) : (
                  <div className="space-y-2 max-h-72 overflow-y-auto">
                    {dialogueFeed.map((msg) => (
                      <div key={msg.id} className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3 text-xs">
                        <div className="flex items-center justify-between text-slate-400 mb-1">
                          <span className="font-semibold text-slate-200">{msg.speakerName}</span>
                          <span className="font-mono">{msg.timestamp}</span>
                        </div>
                        <p className="text-slate-300 leading-relaxed text-justify">{msg.message}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
