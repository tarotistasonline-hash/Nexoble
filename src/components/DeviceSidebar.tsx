import { Bluetooth, Lightbulb, Plus, Smartphone, Speaker, Trash2, Tv, Wifi, WifiOff } from 'lucide-react';
import { useI18n } from '../i18n/I18nContext';
import { BluetoothDeviceModel, DeviceKind } from '../types/bluetooth';
import { PWAInstallButton } from './PWAInstallButton';

interface DeviceSidebarProps {
  devices: BluetoothDeviceModel[];
  selectedDeviceId: string;
  onSelectDevice: (id: string) => void;
  onToggleConnection: (id: string) => void;
  onRemoveDevice: (id: string) => void;
  onOpenPairModal: () => void;
  onStartInstantDemo?: () => void;
}

function DeviceIcon({ kind }: { kind: DeviceKind }) {
  const cls = 'w-4 h-4 shrink-0';
  switch (kind) {
    case 'tv':
      return <Tv className={cls} />;
    case 'phone':
      return <Smartphone className={cls} />;
    case 'audio':
      return <Speaker className={cls} />;
    case 'light':
      return <Lightbulb className={cls} />;
    default:
      return <Bluetooth className={cls} />;
  }
}

export function DeviceSidebar({
  devices,
  selectedDeviceId,
  onSelectDevice,
  onToggleConnection,
  onRemoveDevice,
  onOpenPairModal,
  onStartInstantDemo,
}: DeviceSidebarProps) {
  const { dict, fmt } = useI18n();
  const connectedCount = devices.filter((d) => d.connected).length;

  return (
    <aside className="w-full lg:w-72 shrink-0 border-b lg:border-b-0 lg:border-r border-blue-200/[0.08] bg-[#060b1a] flex flex-col">
      <div className="px-4 py-4 border-b border-white/[0.07] flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">{dict.sidebar.title}</h2>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {fmt(dict.sidebar.connectedCount, { connected: connectedCount, total: devices.length })}
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenPairModal}
          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-200 bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer"
          title={dict.sidebar.addTitle}
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{dict.sidebar.addBtn}</span>
        </button>
      </div>

      <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06]">
        {devices.length === 0 ? (
          <div className="p-5 text-xs text-slate-400 space-y-3">
            <p className="leading-relaxed">{dict.sidebar.emptyText}</p>
            <div className="flex flex-col items-start gap-2">
              {onStartInstantDemo && (
                <button
                  type="button"
                  onClick={onStartInstantDemo}
                  className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors duration-150 cursor-pointer whitespace-nowrap"
                >
                  {dict.sidebar.tryDemoCta}
                </button>
              )}
              <button
                type="button"
                onClick={onOpenPairModal}
                className="text-blue-400 hover:text-blue-300 hover:underline font-medium cursor-pointer text-left"
              >
                {dict.sidebar.emptyCta}
              </button>
            </div>
          </div>
        ) : (
          devices.map((device) => {
            const isSelected = device.id === selectedDeviceId;
            return (
              <div
                key={device.id}
                onClick={() => onSelectDevice(device.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectDevice(device.id);
                  }
                }}
                className={`px-4 py-3.5 transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${
                  isSelected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <div
                      className={`mt-0.5 p-1.5 rounded-md border ${
                        isSelected
                          ? 'bg-blue-600 text-white border-blue-500'
                          : device.connected
                            ? 'bg-[#12161f] text-slate-200 border-white/[0.1]'
                            : 'bg-[#090c11] text-slate-500 border-white/[0.06]'
                      }`}
                    >
                      <DeviceIcon kind={device.kind} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-100 truncate">{device.name}</p>
                      <p className="text-[11px] text-slate-300 truncate mt-0.5">
                        {device.brandModel || (device.isDemo ? dict.sidebar.demoSim : dict.common.verifiedDevice)}
                      </p>
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                        <span className={device.connected ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
                          {device.connected ? dict.sidebar.connected : dict.sidebar.disconnected}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {device.isDemo
                            ? dict.sidebar.demoLocal
                            : device.transport === 'internet'
                              ? dict.sidebar.internet
                              : device.isClassicSerial
                                ? dict.sidebar.btClassic
                                : dict.sidebar.blePhysical}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{device.hasInstalledAI ? dict.sidebar.withAi : dict.sidebar.directControl}</span>
                      </div>
                      <p className="text-[11px] font-mono text-slate-500 mt-1 truncate">
                        {device.address} · {device.rssi} dBm
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleConnection(device.id);
                      }}
                      aria-label={fmt(device.connected ? dict.sidebar.disconnectAria : dict.sidebar.connectAria, {
                        name: device.name,
                      })}
                      title={device.connected ? dict.sidebar.disconnectTitle : dict.sidebar.connectTitle}
                      className={`p-1.5 rounded-md border transition-colors duration-150 cursor-pointer ${
                        device.connected
                          ? 'border-white/[0.12] text-emerald-400 bg-[#090c11] hover:bg-white/[0.06]'
                          : 'border-white/[0.07] text-slate-500 bg-[#090c11] hover:text-slate-200 hover:bg-white/[0.06]'
                      }`}
                    >
                      {device.connected ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemoveDevice(device.id);
                      }}
                      aria-label={fmt(dict.sidebar.removeAria, { name: device.name })}
                      title={dict.sidebar.removeTitle}
                      className="p-1.5 rounded-md border border-white/[0.07] text-slate-500 bg-[#090c11] hover:text-rose-400 hover:border-rose-900 transition-colors duration-150 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      <PWAInstallButton />
    </aside>
  );
}
