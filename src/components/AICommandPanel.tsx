import { useState } from 'react';
import { ArrowRight, Bot, RotateCcw, Send, Sparkles, Trash2, Wand2 } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { BluetoothDeviceModel, CommandMessage } from '../types/bluetooth';
import { VoiceMicButton } from './VoiceMicButton';

interface AICommandPanelProps {
  devices: BluetoothDeviceModel[];
  messages: CommandMessage[];
  isSending: boolean;
  isOptimizing: boolean;
  autoOptimizeEnabled: boolean;
  userActivity: string;
  onChangeActivity: (activity: string) => void;
  onToggleAutoOptimize: () => void;
  onSendCommand: (prompt: string) => Promise<void>;
  onRunAutonomous: (mode?: 'apply' | 'suggest') => Promise<void>;
  onApplySuggestion: (messageId: string, suggestionId: string) => Promise<void>;
  onRevertMessage: (messageId: string) => void;
  onClearMessages: () => void;
}

export function AICommandPanel({
  devices,
  messages,
  isSending,
  isOptimizing,
  autoOptimizeEnabled,
  userActivity,
  onChangeActivity,
  onToggleAutoOptimize,
  onSendCommand,
  onRunAutonomous,
  onApplySuggestion,
  onRevertMessage,
  onClearMessages,
}: AICommandPanelProps) {
  const { dict, fmt } = useI18n();
  const [input, setInput] = useState('');
  const [micError, setMicError] = useState<string | null>(null);
  const connectedDevices = devices.filter((d) => d.connected);
  const firstTv = connectedDevices.find((d) => d.kind === 'tv');
  const firstPhone = connectedDevices.find((d) => d.kind === 'phone');
  const firstAudio = connectedDevices.find((d) => d.kind === 'audio');
  const firstOther = connectedDevices.find((d) => d.kind === 'ble_real' || d.kind === 'light');

  const contextualQuickCommands: string[] = [];
  if (firstTv && firstPhone) {
    contextualQuickCommands.push(fmt(dict.command.quickTvPhone1, { tv: firstTv.name }));
    contextualQuickCommands.push(fmt(dict.command.quickTvPhone2, { phone: firstPhone.name }));
  } else if (firstAudio) {
    contextualQuickCommands.push(fmt(dict.command.quickAudio1, { audio: firstAudio.name }));
    contextualQuickCommands.push(fmt(dict.command.quickAudio2, { audio: firstAudio.name }));
  } else if (firstTv) {
    contextualQuickCommands.push(fmt(dict.command.quickTv1, { tv: firstTv.name }));
    contextualQuickCommands.push(fmt(dict.command.quickTv2, { tv: firstTv.name }));
  } else if (firstPhone) {
    contextualQuickCommands.push(fmt(dict.command.quickPhone1, { phone: firstPhone.name }));
    contextualQuickCommands.push(fmt(dict.command.quickPhone2, { phone: firstPhone.name }));
  } else if (firstOther) {
    contextualQuickCommands.push(fmt(dict.command.quickOther1, { device: firstOther.name }));
  }
  if (firstAudio && (firstTv || firstPhone) && contextualQuickCommands.length < 3) {
    contextualQuickCommands.push(fmt(dict.command.quickAudio1, { audio: firstAudio.name }));
  }
  if (connectedDevices.length > 0 && contextualQuickCommands.length < 4) {
    contextualQuickCommands.push(
      fmt(dict.command.quickAll, { names: connectedDevices.map((d) => d.name).join(', ') })
    );
  }
  if (connectedDevices.length > 0 && contextualQuickCommands.length < 4) {
    contextualQuickCommands.push(
      fmt(dict.command.quickRestart, { device: connectedDevices[0].name })
    );
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;
    setInput('');
    await onSendCommand(trimmed);
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      <div className="xl:col-span-8 bg-[#0e1219] border border-white/[0.08] rounded-xl flex flex-col min-h-[560px] max-h-[720px] shadow-xl shadow-black/20">
        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-lg font-semibold text-white">{dict.command.title}</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              {connectedDevices.length > 0
                ? fmt(dict.command.actingOn, { names: connectedDevices.map((d) => d.name).join(', ') })
                : dict.command.noConnected}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {fmt(dict.command.activeCount, { count: connectedDevices.length })}
            </span>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={onClearMessages}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-rose-200 bg-[#090c11] border border-white/[0.08] hover:border-rose-900 rounded-lg transition-colors duration-150 cursor-pointer whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>{dict.command.clearHistory}</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {messages.length === 0 ? (
            <div className="py-6 text-left space-y-4">
              <div className="w-10 h-10 rounded-lg bg-white/[0.05] border border-white/[0.08] text-slate-200 flex items-center justify-center">
                <Bot className="w-5 h-5" />
              </div>
              <div>
                <p className="font-display text-base font-medium text-white">
                  {connectedDevices.length > 0
                    ? dict.command.emptyConnectedTitle
                    : dict.command.emptyDisconnectedTitle}
                </p>
                <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
                  {connectedDevices.length > 0
                    ? dict.command.emptyConnectedBody
                    : dict.command.emptyDisconnectedBody}
                </p>
              </div>
              {contextualQuickCommands.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 text-left">
                  {contextualQuickCommands.map((cmd) => (
                    <button
                      key={cmd}
                      type="button"
                      onClick={() => onSendCommand(cmd)}
                      disabled={isSending}
                      className="p-3 text-xs text-slate-200 bg-[#090c11] hover:bg-white/[0.05] border border-white/[0.08] rounded-lg transition-colors duration-150 text-left cursor-pointer disabled:opacity-50"
                    >
                      {cmd}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] rounded-xl px-4 py-3 text-sm ${
                    msg.role === 'user'
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-950/50'
                      : msg.role === 'error'
                        ? 'bg-rose-950/50 text-rose-200 border border-rose-800/70'
                        : 'bg-[#090c11] text-slate-100 border border-white/[0.08]'
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-wrap text-justify">{msg.text}</p>

                  {msg.actions && msg.actions.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium text-slate-400">
                          {dict.command.btChangesSent}
                        </span>
                        {msg.previousSnapshots && !msg.reverted && (
                          <button
                            type="button"
                            onClick={() => onRevertMessage(msg.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>{dict.common.undo}</span>
                          </button>
                        )}
                        {msg.reverted && (
                          <span className="text-xs text-slate-500">{dict.command.reverted}</span>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        {msg.actions.map((act, idx) => (
                          <div
                            key={`${act.deviceId}-${idx}`}
                            className="bg-[#111621] border border-white/[0.07] rounded-lg px-3 py-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-medium text-slate-100">{act.deviceName}</span>
                              <span className="font-mono text-[11px] text-blue-400">
                                {Object.entries(act.changes)
                                  .filter(([, v]) => v !== undefined)
                                  .map(([k, v]) => `${k}=${String(v)}`)
                                  .join(' · ')}
                              </span>
                            </div>
                            <p className="text-slate-400 mt-0.5">{act.reason}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-white/[0.08] space-y-2.5">
                      <span className="block text-xs font-medium text-blue-300">
                        {dict.command.deviceSuggestions}
                      </span>
                      <div className="space-y-2">
                        {msg.suggestions.map((sug) => (
                          <div
                            key={sug.id}
                            className="bg-[#111621] border border-white/[0.08] rounded-lg p-3 text-xs space-y-1.5"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-semibold text-white">{sug.title}</span>
                                <span className="text-[11px] text-blue-300 font-medium">
                                  · {sug.category}
                                </span>
                              </div>
                              <span className="text-[11px] text-slate-400">{sug.deviceName}</span>
                            </div>
                            <p className="text-slate-300 leading-relaxed text-justify">{sug.recommendation}</p>
                            {sug.changes && (
                              <div className="pt-1 flex items-center justify-between gap-2">
                                <span className="font-mono text-[11px] text-slate-400 truncate">
                                  {Object.entries(sug.changes)
                                    .filter(([, v]) => v !== undefined)
                                    .map(([k, v]) => `${k}=${String(v)}`)
                                    .join(' · ')}
                                </span>
                                <button
                                  type="button"
                                  disabled={sug.applied}
                                  onClick={() => void onApplySuggestion(msg.id, sug.id)}
                                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer shrink-0 ${
                                    sug.applied
                                      ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 cursor-default'
                                      : 'bg-blue-600 hover:bg-blue-500 text-white'
                                  }`}
                                >
                                  {sug.applied ? dict.command.applied : dict.command.applyAdjust}
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {msg.proactiveNote && (
                    <p className="mt-2.5 text-xs text-blue-200 bg-blue-950/40 border border-blue-900/70 rounded-md px-2.5 py-1.5 text-justify">
                      {dict.command.suggestionPrefix} {msg.proactiveNote}
                    </p>
                  )}
                </div>
                <span className="text-[11px] font-mono text-slate-500 mt-1 px-1">{msg.timestamp}</span>
              </div>
            ))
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
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={
                connectedDevices.length > 0
                  ? dict.command.placeholderConnected
                  : dict.command.placeholderDisconnected
              }
              disabled={isSending || connectedDevices.length === 0}
              className="flex-1 min-w-0 px-3.5 py-2.5 text-sm bg-[#090c11] text-slate-100 border border-white/[0.09] rounded-lg placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <VoiceMicButton
              disabled={isSending || connectedDevices.length === 0}
              onError={setMicError}
              onTranscript={(spoken) => {
                if (isSending || connectedDevices.length === 0) return;
                setInput('');
                return onSendCommand(spoken);
              }}
            />
            <button
              type="submit"
              disabled={isSending || !input.trim() || connectedDevices.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>{isSending ? dict.command.sending : dict.command.execute}</span>
            </button>
          </form>
        </div>
      </div>

      <div className="xl:col-span-4 bg-[#0e1219] border border-white/[0.08] rounded-xl p-6 space-y-5 shadow-xl shadow-black/20">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-white">{dict.command.diagTitle}</h2>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed text-justify">
              {dict.command.diagBody}
            </p>
          </div>
          <Wand2 className="w-5 h-5 text-blue-400 shrink-0" />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-300">{dict.command.whatToCheck}</label>
          <div className="grid grid-cols-1 gap-1.5">
            {dict.command.activities.map((act) => (
              <button
                key={act}
                type="button"
                onClick={() => onChangeActivity(act)}
                className={`flex items-center justify-between px-3 py-2 text-xs font-medium rounded-lg border transition-colors duration-150 text-left cursor-pointer ${
                  userActivity === act
                    ? 'bg-blue-600 text-white border-blue-500'
                    : 'bg-[#090c11] text-slate-300 border-white/[0.08] hover:bg-white/[0.05]'
                }`}
              >
                <span>{act}</span>
                {userActivity === act && <ArrowRight className="w-3.5 h-3.5" />}
              </button>
            ))}
          </div>
        </div>

        <div className="pt-4 border-t border-white/[0.07] flex items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-slate-100">{dict.command.autoCheckTitle}</p>
            <p className="text-[11px] text-slate-400">{dict.command.autoCheckDesc}</p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={autoOptimizeEnabled}
            onClick={onToggleAutoOptimize}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
              autoOptimizeEnabled ? 'bg-blue-600' : 'bg-slate-700'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition ${
                autoOptimizeEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={() => void onRunAutonomous('suggest')}
            disabled={isOptimizing || connectedDevices.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-blue-600 rounded-lg hover:bg-blue-500 disabled:opacity-50 transition-colors duration-150 cursor-pointer"
          >
            <Sparkles className="w-4 h-4" />
            <span>{isOptimizing ? dict.command.analyzing : dict.command.askSuggestions}</span>
          </button>

          <button
            type="button"
            onClick={() => void onRunAutonomous('apply')}
            disabled={isOptimizing || connectedDevices.length === 0}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-200 bg-[#090c11] border border-white/[0.1] rounded-lg hover:bg-white/[0.06] disabled:opacity-50 transition-colors duration-150 cursor-pointer"
          >
            <Wand2 className="w-3.5 h-3.5 text-blue-400" />
            <span>{isOptimizing ? dict.command.applying : dict.command.applyAuto}</span>
          </button>
        </div>

        <div className="pt-4 border-t border-white/[0.07] space-y-2">
          <p className="text-xs font-medium text-slate-300">{dict.command.whatItChecksTitle}</p>
          <ul className="text-xs text-slate-400 space-y-1.5 leading-relaxed">
            <li>{dict.command.check1}</li>
            <li>{dict.command.check2}</li>
            <li>{dict.command.check3}</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
