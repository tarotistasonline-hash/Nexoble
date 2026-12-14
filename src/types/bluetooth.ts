export type DeviceKind = 'tv' | 'phone' | 'audio' | 'light' | 'ble_real';
export type DeviceTransport = 'bluetooth' | 'internet' | 'hybrid';

export interface DeviceState {
  power: boolean;
  volume?: number;
  mute?: boolean;
  brightness?: number;
  mode?: string;
  source?: string;
  doNotDisturb?: boolean;
  batterySaver?: boolean;
  spatialAudio?: boolean;
  colorTemp?: number;
  sleepTimer?: number;
  playback?: 'playing' | 'paused' | 'stopped';
  batteryLevel?: number;
}

export interface RemoteAIProfile {
  name: string;
  engine: string;
  capabilities: string[];
  persona: string;
}

export interface BluetoothDeviceModel {
  id: string;
  name: string;
  brandModel?: string;
  isDemo?: boolean;
  kind: DeviceKind;
  address: string;
  rssi: number;
  connected: boolean;
  isPhysicalBLE: boolean;
  isClassicSerial?: boolean;
  transport?: DeviceTransport;
  bridgeCode?: string;
  bridgeHostToken?: string;
  bridgePairedRemoteHash?: string;
  autoReconnect?: boolean;
  hasInstalledAI: boolean;
  aiProfile?: RemoteAIProfile;
  gattServices: string[];
  writableCharacteristics?: string[];
  state: DeviceState;
  lastSyncAt: string;
}

export interface GattLogEntry {
  id: string;
  timestamp: string;
  direction: 'TX' | 'RX' | 'AI_SYNC';
  deviceId: string;
  deviceName: string;
  characteristic: string;
  payload: string;
  summary: string;
}

export interface AIAction {
  deviceId: string;
  deviceName: string;
  changes: Partial<DeviceState> & { restart?: boolean };
  reason: string;
}

export interface OptimizationSuggestion {
  id: string;
  deviceId: string;
  deviceName: string;
  category: string;
  title: string;
  recommendation: string;
  changes?: Partial<DeviceState> & { restart?: boolean };
  applied?: boolean;
}

export interface CommandMessage {
  id: string;
  role: 'user' | 'assistant' | 'error';
  text: string;
  timestamp: string;
  actions?: AIAction[];
  suggestions?: OptimizationSuggestion[];
  previousSnapshots?: Record<string, DeviceState>;
  proactiveNote?: string;
  reverted?: boolean;
}

export interface DialogueTurn {
  id: string;
  speaker: 'local_ai' | 'remote_ai';
  speakerName: string;
  message: string;
  blePacketPreview: string;
  timestamp: string;
}

export interface DialogueSession {
  deviceId: string;
  deviceName: string;
  remoteAIName: string;
  turns: DialogueTurn[];
  consensusSummary?: string;
  agreedActions?: AIAction[];
  applied?: boolean;
}

export type ActiveTab = 'devices' | 'control' | 'dialogue' | 'logs';
