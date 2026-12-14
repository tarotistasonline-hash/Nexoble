import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import {
  Bluetooth,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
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
import { useI18n } from '../i18n/I18nContext';
import { NrfConnectGuide } from './NrfConnectGuide';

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

const COMMON_PREFIXES = ['Samsung', 'LG', 'Sony', 'JBL', 'Bose', 'Sonos', 'BRAVIA', 'Galaxy', 'Pixel', 'Xiaomi', 'Motorola'];

export function BluetoothPairModal({
  isOpen,
  onClose,
  onScanPhysicalBLE,
  onConnectClassicSerial,
  onAddVirtualDevice,
  onOpenSelfAsRemote,
}: BluetoothPairModalProps) {
  const { dict, locale, fmt } = useI18n();
  const [modalTab, setModalTab] = useState<'bluetooth' | 'internet'>('bluetooth');
  const [btSubMode, setBtSubMode] = useState<'ble' | 'classic_spp'>('ble');

  const [isScanning, setIsScanning] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [nameFilter, setNameFilter] = useState('');
  const [allowUnfilteredScan, setAllowUnfilteredScan] = useState(false);
  const [scanKind, setScanKind] = useState<'tv' | 'phone' | 'audio' | 'ble_real'>('tv');
  const [scanHasAI, setScanHasAI] = useState(false);
  const [sppDeviceName, setSppDeviceName] = useState('');
  const [sppBaudRate, setSppBaudRate] = useState(9600);
  const [showNrfGuide, setShowNrfGuide] = useState(false);

  // Estado para puente por Internet
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [hostToken, setHostToken] = useState<string | null>(null);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [copied, setCopied] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [remoteConnectedInfo, setRemoteConnectedInfo] = useState<{
    deviceName: string;
    brandModel: string;
    kind: 'tv' | 'phone' | 'audio' | 'ble_real';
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
            deviceName: parsed.deviceName || dict.common.thisDevice,
          });
          return;
        }
      }
    } catch {
      // Ignorar storage inválido
    }
    setRememberedRemote(null);
  }, [isOpen, dict.common.thisDevice]);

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
            brandModel: data.brandModel || dict.common.webDevice,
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
      const msg = errObj.message || dict.pair.errBleFailed;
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
      const msg = errObj.message || dict.pair.errSppFailed;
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
      if (!res.ok || !data) throw new Error(data?.error || dict.pair.errRoomCreate);
      setRoomCode(data.code);
      setHostToken(data.hostToken);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      setErrorMsg(
        rawMsg && !rawMsg.toLowerCase().includes('failed to fetch')
          ? rawMsg
          : dict.pair.errRoomNetwork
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
        throw new Error(errData.error || dict.pair.errApprove);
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
              engine: dict.pair.netEngine,
              capabilities: [
                dict.pair.netCap1,
                dict.pair.netCap2,
                dict.pair.netCap3,
              ],
              persona: fmt(dict.pair.netPersona, {
                name: remoteConnectedInfo.deviceName,
                brand: remoteConnectedInfo.brandModel,
              }),
            }
          : undefined,
        gattServices: [`Internet Bridge (${roomCode})`, dict.pair.netServiceSync],
        state: {
          power: Boolean(remoteConnectedInfo.state?.power ?? true),
          volume: Number(remoteConnectedInfo.state?.volume ?? 50),
          mute: Boolean(remoteConnectedInfo.state?.mute ?? false),
          brightness: Number(remoteConnectedInfo.state?.brightness ?? 70),
          mode: String(remoteConnectedInfo.state?.mode ?? (remoteConnectedInfo.kind === 'audio' ? 'Vocal' : 'Estándar')),
          ...(remoteConnectedInfo.kind === 'tv' ? { source: 'HDMI 1', sleepTimer: 0 } : {}),
          ...(remoteConnectedInfo.kind === 'phone'
            ? { doNotDisturb: false, batterySaver: false, batteryLevel: 85 }
            : {}),
          ...(remoteConnectedInfo.kind === 'audio'
            ? { spatialAudio: true, playback: 'playing' as const }
            : {}),
        },
        lastSyncAt: new Date().toLocaleTimeString(locale, { hour12: false }),
      };
      onAddVirtualDevice(model, hostToken);
      setRoomCode(null);
      setHostToken(null);
      setRemoteConnectedInfo(null);
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : dict.pair.errConfirm);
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
          <h2 className="font-display text-lg font-semibold text-white">{dict.pair.title}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.pair.closeAria}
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
              <span>{dict.pair.tabBt}</span>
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
              <span>{dict.pair.tabNet}</span>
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
                    {dict.pair.subBle}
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
                    {dict.pair.subSpp}
                  </button>
                </div>
                <Bluetooth className="w-5 h-5 text-blue-400 shrink-0" />
              </div>

              {btSubMode === 'ble' ? (
                <>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-white">
                      {dict.pair.bleFilterTitle}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                      {dict.pair.bleFilterBody}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label htmlFor="ble-name-filter" className="block text-xs font-medium text-slate-300">
                      {dict.pair.bleNameLabel}
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="ble-name-filter"
                        type="text"
                        value={nameFilter}
                        onChange={(e) => setNameFilter(e.target.value)}
                        placeholder={dict.pair.bleNamePlaceholder}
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
                          {dict.pair.unfilteredCheck}
                        </span>
                      </label>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <h3 className="font-display text-sm font-semibold text-white">
                      {dict.pair.sppTitle}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                      {dict.pair.sppBody}
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="spp-device-name" className="block text-xs font-medium text-slate-300 mb-1">
                        {dict.pair.sppNameLabel}
                      </label>
                      <input
                        id="spp-device-name"
                        type="text"
                        value={sppDeviceName}
                        onChange={(e) => setSppDeviceName(e.target.value)}
                        placeholder={dict.pair.sppNamePlaceholder}
                        className="w-full px-3 py-2 text-sm bg-[#0e1219] text-slate-100 border border-white/[0.1] rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <div>
                      <label htmlFor="spp-baud" className="block text-xs font-medium text-slate-300 mb-1">
                        {dict.pair.sppBaudLabel}
                      </label>
                      <select
                        id="spp-baud"
                        value={sppBaudRate}
                        onChange={(e) => setSppBaudRate(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm bg-[#0e1219] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                      >
                        <option value={9600}>{dict.pair.sppBaud9600}</option>
                        <option value={115200}>{dict.pair.sppBaud115200}</option>
                      </select>
                    </div>
                  </div>
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <p className="text-xs font-medium text-slate-300 mb-1.5">{dict.pair.deviceTypeLabel}</p>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setScanKind('tv')}
                      className={`px-2 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                        scanKind === 'tv'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#0e1219] text-slate-300 border-white/[0.1]'
                      }`}
                    >
                      {dict.pair.kindTv}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScanKind('phone')}
                      className={`px-2 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                        scanKind === 'phone'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#0e1219] text-slate-300 border-white/[0.1]'
                      }`}
                    >
                      {dict.pair.kindPhone}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScanKind('audio')}
                      className={`px-2 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                        scanKind === 'audio'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#0e1219] text-slate-300 border-white/[0.1]'
                      }`}
                    >
                      {dict.pair.kindAudio}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScanKind('ble_real')}
                      className={`px-2 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                        scanKind === 'ble_real'
                          ? 'bg-blue-600 text-white border-blue-500'
                          : 'bg-[#0e1219] text-slate-300 border-white/[0.1]'
                      }`}
                    >
                      {dict.pair.kindOther}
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
                    <span>{dict.pair.hasAiCheck}</span>
                  </label>
                </div>
              </div>

              <div className="bg-[#0e1219] border border-white/[0.08] rounded-lg p-3.5 space-y-2.5 text-xs text-slate-300">
                <div className="flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-blue-400 shrink-0 mt-0.5" />
                  <p className="text-slate-400 leading-relaxed text-justify">
                    {dict.pair.bleTipIntro}
                  </p>
                </div>
                <div className="pl-6 space-y-2">
                  <p className="text-[11px] text-slate-400 leading-relaxed text-justify">
                    {dict.pair.bleTipSteps}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNrfGuide((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors duration-150 cursor-pointer ${
                        showNrfGuide
                          ? 'text-emerald-100 bg-emerald-900/60 border-emerald-700/80'
                          : 'text-emerald-200 bg-emerald-950/50 hover:bg-emerald-950/80 border-emerald-800/70'
                      }`}
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>
                        {showNrfGuide ? dict.pair.hideConfigNrf : dict.pair.howToConfigNrf}
                      </span>
                      {showNrfGuide ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>
                    <a
                      href="https://play.google.com/store/apps/details?id=no.nordicsemi.android.mcp"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-200 bg-[#090c11] hover:bg-white/[0.06] border border-white/[0.1] rounded-md transition-colors duration-150"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{dict.pair.downloadNrf}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setModalTab('internet')}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-300 hover:text-blue-200 bg-[#090c11] border border-white/[0.08] rounded-md cursor-pointer"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>{dict.pair.orConnectNet}</span>
                    </button>
                  </div>
                </div>
              </div>

              {showNrfGuide && (
                <NrfConnectGuide
                  compact
                  onSwitchToInternet={() => {
                    setShowNrfGuide(false);
                    setErrorMsg(null);
                    setModalTab('internet');
                    if (!roomCode && !creatingRoom) {
                      void handleCreateInternetRoom();
                    }
                  }}
                />
              )}

              {btSubMode === 'ble' && !webBleAvailable && (
                <p className="text-xs text-amber-200 bg-amber-950/50 border border-amber-800/70 rounded-md px-3 py-2">
                  {dict.pair.noWebBle}
                </p>
              )}

              {btSubMode === 'classic_spp' && !webSerialAvailable && (
                <p className="text-xs text-amber-200 bg-amber-950/50 border border-amber-800/70 rounded-md px-3 py-2">
                  {dict.pair.noWebSerial}
                </p>
              )}

              {errorMsg && (
                <div className="text-xs text-amber-100 bg-amber-950/50 border border-amber-800/70 rounded-md px-3 py-2.5 space-y-2.5">
                  <p>{errorMsg}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowNrfGuide(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-100 bg-emerald-800 hover:bg-emerald-700 rounded-md transition-colors cursor-pointer"
                    >
                      <BookOpen className="w-3.5 h-3.5" />
                      <span>{dict.pair.howToConfigNrf}</span>
                    </button>
                    <a
                      href="https://play.google.com/store/apps/details?id=no.nordicsemi.android.mcp"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-emerald-200 bg-emerald-950/70 hover:bg-emerald-950 border border-emerald-700/70 rounded-md transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>{dict.pair.openNrfPlay}</span>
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
                      <span>{dict.pair.connectNetNow}</span>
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
                      ? dict.pair.openingSelector
                      : nameFilter.trim()
                        ? fmt(dict.pair.searchPrefixBtn, { prefix: nameFilter.trim() })
                        : dict.pair.openBleSelector}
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
                    {isScanning ? dict.pair.openingSpp : dict.pair.selectSppPort}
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
                      {dict.pair.netTitle}
                    </h3>
                    <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                      {dict.pair.netBody}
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
                    {creatingRoom ? dict.pair.generatingCode : dict.pair.generateCodeBtn}
                  </button>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-[#0e1219] border border-white/[0.08] rounded-lg p-4 space-y-3">
                      <p className="text-xs text-slate-300 font-medium">
                        {dict.pair.qrStep}
                      </p>

                      <div className="flex flex-col sm:flex-row items-center gap-4">
                        {qrDataUrl && (
                          <div className="bg-white p-2 rounded-lg shrink-0">
                            <img
                              src={qrDataUrl}
                              alt={fmt(dict.pair.qrAlt, { code: roomCode })}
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
                              <span>{copied ? dict.pair.linkCopied : dict.pair.copyLink}</span>
                            </button>

                            {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator
                                    .share({
                                      title: dict.pair.shareTitle,
                                      text: fmt(dict.pair.shareText, { code: roomCode }),
                                      url: shareUrl,
                                    })
                                    .catch(() => undefined);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-500 rounded-md cursor-pointer"
                              >
                                <Share2 className="w-3.5 h-3.5" />
                                <span>{dict.pair.shareBtn}</span>
                              </button>
                            )}
                          </div>

                          <p className="text-xs text-slate-400">
                            {dict.pair.roomCodeLabel}{' '}
                            <span className="font-mono font-bold text-white tracking-wider">{roomCode}</span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {remoteConnectedInfo ? (
                      <div className="bg-emerald-950/35 border border-emerald-800/70 rounded-lg p-4 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-emerald-300">
                            {fmt(dict.pair.roomConnected, {
                              code: roomCode,
                              name: remoteConnectedInfo.deviceName,
                            })}
                          </p>
                          <p className="text-xs text-slate-300 mt-1">
                            {dict.pair.brandModelLabel}{' '}
                            <span className="font-medium text-white">{remoteConnectedInfo.brandModel}</span> ·{' '}
                            {remoteConnectedInfo.hasInstalledAI
                              ? fmt(dict.pair.withAi, { aiName: remoteConnectedInfo.aiName })
                              : dict.pair.noAi}
                          </p>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() => void handleAttachInternetDevice()}
                            className="w-full py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-500 rounded-lg cursor-pointer"
                          >
                            {dict.pair.confirmMine}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleRejectInternetDevice()}
                            className="w-full py-2 text-xs font-medium text-rose-200 bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800 rounded-lg cursor-pointer"
                          >
                            {dict.pair.rejectNotMine}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-400">
                        {fmt(dict.pair.waitingDevice, { code: roomCode })}
                      </p>
                    )}
                  </div>
                )}
              </div>

              <div className="bg-[#090c11] border border-white/[0.08] rounded-lg p-4 space-y-3">
                <p className="text-xs font-medium text-slate-300">
                  {dict.pair.receiverQuestion}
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
                    {fmt(dict.pair.reconnectAs, {
                      name: rememberedRemote.deviceName,
                      code: rememberedRemote.code,
                    })}
                  </button>
                )}
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={joinCodeInput}
                    onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                    placeholder={dict.pair.joinCodePlaceholder}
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
                    {dict.pair.receiverBtn}
                  </button>
                </div>
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 text-xs text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>{dict.pair.privacyNote}</span>
          </div>
        </div>
      </div>
    </div>
  );
}
