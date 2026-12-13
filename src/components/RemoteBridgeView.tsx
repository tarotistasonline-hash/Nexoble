import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bot, Globe, Laptop, Power, ShieldCheck, Smartphone, Tv, Volume2, Wifi } from 'lucide-react';
import { detectBrowserDeviceIdentity } from '../services/webBluetooth';
import { DeviceState } from '../types/bluetooth';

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
  kind: 'phone' | 'tv';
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
      kind: parsed.kind === 'tv' ? 'tv' : 'phone',
      hasInstalledAI: typeof parsed.hasInstalledAI === 'boolean' ? parsed.hasInstalledAI : true,
      aiName: parsed.aiName || 'Asistente Remoto IA',
      autoReconnect: parsed.autoReconnect !== false,
    };
  } catch {
    return null;
  }
}

export function RemoteBridgeView({ initialCode, onExitRemoteMode }: RemoteBridgeViewProps) {
  const initialUpper = initialCode.trim().toUpperCase();
  const [remembered] = useState<RememberedRemoteSession | null>(() => loadRememberedSession());
  const matchesRemembered = Boolean(remembered && (!initialUpper || remembered.code === initialUpper));

  const [code, setCode] = useState(initialUpper || remembered?.code || '');
  const [deviceName, setDeviceName] = useState(matchesRemembered && remembered ? remembered.deviceName : '');
  const [brandModel, setBrandModel] = useState(
    matchesRemembered && remembered ? remembered.brandModel : 'Detectando marca y modelo...'
  );
  const [kind, setKind] = useState<'phone' | 'tv'>(matchesRemembered && remembered ? remembered.kind : 'phone');
  const [hasInstalledAI, setHasInstalledAI] = useState(
    matchesRemembered && remembered ? remembered.hasInstalledAI : true
  );
  const [aiName, setAiName] = useState(
    matchesRemembered && remembered ? remembered.aiName : 'Asistente Remoto IA'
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
    targetKind: 'phone' | 'tv';
    aiEnabled: boolean;
    targetAiName: string;
    silentWaitOn404?: boolean;
  }) {
    const cleanCode = params.targetCode.trim().toUpperCase();
    if (!cleanCode) return;

    setJoining(true);
    setErrorMsg(null);
    try {
      const resolvedName = params.name.trim() || (params.targetKind === 'tv' ? 'Mi Smart TV' : 'Mi Celular');
      const resolvedBrand = params.brand.trim() || 'Dispositivo Web';
      const resolvedAiName = params.targetAiName.trim() || 'Asistente Remoto IA';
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
        throw new Error(data?.error || 'No se pudo conectar al puente por internet.');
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
          : 'No se pudo comunicar con el servidor de NexoBLE. Verifica tu conexión a Internet e inténtalo de nuevo.';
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
          setErrorMsg('El enlace guardado fue revocado desde el controlador principal.');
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
          <span className="font-display text-lg font-bold tracking-tight text-white">NexoBLE</span>
          <span className="text-xs text-slate-400">· Receptor privado por Internet</span>
        </div>
        <button
          type="button"
          onClick={onExitRemoteMode}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.08] rounded-lg transition-colors duration-150 cursor-pointer"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Volver al controlador</span>
        </button>
      </header>

      <main className="flex-1 max-w-3xl w-full mx-auto p-6 space-y-6">
        {!joined ? (
          <form onSubmit={handleJoin} className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 space-y-5 shadow-xl shadow-black/25">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-blue-950/50 text-blue-400 border border-blue-800/70">
                <Globe className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-display text-xl font-semibold text-white">Vincular este dispositivo por Internet</h1>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                  Usa esta vista en tu otro celular o en el navegador de tu Smart TV. Solo se conecta a tu código de sala
                  privado y muestra su marca y modelo para confirmar que es tu equipo.
                </p>
              </div>
            </div>

            {waitingForHost && (
              <div className="text-xs text-blue-200 bg-blue-950/40 border border-blue-800/70 rounded-lg px-3 py-2.5 flex items-center justify-between gap-2">
                <span>
                  Vínculo recordado (Sala <span className="font-mono font-semibold">{code}</span>). Esperando a que
                  NexoBLE esté abierto en tu controlador principal para reconectar automáticamente...
                </span>
                <button
                  type="button"
                  onClick={handleForgetLink}
                  className="underline text-blue-300 hover:text-white shrink-0 cursor-pointer"
                >
                  Cambiar código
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
                <label className="block text-xs font-medium text-slate-300 mb-1">Código privado de enlace</label>
                <input
                  type="text"
                  value={code}
                  onChange={(e) => setCode(e.target.value.toUpperCase())}
                  placeholder="Ej. NX4820"
                  required
                  className="w-full px-3 py-2 text-sm font-mono uppercase bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-300 mb-1">Nombre de este equipo</label>
                <input
                  type="text"
                  value={deviceName}
                  onChange={(e) => setDeviceName(e.target.value)}
                  placeholder="Ej. Galaxy S24 de Juan o TV Salón"
                  className="w-full px-3 py-2 text-sm bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300 mb-1">
                Marca y modelo detectados (verificación para no confundir equipos)
              </label>
              <input
                type="text"
                value={brandModel}
                onChange={(e) => setBrandModel(e.target.value)}
                placeholder="Ej. Samsung Galaxy, iPhone, Xiaomi, LG Smart TV..."
                className="w-full px-3 py-2 text-sm bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <div className="flex flex-wrap gap-1.5 mt-2">
                {['Samsung Galaxy', 'Xiaomi', 'Motorola', 'iPhone', 'LG Smart TV', 'Samsung TV'].map((brand) => (
                  <button
                    key={brand}
                    type="button"
                    onClick={() => {
                      setBrandModel(brand);
                      if (!deviceName || deviceName.startsWith('Mi ')) {
                        setDeviceName(brand);
                      }
                      if (brand.includes('TV')) setKind('tv');
                      else setKind('phone');
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-white/[0.08] bg-[#090c11] text-slate-300 hover:bg-white/[0.06] cursor-pointer"
                  >
                    {brand}
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                Si Android oculta el modelo por privacidad, toca tu marca o escríbelo para reconocerlo al instante en tu otro celular.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <div>
                <p className="text-xs font-medium text-slate-300 mb-1.5">Tipo de dispositivo</p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setKind('phone');
                      if (deviceName === 'Mi Smart TV') setDeviceName('Mi Celular');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      kind === 'phone'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.1]'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Celular</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setKind('tv');
                      if (deviceName === 'Mi Celular') setDeviceName('Mi Smart TV');
                    }}
                    className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border cursor-pointer ${
                      kind === 'tv'
                        ? 'bg-blue-600 text-white border-blue-500'
                        : 'bg-[#090c11] text-slate-300 border-white/[0.1]'
                    }`}
                  >
                    <Tv className="w-3.5 h-3.5" />
                    <span>Smart TV</span>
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
                  <span>Tiene inteligencia artificial instalada</span>
                </label>
                {hasInstalledAI && (
                  <input
                    type="text"
                    value={aiName}
                    onChange={(e) => setAiName(e.target.value)}
                    placeholder="Nombre de la IA local"
                    className="w-full px-3 py-1.5 text-xs bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-lg"
                  />
                )}
              </div>
            </div>

            <div className="bg-[#090c11] border border-white/[0.08] rounded-lg p-3 flex items-start gap-2.5 text-xs text-slate-400">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              <span>
                Conexión exclusiva con tu sala privada <span className="font-mono text-slate-200">{code || '---'}</span>.
                Ningún otro usuario o celular vecino puede recibir comandos sin este código.
              </span>
            </div>

            <button
              type="submit"
              disabled={joining || !code.trim()}
              className="w-full py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors duration-150 disabled:opacity-50 cursor-pointer"
            >
              {joining ? 'Conectando...' : 'Confirmar identidad y conectar ahora'}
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
                      {approvedByHost ? `Enlazado por Internet · Sala ${code}` : `En espera de aprobación · Sala ${code}`}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-300">{brandModel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-slate-300">
                      {hasInstalledAI ? aiName : 'Sin IA activa'}
                    </span>
                  </div>
                  <h1 className="font-display text-xl font-semibold text-white mt-1">{deviceName}</h1>
                  {!approvedByHost && (
                    <p className="text-xs text-amber-300 mt-1">
                      Confirma en tu controlador principal que este equipo es tuyo antes de recibir cambios.
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleForgetLink}
                    className="px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-rose-300 bg-[#090c11] border border-white/[0.08] rounded-lg cursor-pointer"
                  >
                    Olvidar vínculo
                  </button>
                  {!hasInstalledAI && (
                    <button
                      type="button"
                      onClick={() => {
                        const nextName = `Asistente ${deviceName}`;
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
                      <span>Activar IA delegada</span>
                    </button>
                  )}
                  <Laptop className="w-6 h-6 text-slate-400" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-white/[0.08]">
                <div className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Energía</p>
                  <p className="text-sm font-semibold text-white mt-1 flex items-center gap-1.5">
                    <Power className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{state.power ? 'Encendido' : 'En espera'}</span>
                  </p>
                </div>
                <div className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Volumen</p>
                  <p className="text-sm font-mono font-semibold text-white mt-1 flex items-center gap-1.5 tabular-nums">
                    <Volume2 className="w-3.5 h-3.5 text-blue-400" />
                    <span>{state.mute ? 'Silencio' : `${state.volume ?? 0}%`}</span>
                  </p>
                </div>
                <div className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Brillo</p>
                  <p className="text-sm font-mono font-semibold text-white mt-1 tabular-nums">
                    {state.brightness ?? 0}%
                  </p>
                </div>
                <div className="bg-[#090c11] border border-white/[0.07] rounded-lg p-3">
                  <p className="text-[11px] text-slate-400">Modo / Fuente</p>
                  <p className="text-sm font-semibold text-white mt-1 truncate">
                    {state.mode || state.source || 'Estándar'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-5 space-y-3 shadow-lg shadow-black/20">
                <h2 className="font-display text-sm font-semibold text-white">Órdenes recibidas desde Nexo IA</h2>
                {incomingCommands.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Esperando instrucciones del dispositivo principal...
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
                <h2 className="font-display text-sm font-semibold text-white">Canal de diálogo IA ↔ IA</h2>
                {dialogueFeed.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    Cuando inicies un diálogo IA↔IA en el controlador principal, verás el intercambio aquí en vivo.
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
