import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Bluetooth,
  Bot,
  Check,
  Cpu,
  Globe,
  Loader2,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import {
  AIAction,
  BluetoothDeviceModel,
  DeviceTransport,
  DialogueSession,
  DialogueTurn,
} from '../types/bluetooth';

import { VoiceQuotaStatus } from './PlansModal';
import { VoiceMicButton } from './VoiceMicButton';

let sharedDialogueAudio: HTMLAudioElement | null = null;

export function getSharedDialogueAudio(): HTMLAudioElement {
  if (!sharedDialogueAudio) {
    sharedDialogueAudio = new Audio();
  }
  return sharedDialogueAudio;
}

export function unlockDialogueAudio(): void {
  try {
    const audio = getSharedDialogueAudio();
    audio.src =
      'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
    void audio.play().catch(() => undefined);
  } catch {
    // Ignorar si el navegador restringe la precarga silenciosa
  }
}

interface AIDialoguePanelProps {
  devices: BluetoothDeviceModel[];
  selectedDevice: BluetoothDeviceModel;
  onSelectDevice: (id: string) => void;
  onChangeTransport: (deviceId: string, transport: DeviceTransport) => void;
  onAssignDelegatedAI: (deviceId: string, aiName: string, persona: string) => void;
  session: DialogueSession | null;
  isDialoguing: boolean;
  onStartDialogue: (topic: string) => Promise<void>;
  onApplyConsensus: (actions: AIAction[]) => void;
  onClearDialogue: (deviceId: string) => void;
  onSwitchToControl: () => void;
  onOpenPairModal?: () => void;
  voiceQuota: VoiceQuotaStatus;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onAudioConsumed: (quotaInfo?: {
    remaining: number | null;
    usedCredit?: boolean;
    slotType?: 'unlimited' | 'unlocked' | 'free' | 'credit';
  }) => Promise<void> | void;
  onOpenPlans: () => void;
}

export function AIDialoguePanel({
  devices,
  selectedDevice,
  onSelectDevice,
  onChangeTransport,
  onAssignDelegatedAI,
  session,
  isDialoguing,
  onStartDialogue,
  onApplyConsensus,
  onClearDialogue,
  onSwitchToControl,
  onOpenPairModal,
  voiceQuota,
  getAuthHeaders,
  onAudioConsumed,
  onOpenPlans,
}: AIDialoguePanelProps) {
  const { lang, dict, fmt } = useI18n();
  const [topic, setTopic] = useState('');
  const [delegatedName, setDelegatedName] = useState('');
  const [autoVoice, setAutoVoice] = useState<boolean>(() => {
    try {
      return localStorage.getItem('nexoble_dialogue_autovoice') !== 'false';
    } catch {
      return true;
    }
  });
  const [audioLoadingId, setAudioLoadingId] = useState<string | null>(null);
  const [playingId, setPlayingId] = useState<string | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const [quotaReachedNotice, setQuotaReachedNotice] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioUrlRef = useRef<string | null>(null);
  const wasDialoguingRef = useRef(false);
  const prevTurnsLenRef = useRef(0);

  const aiCapableDevices = devices.filter((d) => d.hasInstalledAI && d.connected);
  const currentTransport: DeviceTransport = selectedDevice.transport || 'bluetooth';

  function unlockAudioElement() {
    if (!autoVoice) return;
    audioRef.current = getSharedDialogueAudio();
    unlockDialogueAudio();
  }

  function stopAudioPlayback() {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (audioUrlRef.current) {
      URL.revokeObjectURL(audioUrlRef.current);
      audioUrlRef.current = null;
    }
    setPlayingId(null);
  }

  useEffect(() => {
    return () => {
      stopAudioPlayback();
    };
  }, []);

  useEffect(() => {
    stopAudioPlayback();
    setAudioError(null);
    prevTurnsLenRef.current = session?.turns.length ?? 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDevice.id]);

  async function playAudioFromEndpoint(targetId: string, body: Record<string, unknown>) {
    if (playingId === targetId) {
      stopAudioPlayback();
      return;
    }

    stopAudioPlayback();
    setAudioError(null);
    setQuotaReachedNotice(false);
    setAudioLoadingId(targetId);

    try {
      const authHeaders = await getAuthHeaders();
      const res = await fetch('/api/ai/dialogue-audio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...authHeaders,
        },
        body: JSON.stringify({ ...body, lang }),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 402 || data?.code === 'VOICE_QUOTA_REACHED') {
        setQuotaReachedNotice(true);
        await onAudioConsumed({ remaining: 0, usedCredit: false });
        throw new Error(data?.error || dict.dialogue.audioErrQuota);
      }
      if (!res.ok || !data?.audioBase64) {
        throw new Error(data?.error || dict.dialogue.audioErrGen);
      }

      if (data.quota) {
        await onAudioConsumed({
          remaining: data.quota.remaining ?? null,
          usedCredit: Boolean(data.quota.usedCredit),
          slotType: data.quota.slotType,
        });
      }

      const binary = atob(data.audioBase64 as string);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: data.mimeType || 'audio/wav' });
      const url = URL.createObjectURL(blob);
      audioUrlRef.current = url;

      if (!audioRef.current) {
        audioRef.current = getSharedDialogueAudio();
      }
      const audio = audioRef.current;
      audio.src = url;
      audio.onended = () => {
        stopAudioPlayback();
      };
      audio.onerror = () => {
        stopAudioPlayback();
        setAudioError(dict.dialogue.audioErrPlayback);
      };

      setPlayingId(targetId);
      await audio.play();
    } catch (err) {
      stopAudioPlayback();
      const rawMsg = err instanceof Error ? err.message : '';
      if (err instanceof DOMException && err.name === 'NotAllowedError') {
        setAudioError(dict.dialogue.audioErrUnlock);
      } else {
        setAudioError(
          rawMsg && !rawMsg.toLowerCase().includes('failed to fetch')
            ? rawMsg
            : dict.dialogue.audioErrNetwork
        );
      }
    } finally {
      setAudioLoadingId((curr) => (curr === targetId ? null : curr));
    }
  }

  function handlePlayFullDialogue(turnsToPlay?: DialogueTurn[]) {
    const turns = turnsToPlay || session?.turns.slice(-4) || [];
    if (turns.length === 0) return;
    const quotaKey = turns[0]?.id || 'dialogue-batch';
    void playAudioFromEndpoint('full-dialogue', {
      quotaKey,
      turns: turns.map((t) => ({
        speaker: t.speaker,
        speakerName: t.speakerName,
        message: t.message,
      })),
    });
  }

  function handlePlaySingleTurn(turn: DialogueTurn) {
    const allTurns = session?.turns || [];
    const idx = allTurns.findIndex((t) => t.id === turn.id);
    const batchStart = idx >= 0 ? Math.floor(idx / 4) * 4 : -1;
    const quotaKey = batchStart >= 0 && allTurns[batchStart] ? allTurns[batchStart].id : turn.id;
    void playAudioFromEndpoint(turn.id, {
      quotaKey,
      singleTurn: {
        speaker: turn.speaker,
        speakerName: turn.speakerName,
        message: turn.message,
      },
    });
  }

  useEffect(() => {
    const currentLen = session?.turns.length ?? 0;
    if (wasDialoguingRef.current && !isDialoguing && currentLen > prevTurnsLenRef.current) {
      const addedCount = currentLen - prevTurnsLenRef.current;
      const newTurns = session?.turns.slice(-Math.min(addedCount, 6)) ?? [];
      if (autoVoice && newTurns.length > 0) {
        handlePlayFullDialogue(newTurns);
      }
    }
    wasDialoguingRef.current = isDialoguing;
    prevTurnsLenRef.current = currentLen;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isDialoguing, session?.turns.length, autoVoice]);

  async function triggerDialogueWithVoiceUnlock(text: string) {
    unlockAudioElement();
    await onStartDialogue(text);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (isDialoguing || !selectedDevice.connected || !selectedDevice.hasInstalledAI) return;
    const text = topic.trim() || dict.dialogue.presetTopics[0];
    setTopic('');
    await triggerDialogueWithVoiceUnlock(text);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-white/[0.08]">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-white tracking-tight">
            {dict.dialogue.title}
          </h1>
          <p className="text-sm text-slate-400 mt-1 leading-relaxed text-justify">
            {dict.dialogue.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-[#0e1219] border border-white/[0.08] rounded-lg">
            {([
              { id: 'bluetooth', label: dict.dialogue.transportBt, Icon: Bluetooth },
              { id: 'internet', label: dict.dialogue.transportNet, Icon: Globe },
              { id: 'hybrid', label: dict.dialogue.transportHybrid, Icon: ArrowLeftRight },
            ] as const).map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => onChangeTransport(selectedDevice.id, id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                  currentTransport === id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          <select
            id="ai-device-select"
            aria-label={dict.dialogue.selectDeviceAria}
            value={selectedDevice.id}
            onChange={(e) => onSelectDevice(e.target.value)}
            className="px-3 py-2 text-sm bg-[#0e1219] text-slate-100 border border-white/[0.1] rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            {devices.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name} {d.hasInstalledAI ? dict.dialogue.withAiTag : dict.dialogue.noAiTag}
              </option>
            ))}
          </select>
        </div>
      </div>

      {!selectedDevice.connected ? (
        <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 sm:p-8 text-left shadow-lg shadow-black/20 space-y-2">
          <p className="font-display text-lg font-medium text-white">
            {fmt(dict.dialogue.deviceDisconnectedTitle, { name: selectedDevice.name })}
          </p>
          <p className="text-sm text-slate-400 leading-relaxed text-justify">
            {dict.dialogue.deviceDisconnectedBody}
          </p>
        </div>
      ) : !selectedDevice.hasInstalledAI ? (
        <div className="bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 sm:p-8 space-y-5 shadow-xl shadow-black/20">
          <div className="text-left space-y-3">
            <div className="w-11 h-11 rounded-lg bg-amber-950/50 text-amber-300 border border-amber-800/70 flex items-center justify-center">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-semibold text-white">
                {fmt(dict.dialogue.noAiTitle, { name: selectedDevice.name })}
              </h2>
              <p className="text-sm text-slate-400 mt-1.5 leading-relaxed text-justify">
                {dict.dialogue.noAiBody}
              </p>
            </div>
          </div>

          <div className="bg-[#090c11] border border-white/[0.08] rounded-lg p-4 space-y-3">
            <label htmlFor="delegated-ai-name" className="block text-xs font-medium text-slate-300">
              {fmt(dict.dialogue.delegatedNameLabel, { name: selectedDevice.name })}
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                id="delegated-ai-name"
                type="text"
                value={delegatedName}
                onChange={(e) => setDelegatedName(e.target.value)}
                placeholder={fmt(dict.dialogue.delegatedPlaceholder, { name: selectedDevice.name })}
                className="flex-1 px-3 py-2 text-sm bg-[#0e1219] text-slate-100 border border-white/[0.1] rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <button
                type="button"
                onClick={() => {
                  const cleanName = delegatedName.trim() || `${dict.common.assistantPrefix} ${selectedDevice.name}`;
                  const persona =
                    selectedDevice.kind === 'tv'
                      ? fmt(dict.origins.delegatedTvPersona, { name: selectedDevice.name })
                      : fmt(dict.origins.delegatedPersona, { name: selectedDevice.name });
                  onAssignDelegatedAI(selectedDevice.id, cleanName, persona);
                  setDelegatedName('');
                }}
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg whitespace-nowrap cursor-pointer"
              >
                {dict.dialogue.assignDelegated}
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-start gap-2.5 pt-1">
            <button
              type="button"
              onClick={onSwitchToControl}
              className="px-4 py-2 text-xs font-medium text-slate-200 bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.09] rounded-lg cursor-pointer"
            >
              {dict.dialogue.controlOnlyBtn}
            </button>
            {aiCapableDevices.map((d) => (
              <button
                key={d.id}
                type="button"
                onClick={() => onSelectDevice(d.id)}
                className="px-4 py-2 text-xs font-medium text-slate-300 bg-[#090c11] hover:bg-white/[0.06] border border-white/[0.08] rounded-lg cursor-pointer"
              >
                {fmt(dict.dialogue.switchTo, { name: d.name })}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          <div className="xl:col-span-4 bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 space-y-5 shadow-xl shadow-black/20">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-lg bg-blue-950/50 text-blue-400 border border-blue-800/70 shrink-0">
                <Cpu className="w-5 h-5" />
              </div>
              <div>
                <p className="text-xs text-slate-400">{dict.dialogue.detectedAi}</p>
                <h2 className="font-display text-base font-semibold text-white">{selectedDevice.aiProfile?.name}</h2>
                <p className="text-xs font-mono text-slate-400 mt-0.5">{selectedDevice.aiProfile?.engine}</p>
              </div>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed text-justify">{selectedDevice.aiProfile?.persona}</p>

            <div className="pt-4 border-t border-white/[0.07] space-y-2">
              <p className="text-xs font-medium text-slate-300">{dict.dialogue.sharedCapabilities}</p>
              <ul className="text-xs text-slate-400 space-y-1.5">
                {selectedDevice.aiProfile?.capabilities.map((cap) => (
                  <li key={cap}>· {cap}</li>
                ))}
              </ul>
            </div>

            <div className="pt-4 border-t border-white/[0.07] space-y-2">
              <p className="text-xs font-medium text-slate-300">{dict.dialogue.suggestedTopics}</p>
              <div className="space-y-1.5">
                {dict.dialogue.presetTopics.map((t) => (
                  <button
                    key={t}
                    type="button"
                    disabled={isDialoguing}
                    onClick={() => void triggerDialogueWithVoiceUnlock(t)}
                    className="w-full text-left px-3 py-2 text-xs text-slate-200 bg-[#090c11] hover:bg-white/[0.05] border border-white/[0.08] rounded-lg transition-colors duration-150 cursor-pointer disabled:opacity-50"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="xl:col-span-8 bg-[#0e1219] border border-white/[0.08] rounded-xl flex flex-col min-h-[540px] max-h-[700px] shadow-xl shadow-black/20">
            <div className="px-6 py-4 border-b border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-medium text-slate-100">
                <Bot className="w-4 h-4 text-slate-300" />
                <span>Nexo IA</span>
                <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
                <span className="text-blue-400">{selectedDevice.aiProfile?.name}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const next = !autoVoice;
                    setAutoVoice(next);
                    try {
                      localStorage.setItem('nexoble_dialogue_autovoice', String(next));
                    } catch {
                      // Ignorar storage bloqueado
                    }
                  }}
                  title={dict.dialogue.autoVoiceTitle}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer whitespace-nowrap ${
                    autoVoice
                      ? 'bg-emerald-950/50 text-emerald-300 border-emerald-800/70'
                      : 'bg-[#090c11] text-slate-400 border-white/[0.08] hover:text-slate-200'
                  }`}
                >
                  {autoVoice ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                  <span>{dict.dialogue.autoVoice}</span>
                </button>

                {session && session.turns.length > 0 && (
                  <>
                    <button
                      type="button"
                      disabled={audioLoadingId === 'full-dialogue'}
                      onClick={() => handlePlayFullDialogue()}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors duration-150 cursor-pointer whitespace-nowrap disabled:opacity-60 ${
                        playingId === 'full-dialogue'
                          ? 'bg-rose-950/70 text-rose-200 border-rose-800 hover:bg-rose-900/70'
                          : 'bg-blue-600 text-white border-blue-500 hover:bg-blue-500'
                      }`}
                    >
                      {audioLoadingId === 'full-dialogue' ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : playingId === 'full-dialogue' ? (
                        <Square className="w-3 h-3 fill-current" />
                      ) : (
                        <Volume2 className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {audioLoadingId === 'full-dialogue'
                          ? dict.dialogue.generatingAudio
                          : playingId === 'full-dialogue'
                            ? dict.dialogue.stopAudio
                            : dict.dialogue.listenDialogue}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        stopAudioPlayback();
                        setAudioError(null);
                        onClearDialogue(selectedDevice.id);
                      }}
                      title={dict.dialogue.clearHistoryTitle}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-rose-200 bg-[#090c11] border border-white/[0.08] hover:border-rose-900 rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>{dict.dialogue.clearHistory}</span>
                    </button>
                  </>
                )}
              </div>
            </div>

            <div className="px-6 py-2.5 border-b border-white/[0.06] bg-[#090c11]/70 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                {voiceQuota.unlimited
                  ? dict.dialogue.quotaUnlimited
                  : `${fmt(dict.dialogue.quotaFree, {
                      remaining: voiceQuota.remaining ?? 0,
                      limit: voiceQuota.limit,
                    })}${
                      voiceQuota.voiceCredits > 0
                        ? fmt(dict.dialogue.quotaCredits, { credits: voiceQuota.voiceCredits })
                        : ''
                    }${dict.dialogue.quotaTextUnlimited}`}
              </span>
              <button
                type="button"
                onClick={onOpenPlans}
                className="text-blue-400 hover:text-blue-300 font-medium underline underline-offset-2 cursor-pointer"
              >
                {dict.dialogue.plansLink}
              </button>
            </div>

            {audioError && (
              <div className="mx-6 mt-4 px-3 py-2.5 text-xs text-amber-200 bg-amber-950/50 border border-amber-800/70 rounded-lg flex flex-wrap items-center justify-between gap-2">
                <span className="flex-1 min-w-[200px]">{audioError}</span>
                <div className="flex items-center gap-3 shrink-0">
                  {quotaReachedNotice && (
                    <button
                      type="button"
                      onClick={onOpenPlans}
                      className="px-2.5 py-1 text-[11px] font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-md cursor-pointer"
                    >
                      {dict.dialogue.seePlans}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setAudioError(null);
                      setQuotaReachedNotice(false);
                    }}
                    className="underline cursor-pointer"
                  >
                    {dict.common.close}
                  </button>
                </div>
              </div>
            )}

            {selectedDevice.isDemo && (
              <div className="px-6 py-2.5 border-b border-blue-500/20 bg-blue-950/25 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-200">
                <span>{dict.dialogue.demoNotice}</span>
                {onOpenPairModal && (
                  <button
                    type="button"
                    onClick={onOpenPairModal}
                    className="text-blue-400 hover:text-blue-300 font-semibold underline underline-offset-2 whitespace-nowrap cursor-pointer"
                  >
                    {dict.dialogue.demoPairRealBtn}
                  </button>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-6 space-y-4">
              {(!session || session.turns.length === 0) && isDialoguing ? (
                <div className="py-10 flex items-center gap-3 text-sm text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin text-blue-400 shrink-0" />
                  <span>{dict.dialogue.dialoguing}</span>
                </div>
              ) : !session || session.turns.length === 0 ? (
                <div className="py-8 text-left space-y-2.5">
                  <p className="font-display text-base font-medium text-white">{dict.dialogue.emptyTitle}</p>
                  <p className="text-xs text-slate-400 leading-relaxed text-justify">
                    {dict.dialogue.emptyBody}
                  </p>
                  <p className="text-[11px] text-slate-500 leading-relaxed text-justify">
                    {dict.dialogue.localPrivacyNote}
                  </p>
                </div>
              ) : (
                <>
                  {session.turns.map((turn) => {
                    const isLocal = turn.speaker === 'local_ai';
                    const isThisPlaying = playingId === turn.id;
                    const isThisLoading = audioLoadingId === turn.id;
                    return (
                      <div
                        key={turn.id}
                        className={`flex flex-col ${isLocal ? 'items-start' : 'items-end'}`}
                      >
                        <div
                          className={`max-w-[88%] rounded-xl px-4 py-3 border ${
                            isLocal
                              ? 'bg-[#090c11] border-white/[0.08] text-slate-100'
                              : 'bg-blue-950/35 border-blue-900/60 text-slate-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-4 mb-1.5">
                            <span className="text-xs font-semibold text-slate-200">{turn.speakerName}</span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={isThisLoading}
                                onClick={() => handlePlaySingleTurn(turn)}
                                aria-label={isThisPlaying ? dict.dialogue.stopMsgAria : dict.dialogue.hearMsgAria}
                                className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium rounded border border-white/[0.1] bg-[#0e1219] text-slate-300 hover:text-white hover:bg-white/[0.07] cursor-pointer disabled:opacity-50"
                              >
                                {isThisLoading ? (
                                  <Loader2 className="w-3 h-3 animate-spin" />
                                ) : isThisPlaying ? (
                                  <Square className="w-2.5 h-2.5 fill-current text-rose-400" />
                                ) : (
                                  <Volume2 className="w-3 h-3 text-blue-400" />
                                )}
                                <span>{isThisPlaying ? dict.dialogue.stopShort : dict.dialogue.hearShort}</span>
                              </button>
                              <span className="text-[11px] font-mono text-slate-500">{turn.timestamp}</span>
                            </div>
                          </div>
                          <p className="text-sm leading-relaxed text-slate-200 text-justify">{turn.message}</p>
                          <p className="mt-2 pt-2 border-t border-white/[0.07] text-[11px] font-mono text-slate-400 truncate">
                            {turn.blePacketPreview}
                          </p>
                        </div>
                      </div>
                    );
                  })}

                  {session.consensusSummary && (
                    <div className="mt-4 bg-[#090c11] border border-white/[0.09] text-slate-100 rounded-xl p-5 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <h3 className="font-display text-sm font-semibold text-white">{dict.dialogue.consensusTitle}</h3>
                        {session.agreedActions && session.agreedActions.length > 0 && (
                          session.applied ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-400 font-medium">
                              <Check className="w-3.5 h-3.5" />
                              <span>{dict.dialogue.applied}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => onApplyConsensus(session.agreedActions || [])}
                              className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-lg transition-colors duration-150 cursor-pointer"
                            >
                              {dict.dialogue.applyAgreed}
                            </button>
                          )
                        )}
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed text-justify">{session.consensusSummary}</p>
                      {session.agreedActions && session.agreedActions.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                          {session.agreedActions.map((act, idx) => (
                            <div
                              key={`${act.deviceId}-${idx}`}
                              className="bg-[#111621] border border-white/[0.07] rounded-lg px-3 py-2 text-xs"
                            >
                              <p className="font-medium text-white">{act.deviceName}</p>
                              <p className="font-mono text-[11px] text-blue-400 mt-0.5">
                                {Object.entries(act.changes)
                                  .filter(([, v]) => v !== undefined)
                                  .map(([k, v]) => `${k}=${String(v)}`)
                                  .join(' · ')}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>

            <div className="border-t border-white/[0.07]">
              {micError && (
                <div className="px-4 pt-3 flex items-center justify-between gap-2 text-xs text-amber-200">
                  <span>{micError}</span>
                  <button
                    type="button"
                    onClick={() => setMicError(null)}
                    className="underline cursor-pointer shrink-0"
                  >
                    {dict.common.close}
                  </button>
                </div>
              )}
              <form onSubmit={handleSubmit} className="p-4 flex items-center gap-2.5 sm:gap-3">
                <input
                  type="text"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder={fmt(dict.dialogue.topicPlaceholder, {
                    aiName: selectedDevice.aiProfile?.name || dict.common.remoteAiDefault,
                  })}
                  disabled={isDialoguing}
                  className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-[#090c11] text-slate-100 border border-white/[0.09] rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <VoiceMicButton
                  disabled={isDialoguing || !selectedDevice.connected || !selectedDevice.hasInstalledAI}
                  onBeforeStop={unlockAudioElement}
                  onError={setMicError}
                  onTranscript={(spoken) => {
                    if (isDialoguing || !selectedDevice.connected || !selectedDevice.hasInstalledAI) return;
                    setTopic('');
                    return triggerDialogueWithVoiceUnlock(spoken);
                  }}
                />
                <button
                  type="submit"
                  disabled={isDialoguing}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  <span>{isDialoguing ? dict.dialogue.dialoguing : dict.dialogue.exchangeIdeas}</span>
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
