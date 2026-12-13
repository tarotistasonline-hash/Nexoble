import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bluetooth,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Info,
  Search,
  Share2,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  BleScanOptions,
  isWebBluetoothSupported,
  isWebSerialSupported,
} from '../services/webBluetooth';
import { BluetoothDeviceModel } from '../types/bluetooth';

interface BluetoothPairModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanPhysicalBLE: (options: BleScanOptions) => Promise<void>;
  onConnectClassicSerial: (options: {
    customName?: string;
    targetKind?: 'tv' | 'phone' | 'audio' | 'light' | 'ble_real';
    hasInstalledAI?: boolean;
    baudRate?: number;
  }) => Promise<void>;
  onAddVirtualDevice: (device: BluetoothDeviceModel, hostToken?: string) => void;
  onOpenSelfAsRemote: (code: string) => void;
}

const COMMON_PREFIXES = ['Samsung', 'LG', 'BRAVIA', 'TCL', 'Hisense', 'Galaxy', 'Pixel', 'Xiaomi', 'Motorola'];

export function BluetoothPairModal({
  isOpen,
  onClose,
  onScanPhysicalBLE,
  onConnectClassicSerial,
  onAddVirtualDevice,
  onOpenSelfAsRemote,
}: BluetoothPairModalProps) {
  const [modalTab, setModalTab] = useState<'bluetooth' | 'internet'>('bluetooth');
  const [btSubMode, setBtSubMode] = useState<'ble' | 'classic_spp'>('ble');

  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nameFilter, setNameFilter] = useState('');
  const [allowUnfilteredScan, setAllowUnfilteredScan] = useState(false);
  const [scanKind, setScanKind] = useState<'tv' | 'phone' | 'ble_real'>('tv');
  const [scanHasAI, setScanHasAI] = useState(false);
  const [sppDeviceName, setSppDeviceName] = useState('');
  const [sppBaudRate, setSppBaudRate] = useState(9600);

  // Estado para puente por Internet
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [remoteConnectedInfo, setRemoteConnectedInfo] = useState<{
    deviceName: string;
    brandModel: string;
    kind: 'tv' | 'phone';
    hasInstalledAI: boolean;
    aiName: string;
    pairedRemoteHash?: string;
    state: Record<string, unknown>;
  } | null>(null);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [rememberedRemote, setRememberedRemote] = useState<{ code: string; deviceName: string } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    try {
      const raw = localStorage.getItem('nexoble_remote_session_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { code?: string; deviceName?: string; remoteToken?: string };
        if (parsed?.code && parsed?.remoteToken) {
          setRememberedRemote({
            code: parsed.code,
            deviceName: parsed.deviceName || 'Este equipo',
          });
          return;
        }
      }
    } catch {
      // Ignorar storage inválido
    }
    setRememberedRemote(null);
  }, [isOpen]);

  const shareUrl =
    typeof window !== 'undefined' && roomCode
      ? `${window.location.origin}${window.location.pathname}?remote=${roomCode}`
      : '';

  useEffect(() => {
    if (!shareUrl) {
      setQrDataUrl(null);
      return;
    }
    let active = true;
    void QRCode.toDataURL(shareUrl, { width: 200, margin: 1 })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl(null);
      });
    return () => {
      active = false;
    };
  }, [shareUrl]);

  useEffect(() => {
    if (!isOpen || modalTab !== 'internet' || !roomCode || !hostToken) return;
    let active = true;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/bridge/room/${roomCode}`, {
          headers: { 'x-bridge-host-token': hostToken },
        });
        if (!res.ok || !active) return;
        const data = await res.json();
        if (data.remoteJoined) {
          setRemoteConnectedInfo({
            deviceName: data.deviceName,
            brandModel: data.brandModel || 'Dispositivo Web',
            kind: data.kind,
            hasInstalledAI: data.hasInstalledAI,
            aiName: data.aiName,
            pairedRemoteHash: data.pairedRemoteHash || undefined,
            state: data.state,
          });
        }
      } catch {
        // Seguir esperando
      }
    }, 2000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [isOpen, modalTab, roomCode, hostToken]);

  if (!isOpen) return null;

  const webBleAvailable = isWebBluetoothSupported();
  const webSerialAvailable = isWebSerialSupported();
  const canStartBleScan = Boolean(nameFilter.trim() || allowUnfilteredScan);

  async function handlePhysicalScan() {
    if (!canStartBleScan) return;
    setErrorMsg(null);
    setIsScanning(true);
    try {
      await onScanPhysicalBLE({
        namePrefix: nameFilter.trim() || undefined,
        targetKind: scanKind,
        hasInstalledAI: scanHasAI,
      });
      onClose();
    } catch (err) {
      const errObj = err instanceof Error ? err : new Error(String(err));
      if (errObj.name === 'NotFoundError' || errObj.message.toLowerCase().includes('cancel')) {
        setErrorMsg(null);
        return;
      }
      const msg = errObj.message || 'No se pudo completar el emparejamiento Bluetooth.';
      setErrorMsg(msg);
    } finally {
      setIsScanning(false);
    }
  }

  async function handleClassicSerialConnect() {
    setErrorMsg(null);
    setIsScanning(true);
    try {
      await onConnectClassicSerial({
        customName: sppDeviceName.trim() || undefined,
        targetKind: scanKind,
        hasInstalledAI: scanHasAI,
        baudRate: sppBaudRate,
      });
      onClose();
    } catch (err) {
      const errObj = err instanceof Error ? err : new Error(String(err));
      if (errObj.name === 'NotFoundError' || errObj.message.toLowerCase().includes('cancel')) {
        setErrorMsg(null);
        return;
      }
      const msg = errObj.message || 'No se pudo abrir el puerto Bluetooth clásico (SPP).';
      setErrorMsg(msg);
    } finally {
      setIsScanning(false);
    }
  }

  async function handleCreateInternetRoom() {
    setCreatingRoom(true);
    setErrorMsg(null);
    setRemoteConnectedInfo(null);
    try {
      const res = await fetch('/api/bridge/create', { method: 'POST' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) throw new Error(data?.error || 'No se pudo generar el código de enlace.');
      setRoomCode(data.code);
      setHostToken(data.hostToken);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      setErrorMsg(
        rawMsg && !rawMsg.toLowerCase().includes('failed to fetch')
          ? rawMsg
          : 'No se pudo contactar al servidor para crear la sala privada. Verifica tu Internet e inténtalo de nuevo.'
      );
    } finally {
      setCreatingRoom(false);
    }
  }

  async function handleAttachInternetDevice() {
    if (!roomCode || !hostToken || !remoteConnectedInfo) return;
    setErrorMsg(null);
    try {
      const res = await fetch('/api/bridge/approve', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-bridge-host-token': hostToken,
        },
        body: JSON.stringify({ code: roomCode }),
      });
      if (!res.ok) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || 'No se pudo aprobar la conexión privada.');
      }

      const model: BluetoothDeviceModel = {
        id: `net-${roomCode}`,
        name: remoteConnectedInfo.deviceName,
        brandModel: remoteConnectedInfo.brandModel,
        isDemo: false,
        kind: remoteConnectedInfo.kind,
        address: `SALA-${roomCode}`,
        rssi: -30,
        connected: true,
        isPhysicalBLE: false,
        transport: 'internet',
        bridgeCode: roomCode,
        bridgeHostToken: hostToken,
        bridgePairedRemoteHash: remoteConnectedInfo.pairedRemoteHash,
        autoReconnect: true,
        hasInstalledAI: remoteConnectedInfo.hasInstalledAI,
        aiProfile: remoteConnectedInfo.hasInstalledAI
          ? {
              name: remoteConnectedInfo.aiName,
              engine: 'Puente Internet en tiempo real',
              capabilities: [
                'Recepción de órdenes remotas por Internet',
                'Diálogo directo entre inteligencias artificiales',
                'Sincronización de estado en vivo',
              ],
              persona: `Inteligencia residente en ${remoteConnectedInfo.deviceName} (${remoteConnectedInfo.brandModel}) conectada vía Internet.`,
            }
          : undefined,
        gattServices: [`Internet Bridge (${roomCode})`, 'Sincronización HTTP privada'],
        state: {
          power: Boolean(remoteConnectedInfo.state?.power ?? true),
          volume: Number(remoteConnectedInfo.state?.volume ?? 50),
          mute: Boolean(remoteConnectedInfo.state?.mute ?? false),
          brightness: Number(remoteConnectedInfo.state?.brightness ?? 70),
          mode: String(remoteConnectedInfo.state?.mode ?? 'Estándar'),
          ...(remoteConnectedInfo.kind === 'tv' ? { source: 'HDMI 1', sleepTimer: 0 } : {}),
          ...(remoteConnectedInfo.kind === 'phone'
            ? { doNotDisturb: false, batterySaver: false, batteryLevel: 85 }
            : {}),
        },
        lastSyncAt: new Date().toLocaleTimeString('es-ES', { hour12: false }),
      };
      onAddVirtualDevice(model, hostToken);
      setRoomCode(null);
      setHostToken(null);
      setRemoteConnectedInfo(null);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Error al confirmar el dispositivo.');
    }
  }

  async function handleRejectInternetDevice() {
    if (!roomCode || !hostToken) return;
    try {
      await fetch('/api/bridge/close', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-bridge-host-token': hostToken,
        },
        body: JSON.stringify({ code: roomCode }),
      });
    } catch {
      // Ignorar error de red al cerrar
    }
    setRoomCode(null);
    setHostToken(null);
    setRemoteConnectedInfo(null);
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-[#0e1219] border border-white/[0.1] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl text-slate-100">
        <div className="sticky top-0 bg-[#0e1219]/95 backdrop-blur-md px-6 py-4 border-b border-white/[0.08] flex items-center justify-between z-10">
          <h2 className="font-display text-lg font-semibold text-white">Vincular tu propio dispositivo</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar ventana"
            className="p-1.5 text-slate-400 hover:text-slate-100 rounded-md cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="px-6 pt-4">
          <div className="grid grid-cols-2 gap-1 p-1 bg-[#090c11] border border-white/[0.08] rounded-lg">
            <button
              type="button"
              onClick={() => {
                setModalTab('bluetooth');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                modalTab === 'bluetooth' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Bluetooth className="w-3.5 h-3.5" />
              <span>Bluetooth</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setModalTab('internet');
                setErrorMsg(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                modalTab === 'internet' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Vía Internet (Código privado)</span>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {modalTab === 'bluetooth' && (
            <div className="bg-[#090c11] border border-white/[0.08] rounded-lg p-5 space-y-4">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/[0.07]">
                <div className="flex items-center gap-1 p-1 bg-[#0e1219] border border-white/[0.08] rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setBtSubMode('ble');
                      setErrorMsg(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                      btSubMode === 'ble' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    Bluetooth BLE (GATT)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setBtSubMode('classic_spp');
                      setErrorMsg(null);
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer ${
                      btSubMode === 'classic_spp' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    Bluetooth Clásico (Puerto SPP)
                  </button>
                </div>
                <Bluetooth className="w-5 h-5 text-blue-400 shrink-0" />
              </div>

              {btSubMode === 'ble' ? (
                <>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-white">
                      Filtrar exactamente tu TV o celular antes de buscar (Bluetooth BLE)
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                      Escribe la marca o el nombre exacto de tu equipo (por ejemplo <span className="text-slate-200">Samsung</span> o <span className="text-slate-200">LG</span>) para no ver equipos de vecinos. Si conectas dos celulares Android y el segundo no aparece en BLE, usa la pestaña <span className="text-slate-200">Vía Internet (Código privado)</span>.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="ble-name-filter" className="block text-xs font-medium text-slate-300">
                      Nombre o marca de tu dispositivo
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="ble-name-filter"
                        type="text"
                        value={nameFilter}
                        onChange={(e) => setNameFilter(e.target.value)}
                        placeholder="Ej. Samsung, LG, BRAVIA, Galaxy, Pixel, Redmi..."
                        className="w-full pl-9 pr-3 py-2 text-sm bg-[#0e1219] text-slate-100 border border-white/[0.1] rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {COMMON_PREFIXES.map((prefix) => (
                        <button
                          key={prefix}
                          type="button"
                          onClick={() => setNameFilter(nameFilter === prefix ? '' : prefix)}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors duration-150 cursor-pointer ${
                            nameFilter === prefix
                              ? 'bg-blue-600 text-white border-blue-500'
                              : 'bg-[#0e1219] text-slate-400 border-white/[0.08] hover:text-slate-200'
                          }`}
                        >
                          {prefix}
                        </button>
                      ))}
                    </div>

                    {!nameFilter.trim() && (
                      <label className="inline-flex items-start gap-2 text-xs text-slate-400 pt-1 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowUnfilteredScan}
                          onChange={(e) => setAllowUnfilteredScan(e.target.checked)}
                          className="mt-0.5 rounded border-slate-700 bg-[#0e1219] text-blue-600 focus:ring-blue-500"
                        />
                        <span>
                          Buscar sin filtro de marca (veré la lista del navegador y elegiré únicamente mi equipo propio)
                        </span>
                      </label>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-white">
                      Alternativa por Bluetooth Clásico (Puerto Serial SPP / COM)
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                      Si ya emparejaste tu celular o equipo en los <span className="text-slate-200">Ajustes de Bluetooth</span>{' '}
                      de tu sistema (Windows/Mac/Linux) y expone un puerto serie Bluetooth (SPP / RFCOMM), Chrome/Edge
                      puede conectarse directamente al puerto COM que tú elijas.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="spp-device-name" className="block text-xs font-medium text-slate-300 mb-1">
                        Nombre para identificarlo
                      </label>
                      <input
                        id="spp-device-name"
                        type="text"
                        value={sppDeviceName}
                        onChange={(e) => setSppDeviceName(e.target.value)}
                        placeholder="Ej. Mi Celular Galaxy SPP"
                        className="w-full px-3 py-2 text-sm bg-[#0e1219] text-slate-100 border border-white/[0.1] rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="spp-baud" className="block text-xs font-medium text-slate-300 mb-1">
                        Velocidad serial (Baud rate)
                      </label>
                      <select
                        id="spp-baud"
                        value={sppBaudRate}
                        onChange={(e) => setSppBaudRate(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm bg-[#0e1219] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value={9600}>9600 bps (Estándar SPP)</option>
                        <option value={115200}>115200 bps (Alta velocidad)</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-xs font-medium text-slate-300 mb-1.5">Tipo de equipo</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setScanKind('tv')}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        scanKind === 'tv'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#0e1219] text-slate-300 border-white/[0.1]'
                      }`}
                    >
                      Smart TV
                    </button>
                    <button
                      type="button"
                      onClick={() => setScanKind('phone')}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        scanKind === 'phone'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#0e1219] text-slate-300 border-white/[0.1]'
                      }`}
                    >
                      Celular
                    </button>
                    <button
                      type="button"
                      onClick={() => setScanKind('ble_real')}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                        scanKind === 'ble_real'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#0e1219] text-slate-300 border-white/[0.1]'
                      }`}
                    >
                      Otro
                    </button>
                  </div>
                </div>

                <div className="flex items-end pb-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={scanHasAI}
                      onChange={(e) => setScanHasAI(e.target.checked)}
                      className="rounded border-slate-700 bg-[#0e1219] text-blue-600 focus:ring-blue-500"
                    />
                    <span>Este equipo tiene IA propia instalada</span>
                  </label>
                </div>
              </div>

              <div className="bg-[#0e1219] border border-white/[0.08] rounded-lg p-3.5 space-y-2.5 text-xs text-slate-300">
                <div className="flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <p className="text-slate-400 leading-relaxed text-justify">
                    La conexión <span className="text-slate-200">Bluetooth BLE</span> funciona sin Internet con televisores,
                    accesorios BLE o con otro celular Android usando un servidor GATT en el otro teléfono:
                  </p>
                </div>
                <div className="pl-6 space-y-2">
                  <p className="text-[11px] text-slate-400 leading-relaxed text-justify">
                    En el otro celular: abre <span className="text-slate-200 font-medium">nRF Connect</span> → activa{' '}
                    <span className="text-slate-200">Configure GATT Server</span> y <span className="text-slate-200">Advertiser</span>{' '}
                    → luego búscalo aquí por Bluetooth BLE sin usar datos ni Wi-Fi.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="https://play.google.com/store/apps/details?id=no.nordicsemi.android.mcp"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-200 bg-emerald-950/50 hover:bg-emerald-950/80 border border-emerald-800/70 rounded-md transition-colors duration-150"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Descargar nRF Connect (Google Play)</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setModalTab('internet')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-300 hover:text-blue-200 bg-[#090c11] border border-white/[0.08] rounded-md cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>O conectar Vía Internet</span>
                    </button>
                  </div>
                </div>
              </div>

              {btSubMode === 'ble' && !webBleAvailable && (
                <p className="text-xs text-amber-200 bg-amber-950/50 border border-amber-800/70 rounded-md px-3 py-2">
                  Tu navegador o ventana actual restringe <span className="font-mono">navigator.bluetooth</span>. Usa
                  Chrome/Edge en pestaña directa, Puerto SPP o la conexión vía Internet.
                </p>
              )}

              {btSubMode === 'classic_spp' && !webSerialAvailable && (
                <p className="text-xs text-amber-200 bg-amber-950/50 border border-amber-800/70 rounded-md px-3 py-2">
                  Tu navegador actual no expone <span className="font-mono">navigator.serial</span> (disponible en Chrome
                  y Edge de escritorio en pestaña directa).
                </p>
              )}

              {errorMsg && (
                <div className="text-xs text-amber-100 bg-amber-950/50 border border-amber-800/70 rounded-md px-3 py-2.5 space-y-2.5">
                  <p>{errorMsg}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <a
                      href="https://play.google.com/store/apps/details?id=no.nordicsemi.android.mcp"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-100 bg-emerald-800 hover:bg-emerald-700 rounded-md transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir nRF Connect en Play Store</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setModalTab('internet');
                        if (!roomCode && !creatingRoom) {
                          void handleCreateInternetRoom();
                        }
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Conectar Vía Internet ahora</span>
                    </button>
                  </div>
                </div>
              )}

              {btSubMode === 'ble' ? (
                <button
                  type="button"
                  onClick={handlePhysicalScan}
                  disabled={isScanning || !webBleAvailable || !canStartBleScan}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors duration-150 cursor-pointer"
                >
                  <Bluetooth className="w-4 h-4" />
                  <span>
                    {isScanning
                      ? 'Abriendo selector Bluetooth...'
                      : nameFilter.trim()
                        ? `Buscar "${nameFilter.trim()}" por Bluetooth BLE`
                        : 'Abrir selector Bluetooth BLE'}
                  </span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleClassicSerialConnect}
                  disabled={isScanning || !webSerialAvailable}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors duration-150 cursor-pointer"
                >
                  <Bluetooth className="w-4 h-4" />
                  <span>
                    {isScanning ? 'Abriendo puertos Bluetooth SPP...' : 'Seleccionar puerto Bluetooth Clásico (SPP/COM)'}
                  </span>
                </button>
              )}
            </div>
          )}

          {modalTab === 'internet' && (
            <div className="space-y-4">
              <div className="bg-[#090c11] border border-white/[0.08] rounded-lg p-5 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <h3 className="font-display text-sm font-semibold text-white">
                      Conectar tu propio celular o Smart TV vía Internet
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                      Genera un código QR o de enlace privado por única vez. Al confirmarlo, ambos equipos quedan guardados en
                      memoria para reconectarse solos la próxima vez sin pedir nuevo código.
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                </div>

                {errorMsg && (
                  <p className="text-xs text-rose-200 bg-rose-950/50 border border-rose-800/70 rounded-md px-3 py-2">
                    {errorMsg}
                  </p>
                )}

                {!roomCode ? (
                  <button
                    type="button"
                    onClick={handleCreateInternetRoom}
                    disabled={creatingRoom}
                    className="w-full py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors duration-150 cursor-pointer"
                  >
                    {creatingRoom ? 'Generando código privado...' : 'Generar código privado de enlace'}
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-[#0e1219] border border-white/[0.08] rounded-lg p-4 space-y-3">
                      <p className="text-xs text-slate-300 font-medium">
                        1. Apunta la cámara de tu otro celular al código QR o abre este enlace en su navegador:
                      </p>

                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        {qrDataUrl && (
                          <div className="bg-white p-2 rounded-lg shrink-0">
                            <img
                              src={qrDataUrl}
                              alt={`Código QR para enlazar sala ${roomCode}`}
                              className="w-32 h-32 block"
                            />
                          </div>
                        )}

                        <div className="flex-1 min-w-0 w-full space-y-2.5">
                          <div className="bg-[#090c11] border border-white/[0.08] rounded-md px-3 py-2">
                            <p className="text-[11px] font-mono text-blue-400 break-all leading-relaxed">{shareUrl}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(shareUrl);
                                setCopied(true);
                                setTimeout(() => setCopied(false), 2000);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-100 bg-white/[0.07] hover:bg-white/[0.12] rounded-md cursor-pointer"
                            >
                              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                              <span>{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
                            </button>

                            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator
                                    .share({
                                      title: 'Enlazar dispositivo en NexoBLE',
                                      text: `Abre este enlace en tu otro celular o TV (código ${roomCode}):`,
                                      url: shareUrl,
                                    })
                                    .catch(() => undefined);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>Compartir</span>
                              </button>
                            )}
                          </div>

                          <p className="text-xs text-slate-400">
                            Código privado de sala:{' '}
                            <span className="font-mono font-bold text-white tracking-wider">{roomCode}</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {remoteConnectedInfo ? (
                      <div className="bg-emerald-950/35 border border-emerald-800/70 rounded-lg p-4 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-emerald-300">
                            Equipo conectado a tu sala {roomCode}: {remoteConnectedInfo.deviceName}
                          </p>
                          <p className="text-xs text-slate-300 mt-1">
                            Marca / modelo: <span className="font-medium text-white">{remoteConnectedInfo.brandModel}</span> ·{' '}
                            {remoteConnectedInfo.hasInstalledAI ? `Con ${remoteConnectedInfo.aiName}` : 'Sin IA propia'}
                          </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => void handleAttachInternetDevice()}
                            className="w-full py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
                          >
                            Confirmar que es mío y agregar
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRejectInternetDevice()}
                            className="w-full py-2 text-xs font-medium text-rose-200 bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800 rounded-lg cursor-pointer"
                          >
                            No es mío · Rechazar y cerrar
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        Esperando que abras el enlace desde tu propio celular o Smart TV en la sala {roomCode}...
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-[#090c11] border border-white/[0.08] rounded-lg p-4 space-y-3">
                <p className="text-xs font-medium text-slate-300">
                  ¿Estás abriendo la app desde el dispositivo que quieres controlar?
                </p>
                {rememberedRemote && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenSelfAsRemote(rememberedRemote.code);
                    }}
                    className="w-full py-2 px-3 text-xs font-medium text-emerald-200 bg-emerald-950/50 hover:bg-emerald-950/80 border border-emerald-800/70 rounded-lg transition-colors duration-150 cursor-pointer"
                  >
                    Reconectar automático como {rememberedRemote.deviceName} (Sala {rememberedRemote.code})
                  </button>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder="Pega el código de 8 letras de tu otro equipo"
                    className="flex-1 px-3 py-2 text-xs font-mono uppercase bg-[#0e1219] text-slate-100 border border-white/[0.1] rounded-lg"
                  />
                  <button
                    type="button"
                    disabled={!joinCodeInput.trim()}
                    onClick={() => {
                      const clean = joinCodeInput.trim().toUpperCase();
                      if (!clean) return;
                      onClose();
                      onOpenSelfAsRemote(clean);
                    }}
                    className="px-3.5 py-2 text-xs font-medium text-slate-100 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] rounded-lg whitespace-nowrap disabled:opacity-50 cursor-pointer"
                  >
                    Modo receptor
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>NexoBLE nunca modifica ni se conecta a dispositivos que tú no hayas autorizado expresamente.</span>
          </div>
        </div>
      </div>
    </div>
  );
}
