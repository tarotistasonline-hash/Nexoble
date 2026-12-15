import { Component, ErrorInfo, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { Play, Trash2 } from 'lucide-react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { AICommandPanel } from './components/AICommandPanel';
import { AIDialoguePanel, unlockDialogueAudio } from './components/AIDialoguePanel';
import { BluetoothPairModal } from './components/BluetoothPairModal';
import { DeviceHardwarePanel } from './components/DeviceHardwarePanel';
import { DeviceSidebar } from './components/DeviceSidebar';
import { GattLogTable } from './components/GattLogTable';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PlansModal, VoiceQuotaStatus } from './components/PlansModal';
import { RemoteBridgeView } from './components/RemoteBridgeView';
import { MiniDialogueBots } from './components/MiniDialogueBots';
import { JustifiedHeadline } from './components/JustifiedHeadline';
import { TopicGuideDetail, TopicGuidesGrid } from './components/TopicGuidesSection';
import {
  GUIDE_SLUGS,
  GUIDE_UI_BY_LANG,
  GuideSlug,
  THEMATIC_GUIDES,
  resolveGuideSlug,
} from './data/seoGuides';
import { LanguageSelector, useI18n } from './i18n/I18nContext';
import {
  ADMIN_EMAIL,
  FREE_DAILY_VOICE_LIMIT,
  UserProfile,
  auth,
  consumeRedirectSignInResult,
  consumeUserVoiceCredit,
  getOrCreateUserProfile,
  getOrCreateVisitorId,
  incrementUserDailyVoice,
  isOwnerVisitExcluded,
  markOwnerDeviceExcluded,
  recordSiteVisitOnce,
} from './services/firebase';
import {
  INITIAL_VIRTUAL_DEVICES,
  connectClassicBluetoothSerial,
  connectPhysicalBluetoothDevice,
  disconnectPhysicalBle,
  sendClassicSerialMessage,
  sendGattWriteIfPhysical,
} from './services/webBluetooth';
import {
  AIAction,
  ActiveTab,
  BluetoothDeviceModel,
  CommandMessage,
  DeviceState,
  DeviceTransport,
  DialogueSession,
  DialogueTurn,
  GattLogEntry,
  OptimizationSuggestion,
} from './types/bluetooth';

const STORAGE_KEYS = {
  devices: 'nexoble_devices_v1',
  logs: 'nexoble_logs_v1',
  messages: 'nexoble_messages_v1',
  dialogues: 'nexoble_dialogues_v1',
};

function formatTimeForLocale(locale = 'es-ES'): string {
  return new Date().toLocaleTimeString(locale, { hour12: false });
}

const DEMO_DEVICE_IDS = new Set([
  'tv-salon-oled',
  'phone-personal',
  'soundbar-atmos',
  'lamp-ambient',
  'demo-instant-friend',
]);

function isLegacyDemoId(id: string): boolean {
  return DEMO_DEVICE_IDS.has(id) || id.startsWith('custom-');
}

function loadSavedDevices(): BluetoothDeviceModel[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.devices);
    if (!raw) return INITIAL_VIRTUAL_DEVICES;
    const parsed = JSON.parse(raw) as BluetoothDeviceModel[];
    if (!Array.isArray(parsed)) return INITIAL_VIRTUAL_DEVICES;
    return parsed
      .filter((d) => !isLegacyDemoId(d.id) && !d.isDemo)
      .map((d) => ({
        ...d,
        connected: false,
        isDemo: false,
        brandModel:
          d.brandModel ||
          (d.transport === 'internet' ? 'Dispositivo Web verificado' : 'Bluetooth físico'),
      }));
  } catch {
    return INITIAL_VIRTUAL_DEVICES;
  }
}

function loadSavedJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function loadCleanedLogs(): GattLogEntry[] {
  const raw = loadSavedJSON<GattLogEntry[]>(STORAGE_KEYS.logs, []);
  return raw.filter((l) => !isLegacyDemoId(l.deviceId));
}

function loadCleanedMessages(): CommandMessage[] {
  const raw = loadSavedJSON<CommandMessage[]>(STORAGE_KEYS.messages, []);
  return raw.filter(
    (m) => !m.actions?.some((a) => isLegacyDemoId(a.deviceId))
  );
}

function loadCleanedDialogues(): Record<string, DialogueSession> {
  const raw = loadSavedJSON<Record<string, DialogueSession>>(STORAGE_KEYS.dialogues, {});
  const out: Record<string, DialogueSession> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (!isLegacyDemoId(k)) out[k] = v;
  }
  return out;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

function ErrorBoundaryFallback() {
  const { dict } = useI18n();
  return (
    <div className="min-h-screen bg-[#080a0f] text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-[#0e1219] border border-white/[0.1] rounded-xl p-6 space-y-4 shadow-2xl">
        <h1 className="font-display text-lg font-semibold text-white">
          {dict.errorBoundary.title}
        </h1>
        <p className="text-xs text-slate-400 leading-relaxed text-justify">
          {dict.errorBoundary.body}
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="px-4 py-2 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg cursor-pointer"
        >
          {dict.errorBoundary.reload}
        </button>
      </div>
    </div>
  );
}

class AppErrorBoundary extends Component<{ children: ReactNode }, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('DialogIA ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return <ErrorBoundaryFallback />;
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <AppErrorBoundary>
      <NexoBleApp />
    </AppErrorBoundary>
  );
}

function NexoBleApp() {
  const { lang, dict, locale, fmt } = useI18n();
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const nowTime = useCallback(() => formatTimeForLocale(localeRef.current), []);

  const [devices, setDevices] = useState<BluetoothDeviceModel[]>(loadSavedDevices);
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(
    () => loadSavedDevices()[0]?.id || ''
  );
  const [activeGuideSlug, setActiveGuideSlug] = useState<GuideSlug | null>(() =>
    typeof window !== 'undefined' ? resolveGuideSlug(window.location.pathname) : null
  );
  const [activeTab, setActiveTab] = useState<ActiveTab>('devices');
  const [logs, setLogs] = useState<GattLogEntry[]>(loadCleanedLogs);
  const [messages, setMessages] = useState<CommandMessage[]>(loadCleanedMessages);
  const [dialogues, setDialogues] = useState<Record<string, DialogueSession>>(loadCleanedDialogues);
  const bridgeHostTokensRef = useRef<Map<string, string>>(new Map());

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [totalVisits, setTotalVisits] = useState<number | null>(null);
  const [plansModalOpen, setPlansModalOpen] = useState(false);
  const [showFooterContact, setShowFooterContact] = useState(false);
  const supportEmail = ['azulbaires', 'gmail.com'].join('@');
  const [voiceQuota, setVoiceQuota] = useState<VoiceQuotaStatus>({
    used: 0,
    limit: FREE_DAILY_VOICE_LIMIT,
    remaining: FREE_DAILY_VOICE_LIMIT,
    unlimited: false,
    voiceCredits: 0,
  });
  const [fatalFirestoreError, setFatalFirestoreError] = useState<Error | null>(null);
  const [isOwnerExcluded, setIsOwnerExcluded] = useState<boolean>(() => isOwnerVisitExcluded());

  const handleToggleOwnerExcluded = useCallback((excluded: boolean) => {
    markOwnerDeviceExcluded(excluded);
    setIsOwnerExcluded(excluded);
  }, []);

  if (fatalFirestoreError) {
    throw fatalFirestoreError;
  }

  const getAuthHeaders = useCallback(async (targetUser?: User | null): Promise<Record<string, string>> => {
    const headers: Record<string, string> = {
      'x-visitor-id': getOrCreateVisitorId(),
    };
    const active = targetUser !== undefined ? targetUser : auth.currentUser;
    if (active) {
      try {
        const token = await active.getIdToken();
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      } catch {
        // Continuar sin token si falla temporalmente
      }
    }
    return headers;
  }, []);

  const refreshQuotaAndProfile = useCallback(
    async (explicitUser?: User | null) => {
      const target = explicitUser !== undefined ? explicitUser : auth.currentUser;
      if (target && target.emailVerified) {
        try {
          const prof = await getOrCreateUserProfile(target);
          setUserProfile(prof);
        } catch (err) {
          console.warn('No se pudo sincronizar el perfil en Firestore:', err);
        }
      } else {
        setUserProfile(null);
      }

      try {
        const headers = await getAuthHeaders(target);
        const res = await fetch('/api/quota/status', { headers });
        if (res.ok) {
          const data = (await res.json()) as Partial<VoiceQuotaStatus>;
          setVoiceQuota({
            used: typeof data.used === 'number' ? data.used : 0,
            limit: typeof data.limit === 'number' ? data.limit : FREE_DAILY_VOICE_LIMIT,
            remaining: data.unlimited ? null : typeof data.remaining === 'number' ? data.remaining : FREE_DAILY_VOICE_LIMIT,
            unlimited: Boolean(data.unlimited),
            voiceCredits: typeof data.voiceCredits === 'number' ? data.voiceCredits : 0,
            plan: data.plan,
            proExpiresAt: data.proExpiresAt ?? null,
          });
        }
      } catch {
        // Reintento silencioso si está sin conexión
      }
    },
    [getAuthHeaders]
  );

  useEffect(() => {
    let cancelled = false;

    // Detectar parámetro de exclusión en URL (?exclude=1 o ?excluir_visitas=1)
    if (typeof window !== 'undefined') {
      try {
        const params = new URLSearchParams(window.location.search);
        if (
          params.get('exclude') === '1' ||
          params.get('excluir_visitas') === '1' ||
          params.get('owner') === '1' ||
          params.get('admin') === '1'
        ) {
          markOwnerDeviceExcluded(true);
          setIsOwnerExcluded(true);
          params.delete('exclude');
          params.delete('excluir_visitas');
          params.delete('owner');
          params.delete('admin');
          const newSearch = params.toString();
          const newUrl =
            window.location.pathname + (newSearch ? `?${newSearch}` : '') + window.location.hash;
          window.history.replaceState({}, '', newUrl);
        }
      } catch {
        // Ignorar si URL parsing falla
      }
    }

    async function initVisitsAndAuth() {
      // Completar posible flujo redirect de Google si fue usado en móvil/PWA
      await consumeRedirectSignInResult();

      // Esperar a que Firebase Auth restaure credenciales persistidas
      try {
        if (typeof auth.authStateReady === 'function') {
          await auth.authStateReady();
        }
      } catch {
        // Fallback silencioso
      }

      if (cancelled) return;

      const current = auth.currentUser;
      const isAdminUser = Boolean(current?.email && current.email.toLowerCase() === ADMIN_EMAIL);
      if (isAdminUser) {
        markOwnerDeviceExcluded(true);
        setIsOwnerExcluded(true);
      }

      const skip = isAdminUser || isOwnerVisitExcluded();
      try {
        const count = await recordSiteVisitOnce(skip);
        if (!cancelled && count !== null) {
          setTotalVisits(count);
        }
      } catch (err) {
        console.warn('No se pudo consultar/registrar el contador de visitas:', err);
      }
    }

    void initVisitsAndAuth();

    const unsub = onAuthStateChanged(auth, (u) => {
      const isAdminUser = Boolean(u?.email && u.email.toLowerCase() === ADMIN_EMAIL);
      if (isAdminUser) {
        markOwnerDeviceExcluded(true);
        setIsOwnerExcluded(true);
      }
      setAuthUser(u);
      void refreshQuotaAndProfile(u);
    });

    return () => {
      cancelled = true;
      unsub();
    };
  }, [refreshQuotaAndProfile]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const provider = params.get('payment_provider');
    const paymentStatus = params.get('payment_status');

    if (paymentStatus === 'cancelled') {
      setBannerNotice({
        type: 'info',
        text: dict.banners.paymentCancelled,
      });
      window.history.replaceState({}, '', window.location.pathname);
      return;
    }

    if (!provider || !authUser) return;
    const token = params.get('token');
    const paymentId = params.get('payment_id') || params.get('collection_id');
    const plan = params.get('payment_plan') === 'pro' ? 'pro' : 'pack';

    let cancelled = false;
    async function confirmRedirectPayment() {
      try {
        const headers = await getAuthHeaders(authUser);
        const res = await fetch('/api/payments/confirm', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...headers,
          },
          body: JSON.stringify({ provider, token, paymentId, plan }),
        });
        const data = (await res.json().catch(() => null)) as {
          ok?: boolean;
          plan?: string;
          error?: string;
        } | null;
        if (cancelled) return;

        window.history.replaceState({}, '', window.location.pathname);
        if (!res.ok || !data?.ok) {
          throw new Error(data?.error || dict.banners.paymentConfirmFailed);
        }

        await refreshQuotaAndProfile(authUser);
        setBannerNotice({
          type: 'info',
          text:
            data.plan === 'pro'
              ? dict.banners.paymentProConfirmed
              : dict.banners.paymentPackConfirmed,
        });
      } catch (err) {
        if (!cancelled) {
          setBannerNotice({
            type: 'error',
            text: err instanceof Error ? err.message : dict.banners.paymentConfirmError,
          });
        }
      }
    }

    void confirmRedirectPayment();
    return () => {
      cancelled = true;
    };
  }, [authUser, getAuthHeaders, refreshQuotaAndProfile, dict.banners]);

  const handleAudioConsumed = useCallback(
    async (quotaInfo?: {
      remaining: number | null;
      usedCredit?: boolean;
      slotType?: 'unlimited' | 'unlocked' | 'free' | 'credit';
    }) => {
      const current = auth.currentUser;
      if (current && current.emailVerified) {
        try {
          if (quotaInfo?.slotType === 'credit' || quotaInfo?.usedCredit) {
            const updated = await consumeUserVoiceCredit(current.uid);
            if (updated) setUserProfile(updated);
          } else if (quotaInfo?.slotType === 'free') {
            const updated = await incrementUserDailyVoice(current.uid);
            if (updated) setUserProfile(updated);
          }
        } catch (err) {
          setFatalFirestoreError(err instanceof Error ? err : new Error(String(err)));
        }
      }
      await refreshQuotaAndProfile(current);
    },
    [refreshQuotaAndProfile]
  );

  useEffect(() => {
    for (const dev of devices) {
      if (dev.bridgeCode && dev.bridgeHostToken) {
        bridgeHostTokensRef.current.set(dev.bridgeCode, dev.bridgeHostToken);
      }
    }
  }, [devices]);

  const [pairModalOpen, setPairModalOpen] = useState(false);
  const [initialRemoteCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const params = new URLSearchParams(window.location.search);
    const code = params.get('remote');
    if (code) return code.trim().toUpperCase();

    if (loadSavedDevices().length === 0) {
      try {
        const raw = localStorage.getItem('nexoble_remote_session_v1');
        if (raw) {
          const parsed = JSON.parse(raw) as { code?: string; remoteToken?: string; autoReconnect?: boolean };
          if (parsed?.code && parsed?.remoteToken && parsed.autoReconnect !== false) {
            return parsed.code.trim().toUpperCase();
          }
        }
      } catch {
        // Ignorar storage inválido
      }
    }
    return '';
  });
  const [remoteModeCode, setRemoteModeCode] = useState<string>(initialRemoteCode);
  const [remoteModeOpen, setRemoteModeOpen] = useState<boolean>(() => Boolean(initialRemoteCode));
  const [isSendingCommand, setIsSendingCommand] = useState(false);
  const [isOptimizing, setIsOptimizing] = useState(false);
  const [isDialoguing, setIsDialoguing] = useState(false);
  const [restartingDeviceId, setRestartingDeviceId] = useState<string | null>(null);
  const [autoOptimizeEnabled, setAutoOptimizeEnabled] = useState(false);
  const [userActivity, setUserActivity] = useState(() => dict.command.activities[0]);
  useEffect(() => {
    if (!dict.command.activities.includes(userActivity)) {
      setUserActivity(dict.command.activities[0]);
    }
  }, [dict.command.activities, userActivity]);
  const [bannerNotice, setBannerNotice] = useState<{
    type: 'info' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    localStorage.setItem(
      STORAGE_KEYS.devices,
      JSON.stringify(devices.filter((d) => !d.isDemo))
    );
  }, [devices]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.logs, JSON.stringify(logs.slice(0, 120)));
  }, [logs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(messages.slice(-40)));
  }, [messages]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.dialogues, JSON.stringify(dialogues));
  }, [dialogues]);

  const devicesRef = useRef(devices);
  devicesRef.current = devices;
  const isSyncingBridgesRef = useRef(false);
  const bridgedKey = devices
    .filter((d) => Boolean(d.bridgeCode))
    .map((d) => `${d.id}:${d.bridgeCode}:${d.autoReconnect !== false}`)
    .join('|');

  // Sincronización y reconexión automática para dispositivos vinculados vía Puente Internet
  useEffect(() => {
    if (!bridgedKey) return;

    let cancelled = false;

    async function syncAndReconnectBridges() {
      if (isSyncingBridgesRef.current) return;
      isSyncingBridgesRef.current = true;
      try {
        const currentBridged = devicesRef.current.filter((d) => d.bridgeCode);
        for (const dev of currentBridged) {
          if (cancelled) return;
          const code = dev.bridgeCode;
          if (!code) continue;
          const hostToken = dev.bridgeHostToken || bridgeHostTokensRef.current.get(code);
          if (!hostToken) {
            if (dev.connected) {
              setDevices((prev) =>
                prev.map((d) => (d.id === dev.id ? { ...d, connected: false } : d))
              );
            }
            continue;
          }
          bridgeHostTokensRef.current.set(code, hostToken);

          try {
            const tryReconnectHost = async () => {
              const res = await fetch('/api/bridge/reconnect-host', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                  'x-bridge-host-token': hostToken,
                },
                body: JSON.stringify({
                  code,
                  pairedRemoteHash: dev.bridgePairedRemoteHash,
                  deviceName: dev.name,
                  brandModel: dev.brandModel,
                  kind: dev.kind === 'tv' ? 'tv' : 'phone',
                  hasInstalledAI: dev.hasInstalledAI,
                  aiName: dev.aiProfile?.name,
                  state: dev.state,
                }),
              });
              if (!res.ok || cancelled) return false;
              const data = await res.json().catch(() => null);
              if (!data) return false;
              if (data.online) {
                setDevices((prev) =>
                  prev.map((d) =>
                    d.id === dev.id
                      ? {
                          ...d,
                          connected: true,
                          bridgePairedRemoteHash: d.bridgePairedRemoteHash || data.pairedRemoteHash,
                          state: data.state ? { ...d.state, ...data.state } : d.state,
                          hasInstalledAI:
                            typeof data.hasInstalledAI === 'boolean'
                              ? data.hasInstalledAI
                              : d.hasInstalledAI,
                          lastSyncAt: nowTime(),
                        }
                      : d
                  )
                );
                if (!dev.connected) {
                  appendLog({
                    direction: 'RX',
                    deviceId: dev.id,
                    deviceName: dev.name,
                    characteristic: `Internet Bridge (${code})`,
                    payload: 'AUTO_SYNC',
                    summary: fmt(dict.origins.autoReconnect, { name: dev.name }),
                  });
                }
                return true;
              }
              return false;
            };

            if (!dev.connected) {
              if (dev.autoReconnect === false) continue;
              await tryReconnectHost();
              continue;
            }

            const res = await fetch(`/api/bridge/room/${code}`, {
              headers: { 'x-bridge-host-token': hostToken },
            });
            if (res.status === 404) {
              const recovered = dev.autoReconnect !== false ? await tryReconnectHost() : false;
              if (!recovered && !cancelled) {
                setDevices((prev) =>
                  prev.map((d) => (d.id === dev.id ? { ...d, connected: false } : d))
                );
              }
              continue;
            }
            if (res.status === 403) {
              const recovered =
                dev.autoReconnect !== false && dev.bridgePairedRemoteHash
                  ? await tryReconnectHost()
                  : false;
              if (!recovered && !cancelled) {
                setDevices((prev) =>
                  prev.map((d) => (d.id === dev.id ? { ...d, connected: false } : d))
                );
              }
              continue;
            }
            if (!res.ok || cancelled) continue;
            const data = await res.json().catch(() => null);
            if (!data) continue;

            if (data.online === false) {
              setDevices((prev) =>
                prev.map((d) => (d.id === dev.id ? { ...d, connected: false } : d))
              );
              continue;
            }

            const mergedState = data.state ? { ...dev.state, ...data.state } : dev.state;
            const stateChanged = JSON.stringify(mergedState) !== JSON.stringify(dev.state);
            const hashChanged = Boolean(data.pairedRemoteHash && !dev.bridgePairedRemoteHash);
            const aiChanged =
              typeof data.hasInstalledAI === 'boolean' && data.hasInstalledAI !== dev.hasInstalledAI;
            const profileMissing = Boolean(data.hasInstalledAI && !dev.aiProfile);

            if (stateChanged || hashChanged || aiChanged || profileMissing) {
              setDevices((prev) =>
                prev.map((d) =>
                  d.id === dev.id
                    ? {
                        ...d,
                        bridgePairedRemoteHash: d.bridgePairedRemoteHash || data.pairedRemoteHash,
                        state: data.state ? { ...d.state, ...data.state } : d.state,
                        hasInstalledAI:
                          typeof data.hasInstalledAI === 'boolean'
                            ? data.hasInstalledAI
                            : d.hasInstalledAI,
                        aiProfile:
                          data.hasInstalledAI && !d.aiProfile
                            ? {
                                name: data.aiName || `Asistente ${d.name}`,
                                engine: 'IA Delegada (Puente Internet)',
                                capabilities: [
                                  'Coordinación remota vía Internet',
                                  'Diálogo directo con Nexo IA',
                                ],
                                persona: `Inteligencia delegada asignada a ${d.name} por Internet.`,
                              }
                            : d.aiProfile,
                        lastSyncAt: nowTime(),
                      }
                    : d
                )
              );
            }
          } catch {
            // Reintento silencioso en el próximo ciclo
          }
        }
      } finally {
        isSyncingBridgesRef.current = false;
      }
    }

    void syncAndReconnectBridges();
    const timer = setInterval(() => {
      void syncAndReconnectBridges();
    }, 3500);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [bridgedKey]);

  const selectedDevice =
    devices.find((d) => d.id === selectedDeviceId) || devices[0];

  function appendLog(entry: Omit<GattLogEntry, 'id' | 'timestamp'>) {
    setLogs((prev) => [
      {
        ...entry,
        id: crypto.randomUUID(),
        timestamp: nowTime(),
      },
      ...prev.slice(0, 119),
    ]);
  }

  async function applyStateChanges(
    deviceId: string,
    changes: Partial<DeviceState>,
    originLabel = dict.origins.gatt,
    direction: 'TX' | 'AI_SYNC' = 'TX'
  ) {
    const cleanChanges: Partial<DeviceState> = {};
    for (const [k, v] of Object.entries(changes)) {
      if (v !== undefined && v !== null) {
        (cleanChanges as Record<string, unknown>)[k] = v;
      }
    }
    if (Object.keys(cleanChanges).length === 0) return;

    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;

    const bleWrite = await sendGattWriteIfPhysical(deviceId, cleanChanges);

    if (target.bridgeCode) {
      const hostToken = bridgeHostTokensRef.current.get(target.bridgeCode);
      if (hostToken) {
        try {
          await fetch('/api/bridge/push', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'x-bridge-host-token': hostToken,
            },
            body: JSON.stringify({
              code: target.bridgeCode,
              changes: cleanChanges,
              origin: originLabel,
            }),
          });
        } catch {
          // Error de red transitorio
        }
      }
    }

    setDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              state: { ...d.state, ...cleanChanges },
              lastSyncAt: nowTime(),
            }
          : d
      )
    );

    const summaryChanges = Object.entries(cleanChanges)
      .map(([k, v]) => `${k}: ${String(v)}`)
      .join(', ');

    appendLog({
      direction,
      deviceId,
      deviceName: target.name,
      characteristic: target.bridgeCode
        ? `Internet Bridge (${target.bridgeCode})`
        : bleWrite.characteristic || '0xFFE1 · Control GATT',
      payload: bleWrite.hexPayload,
      summary: `${originLabel}${
        bleWrite.transmitted
          ? ` (${dict.common.physicalBt})`
          : target.bridgeCode
            ? ` (${dict.sidebar.internet})`
            : ''
      }: ${summaryChanges}`,
    });
  }

  async function applyBatchActions(actions: AIAction[], originLabel: string): Promise<Record<string, DeviceState>> {
    const snapshots: Record<string, DeviceState> = {};
    for (const action of actions) {
      const target = devices.find((d) => d.id === action.deviceId);
      if (target && target.connected) {
        if (!snapshots[target.id]) {
          snapshots[target.id] = { ...target.state };
        }
        const { restart, ...stateChanges } = action.changes || {};
        if (Object.keys(stateChanges).length > 0) {
          await applyStateChanges(target.id, stateChanges, originLabel, 'TX');
        }
        if (restart) {
          void handleRestartDevice(target.id);
        }
      }
    }
    return snapshots;
  }

  async function handleToggleConnection(deviceId: string) {
    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;

    if ((target.isPhysicalBLE || target.isClassicSerial) && target.connected) {
      disconnectPhysicalBle(deviceId);
    }

    const nextConnected = !target.connected;
    setDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              connected: target.bridgeCode ? false : nextConnected,
              ...(target.bridgeCode ? { autoReconnect: nextConnected } : {}),
              lastSyncAt: nowTime(),
            }
          : d
      )
    );

    appendLog({
      direction: 'RX',
      deviceId,
      deviceName: target.name,
      characteristic: target.bridgeCode ? `Internet Bridge (${target.bridgeCode})` : '0x1800 · GATT Link',
      payload: nextConnected ? '01 00' : '00 00',
      summary: target.bridgeCode
        ? nextConnected
          ? dict.origins.searchingSaved
          : dict.origins.reconnectPaused
        : nextConnected
          ? dict.origins.btLinked
          : dict.origins.btClosed,
    });

    if (nextConnected && !target.bridgeCode && autoOptimizeEnabled) {
      setTimeout(() => {
        void handleRunAutonomous();
      }, 250);
    }
  }

  async function handleRestartDevice(deviceId: string) {
    const target = devicesRef.current.find((d) => d.id === deviceId);
    if (!target || restartingDeviceId === deviceId) return;

    setRestartingDeviceId(deviceId);
    setBannerNotice(null);
    try {
      if (target.connected) {
        await applyStateChanges(deviceId, { power: false }, dict.origins.restartStart, 'TX');
        await new Promise((resolve) => setTimeout(resolve, 900));
        await applyStateChanges(deviceId, { power: true }, dict.origins.restartComplete, 'TX');
      } else {
        if (target.isPhysicalBLE || target.isClassicSerial) {
          disconnectPhysicalBle(deviceId);
        }
        setDevices((prev) =>
          prev.map((d) =>
            d.id === deviceId
              ? {
                  ...d,
                  connected: d.bridgeCode ? false : true,
                  ...(d.bridgeCode ? { autoReconnect: true } : {}),
                  state: { ...d.state, power: true },
                  lastSyncAt: nowTime(),
                }
              : d
          )
        );
        appendLog({
          direction: 'RX',
          deviceId,
          deviceName: target.name,
          characteristic: target.bridgeCode ? `Internet Bridge (${target.bridgeCode})` : '0x1800 · GATT Reset',
          payload: 'RST_LINK',
          summary: `${dict.origins.restartComplete}: ${target.name}`,
        });
      }

      setBannerNotice({
        type: 'info',
        text: fmt(dict.banners.deviceRestarted, { name: target.name }),
      });
    } finally {
      setRestartingDeviceId((prev) => (prev === deviceId ? null : prev));
    }
  }

  function handleRemoveDevice(deviceId: string) {
    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;

    if ((target.isPhysicalBLE || target.isClassicSerial) && target.connected) {
      disconnectPhysicalBle(deviceId);
    }

    if (target.bridgeCode) {
      const hostToken = bridgeHostTokensRef.current.get(target.bridgeCode);
      if (hostToken) {
        void fetch('/api/bridge/close', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-bridge-host-token': hostToken,
          },
          body: JSON.stringify({ code: target.bridgeCode }),
        }).catch(() => undefined);
        bridgeHostTokensRef.current.delete(target.bridgeCode);
      }
    }

    const remaining = devices.filter((d) => d.id !== deviceId);
    setDevices(remaining);
    if (selectedDeviceId === deviceId) {
      setSelectedDeviceId(remaining[0]?.id || '');
    }

    appendLog({
      direction: 'RX',
      deviceId,
      deviceName: target.name,
      characteristic: 'DialogIA',
      payload: 'DEL',
      summary: fmt(dict.origins.deviceRemoved, { name: target.name }),
    });
  }

  async function handleScanPhysicalBLE(options?: {
    namePrefix?: string;
    targetKind?: 'tv' | 'phone' | 'audio' | 'light' | 'ble_real';
    hasInstalledAI?: boolean;
  }) {
    const { device, discoveredLogs } = await connectPhysicalBluetoothDevice(
      (disconnectedId) => {
        setDevices((prev) =>
          prev.map((d) => (d.id === disconnectedId ? { ...d, connected: false } : d))
        );
      },
      options
    );

    setDevices((prev) => {
      const exists = prev.some((d) => d.id === device.id);
      return exists
        ? prev.map((d) => (d.id === device.id ? device : d))
        : [device, ...prev];
    });
    setSelectedDeviceId(device.id);

    if (discoveredLogs.length > 0) {
      setLogs((prev) => [...discoveredLogs, ...prev]);
    }
    appendLog({
      direction: 'RX',
      deviceId: device.id,
      deviceName: device.name,
      characteristic: '0x1800 · GATT Connect',
      payload: 'AA 01',
      summary: fmt(dict.origins.bleLinked, { count: device.gattServices.length }),
    });
  }

  async function handleConnectClassicSerial(options: {
    customName?: string;
    targetKind?: 'tv' | 'phone' | 'audio' | 'light' | 'ble_real';
    hasInstalledAI?: boolean;
    baudRate?: number;
  }) {
    const device = await connectClassicBluetoothSerial(
      options,
      (rxDeviceId, rxDeviceName, line) => {
        appendLog({
          direction: 'RX',
          deviceId: rxDeviceId,
          deviceName: rxDeviceName,
          characteristic: 'Bluetooth SPP',
          payload: line.slice(0, 24),
          summary: fmt(dict.origins.sppRx, { line }),
        });
      },
      (disconnectedId) => {
        setDevices((prev) =>
          prev.map((d) => (d.id === disconnectedId ? { ...d, connected: false } : d))
        );
      }
    );

    setDevices((prev) => [device, ...prev]);
    setSelectedDeviceId(device.id);
    appendLog({
      direction: 'RX',
      deviceId: device.id,
      deviceName: device.name,
      characteristic: 'Bluetooth SPP',
      payload: 'SPP_OPEN',
      summary: fmt(dict.origins.sppConnected, { address: device.address }),
    });
  }

  function handleAddVirtualDevice(newDevice: BluetoothDeviceModel, hostToken?: string) {
    if (newDevice.bridgeCode && hostToken) {
      bridgeHostTokensRef.current.set(newDevice.bridgeCode, hostToken);
    }
    setDevices((prev) => [newDevice, ...prev]);
    setSelectedDeviceId(newDevice.id);
    appendLog({
      direction: 'RX',
      deviceId: newDevice.id,
      deviceName: newDevice.name,
      characteristic: newDevice.bridgeCode ? `Internet Bridge (${newDevice.bridgeCode})` : '0x1800 · GATT Pair',
      payload: '01 FF',
      summary: newDevice.hasInstalledAI
        ? fmt(dict.origins.deviceAddedWithAi, { aiName: newDevice.aiProfile?.name || '' })
        : dict.origins.deviceAdded,
    });

    if (autoOptimizeEnabled) {
      setTimeout(() => {
        void handleRunAutonomous();
      }, 250);
    }
  }

  async function handleSendCommand(prompt: string) {
    const userMsg: CommandMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      text: prompt,
      timestamp: nowTime(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setIsSendingCommand(true);
    setBannerNotice(null);

    try {
      const res = await fetch('/api/ai/command', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          devices,
          activeDeviceId: selectedDevice?.id,
          history: messages.slice(-6).map((m) => ({ role: m.role, text: m.text })),
          lang,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        throw new Error(data?.error || dict.banners.aiServerBadResponse);
      }

      const actions: AIAction[] = Array.isArray(data.actions) ? data.actions : [];
      const snapshots = await applyBatchActions(actions, dict.origins.aiCommand);

      const aiMsg: CommandMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: data.reply || dict.command.defaultReply,
        timestamp: nowTime(),
        actions,
        previousSnapshots: Object.keys(snapshots).length > 0 ? snapshots : undefined,
        proactiveNote: data.proactiveNote || undefined,
      };
      setMessages((prev) => [...prev, aiMsg]);
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const msg =
        rawMsg && !rawMsg.toLowerCase().includes('failed to fetch')
          ? rawMsg
          : dict.banners.aiCommandNetworkError;
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: 'error',
          text: msg,
          timestamp: nowTime(),
        },
      ]);
      setBannerNotice({ type: 'error', text: msg });
    } finally {
      setIsSendingCommand(false);
    }
  }

  async function handleRunAutonomous(mode: 'apply' | 'suggest' = 'apply') {
    if (isOptimizing) return;
    setIsOptimizing(true);
    setBannerNotice(null);

    try {
      const res = await fetch('/api/ai/autonomous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          devices,
          mode,
          lang,
          context: {
            localTime: new Date().toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' }),
            userActivity,
          },
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        throw new Error(data?.error || dict.banners.aiAutoError);
      }

      const actions: AIAction[] = mode === 'apply' && Array.isArray(data.actions) ? data.actions : [];
      const rawSuggestions = Array.isArray(data.suggestions) ? data.suggestions : [];
      const suggestions: OptimizationSuggestion[] = rawSuggestions.map(
        (s: {
          deviceId: string;
          deviceName: string;
          category: string;
          title: string;
          recommendation: string;
          changes?: Partial<DeviceState>;
        }) => {
          const cleanChanges: Partial<DeviceState> = {};
          if (s.changes && typeof s.changes === 'object') {
            for (const [k, v] of Object.entries(s.changes)) {
              if (v !== undefined && v !== null) {
                (cleanChanges as Record<string, unknown>)[k] = v;
              }
            }
          }
          return {
            id: crypto.randomUUID(),
            deviceId: s.deviceId,
            deviceName: s.deviceName,
            category: s.category || dict.hardware.performance,
            title: s.title,
            recommendation: s.recommendation,
            changes: Object.keys(cleanChanges).length > 0 ? cleanChanges : undefined,
            applied: false,
          };
        }
      );

      const snapshots = actions.length > 0 ? await applyBatchActions(actions, dict.origins.aiAuto) : {};

      const autoMsg: CommandMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        text: `${data.summary}: ${data.rationale}`,
        timestamp: nowTime(),
        actions,
        suggestions: suggestions.length > 0 ? suggestions : undefined,
        previousSnapshots: Object.keys(snapshots).length > 0 ? snapshots : undefined,
      };
      setMessages((prev) => [...prev, autoMsg]);
      const countText =
        mode === 'suggest'
          ? suggestions.length === 1
            ? dict.banners.suggestionsReadySingle
            : fmt(dict.banners.suggestionsReadyPlural, { count: suggestions.length })
          : actions.length === 1
            ? dict.banners.adjustmentsAppliedSingle
            : fmt(dict.banners.adjustmentsAppliedPlural, { count: actions.length });
      setBannerNotice({
        type: 'info',
        text: `${data.summary} (${countText}).`,
      });
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const msg =
        rawMsg && !rawMsg.toLowerCase().includes('failed to fetch')
          ? rawMsg
          : dict.banners.aiAutoNetworkError;
      setBannerNotice({ type: 'error', text: msg });
    } finally {
      setIsOptimizing(false);
    }
  }

  async function handleApplySuggestion(messageId: string, suggestionId: string) {
    const msg = messages.find((m) => m.id === messageId);
    const suggestion = msg?.suggestions?.find((s) => s.id === suggestionId);
    if (!suggestion || !suggestion.changes || suggestion.applied) return;

    const { restart, ...stateChanges } = suggestion.changes;
    if (Object.keys(stateChanges).length > 0) {
      await applyStateChanges(
        suggestion.deviceId,
        stateChanges,
        `${dict.origins.aiSuggestion}: ${suggestion.title}`,
        'TX'
      );
    }
    if (restart) {
      void handleRestartDevice(suggestion.deviceId);
    }

    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId
          ? {
              ...m,
              suggestions: m.suggestions?.map((s) =>
                s.id === suggestionId ? { ...s, applied: true } : s
              ),
            }
          : m
      )
    );
  }

  function handleRevertMessage(messageId: string) {
    const msg = messages.find((m) => m.id === messageId);
    if (!msg || !msg.previousSnapshots || msg.reverted) return;

    for (const [deviceId, snapshot] of Object.entries(msg.previousSnapshots)) {
      void applyStateChanges(deviceId, snapshot, dict.origins.userRevert, 'TX');
    }

    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, reverted: true } : m))
    );
  }

  async function handleStartDialogue(topic: string, overrideDevice?: BluetoothDeviceModel) {
    const targetDevice = overrideDevice || selectedDevice;
    if (!targetDevice || !targetDevice.hasInstalledAI || !targetDevice.connected) return;
    setIsDialoguing(true);
    setBannerNotice(null);

    const existing = dialogues[targetDevice.id];

    try {
      const res = await fetch('/api/ai/dialogue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          device: targetDevice,
          allDevices: overrideDevice
            ? [overrideDevice, ...devices.filter((d) => d.connected && d.id !== overrideDevice.id)]
            : devices.filter((d) => d.connected),
          previousMessages: existing?.turns || [],
          transport: targetDevice.transport || 'bluetooth',
          lang,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        throw new Error(data?.error || dict.banners.aiDialogueError);
      }

      const rawTurns = Array.isArray(data.turns) ? data.turns : [];
      const newTurns: DialogueTurn[] = rawTurns.map(
        (t: { speaker: 'local_ai' | 'remote_ai'; speakerName: string; message: string; blePacketPreview: string }) => ({
          id: crypto.randomUUID(),
          speaker: t.speaker === 'remote_ai' ? 'remote_ai' : 'local_ai',
          speakerName: t.speakerName,
          message: t.message,
          blePacketPreview: t.blePacketPreview,
          timestamp: nowTime(),
        })
      );

      for (const turn of newTurns) {
        appendLog({
          direction: 'AI_SYNC',
          deviceId: targetDevice.id,
          deviceName: targetDevice.name,
          characteristic:
            targetDevice.transport === 'internet'
              ? 'HTTPS Bridge · AI Sync'
              : '0xA910 · AI Bridge',
          payload: turn.blePacketPreview,
          summary: `${turn.speakerName}: ${turn.message.slice(0, 88)}${turn.message.length > 88 ? '...' : ''}`,
        });

        if (targetDevice.bridgeCode) {
          const hostToken = bridgeHostTokensRef.current.get(targetDevice.bridgeCode);
          if (hostToken) {
            void fetch('/api/bridge/push', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-bridge-host-token': hostToken,
              },
              body: JSON.stringify({
                code: targetDevice.bridgeCode,
                dialogueMessage: {
                  speakerName: turn.speakerName,
                  message: turn.message,
                },
              }),
            });
          }
        }

        if (targetDevice.isClassicSerial) {
          void sendClassicSerialMessage(
            targetDevice.id,
            JSON.stringify({ speaker: turn.speakerName, message: turn.message })
          );
        }
      }

      setDialogues((prev) => ({
        ...prev,
        [targetDevice.id]: {
          deviceId: targetDevice.id,
          deviceName: targetDevice.name,
          remoteAIName: targetDevice.aiProfile?.name || dict.common.remoteAiDefault,
          turns: [...(prev[targetDevice.id]?.turns || []), ...newTurns],
          consensusSummary: data.consensusSummary,
          agreedActions: Array.isArray(data.agreedActions) ? data.agreedActions : [],
          applied: false,
        },
      }));
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : '';
      const msg =
        rawMsg && !rawMsg.toLowerCase().includes('failed to fetch')
          ? rawMsg
          : dict.banners.aiDialogueNetworkError;
      setBannerNotice({ type: 'error', text: msg });
    } finally {
      setIsDialoguing(false);
    }
  }

  async function handleApplyConsensus(actions: AIAction[]) {
    if (!selectedDevice) return;
    await applyBatchActions(actions, dict.origins.aiConsensus);
    setDialogues((prev) => {
      const current = prev[selectedDevice.id];
      if (!current) return prev;
      return {
        ...prev,
        [selectedDevice.id]: { ...current, applied: true },
      };
    });
    setBannerNotice({
      type: 'info',
      text: fmt(dict.banners.consensusApplied, { count: actions.length }),
    });
  }

  function handleChangeTransport(deviceId: string, transport: DeviceTransport) {
    setDevices((prev) =>
      prev.map((d) => (d.id === deviceId ? { ...d, transport, lastSyncAt: nowTime() } : d))
    );
  }

  function handleAssignDelegatedAI(deviceId: string, aiName: string, persona: string) {
    const target = devices.find((d) => d.id === deviceId);
    if (!target) return;

    setDevices((prev) =>
      prev.map((d) =>
        d.id === deviceId
          ? {
              ...d,
              hasInstalledAI: true,
              aiProfile: {
                name: aiName,
                engine: dict.origins.delegatedEngine,
                capabilities: [
                  dict.origins.delegatedCap1,
                  dict.origins.delegatedCap2,
                  dict.origins.delegatedCap3,
                ],
                persona,
              },
              lastSyncAt: nowTime(),
            }
          : d
      )
    );

    if (target.bridgeCode) {
      const hostToken = bridgeHostTokensRef.current.get(target.bridgeCode);
      if (hostToken) {
        void fetch('/api/bridge/push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-bridge-host-token': hostToken,
          },
          body: JSON.stringify({
            code: target.bridgeCode,
            attachAI: {
              hasInstalledAI: true,
              aiName,
            },
          }),
        });
      }
    }

    appendLog({
      direction: 'AI_SYNC',
      deviceId,
      deviceName: target.name,
      characteristic: target.bridgeCode ? `Internet Bridge (${target.bridgeCode})` : dict.origins.delegatedEngine,
      payload: 'AI_ATTACH',
      summary: fmt(dict.origins.delegatedAttachedLog, { aiName, deviceName: target.name }),
    });

    setBannerNotice({
      type: 'info',
      text: fmt(dict.banners.delegatedAssigned, { aiName, deviceName: target.name }),
    });
  }

  if (remoteModeOpen) {
    return (
      <RemoteBridgeView
        initialCode={remoteModeCode}
        onExitRemoteMode={() => {
          try {
            const raw = localStorage.getItem('nexoble_remote_session_v1');
            if (raw) {
              const parsed = JSON.parse(raw) as Record<string, unknown>;
              localStorage.setItem(
                'nexoble_remote_session_v1',
                JSON.stringify({ ...parsed, autoReconnect: false })
              );
            }
          } catch {
            // Ignorar storage inválido
          }
          setRemoteModeOpen(false);
          setRemoteModeCode('');
          if (typeof window !== 'undefined' && window.location.search.includes('remote=')) {
            window.history.replaceState({}, '', window.location.pathname);
          }
        }}
      />
    );
  }

  const hasAnyHistory =
    Object.keys(dialogues).length > 0 || messages.length > 0 || logs.length > 0;

  function handleClearAllHistory() {
    const hadHistory =
      Object.keys(dialogues).length > 0 || messages.length > 0 || logs.length > 0;
    setDialogues({});
    setMessages([]);
    setLogs([]);
    try {
      localStorage.removeItem(STORAGE_KEYS.dialogues);
      localStorage.removeItem(STORAGE_KEYS.messages);
      localStorage.removeItem(STORAGE_KEYS.logs);
    } catch {
      // Ignorar almacenamiento bloqueado
    }
    setBannerNotice({
      type: 'info',
      text: hadHistory ? dict.banners.historyCleared : dict.banners.historyAlreadyEmpty,
    });
  }

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPopState = () => {
      setActiveGuideSlug(resolveGuideSlug(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const guide = activeGuideSlug ? THEMATIC_GUIDES[lang]?.[activeGuideSlug] : null;
    document.title = guide ? guide.seoTitle : dict.seo.title;
    const metaDesc = document.querySelector('meta[name="description"]');
    if (metaDesc) {
      metaDesc.setAttribute('content', guide ? guide.seoDescription : dict.seo.description);
    }
  }, [activeGuideSlug, lang, dict.seo]);

  function navigateToGuide(slug: GuideSlug | null) {
    setActiveGuideSlug(slug);
    setActiveTab('devices');
    if (typeof window !== 'undefined') {
      const langParam = new URLSearchParams(window.location.search).get('lang');
      const search = langParam ? `?lang=${encodeURIComponent(langParam)}` : '';
      const targetPath = slug ? `/${slug}${search}` : `/${search}`;
      if (window.location.pathname + window.location.search !== targetPath) {
        window.history.pushState({}, '', targetPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleStartInstantDemo(customTopic?: string) {
    if (isDialoguing) return;
    unlockDialogueAudio();

    const topicToRun =
      typeof customTopic === 'string' && customTopic.trim()
        ? customTopic.trim()
        : dict.hero.demoStarterTopic;

    const demoId = 'demo-instant-friend';
    const existingDemo = devices.find((d) => d.id === demoId);
    const demoDevice: BluetoothDeviceModel = existingDemo
      ? { ...existingDemo, connected: true, hasInstalledAI: true }
      : {
          id: demoId,
          name: dict.hero.demoDeviceName,
          brandModel: dict.hero.demoDeviceBrand,
          kind: 'audio',
          address: 'DEMO-IA-01',
          connected: true,
          isPhysicalBLE: false,
          isDemo: true,
          transport: 'internet',
          rssi: -46,
          hasInstalledAI: true,
          aiProfile: {
            name: dict.hero.demoAiName,
            engine: dict.hero.demoAiEngine,
            capabilities: [
              dict.origins.delegatedCap1,
              dict.origins.delegatedCap2,
              dict.origins.delegatedCap3,
            ],
            persona: dict.hero.demoAiPersona,
          },
          state: {
            power: true,
            volume: 42,
            mute: false,
            brightness: 75,
            mode: 'Estándar',
            source: 'Spotify',
            spatialAudio: true,
            sleepTimer: 0,
            playback: 'playing',
            batteryLevel: 92,
          },
          gattServices: [
            '0x1800 · Generic Access',
            '0x180F · Battery Service',
            '0xA910 · AI Dialogue Bridge',
          ],
          lastSyncAt: nowTime(),
        };

    setDevices((prev) =>
      existingDemo
        ? prev.map((d) => (d.id === demoId ? demoDevice : d))
        : [demoDevice, ...prev]
    );
    setSelectedDeviceId(demoId);
    setActiveTab('dialogue');

    if (customTopic || !dialogues[demoId]?.turns?.length) {
      void handleStartDialogue(topicToRun, demoDevice);
    }
  }

  const navItems: { id: ActiveTab; label: string }[] = [
    { id: 'devices', label: dict.nav.devices },
    { id: 'dialogue', label: dict.nav.dialogue },
    { id: 'control', label: dict.nav.control },
    { id: 'logs', label: dict.nav.logs },
  ];

  return (
    <div className="min-h-screen flex flex-col text-slate-100">
      {/* Top Bar: marca, navegación, idioma visible, limpiar historial y acción principal */}
      <header className="sticky top-0 z-30 bg-[#0c0f16]/90 backdrop-blur-md border-b border-white/[0.08] px-4 sm:px-6 py-3 flex items-center justify-between gap-4 lg:gap-8">
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            navigateToGuide(null);
          }}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-sm"
        >
          DialogIA
        </a>

        <nav className="hidden lg:flex items-center gap-6" aria-label={dict.nav.mainAria}>
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`text-sm font-medium transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer pb-1 border-b-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-t-sm ${
                activeTab === item.id
                  ? 'text-white border-blue-500'
                  : item.id === 'dialogue'
                    ? 'text-blue-300 border-transparent hover:text-white'
                    : 'text-slate-400 border-transparent hover:text-slate-100'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>

        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          <LanguageSelector showIcon />
          <button
            type="button"
            onClick={handleClearAllHistory}
            title={dict.nav.clearHistoryTitle}
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
              hasAnyHistory
                ? 'text-slate-200 hover:text-rose-200 bg-[#090c11] border-white/[0.12] hover:border-rose-800/80'
                : 'text-slate-400 hover:text-slate-200 bg-[#090c11]/70 border-white/[0.08]'
            }`}
          >
            <Trash2 className="w-3.5 h-3.5 shrink-0" />
            <span>{dict.nav.clearHistory}</span>
          </button>
          <button
            type="button"
            onClick={() => setPairModalOpen(true)}
            className="px-3.5 sm:px-4 py-2 text-xs font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 transition-colors duration-150 shadow-sm shadow-blue-950/50 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            {dict.nav.pairDevice}
          </button>
        </div>
      </header>

      {/* Navegación compacta y acceso rápido en pantallas medianas y pequeñas */}
      <div className="lg:hidden bg-[#0c0f16] border-b border-white/[0.08] px-4 py-2 flex items-center gap-2 overflow-x-auto">
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setActiveTab(item.id)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
              activeTab === item.id
                ? 'bg-blue-600 text-white'
                : item.id === 'dialogue'
                  ? 'text-blue-200 bg-blue-950/40 border border-blue-800/60 hover:bg-blue-900/40'
                  : 'text-slate-300 bg-white/[0.04] hover:bg-white/[0.08]'
            }`}
          >
            {item.label}
          </button>
        ))}
        <button
          type="button"
          onClick={handleClearAllHistory}
          title={dict.nav.clearHistoryTitle}
          className={`sm:hidden ml-auto inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors duration-150 cursor-pointer ${
            hasAnyHistory
              ? 'text-slate-200 hover:text-rose-200 bg-[#090c11] border-white/[0.12]'
              : 'text-slate-400 bg-[#090c11]/70 border-white/[0.08]'
          }`}
        >
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span>{dict.nav.clearHistory}</span>
        </button>
      </div>

      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        <DeviceSidebar
          devices={devices}
          selectedDeviceId={selectedDevice?.id || ''}
          onSelectDevice={(id) => setSelectedDeviceId(id)}
          onToggleConnection={handleToggleConnection}
          onRemoveDevice={handleRemoveDevice}
          onOpenPairModal={() => setPairModalOpen(true)}
          onStartInstantDemo={handleStartInstantDemo}
        />

        <main className="flex-1 min-w-0 p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          {bannerNotice && (
            <div
              className={`px-4 py-3 rounded-xl border text-sm flex items-center justify-between gap-4 ${
                bannerNotice.type === 'error'
                  ? 'bg-rose-950/50 border-rose-800/70 text-rose-200'
                  : 'bg-blue-950/40 border-blue-800/70 text-blue-100'
              }`}
            >
              <span>{bannerNotice.text}</span>
              <button
                type="button"
                onClick={() => setBannerNotice(null)}
                className="text-xs font-medium underline shrink-0 cursor-pointer"
              >
                {dict.common.hide}
              </button>
            </div>
          )}

          {(activeTab === 'devices' || activeTab === 'dialogue') && !selectedDevice && activeGuideSlug && (
            <TopicGuideDetail
              lang={lang}
              slug={activeGuideSlug}
              onBackHome={() => navigateToGuide(null)}
              onSelectGuide={(slug) => navigateToGuide(slug)}
              onTryCase={(demoPrompt) => handleStartInstantDemo(demoPrompt)}
              onPairDevice={() => setPairModalOpen(true)}
            />
          )}

          {(activeTab === 'devices' || activeTab === 'dialogue') && !selectedDevice && !activeGuideSlug && (
            <>
              <section className="bg-[#0e1219] border border-white/[0.08] rounded-xl overflow-hidden shadow-xl shadow-black/25">
                <div className="p-6 sm:px-8 sm:py-9 text-left space-y-4 bg-gradient-to-b from-white/[0.03] to-transparent">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-2 flex-1 min-w-0">
                      <p className="text-xs font-medium tracking-wider uppercase text-blue-400">
                        {dict.hero.eyebrow}
                      </p>
                      <JustifiedHeadline
                        text={dict.hero.title}
                        className="font-editorial text-white text-2xl sm:text-3xl font-semibold leading-[1.18]"
                      />
                    </div>
                    <div className="shrink-0 self-start sm:self-center">
                      <MiniDialogueBots onInteract={() => handleStartInstantDemo()} />
                    </div>
                  </div>
                  <p className="text-sm text-slate-300 leading-relaxed text-justify">
                    {dict.hero.subtitle}
                  </p>
                  <div className="flex flex-wrap items-center justify-start gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => handleStartInstantDemo()}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors duration-150 shadow-sm shadow-blue-950/60 cursor-pointer whitespace-nowrap"
                    >
                      <Play className="w-4 h-4 fill-current shrink-0" />
                      <span>{dict.hero.tryDemoCta}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setPairModalOpen(true)}
                      className="px-5 py-2.5 text-sm font-medium text-slate-100 bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.14] rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                    >
                      {dict.hero.pairCta}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setRemoteModeCode('');
                        setRemoteModeOpen(true);
                      }}
                      className="px-5 py-2.5 text-sm font-medium text-slate-200 bg-[#090c11] hover:bg-white/[0.06] border border-white/[0.12] rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                    >
                      {dict.hero.receiverCta}
                    </button>
                  </div>
                </div>

                <div className="border-t border-white/[0.08] bg-gradient-to-r from-blue-950/45 via-[#0f1624] to-[#0b0f18] p-6 sm:px-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <p className="text-xs font-medium uppercase tracking-wider text-blue-300">
                      {dict.hero.dialogueEyebrow}
                    </p>
                    <JustifiedHeadline
                      as="h2"
                      text={dict.hero.dialogueTitle}
                      className="font-display text-lg font-semibold text-white"
                    />
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed text-justify">
                      {dict.hero.dialogueBody}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleStartInstantDemo()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-blue-600/90 hover:bg-blue-500 rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer self-start md:self-center"
                  >
                    <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                    <span>{dict.hero.tryDemoCta}</span>
                  </button>
                </div>

                <div className="border-t border-white/[0.07] bg-[#0a0d13] p-6 sm:px-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <p className="text-xs font-medium text-slate-400">{dict.hero.logsEyebrow}</p>
                    <JustifiedHeadline
                      as="h2"
                      text={dict.hero.logsTitle}
                      className="font-display text-[15px] sm:text-base font-semibold text-slate-100"
                    />
                    <p className="text-xs text-slate-400 leading-relaxed text-justify">
                      {dict.hero.logsBody}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('logs')}
                    className="text-xs font-medium text-slate-400 hover:text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-center"
                  >
                    {dict.hero.logsCta}
                  </button>
                </div>
              </section>

              <TopicGuidesGrid
                lang={lang}
                onSelectGuide={(slug) => navigateToGuide(slug)}
              />
            </>
          )}

          {activeTab === 'devices' && selectedDevice && (
            <DeviceHardwarePanel
              device={selectedDevice}
              onUpdateState={(id, changes, label) => void applyStateChanges(id, changes, label)}
              onToggleConnection={(id) => void handleToggleConnection(id)}
              onRestartDevice={(id) => void handleRestartDevice(id)}
              onRemoveDevice={handleRemoveDevice}
              onRunAutonomous={() => void handleRunAutonomous()}
              onOpenDialogue={() => setActiveTab('dialogue')}
              onOpenControl={() => setActiveTab('control')}
              onAssignDelegatedAI={handleAssignDelegatedAI}
              isOptimizing={isOptimizing}
              isRestarting={restartingDeviceId === selectedDevice.id}
            />
          )}

          {activeTab === 'control' && (
            <AICommandPanel
              devices={devices}
              messages={messages}
              isSending={isSendingCommand}
              isOptimizing={isOptimizing}
              autoOptimizeEnabled={autoOptimizeEnabled}
              userActivity={userActivity}
              onChangeActivity={setUserActivity}
              onToggleAutoOptimize={() => setAutoOptimizeEnabled((v) => !v)}
              onSendCommand={handleSendCommand}
              onRunAutonomous={handleRunAutonomous}
              onApplySuggestion={handleApplySuggestion}
              onRevertMessage={handleRevertMessage}
              onClearMessages={() => setMessages([])}
            />
          )}

          {activeTab === 'dialogue' && selectedDevice && (
            <AIDialoguePanel
              devices={devices}
              selectedDevice={selectedDevice}
              onSelectDevice={(id) => setSelectedDeviceId(id)}
              onChangeTransport={handleChangeTransport}
              onAssignDelegatedAI={handleAssignDelegatedAI}
              session={dialogues[selectedDevice.id] || null}
              isDialoguing={isDialoguing}
              onStartDialogue={handleStartDialogue}
              onApplyConsensus={(acts) => void handleApplyConsensus(acts)}
              onClearDialogue={(deviceId) => {
                setDialogues((prev) => {
                  const next = { ...prev };
                  delete next[deviceId];
                  return next;
                });
              }}
              onSwitchToControl={() => setActiveTab('control')}
              onOpenPairModal={() => setPairModalOpen(true)}
              voiceQuota={voiceQuota}
              getAuthHeaders={() => getAuthHeaders()}
              onAudioConsumed={handleAudioConsumed}
              onOpenPlans={() => setPlansModalOpen(true)}
            />
          )}

          {activeTab === 'logs' && (
            <GattLogTable logs={logs} onClearLogs={() => setLogs([])} />
          )}
        </main>
      </div>

      <footer className="border-t border-white/[0.07] bg-[#0a0d13] px-6 py-3 space-y-2 text-xs text-slate-400">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span>{dict.footer.tagline}</span>
            <span className="inline-flex items-center gap-1.5">
              <span>{dict.footer.visitsLabel}</span>
              <strong className="text-slate-200 font-mono">
                {totalVisits !== null ? totalVisits.toLocaleString(locale) : '—'}
              </strong>
              {isOwnerExcluded && (
                <span
                  className="text-[10px] text-emerald-400 font-medium px-1.5 py-0.5 rounded bg-emerald-950/60 border border-emerald-500/30 tracking-tight"
                  title={dict.plans.adminExcluded}
                >
                  {dict.footer.excludedBadge}
                </span>
              )}
            </span>
            {showFooterContact ? (
              <span className="inline-flex items-center gap-2">
                <a
                  href={`mailto:${supportEmail}?subject=DialogIA%20-%20Contacto`}
                  className="text-blue-400 hover:text-blue-300 underline underline-offset-2"
                >
                  {supportEmail}
                </a>
                <button
                  type="button"
                  onClick={() => setShowFooterContact(false)}
                  className="text-slate-500 hover:text-slate-300 cursor-pointer"
                >
                  {dict.footer.hideContact}
                </button>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setShowFooterContact(true)}
                className="text-slate-300 hover:text-white underline underline-offset-2 cursor-pointer"
              >
                {dict.footer.contactBtn}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <span>
              {voiceQuota.unlimited
                ? dict.footer.voiceUnlimited
                : `${fmt(dict.footer.voiceFreeToday, {
                    remaining: voiceQuota.remaining ?? 0,
                    limit: voiceQuota.limit,
                  })}${voiceQuota.voiceCredits > 0 ? ` (+${voiceQuota.voiceCredits})` : ''}`}
            </span>
            <button
              type="button"
              onClick={() => setPlansModalOpen(true)}
              className="text-blue-400 hover:text-blue-300 font-medium underline underline-offset-2 cursor-pointer"
            >
              {authUser?.email ? `${authUser.email} · ${dict.footer.plansShort}` : dict.footer.plansAccount}
            </button>
            <LanguageSelector compact />
          </div>
        </div>

        <nav
          aria-label={GUIDE_UI_BY_LANG[lang]?.sectionEyebrow || 'Guías'}
          className="pt-2 border-t border-white/[0.05] flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-400"
        >
          <span className="text-slate-500">{GUIDE_UI_BY_LANG[lang]?.footerLabel}</span>
          {GUIDE_SLUGS.map((slug) => (
            <a
              key={slug}
              href={`/${slug}`}
              onClick={(e) => {
                e.preventDefault();
                setSelectedDeviceId('');
                navigateToGuide(slug);
              }}
              className={`hover:text-slate-200 transition-colors ${
                activeGuideSlug === slug ? 'text-blue-400 font-medium' : ''
              }`}
            >
              {THEMATIC_GUIDES[lang]?.[slug]?.eyebrow}
            </a>
          ))}
        </nav>
      </footer>

      <BluetoothPairModal
        isOpen={pairModalOpen}
        onClose={() => setPairModalOpen(false)}
        onScanPhysicalBLE={handleScanPhysicalBLE}
        onConnectClassicSerial={handleConnectClassicSerial}
        onAddVirtualDevice={handleAddVirtualDevice}
        onOpenSelfAsRemote={(code) => {
          setRemoteModeCode(code);
          setRemoteModeOpen(true);
        }}
      />

      <PlansModal
        isOpen={plansModalOpen}
        onClose={() => setPlansModalOpen(false)}
        user={authUser}
        profile={userProfile}
        voiceQuota={voiceQuota}
        totalVisits={totalVisits}
        isOwnerExcluded={isOwnerExcluded}
        onToggleOwnerExcluded={handleToggleOwnerExcluded}
        getAuthHeaders={() => getAuthHeaders()}
        onRefreshQuotaAndProfile={() => refreshQuotaAndProfile(authUser)}
      />

      <OfflineIndicator />
    </div>
  );
}
