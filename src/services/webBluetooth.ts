import { BluetoothDeviceModel, DeviceState, GattLogEntry } from '../types/bluetooth';

interface WebBluetoothCharacteristic {
  uuid: string;
  properties: {
    read: boolean;
    write: boolean;
    writeWithoutResponse: boolean;
    notify: boolean;
  };
  readValue: () => Promise<DataView>;
  writeValue: (value: BufferSource) => Promise<void>;
  writeValueWithoutResponse?: (value: BufferSource) => Promise<void>;
}

interface WebBluetoothService {
  uuid: string;
  getCharacteristics: () => Promise<WebBluetoothCharacteristic[]>;
}

interface WebBluetoothServer {
  connected: boolean;
  connect: () => Promise<WebBluetoothServer>;
  disconnect: () => void;
  getPrimaryServices: () => Promise<WebBluetoothService[]>;
}

interface WebBluetoothRemoteDevice {
  id: string;
  name?: string;
  gatt?: WebBluetoothServer;
  addEventListener: (type: string, listener: () => void) => void;
}

interface WebBluetoothFilter {
  namePrefix?: string;
  services?: string[];
}

interface WebBluetoothNavigator {
  bluetooth?: {
    requestDevice: (options: {
      acceptAllDevices?: boolean;
      filters?: WebBluetoothFilter[];
      optionalServices?: string[];
    }) => Promise<WebBluetoothRemoteDevice>;
    getAvailability?: () => Promise<boolean>;
  };
}

export interface BleScanOptions {
  namePrefix?: string;
  targetKind?: 'tv' | 'phone' | 'audio' | 'light' | 'ble_real';
  hasInstalledAI?: boolean;
  aiName?: string;
}

const liveBleConnections = new Map<
  string,
  {
    device: WebBluetoothRemoteDevice;
    server: WebBluetoothServer;
    writableChars: WebBluetoothCharacteristic[];
  }
>();

export const STANDARD_OPTIONAL_SERVICES = [
  'battery_service',
  'device_information',
  'generic_access',
  'human_interface_device',
  '0000180f-0000-1000-8000-00805f9b34fb',
  '0000ffe0-0000-1000-8000-00805f9b34fb',
  '6e400001-b5a3-f393-e0a9-e50e24dcca9e',
];

export function isWebBluetoothSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as unknown as WebBluetoothNavigator;
  return Boolean(nav.bluetooth && typeof nav.bluetooth.requestDevice === 'function');
}

export async function checkBluetoothAdapterAvailable(): Promise<boolean> {
  if (!isWebBluetoothSupported()) return false;
  try {
    const nav = navigator as unknown as WebBluetoothNavigator;
    if (nav.bluetooth?.getAvailability) {
      return await nav.bluetooth.getAvailability();
    }
    return true;
  } catch {
    return false;
  }
}

export async function connectPhysicalBluetoothDevice(
  onDisconnect: (deviceId: string) => void,
  options?: BleScanOptions
): Promise<{ device: BluetoothDeviceModel; discoveredLogs: GattLogEntry[] }> {
  const nav = navigator as unknown as WebBluetoothNavigator;
  if (!nav.bluetooth) {
    throw new Error('Este navegador o contexto no permite acceso a la API Web Bluetooth.');
  }

  const cleanPrefix = options?.namePrefix?.trim();
  const buildBleFilters = (prefix: string): WebBluetoothFilter[] => {
    const variants = new Set<string>([
      prefix,
      prefix.toLowerCase(),
      prefix.charAt(0).toUpperCase() + prefix.slice(1),
    ]);
    if (prefix.toLowerCase().startsWith('moto')) {
      variants.add('Motorola');
      variants.add('motorola');
      variants.add('Moto');
      variants.add('moto');
    }
    return Array.from(variants).map((namePrefix) => ({ namePrefix }));
  };

  const requestOptions = cleanPrefix
    ? {
        filters: buildBleFilters(cleanPrefix),
        optionalServices: STANDARD_OPTIONAL_SERVICES,
      }
    : {
        acceptAllDevices: true,
        optionalServices: STANDARD_OPTIONAL_SERVICES,
      };

  let bleDevice: WebBluetoothRemoteDevice;
  try {
    bleDevice = await nav.bluetooth.requestDevice(requestOptions);
  } catch (err) {
    const errObj = err instanceof Error ? err : new Error(String(err));
    if (errObj.name === 'NotFoundError' || errObj.message.toLowerCase().includes('cancel')) {
      throw errObj;
    }
    if (errObj.name === 'SecurityError') {
      throw new Error(
        'El navegador bloqueó el acceso Bluetooth en esta ventana. Ábrelo directamente en Chrome o usa la pestaña "Vía Internet (Código privado)".'
      );
    }
    throw errObj;
  }

  if (!bleDevice.gatt) {
    throw new Error('El dispositivo seleccionado no expone un servidor GATT compatible.');
  }

  let server: WebBluetoothServer | null = null;
  let lastGattError = '';
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      server = await bleDevice.gatt.connect();
      if (server.connected) break;
    } catch (err) {
      lastGattError = err instanceof Error ? err.message : String(err ?? '');
      try {
        bleDevice.gatt.disconnect();
      } catch {
        // Ignorar al reiniciar estado GATT
      }
      if (attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, 500));
      }
    }
  }

  if (!server || !server.connected) {
    const detail = lastGattError ? ` (${lastGattError})` : '';
    throw new Error(
      `Chrome encontró "${bleDevice.name || 'tu equipo'}" por Bluetooth, pero Android rechazó la conexión GATT directa${detail}. El navegador no puede recibir Bluetooth por sí solo en el otro celular: para enlazarlo por Bluetooth sin Internet, abre en ese teléfono una app de Servidor BLE GATT (ej. nRF Connect con Advertiser y GATT Server activos); si no, usa "Vía Internet".`
    );
  }
  const discoveredServices: string[] = [];
  const writableChars: WebBluetoothCharacteristic[] = [];
  const discoveredLogs: GattLogEntry[] = [];
  let batteryLevel: number | undefined;
  let bleManufacturer = '';
  let bleModelNumber = '';

  try {
    const services = await server.getPrimaryServices();
    for (const service of services) {
      discoveredServices.push(service.uuid);
      try {
        const chars = await service.getCharacteristics();
        for (const ch of chars) {
          if (ch.properties.write || ch.properties.writeWithoutResponse) {
            writableChars.push(ch);
          }
          if (service.uuid.includes('180f') && ch.uuid.includes('2a19') && ch.properties.read) {
            const dv = await ch.readValue();
            batteryLevel = dv.getUint8(0);
            discoveredLogs.push({
              id: crypto.randomUUID(),
              timestamp: new Date().toLocaleTimeString('es-ES', { hour12: false }),
              direction: 'RX',
              deviceId: bleDevice.id,
              deviceName: bleDevice.name || 'Dispositivo BLE',
              characteristic: ch.uuid,
              payload: `0x${batteryLevel.toString(16).padStart(2, '0').toUpperCase()}`,
              summary: `Lectura real de batería GATT: ${batteryLevel}%`,
            });
          }
          if (service.uuid.includes('180a') && ch.properties.read) {
            if (ch.uuid.includes('2a29')) {
              const dv = await ch.readValue();
              bleManufacturer = new TextDecoder().decode(dv).replace(/\0/g, '').trim();
            } else if (ch.uuid.includes('2a24')) {
              const dv = await ch.readValue();
              bleModelNumber = new TextDecoder().decode(dv).replace(/\0/g, '').trim();
            }
          }
        }
      } catch {
        // Servicio protegido o sin características legibles
      }
    }
  } catch {
    // Algunos periféricos permiten conexión sin enumerar servicios opcionales
  }

  const id = `ble-${bleDevice.id}`;
  liveBleConnections.set(id, {
    device: bleDevice,
    server,
    writableChars,
  });

  bleDevice.addEventListener('gattserverdisconnected', () => {
    liveBleConnections.delete(id);
    onDisconnect(id);
  });

  const resolvedKind = options?.targetKind || 'ble_real';
  const aiEnabled = options?.hasInstalledAI ?? false;
  const resolvedBrandModel = [bleManufacturer, bleModelNumber].filter(Boolean).join(' ') || 'Bluetooth BLE físico';

  const model: BluetoothDeviceModel = {
    id,
    name: bleDevice.name || 'Periférico BLE Externo',
    brandModel: resolvedBrandModel,
    isDemo: false,
    kind: resolvedKind,
    address: bleDevice.id.slice(0, 17).toUpperCase(),
    rssi: -54,
    connected: true,
    isPhysicalBLE: true,
    hasInstalledAI: aiEnabled,
    aiProfile: aiEnabled
      ? {
          name: options?.aiName?.trim() || `Asistente (${bleDevice.name || 'BLE'})`,
          engine: 'Puente GATT Bidireccional',
          capabilities: ['Lectura de características GATT', 'Intercambio de ideas vía Nexo IA'],
          persona: `Inteligencia instalada en ${bleDevice.name || 'el dispositivo conectado'}`,
        }
      : undefined,
    gattServices:
      discoveredServices.length > 0
        ? discoveredServices
        : ['Conexión GATT establecida (sin servicios abiertos adicionales)'],
    writableCharacteristics: writableChars.map((c) => c.uuid),
    state: {
      power: true,
      volume: 50,
      mute: false,
      brightness: 70,
      mode: resolvedKind === 'audio' ? 'Vocal' : 'Estándar',
      ...(resolvedKind === 'tv' ? { source: 'HDMI 1', sleepTimer: 0 } : {}),
      ...(resolvedKind === 'phone' ? { doNotDisturb: false, batterySaver: false } : {}),
      ...(resolvedKind === 'audio' ? { spatialAudio: true, playback: 'playing' as const } : {}),
      batteryLevel,
    },
    lastSyncAt: new Date().toLocaleTimeString('es-ES', { hour12: false }),
  };

  return { device: model, discoveredLogs };
}

export async function sendGattWriteIfPhysical(
  deviceId: string,
  changes: Partial<DeviceState>
): Promise<{ transmitted: boolean; characteristic?: string; hexPayload: string }> {
  const jsonPayload = JSON.stringify(changes);
  const encoder = new TextEncoder();
  const bytes = encoder.encode(jsonPayload);
  const hexPayload = Array.from(bytes.slice(0, 16))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  const serialConn = liveSerialConnections.get(deviceId);
  if (serialConn && serialConn.port.writable) {
    try {
      const writer = serialConn.port.writable.getWriter();
      await writer.write(encoder.encode(`${jsonPayload}\n`));
      writer.releaseLock();
      return {
        transmitted: true,
        characteristic: 'Bluetooth Clásico SPP (RFCOMM)',
        hexPayload,
      };
    } catch {
      return { transmitted: false, characteristic: 'Bluetooth Clásico SPP (RFCOMM)', hexPayload };
    }
  }

  const live = liveBleConnections.get(deviceId);
  if (!live || !live.server.connected || live.writableChars.length === 0) {
    return { transmitted: false, hexPayload };
  }

  const targetChar = live.writableChars[0];
  try {
    // Enviar fragmento compacto UTF-8 (límite típico ATT MTU 20 bytes)
    const compact = bytes.slice(0, 20);
    if (targetChar.properties.writeWithoutResponse && targetChar.writeValueWithoutResponse) {
      await targetChar.writeValueWithoutResponse(compact);
    } else {
      await targetChar.writeValue(compact);
    }
    return {
      transmitted: true,
      characteristic: targetChar.uuid,
      hexPayload,
    };
  } catch {
    return { transmitted: false, characteristic: targetChar.uuid, hexPayload };
  }
}

export function disconnectPhysicalBle(deviceId: string) {
  const live = liveBleConnections.get(deviceId);
  if (live && live.server.connected) {
    live.server.disconnect();
  }
  liveBleConnections.delete(deviceId);

  const serialConn = liveSerialConnections.get(deviceId);
  if (serialConn) {
    serialConn.cancelled = true;
    void serialConn.reader?.cancel().catch(() => undefined);
    void serialConn.port.close().catch(() => undefined);
    liveSerialConnections.delete(deviceId);
  }
}

interface WebSerialPort {
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
}

interface WebSerialNavigator {
  serial?: {
    requestPort: () => Promise<WebSerialPort>;
  };
}

const liveSerialConnections = new Map<
  string,
  {
    port: WebSerialPort;
    reader?: ReadableStreamDefaultReader<Uint8Array>;
    cancelled: boolean;
  }
>();

export function isWebSerialSupported(): boolean {
  if (typeof navigator === 'undefined') return false;
  const nav = navigator as unknown as WebSerialNavigator;
  return Boolean(nav.serial && typeof nav.serial.requestPort === 'function');
}

export async function connectClassicBluetoothSerial(
  options: {
    customName?: string;
    targetKind?: 'tv' | 'phone' | 'audio' | 'light' | 'ble_real';
    hasInstalledAI?: boolean;
    baudRate?: number;
  },
  onRxLine: (deviceId: string, deviceName: string, line: string) => void,
  onDisconnect: (deviceId: string) => void
): Promise<BluetoothDeviceModel> {
  const nav = navigator as unknown as WebSerialNavigator;
  if (!nav.serial) {
    throw new Error('Tu navegador actual no soporta Web Serial para puertos Bluetooth clásicos (SPP/COM).');
  }

  const port = await nav.serial.requestPort();
  const baudRate = options.baudRate || 9600;
  await port.open({ baudRate });

  const id = `spp-${Date.now()}`;
  const resolvedKind = options.targetKind || 'phone';
  const deviceName =
    options.customName?.trim() ||
    (resolvedKind === 'tv' ? 'Smart TV (Bluetooth SPP)' : 'Celular (Bluetooth Clásico SPP)');

  const entry: {
    port: WebSerialPort;
    reader?: ReadableStreamDefaultReader<Uint8Array>;
    cancelled: boolean;
  } = {
    port,
    cancelled: false,
  };
  liveSerialConnections.set(id, entry);

  if (port.readable) {
    const reader = port.readable.getReader();
    entry.reader = reader;
    const decoder = new TextDecoder();
    let buffer = '';

    void (async () => {
      try {
        while (!entry.cancelled) {
          const { value, done } = await reader.read();
          if (done) break;
          if (value) {
            buffer += decoder.decode(value, { stream: true });
            const lines = buffer.split(/\r?\n/);
            buffer = lines.pop() ?? '';
            for (const line of lines) {
              const clean = line.trim();
              if (clean) onRxLine(id, deviceName, clean);
            }
          }
        }
      } catch {
        // Puerto desconectado o cerrado
      } finally {
        reader.releaseLock();
        if (!entry.cancelled) {
          liveSerialConnections.delete(id);
          onDisconnect(id);
        }
      }
    })();
  }

  const aiEnabled = options.hasInstalledAI ?? true;
  return {
    id,
    name: deviceName,
    brandModel: 'Bluetooth Clásico SPP (COM/RFCOMM)',
    isDemo: false,
    kind: resolvedKind,
    address: `SPP · ${baudRate} bps`,
    rssi: -45,
    connected: true,
    isPhysicalBLE: false,
    isClassicSerial: true,
    transport: 'bluetooth',
    hasInstalledAI: aiEnabled,
    aiProfile: aiEnabled
      ? {
          name: `IA vía SPP (${deviceName})`,
          engine: 'Bluetooth Clásico RFCOMM / Serial',
          capabilities: [
            'Envío y recepción de comandos por puerto serial Bluetooth',
            'Intercambio de mensajes con Nexo IA',
          ],
          persona: `Dispositivo enlazado por Bluetooth clásico SPP (${baudRate} bps).`,
        }
      : undefined,
    gattServices: [`Bluetooth Clásico SPP (${baudRate} bps)`, 'Puerto Serial RFCOMM'],
    state: {
      power: true,
      volume: 50,
      mute: false,
      brightness: 70,
      mode: resolvedKind === 'audio' ? 'Vocal' : 'Estándar',
      ...(resolvedKind === 'tv' ? { source: 'HDMI 1', sleepTimer: 0 } : {}),
      ...(resolvedKind === 'phone' ? { doNotDisturb: false, batterySaver: false } : {}),
      ...(resolvedKind === 'audio' ? { spatialAudio: true, playback: 'playing' as const } : {}),
    },
    lastSyncAt: new Date().toLocaleTimeString('es-ES', { hour12: false }),
  };
}

export async function sendClassicSerialMessage(deviceId: string, text: string): Promise<boolean> {
  const serialConn = liveSerialConnections.get(deviceId);
  if (!serialConn || !serialConn.port.writable) return false;
  try {
    const writer = serialConn.port.writable.getWriter();
    await writer.write(new TextEncoder().encode(`${text}\n`));
    writer.releaseLock();
    return true;
  } catch {
    return false;
  }
}

export async function detectBrowserDeviceIdentity(): Promise<{
  suggestedKind: 'tv' | 'phone';
  brandModel: string;
  suggestedName: string;
}> {
  if (typeof navigator === 'undefined') {
    return { suggestedKind: 'phone', brandModel: 'Navegador web', suggestedName: 'Mi Celular' };
  }

  const ua = navigator.userAgent || '';
  const isTV = /SmartTV|SMART-TV|Tizen|Web0S|webOS|BRAVIA|Android TV|GoogleTV/i.test(ua);
  const suggestedKind: 'tv' | 'phone' = isTV ? 'tv' : 'phone';

  let model = '';
  let platform = '';
  try {
    const navAny = navigator as unknown as {
      userAgentData?: {
        platform?: string;
        getHighEntropyValues?: (hints: string[]) => Promise<{ model?: string; platform?: string; platformVersion?: string }>;
      };
    };
    if (navAny.userAgentData?.getHighEntropyValues) {
      const hints = await navAny.userAgentData.getHighEntropyValues(['model', 'platform', 'platformVersion']);
      const rawModel = hints.model?.trim() || '';
      if (rawModel && rawModel.toUpperCase() !== 'K') {
        model = rawModel;
      }
      platform = [hints.platform, hints.platformVersion?.split('.')[0]].filter(Boolean).join(' ');
    } else if (navAny.userAgentData?.platform) {
      platform = navAny.userAgentData.platform;
    }
  } catch {
    // Client Hints no disponible
  }

  if (!model) {
    const androidMatch = ua.match(/Android[^;)]*;\s*([^;)]+)\s+Build\//i);
    const uaModel = androidMatch?.[1]?.trim() || '';
    if (uaModel && uaModel.toUpperCase() !== 'K') {
      model = uaModel;
    } else if (/Motorola|Moto\s|XT\d{4}/i.test(ua)) {
      model = 'Motorola';
    } else if (/Samsung|SM-[A-Z0-9]+/i.test(ua)) {
      model = 'Samsung Galaxy';
    } else if (/iPhone/i.test(ua)) {
      model = 'Apple iPhone';
    } else if (/iPad/i.test(ua)) {
      model = 'Apple iPad';
    } else if (/Tizen/i.test(ua)) {
      model = 'Samsung Smart TV (Tizen)';
    } else if (/Web0S|webOS/i.test(ua)) {
      model = 'LG Smart TV (webOS)';
    } else if (/BRAVIA/i.test(ua)) {
      model = 'Sony BRAVIA Smart TV';
    }
  }

  if (!platform) {
    if (/Android/i.test(ua)) platform = 'Android';
    else if (/iPhone|iPad|iOS/i.test(ua)) platform = 'iOS';
    else if (/Windows/i.test(ua)) platform = 'Windows';
    else if (/Mac OS/i.test(ua)) platform = 'macOS';
    else if (/Linux/i.test(ua)) platform = 'Linux';
  }

  const brandModel = [model, platform].filter(Boolean).join(' · ') || 'Dispositivo Web';
  const suggestedName = model
    ? model
    : suggestedKind === 'tv'
      ? 'Mi Smart TV'
      : platform
        ? `Mi Celular (${platform})`
        : 'Mi Celular';

  return { suggestedKind, brandModel, suggestedName };
}

export const INITIAL_VIRTUAL_DEVICES: BluetoothDeviceModel[] = [];

