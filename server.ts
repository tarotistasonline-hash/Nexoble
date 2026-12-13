import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '1mb' }));

const PORT = 3000;
const ADMIN_EMAIL = 'tarotistasonline@gmail.com';
const FREE_DAILY_VOICE_LIMIT = 3;

interface FirebasePublicConfig {
  projectId?: string;
  apiKey?: string;
  firestoreDatabaseId?: string;
}

function loadFirebasePublicConfig(): FirebasePublicConfig {
  try {
    const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      return JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as FirebasePublicConfig;
    }
  } catch {
    // Continuar sin configuración Firebase si no existe
  }
  return {};
}

const firebasePublicConfig = loadFirebasePublicConfig();

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  idToken: string;
}

async function verifyFirebaseIdToken(req: express.Request): Promise<VerifiedFirebaseUser | null> {
  const authHeader = req.header('authorization') || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length < 20 || !firebasePublicConfig.apiKey) return null;

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebasePublicConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(4000),
      }
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: { localId?: string; email?: string; emailVerified?: boolean }[];
    };
    const u = data.users?.[0];
    if (!u?.localId) return null;
    return {
      uid: u.localId,
      email: (u.email || '').toLowerCase(),
      emailVerified: Boolean(u.emailVerified),
      idToken,
    };
  } catch {
    return null;
  }
}

async function fetchFirestoreUserPlan(
  user: VerifiedFirebaseUser
): Promise<{ plan: 'free' | 'pack' | 'pro'; voiceCredits: number } | null> {
  const { projectId, firestoreDatabaseId } = firebasePublicConfig;
  if (!projectId || !firestoreDatabaseId) return null;

  try {
    const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/${encodeURIComponent(firestoreDatabaseId)}/documents/users/${encodeURIComponent(user.uid)}`;
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${user.idToken}` },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const docData = (await res.json()) as {
      fields?: {
        plan?: { stringValue?: string };
        voiceCredits?: { integerValue?: string | number };
      };
    };
    const rawPlan = docData.fields?.plan?.stringValue;
    const plan: 'free' | 'pack' | 'pro' =
      rawPlan === 'pro' ? 'pro' : rawPlan === 'pack' ? 'pack' : 'free';
    const voiceCredits = Math.max(0, Number(docData.fields?.voiceCredits?.integerValue ?? 0) || 0);
    return { plan, voiceCredits };
  } catch {
    return null;
  }
}

interface VoiceQuotaRecord {
  date: string;
  usedKeys: string[];
  creditKeys: string[];
}

const VOICE_QUOTA_FILE = path.resolve(__dirname, 'voice_quota.json');

function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

function loadVoiceQuotaMap(): Record<string, VoiceQuotaRecord> {
  try {
    if (fs.existsSync(VOICE_QUOTA_FILE)) {
      const raw = fs.readFileSync(VOICE_QUOTA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, VoiceQuotaRecord>;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed;
      }
    }
  } catch {
    // Continuar con registro vacío
  }
  return {};
}

const voiceQuotaMap = loadVoiceQuotaMap();

function saveVoiceQuotaMap() {
  try {
    const today = getTodayDateString();
    for (const [k, v] of Object.entries(voiceQuotaMap)) {
      if (!v || v.date !== today) {
        delete voiceQuotaMap[k];
      }
    }
    fs.writeFileSync(VOICE_QUOTA_FILE, JSON.stringify(voiceQuotaMap, null, 2), 'utf-8');
  } catch {
    // Error de escritura no crítico
  }
}

function resolveQuotaActorKey(req: express.Request, user: VerifiedFirebaseUser | null): string {
  if (user?.uid) {
    return `u:${user.uid}`;
  }
  const headerVisitor = (req.header('x-visitor-id') || '').trim();
  if (/^[a-zA-Z0-9_-]{8,64}$/.test(headerVisitor)) {
    return `v:${headerVisitor}`;
  }
  const rawIp = req.ip || req.socket.remoteAddress || 'unknown';
  return `ip:${createHash('sha256').update(rawIp).digest('hex').slice(0, 16)}`;
}

function getActorQuotaRecord(actorKey: string): VoiceQuotaRecord {
  const today = getTodayDateString();
  const current = voiceQuotaMap[actorKey];
  if (!current || current.date !== today) {
    const fresh: VoiceQuotaRecord = { date: today, usedKeys: [], creditKeys: [] };
    voiceQuotaMap[actorKey] = fresh;
    return fresh;
  }
  if (!Array.isArray(current.usedKeys)) current.usedKeys = [];
  if (!Array.isArray(current.creditKeys)) current.creditKeys = [];
  return current;
}

function parseAIJsonResponse(rawText: string | undefined): any {
  if (!rawText) return {};
  let cleaned = rawText.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```[a-zA-Z]*\n?/, '').replace(/```\s*$/, '').trim();
  }
  try {
    return JSON.parse(cleaned);
  } catch (err) {
    console.error('Failed to parse AI JSON response:', cleaned);
    throw new Error('La IA devolvió una respuesta con formato inválido. Inténtalo de nuevo.');
  }
}

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('La clave GEMINI_API_KEY no está configurada en el servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// speechMetadata y speechConfig requieren apiVersion: 'v1beta'
const ttsAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const AI_MODEL_CHAIN = ['gemini-3.5-flash-lite', 'gemini-4-hydrogen'] as const;

function isTransientOrQuotaError(err: unknown): { transient: boolean; quota: boolean; msg: string } {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const upper = msg.toUpperCase();
  const transient =
    upper.includes('503') ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('DEADLINE_EXCEEDED') ||
    upper.includes('ECONNRESET') ||
    upper.includes('TIMEOUT') ||
    upper.includes('ABORT') ||
    upper.includes('FETCH FAILED');
  const quota = upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429');
  return { transient, quota, msg };
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  buildRequest: (model: string) => Parameters<typeof ai.models.generateContent>[0]
) {
  let lastErr: unknown;

  for (const model of AI_MODEL_CHAIN) {
    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        const req = buildRequest(model);
        const config = {
          ...(req.config ?? {}),
          abortSignal: AbortSignal.timeout(15000),
          ...(model === 'gemini-4-hydrogen'
            ? { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }
            : {}),
        };
        return await ai.models.generateContent({
          ...req,
          config,
        });
      } catch (err) {
        lastErr = err;
        const { transient, quota } = isTransientOrQuotaError(err);
        console.warn(`Gemini call failed (model=${model}, attempt=${attempt}):`, err instanceof Error ? err.message : err);

        if (quota) {
          break;
        }
        if (transient && attempt < maxAttempts) {
          await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
          continue;
        }
        if (transient) {
          break;
        }
        throw err;
      }
    }
  }

  throw lastErr;
}

function handleGeminiError(err: unknown, res: express.Response) {
  const rawMessage =
    err instanceof Error ? err.message : 'Error al comunicarse con el servicio de inteligencia artificial.';

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    console.warn('Gemini API quota reached (429 RESOURCE_EXHAUSTED).');
    res.status(429).json({
      error:
        'Se alcanzó el límite temporal de consultas a la IA. Inténtalo de nuevo en unos momentos o revisa tu clave en Ajustes > Secrets.',
    });
    return;
  }

  if (
    rawMessage.includes('503') ||
    rawMessage.toUpperCase().includes('UNAVAILABLE') ||
    rawMessage.toLowerCase().includes('high demand')
  ) {
    console.warn('Gemini API temporarily overloaded (503 UNAVAILABLE).');
    res.status(503).json({
      error:
        'El servicio de inteligencia artificial está con alta demanda en este momento. Vuelve a intentarlo en unos segundos.',
    });
    return;
  }

  if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')) {
    console.warn('Gemini API permission denied (403).');
    res.status(403).json({
      error:
        'La clave de Gemini no tiene permiso para esta operación. Verifica la clave en Ajustes > Secrets.',
    });
    return;
  }

  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('400')) {
    console.warn('Gemini API invalid request or key (400).');
    res.status(400).json({
      error:
        'La solicitud o clave de Gemini no es válida. Revisa tu clave en Ajustes > Secrets.',
    });
    return;
  }

  console.error('Gemini API error:', rawMessage);
  res.status(500).json({ error: 'No se pudo obtener respuesta de la IA en este momento. Inténtalo de nuevo.' });
}

const deviceChangesSchema = {
  type: Type.OBJECT,
  properties: {
    power: { type: Type.BOOLEAN, description: 'Encendido (true) o apagado (false)' },
    volume: { type: Type.INTEGER, description: 'Nivel de volumen de 0 a 100' },
    mute: { type: Type.BOOLEAN, description: 'Silencio activado o desactivado' },
    brightness: { type: Type.INTEGER, description: 'Brillo de pantalla o luz de 0 a 100' },
    mode: {
      type: Type.STRING,
      description: 'Modo operativo (por ejemplo: Cine, Estándar, Deporte, Noche, Enfoque, Ahorro)',
    },
    source: {
      type: Type.STRING,
      description: 'Fuente, canal o app activa (por ejemplo: HDMI 1, Netflix, YouTube, Spotify, Óptico)',
    },
    doNotDisturb: { type: Type.BOOLEAN, description: 'Modo No Molestar (para celular)' },
    batterySaver: { type: Type.BOOLEAN, description: 'Ahorro de batería (para celular)' },
    spatialAudio: { type: Type.BOOLEAN, description: 'Audio espacial activado o desactivado' },
    colorTemp: { type: Type.INTEGER, description: 'Temperatura de color en Kelvin (2700 a 6500)' },
    sleepTimer: { type: Type.INTEGER, description: 'Temporizador de apagado en minutos (0 = desactivado)' },
    playback: {
      type: Type.STRING,
      description: 'Estado de reproducción: playing, paused o stopped',
    },
  },
};

const actionItemSchema = {
  type: Type.OBJECT,
  properties: {
    deviceId: { type: Type.STRING, description: 'ID exacto del dispositivo conectado a modificar' },
    deviceName: { type: Type.STRING, description: 'Nombre del dispositivo' },
    changes: deviceChangesSchema,
    reason: {
      type: Type.STRING,
      description: 'Explicación breve en español de por qué se realiza este ajuste GATT',
    },
  },
  required: ['deviceId', 'deviceName', 'changes', 'reason'],
};

app.post('/api/ai/command', async (req, res) => {
  try {
    const { prompt, devices, activeDeviceId, history } = req.body ?? {};
    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: 'Debes enviar una instrucción de texto válida.' });
      return;
    }

    const ai = getGeminiClient();
    const connectedDevices = Array.isArray(devices)
      ? devices.filter((d: { connected?: boolean }) => d.connected)
      : [];

    const response = await generateContentWithRetry(ai, (model) => ({
      model,
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: `Contexto actual de dispositivos Bluetooth conectados:
${JSON.stringify(connectedDevices, null, 2)}

Dispositivo seleccionado en pantalla: ${activeDeviceId || 'ninguno'}
Historial reciente de conversación: ${JSON.stringify(Array.isArray(history) ? history.slice(-6) : [])}

Solicitud del usuario:
"${prompt}"`,
            },
          ],
        },
      ],
      config: {
        systemInstruction: `Eres Nexo IA, un especialista técnico práctico en celulares y Smart TVs dentro de NexoBLE.
Tu función es ayudar a personas comunes a resolver problemas reales (batería que dura poco, celular lento o caliente, voces bajas frente a música/efectos fuertes en la TV, imagen con efecto artificial o colores exagerados, cortes de audio Bluetooth) y ejecutar ajustes en los equipos conectados cuando el usuario lo pida.
Reglas estrictas:
1. Solo puedes modificar dispositivos que aparezcan con "connected": true en el contexto y usando exactamente su "deviceId" (el campo "id"). Nunca inventes ni supongas dispositivos que no estén en la lista.
2. Evita respuestas obvias o superficiales como simplemente "baja el brillo" o "activa No Molestar", salvo que el usuario lo pida explícitamente. Prioriza recomendaciones técnicas reales y útiles según la marca o tipo de equipo (por ejemplo: desactivar interpolación/suavizado de movimiento en TVs como TruMotion/Auto Motion Plus, activar diálogo claro o nivelador de volumen, revisar apps en segundo plano, carga adaptativa hasta 80-85%, tasa de refresco adaptativa, sincronía de audio HDMI/Bluetooth).
3. Si el usuario pide sugerencias o pregunta cómo resolver un problema en su celular o TV, explica los pasos exactos dentro del menú del dispositivo en "reply" (dejando "actions": [] si no pidió cambiar nada todavía) o incluye un ajuste directo en "actions" solo si aplica claramente a los controles conectados.
4. Si el usuario pregunta cómo conectar otro celular o TV, devuelve "actions": [] y explica únicamente los pasos reales de NexoBLE: pulsar el botón "Vincular equipo" arriba a la derecha y elegir "Bluetooth" o "Vía Internet (Código privado)" (donde aparece el código QR y el enlace para abrir en el otro dispositivo). Nunca inventes direcciones URL, direcciones Bluetooth, puertos ni menús inexistentes.
5. No inventes campos fuera del esquema de "changes". Incluye en "changes" únicamente las propiedades que realmente deban cambiar.
6. Responde siempre en español natural, directo, cercano y sin tecnicismos innecesarios.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Respuesta conversacional clara para el usuario explicando las acciones tomadas o sugerencias',
            },
            actions: {
              type: Type.ARRAY,
              items: actionItemSchema,
              description: 'Lista de mutaciones exactas a enviar por Bluetooth GATT',
            },
            proactiveNote: {
              type: Type.STRING,
              description: 'Sugerencia opcional breve de mejora adicional que detectes',
            },
          },
          required: ['reply', 'actions'],
        },
      },
    }));

    const parsed = parseAIJsonResponse(response.text);
    res.json(parsed);
  } catch (err) {
    handleGeminiError(err, res);
  }
});

app.post('/api/ai/autonomous', async (req, res) => {
  try {
    const { devices, context, mode } = req.body ?? {};
    const autonomousMode: 'suggest' | 'apply' = mode === 'suggest' ? 'suggest' : 'apply';
    const connectedDevices = Array.isArray(devices)
      ? devices.filter((d: { connected?: boolean }) => d.connected)
      : [];

    if (connectedDevices.length === 0) {
      res.status(400).json({ error: 'Conecta al menos un dispositivo Bluetooth para ejecutar el análisis.' });
      return;
    }

    const ai = getGeminiClient();
    const response = await generateContentWithRetry(ai, (model) => ({
      model,
      contents: `Modo solicitado: ${
        autonomousMode === 'suggest'
          ? 'SUGERENCIAS SIN APLICAR TODAVÍA (el usuario quiere consejos técnicos reales y mejoras concretas para elegir)'
          : 'OPTIMIZACIÓN Y APLICACIÓN DIRECTA'
      }.

Evalúa los dispositivos conectados y entrega mejoras técnicas valiosas para el día a día (vida útil de batería, fluidez del sistema, calibración natural de imagen en TV sin efecto telenovela, claridad de voces sobre música/efectos, y prevención de desgaste o consumo oculto).

Contexto actual:
${JSON.stringify(context ?? {}, null, 2)}

Dispositivos conectados:
${JSON.stringify(connectedDevices, null, 2)}`,
      config: {
        systemInstruction: `Eres Nexo IA operando como asesor técnico de confianza para celulares y Smart TVs en NexoBLE.
Analizas todos los dispositivos conectados (marca/modelo si aparece, tipo de equipo, batería, modos activos, audio, imagen).
IMPORTANTE: NO propongas obviedades que cualquiera hace solo (como "baja el brillo", "activa No Molestar" o "silencia distracciones"). Entrega consejos de valor real que una persona común normalmente no conoce o no sabe dónde ajustar:
- En Smart TVs: desactivar suavizado de movimiento ("efecto telenovela" / TruMotion / Auto Motion Plus), pasar de modo Vívido/Dinámico saturado a Estándar o Cine cálido para fidelidad real, activar realce de diálogos / nivelador nocturno de audio para que las voces no queden tapadas por efectos, revisar HDMI-CEC o ahorro de panel.
- En celulares: proteger la salud de la batería (carga adaptativa o límite 80-85%), restringir batería en apps con alto uso en segundo plano, desactivar búsqueda constante de Wi-Fi/Bluetooth en segundo plano, usar tasa de refresco adaptativa para ganar horas de pantalla sin perder fluidez.
Reglas estrictas:
- Si el modo es "SUGERENCIAS SIN APLICAR TODAVÍA": deja "actions": [] vacío y entrega de 3 a 5 tarjetas en "suggestions" concretas y accionables para la marca/tipo de equipo conectado. Solo incluye "changes" en una sugerencia si realmente aporta un cambio técnico útil mediante NexoBLE (por ejemplo, cambiar modo de imagen/audio, temperatura de color a 6500K natural, activar audio espacial o ahorro energético); para pasos propios de los ajustes del celular o TV, omite "changes" y explica exactamente qué opción tocar en el equipo.
- Si el modo es "OPTIMIZACIÓN Y APLICACIÓN DIRECTA": aplica mejoras útiles seguras en "actions" y además entrega en "suggestions" las recomendaciones prácticas clave para el celular o la TV.
- Usa exactamente los "id" de los dispositivos conectados en "deviceId".
- Responde siempre en español claro, práctico y sin relleno.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Título breve resumiendo el diagnóstico u optimización',
            },
            rationale: {
              type: Type.STRING,
              description: 'Explicación clara del análisis realizado sobre los dispositivos conectados',
            },
            actions: {
              type: Type.ARRAY,
              items: actionItemSchema,
            },
            suggestions: {
              type: Type.ARRAY,
              description: 'Lista de recomendaciones específicas por dispositivo (aplicables con un clic o consejos prácticos del equipo)',
              items: {
                type: Type.OBJECT,
                properties: {
                  deviceId: { type: Type.STRING },
                  deviceName: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description: 'Categoría breve: Energía y batería, Imagen y vista, Audio, o Rendimiento y confort',
                  },
                  title: { type: Type.STRING },
                  recommendation: { type: Type.STRING },
                  changes: deviceChangesSchema,
                },
                required: ['deviceId', 'deviceName', 'category', 'title', 'recommendation'],
              },
            },
          },
          required: ['summary', 'rationale', 'actions', 'suggestions'],
        },
      },
    }));

    const parsed = parseAIJsonResponse(response.text);
    res.json(parsed);
  } catch (err) {
    handleGeminiError(err, res);
  }
});

app.post('/api/ai/dialogue', async (req, res) => {
  try {
    const { topic, device, allDevices, previousMessages, transport } = req.body ?? {};
    if (!device || !device.hasInstalledAI) {
      res.status(400).json({
        error: 'El dispositivo seleccionado no cuenta con una inteligencia artificial instalada para dialogar.',
      });
      return;
    }

    const activeTransport =
      transport === 'internet'
        ? 'Conexión vía Internet (Puente IP / WebSocket-HTTP)'
        : transport === 'hybrid'
          ? 'Canal Híbrido (Bluetooth GATT + Respaldo Internet)'
          : 'Bluetooth GATT directo';

    const ai = getGeminiClient();
    const response = await generateContentWithRetry(ai, (model) => ({
      model,
      contents: `Canal de comunicación activo: ${activeTransport}
Tema o propósito del intercambio de ideas solicitado por el usuario:
"${topic || 'Coordinar preferencias, compartir ideas y optimizar la experiencia conjunta'}"

Dispositivo remoto con IA instalada:
${JSON.stringify(device, null, 2)}

Otros dispositivos conectados en el entorno:
${JSON.stringify(allDevices ?? [], null, 2)}

Mensajes previos en esta sesión de diálogo IA↔IA:
${JSON.stringify(Array.isArray(previousMessages) ? previousMessages.slice(-8) : [], null, 2)}`,
      config: {
        systemInstruction: `Simulas y ejecutas un protocolo real de intercambio de ideas a través de ${activeTransport} entre dos inteligencias artificiales distintas:
1. "Nexo IA" (la IA principal del controlador del usuario, centrada en la intención global del usuario y el confort de todo el hogar/dispositivos).
2. "${device.aiProfile?.name || 'IA del Dispositivo'}" (la inteligencia instalada dentro de "${device.name}", con rol: "${device.aiProfile?.persona || 'Asistente residente del dispositivo'}", especializada en las capacidades, sensores y contexto local de ese dispositivo).

Instrucciones del intercambio:
- Genera una conversación constructiva, inteligente y natural de 4 turnos alternados (local_ai -> remote_ai -> local_ai -> remote_ai) donde ambas IAs intercambien ideas reales, contrasten criterios (por ejemplo: calidad visual vs. descanso ocular, ahorro de batería del celular vs. sincronización multimedia, recomendaciones de contenido o ajustes finos) y lleguen a un acuerdo práctico.
- Incluye para cada turno un breve "blePacketPreview" técnico realista acorde al canal activo (si es Bluetooth: "GATT_NOTIFY [0xFFE1] INTENT=..."; si es Internet: "HTTPS_BRIDGE [ROOM_SYNC] INTENT=..."; si es Híbrido: "BLE+IP_SYNC [...]").
- Si del intercambio surge un acuerdo aplicable a los dispositivos, inclúyelo en "agreedActions". Si es puramente un intercambio de ideas o lluvia de ideas, deja "agreedActions" vacío o con ajustes sutiles si aplican.
- Todo el diálogo debe estar en español natural.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            turns: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  speaker: {
                    type: Type.STRING,
                    description: 'Debe ser exactamente "local_ai" o "remote_ai"',
                  },
                  speakerName: { type: Type.STRING },
                  message: { type: Type.STRING },
                  blePacketPreview: { type: Type.STRING },
                },
                required: ['speaker', 'speakerName', 'message', 'blePacketPreview'],
              },
            },
            consensusSummary: {
              type: Type.STRING,
              description: 'Conclusión o idea acordada entre ambas inteligencias artificiales',
            },
            agreedActions: {
              type: Type.ARRAY,
              items: actionItemSchema,
              description: 'Cambios técnicos acordados tras el diálogo entre las dos IAs',
            },
          },
          required: ['turns', 'consensusSummary', 'agreedActions'],
        },
      },
    }));

    const parsed = parseAIJsonResponse(response.text);
    res.json(parsed);
  } catch (err) {
    handleGeminiError(err, res);
  }
});

app.get('/api/quota/status', async (req, res) => {
  const verifiedUser = await verifyFirebaseIdToken(req);
  const isAdmin = Boolean(
    verifiedUser?.emailVerified && verifiedUser.email === ADMIN_EMAIL
  );
  const userPlan = verifiedUser ? await fetchFirestoreUserPlan(verifiedUser) : null;
  const actorKey = resolveQuotaActorKey(req, verifiedUser);
  const record = getActorQuotaRecord(actorKey);
  const used = record.usedKeys.length;
  const unlimited = isAdmin || userPlan?.plan === 'pro';
  const remaining = unlimited ? null : Math.max(0, FREE_DAILY_VOICE_LIMIT - used);

  res.json({
    used,
    limit: FREE_DAILY_VOICE_LIMIT,
    remaining,
    unlimited,
    isAdmin,
    plan: userPlan?.plan || 'free',
    voiceCredits: userPlan?.voiceCredits ?? 0,
    date: record.date,
  });
});

app.post('/api/ai/dialogue-audio', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('La clave GEMINI_API_KEY no está configurada en el servidor.');
    }

    const { turns, singleTurn, quotaKey } = req.body ?? {};
    const verifiedUser = await verifyFirebaseIdToken(req);
    const isAdmin = Boolean(
      verifiedUser?.emailVerified && verifiedUser.email === ADMIN_EMAIL
    );
    const userPlan = verifiedUser ? await fetchFirestoreUserPlan(verifiedUser) : null;
    const actorKey = resolveQuotaActorKey(req, verifiedUser);
    const quotaRecord = getActorQuotaRecord(actorKey);

    const normalizedQuotaKey =
      typeof quotaKey === 'string' && quotaKey.trim()
        ? quotaKey.trim().slice(0, 120)
        : `adhoc:${createHash('sha256')
            .update(JSON.stringify(singleTurn || turns || Date.now()))
            .digest('hex')
            .slice(0, 16)}`;

    const unlimited = isAdmin || userPlan?.plan === 'pro';
    const alreadyUnlocked =
      quotaRecord.usedKeys.includes(normalizedQuotaKey) ||
      quotaRecord.creditKeys.includes(normalizedQuotaKey);

    let slotType: 'unlimited' | 'unlocked' | 'free' | 'credit' = 'free';
    if (unlimited) {
      slotType = 'unlimited';
    } else if (alreadyUnlocked) {
      slotType = 'unlocked';
    } else if (quotaRecord.usedKeys.length < FREE_DAILY_VOICE_LIMIT) {
      slotType = 'free';
    } else if ((userPlan?.voiceCredits ?? 0) > 0) {
      slotType = 'credit';
    } else {
      res.status(402).json({
        error:
          'Alcanzaste los 3 diálogos con voz gratis de hoy. Puedes seguir generando diálogos ilimitados en modo texto o ampliar tu capacidad en Planes y Cuenta.',
        code: 'VOICE_QUOTA_REACHED',
        used: quotaRecord.usedKeys.length,
        limit: FREE_DAILY_VOICE_LIMIT,
        remaining: 0,
        voiceCredits: userPlan?.voiceCredits ?? 0,
      });
      return;
    }

    const generateAudioOnce = async () => {
      if (singleTurn && typeof singleTurn.message === 'string' && singleTurn.message.trim()) {
        const isLocal = singleTurn.speaker !== 'remote_ai';
        const voiceName = isLocal ? 'Kore' : 'Puck';
        return await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: singleTurn.message.trim().slice(0, 1200),
                  speechMetadata: {
                    style: isLocal
                      ? 'Voz clara, cálida y coordinadora en español'
                      : 'Voz expresiva, técnica y amable en español',
                  },
                },
              ],
            },
          ],
          config: {
            abortSignal: AbortSignal.timeout(25000),
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          },
        });
      }

      const validTurns = Array.isArray(turns)
        ? turns
            .filter(
              (t: { speaker?: string; message?: string }) =>
                t && typeof t.message === 'string' && t.message.trim().length > 0
            )
            .slice(-6)
        : [];

      if (validTurns.length === 0) {
        res.status(400).json({ error: 'No hay mensajes válidos para convertir a audio.' });
        return null;
      }

      const hasBothSpeakers =
        validTurns.some((t: { speaker?: string }) => t.speaker !== 'remote_ai') &&
        validTurns.some((t: { speaker?: string }) => t.speaker === 'remote_ai');

      if (!hasBothSpeakers) {
        const onlyLocal = validTurns[0].speaker !== 'remote_ai';
        const combined = validTurns.map((t: { message: string }) => t.message.trim()).join(' ');
        return await ttsAi.models.generateContent({
          model: 'gemini-3.8-flash-lite-tts',
          contents: [
            {
              role: 'user',
              parts: [
                {
                  text: combined.slice(0, 2000),
                  speechMetadata: {
                    style: 'Conversacional, natural y clara en español',
                  },
                },
              ],
            },
          ],
          config: {
            abortSignal: AbortSignal.timeout(25000),
            responseModalities: ['AUDIO'],
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName: onlyLocal ? 'Kore' : 'Puck' },
              },
            },
          },
        });
      }

      const parts = validTurns.map((t: { speaker?: string; message: string }) => {
        const isLocal = t.speaker !== 'remote_ai';
        const speakerTag = isLocal ? 'NexoIA' : 'RemotaIA';
        return {
          text: `${speakerTag}: ${t.message.trim().slice(0, 600)}`,
          speechMetadata: {
            speaker: speakerTag,
            style: isLocal
              ? 'Clara, amable y resolutiva en español'
              : 'Natural, curiosa y colaborativa en español',
          },
        };
      });

      return await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [{ role: 'user', parts }],
        config: {
          abortSignal: AbortSignal.timeout(30000),
          responseModalities: ['AUDIO'],
          speechConfig: {
            multiSpeakerVoiceConfig: {
              speakerVoiceConfigs: [
                {
                  speaker: 'NexoIA',
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Kore' } },
                },
                {
                  speaker: 'RemotaIA',
                  voiceConfig: { prebuiltVoiceConfig: { voiceName: 'Puck' } },
                },
              ],
            },
          },
        },
      });
    };

    let response;
    let lastErr: unknown;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try {
        response = await generateAudioOnce();
        break;
      } catch (err) {
        lastErr = err;
        const { transient } = isTransientOrQuotaError(err);
        if (transient && attempt < 2) {
          await new Promise((resolve) => setTimeout(resolve, 450));
          continue;
        }
        throw err;
      }
    }

    if (response === null) return;
    if (!response) throw lastErr;

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('No se recibió audio generado por la IA.');
    }

    if (slotType === 'free' && !quotaRecord.usedKeys.includes(normalizedQuotaKey)) {
      quotaRecord.usedKeys.push(normalizedQuotaKey);
      saveVoiceQuotaMap();
    } else if (slotType === 'credit' && !quotaRecord.creditKeys.includes(normalizedQuotaKey)) {
      quotaRecord.creditKeys.push(normalizedQuotaKey);
      saveVoiceQuotaMap();
    }

    const usedAfter = quotaRecord.usedKeys.length;
    res.json({
      audioBase64: base64Audio,
      mimeType: 'audio/wav',
      quota: {
        used: usedAfter,
        limit: FREE_DAILY_VOICE_LIMIT,
        remaining: unlimited ? null : Math.max(0, FREE_DAILY_VOICE_LIMIT - usedAfter),
        unlimited,
        usedCredit: slotType === 'credit',
        slotType,
      },
    });
  } catch (err) {
    handleGeminiError(err, res);
  }
});

interface BridgeCommand {
  id: string;
  changes: Record<string, unknown>;
  origin: string;
  timestamp: string;
}

interface BridgeDialogueMsg {
  id: string;
  speakerName: string;
  message: string;
  timestamp: string;
}

interface BridgeRoom {
  code: string;
  hostToken: string;
  remoteToken: string | null;
  pairedRemoteHash: string | null;
  approvedByHost: boolean;
  createdAt: number;
  remoteJoined: boolean;
  deviceName: string;
  brandModel: string;
  kind: 'tv' | 'phone';
  hasInstalledAI: boolean;
  aiName: string;
  state: Record<string, unknown>;
  pendingCommands: BridgeCommand[];
  dialogueFeed: BridgeDialogueMsg[];
  lastSeen: number;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

const ROOMS_FILE = path.resolve(__dirname, 'bridge_rooms.json');

function loadBridgeRooms(): Map<string, BridgeRoom> {
  try {
    if (fs.existsSync(ROOMS_FILE)) {
      const raw = fs.readFileSync(ROOMS_FILE, 'utf-8');
      const entries = JSON.parse(raw) as [string, BridgeRoom][];
      if (Array.isArray(entries)) {
        return new Map(entries);
      }
    }
  } catch {
    // Fallback a mapa vacío
  }
  return new Map<string, BridgeRoom>();
}

const bridgeRooms = loadBridgeRooms();

function saveBridgeRooms() {
  try {
    const entries = Array.from(bridgeRooms.entries());
    fs.writeFileSync(ROOMS_FILE, JSON.stringify(entries, null, 2), 'utf-8');
  } catch {
    // Error de escritura no crítico
  }
}
const ALLOWED_STATE_KEYS = new Set([
  'power',
  'volume',
  'mute',
  'brightness',
  'mode',
  'source',
  'doNotDisturb',
  'batterySaver',
  'spatialAudio',
  'colorTemp',
  'sleepTimer',
  'playback',
  'batteryLevel',
]);

function sanitizeChanges(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED_STATE_KEYS.has(key)) continue;
    if (typeof val === 'string') out[key] = val.slice(0, 64);
    else if (typeof val === 'number' && Number.isFinite(val)) out[key] = val;
    else if (typeof val === 'boolean') out[key] = val;
  }
  return out;
}

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function cleanupExpiredRooms() {
  const cutoff = Date.now() - 24 * 60 * 60 * 1000;
  let removed = false;
  for (const [code, room] of bridgeRooms.entries()) {
    if (room.lastSeen < cutoff && room.createdAt < cutoff) {
      bridgeRooms.delete(code);
      removed = true;
    }
  }
  if (removed) {
    saveBridgeRooms();
  }
}

function readHostToken(req: express.Request): string {
  const headerToken = req.header('x-bridge-host-token');
  if (headerToken) return headerToken.trim();
  const bodyToken = req.body?.hostToken;
  return typeof bodyToken === 'string' ? bodyToken.trim() : '';
}

app.post('/api/bridge/create', (_req, res) => {
  cleanupExpiredRooms();
  const code = generateRoomCode();
  const hostToken = randomBytes(24).toString('hex');
  const room: BridgeRoom = {
    code,
    hostToken,
    remoteToken: null,
    pairedRemoteHash: null,
    approvedByHost: false,
    createdAt: Date.now(),
    remoteJoined: false,
    deviceName: 'Dispositivo Remoto',
    brandModel: 'Pendiente de confirmación',
    kind: 'phone',
    hasInstalledAI: true,
    aiName: 'Asistente Remoto IA',
    state: {
      power: true,
      volume: 50,
      mute: false,
      brightness: 70,
      mode: 'Normal',
      doNotDisturb: false,
      batterySaver: false,
      batteryLevel: 85,
    },
    pendingCommands: [],
    dialogueFeed: [],
    lastSeen: Date.now(),
  };
  bridgeRooms.set(code, room);
  saveBridgeRooms();
  res.json({ code, hostToken });
});

app.post('/api/bridge/join', (req, res) => {
  cleanupExpiredRooms();
  const { code, deviceName, brandModel, kind, hasInstalledAI, aiName, state } = req.body ?? {};
  const cleanCode = String(code || '').trim().toUpperCase();
  if (!cleanCode || cleanCode.length < 6) {
    res.status(400).json({ error: 'Código de enlace inválido.' });
    return;
  }

  const incomingRemoteToken = typeof req.body?.remoteToken === 'string' ? req.body.remoteToken.trim() : '';
  let room = bridgeRooms.get(cleanCode);
  if (!room) {
    if (incomingRemoteToken.length >= 16) {
      room = {
        code: cleanCode,
        hostToken: '',
        remoteToken: incomingRemoteToken,
        pairedRemoteHash: hashToken(incomingRemoteToken),
        approvedByHost: false,
        createdAt: Date.now(),
        remoteJoined: true,
        deviceName:
          typeof deviceName === 'string' && deviceName.trim()
            ? deviceName.trim().slice(0, 64)
            : 'Dispositivo Remoto',
        brandModel:
          typeof brandModel === 'string' && brandModel.trim()
            ? brandModel.trim().slice(0, 80)
            : 'Dispositivo Web',
        kind: kind === 'tv' ? 'tv' : 'phone',
        hasInstalledAI: typeof hasInstalledAI === 'boolean' ? hasInstalledAI : true,
        aiName:
          typeof aiName === 'string' && aiName.trim()
            ? aiName.trim().slice(0, 64)
            : 'Asistente Remoto IA',
        state: sanitizeChanges(state),
        pendingCommands: [],
        dialogueFeed: [],
        lastSeen: Date.now(),
      };
      bridgeRooms.set(cleanCode, room);
    } else {
      res.status(404).json({
        error:
          'No se encontró ninguna sala activa con ese código. Genera uno nuevo en "Vincular equipo" > "Vía Internet" desde tu controlador principal.',
      });
      return;
    }
  }
  if (room.pairedRemoteHash) {
    if (!incomingRemoteToken || hashToken(incomingRemoteToken) !== room.pairedRemoteHash) {
      res.status(403).json({
        error: 'Esta sala privada pertenece a otro dispositivo ya vinculado. Genera un código nuevo para enlazar un equipo distinto.',
      });
      return;
    }
  } else if (room.remoteJoined && room.remoteToken && room.remoteToken !== incomingRemoteToken) {
    res.status(409).json({
      error: 'Esta sala privada ya fue reclamada por otro dispositivo. Genera un código nuevo por seguridad.',
    });
    return;
  }

  const resolvedKind = kind === 'tv' ? 'tv' : 'phone';
  const remoteToken =
    room.pairedRemoteHash && incomingRemoteToken && hashToken(incomingRemoteToken) === room.pairedRemoteHash
      ? incomingRemoteToken
      : room.remoteToken || randomBytes(24).toString('hex');
  room.remoteToken = remoteToken;
  room.pairedRemoteHash = room.pairedRemoteHash || hashToken(remoteToken);
  room.remoteJoined = true;
  if (typeof deviceName === 'string' && deviceName.trim()) {
    room.deviceName = deviceName.trim().slice(0, 64);
  } else {
    room.deviceName = resolvedKind === 'tv' ? 'Mi Smart TV' : 'Mi Celular';
  }
  if (typeof brandModel === 'string' && brandModel.trim()) {
    room.brandModel = brandModel.trim().slice(0, 80);
  } else {
    room.brandModel = 'Dispositivo Web';
  }
  room.kind = resolvedKind;
  if (typeof hasInstalledAI === 'boolean') room.hasInstalledAI = hasInstalledAI;
  if (typeof aiName === 'string' && aiName.trim()) room.aiName = aiName.trim().slice(0, 64);
  const safeState = sanitizeChanges(state);
  if (Object.keys(safeState).length > 0) {
    room.state = { ...room.state, ...safeState };
  }
  room.lastSeen = Date.now();
  saveBridgeRooms();

  res.json({
    ok: true,
    remoteToken,
    room: {
      code: room.code,
      approvedByHost: room.approvedByHost,
      deviceName: room.deviceName,
      brandModel: room.brandModel,
      kind: room.kind,
      hasInstalledAI: room.hasInstalledAI,
      aiName: room.aiName,
      state: room.state,
    },
  });
});

app.post('/api/bridge/reconnect-host', (req, res) => {
  cleanupExpiredRooms();
  const { code, pairedRemoteHash, deviceName, brandModel, kind, hasInstalledAI, aiName, state } = req.body ?? {};
  const cleanCode = String(code || '').trim().toUpperCase();
  const hostToken = readHostToken(req);

  if (!cleanCode || cleanCode.length < 6 || !hostToken || hostToken.length < 16) {
    res.status(400).json({ error: 'Datos de reconexión inválidos.' });
    return;
  }

  const safeHash =
    typeof pairedRemoteHash === 'string' && /^[a-f0-9]{64}$/i.test(pairedRemoteHash.trim())
      ? pairedRemoteHash.trim().toLowerCase()
      : null;

  const existing = bridgeRooms.get(cleanCode);
  if (existing) {
    if (!existing.hostToken) {
      if (existing.pairedRemoteHash && (!safeHash || existing.pairedRemoteHash !== safeHash)) {
        res.status(403).json({ error: 'No autorizado para reclamar esta sala privada.' });
        return;
      }
      existing.hostToken = hostToken;
      existing.approvedByHost = true;
      saveBridgeRooms();
    } else if (existing.hostToken !== hostToken) {
      if (safeHash && existing.pairedRemoteHash && existing.pairedRemoteHash === safeHash) {
        existing.hostToken = hostToken;
        existing.approvedByHost = true;
        saveBridgeRooms();
      } else {
        res.status(403).json({ error: 'No autorizado para reconectar esta sala.' });
        return;
      }
    }
    res.json({
      ok: true,
      recreated: false,
      remoteJoined: existing.remoteJoined,
      approvedByHost: existing.approvedByHost,
      online: existing.remoteJoined && Date.now() - existing.lastSeen < 25000,
      deviceName: existing.deviceName,
      brandModel: existing.brandModel,
      kind: existing.kind,
      hasInstalledAI: existing.hasInstalledAI,
      aiName: existing.aiName,
      state: existing.state,
      pairedRemoteHash: existing.pairedRemoteHash,
    });
    return;
  }

  if (!safeHash) {
    res.status(404).json({ error: 'Sala expirada sin huella de equipo vinculado.' });
    return;
  }

  const resolvedKind = kind === 'tv' ? 'tv' : 'phone';
  const safeState = sanitizeChanges(state);
  const recreatedRoom: BridgeRoom = {
    code: cleanCode,
    hostToken,
    remoteToken: null,
    pairedRemoteHash: safeHash,
    approvedByHost: true,
    createdAt: Date.now(),
    remoteJoined: false,
    deviceName: typeof deviceName === 'string' && deviceName.trim() ? deviceName.trim().slice(0, 64) : 'Dispositivo Remoto',
    brandModel: typeof brandModel === 'string' && brandModel.trim() ? brandModel.trim().slice(0, 80) : 'Dispositivo Web',
    kind: resolvedKind,
    hasInstalledAI: typeof hasInstalledAI === 'boolean' ? hasInstalledAI : true,
    aiName: typeof aiName === 'string' && aiName.trim() ? aiName.trim().slice(0, 64) : 'Asistente Remoto IA',
    state: Object.keys(safeState).length > 0 ? safeState : { power: true, volume: 50, mute: false, brightness: 70 },
    pendingCommands: [],
    dialogueFeed: [],
    lastSeen: 0,
  };

  bridgeRooms.set(cleanCode, recreatedRoom);
  saveBridgeRooms();
  res.json({
    ok: true,
    recreated: true,
    remoteJoined: false,
    approvedByHost: true,
    online: false,
    deviceName: recreatedRoom.deviceName,
    brandModel: recreatedRoom.brandModel,
    kind: recreatedRoom.kind,
    hasInstalledAI: recreatedRoom.hasInstalledAI,
    aiName: recreatedRoom.aiName,
    state: recreatedRoom.state,
    pairedRemoteHash: recreatedRoom.pairedRemoteHash,
  });
});

app.get('/api/bridge/room/:code', (req, res) => {
  const cleanCode = String(req.params.code || '').trim().toUpperCase();
  const room = bridgeRooms.get(cleanCode);
  if (!room) {
    res.status(404).json({ error: 'Sala de puente por internet no encontrada o expirada.' });
    return;
  }
  const hostToken = readHostToken(req);
  if (!hostToken || hostToken !== room.hostToken) {
    res.status(403).json({ error: 'No autorizado para consultar esta sala privada.' });
    return;
  }
  res.json({
    code: room.code,
    remoteJoined: room.remoteJoined,
    approvedByHost: room.approvedByHost,
    pairedRemoteHash: room.pairedRemoteHash,
    deviceName: room.deviceName,
    brandModel: room.brandModel,
    kind: room.kind,
    hasInstalledAI: room.hasInstalledAI,
    aiName: room.aiName,
    state: room.state,
    dialogueFeed: room.dialogueFeed.slice(-20),
    online: room.remoteJoined && Date.now() - room.lastSeen < 25000,
  });
});

app.post('/api/bridge/approve', (req, res) => {
  const cleanCode = String(req.body?.code || '').trim().toUpperCase();
  const room = bridgeRooms.get(cleanCode);
  if (!room) {
    res.status(404).json({ error: 'Sala no encontrada.' });
    return;
  }
  const hostToken = readHostToken(req);
  if (!hostToken || hostToken !== room.hostToken) {
    res.status(403).json({ error: 'Token de anfitrión inválido.' });
    return;
  }
  room.approvedByHost = true;
  saveBridgeRooms();
  res.json({ ok: true, approvedByHost: true });
});

app.post('/api/bridge/close', (req, res) => {
  const cleanCode = String(req.body?.code || '').trim().toUpperCase();
  const room = bridgeRooms.get(cleanCode);
  if (!room) {
    res.json({ ok: true });
    return;
  }
  const hostToken = readHostToken(req);
  if (!hostToken || hostToken !== room.hostToken) {
    res.status(403).json({ error: 'Token de anfitrión inválido.' });
    return;
  }
  bridgeRooms.delete(cleanCode);
  saveBridgeRooms();
  res.json({ ok: true });
});

app.post('/api/bridge/push', (req, res) => {
  const { code, changes, origin, dialogueMessage, attachAI } = req.body ?? {};
  const cleanCode = String(code || '').trim().toUpperCase();
  const room = bridgeRooms.get(cleanCode);
  if (!room) {
    res.status(404).json({ error: 'Sala no encontrada.' });
    return;
  }
  const hostToken = readHostToken(req);
  if (!hostToken || hostToken !== room.hostToken) {
    res.status(403).json({ error: 'No autorizado para enviar órdenes a esta sala.' });
    return;
  }
  if (!room.approvedByHost) {
    res.status(403).json({ error: 'El dispositivo aún no ha sido confirmado como tuyo.' });
    return;
  }

  if (attachAI && typeof attachAI === 'object') {
    room.hasInstalledAI = Boolean(attachAI.hasInstalledAI);
    if (typeof attachAI.aiName === 'string' && attachAI.aiName.trim()) {
      room.aiName = attachAI.aiName.trim().slice(0, 64);
    }
  }

  const safeChanges = sanitizeChanges(changes);
  if (Object.keys(safeChanges).length > 0) {
    room.state = { ...room.state, ...safeChanges };
    room.pendingCommands.push({
      id: `${Date.now()}-${randomBytes(3).toString('hex')}`,
      changes: safeChanges,
      origin: String(origin || 'Nexo IA').slice(0, 64),
      timestamp: new Date().toLocaleTimeString('es-ES', { hour12: false }),
    });
    if (room.pendingCommands.length > 30) {
      room.pendingCommands = room.pendingCommands.slice(-30);
    }
  }

  if (dialogueMessage && typeof dialogueMessage === 'object') {
    room.dialogueFeed.push({
      id: `${Date.now()}-${randomBytes(3).toString('hex')}`,
      speakerName: String(dialogueMessage.speakerName || 'Nexo IA').slice(0, 64),
      message: String(dialogueMessage.message || '').slice(0, 1000),
      timestamp: new Date().toLocaleTimeString('es-ES', { hour12: false }),
    });
  }
  saveBridgeRooms();

  res.json({
    ok: true,
    state: room.state,
    hasInstalledAI: room.hasInstalledAI,
    aiName: room.aiName,
  });
});

app.post('/api/bridge/remote-sync', (req, res) => {
  const { code, remoteToken, state, ackCommandIds, hasInstalledAI, aiName } = req.body ?? {};
  const cleanCode = String(code || '').trim().toUpperCase();
  const cleanRemoteToken = typeof remoteToken === 'string' ? remoteToken.trim() : '';
  let room = bridgeRooms.get(cleanCode);
  if (!room && cleanRemoteToken) {
    const tHash = hashToken(cleanRemoteToken);
    for (const r of bridgeRooms.values()) {
      if (r.pairedRemoteHash === tHash) {
        room = r;
        break;
      }
    }
  }
  if (!room && cleanCode.length >= 6 && cleanRemoteToken.length >= 16) {
    room = {
      code: cleanCode,
      hostToken: '',
      remoteToken: cleanRemoteToken,
      pairedRemoteHash: hashToken(cleanRemoteToken),
      approvedByHost: false,
      createdAt: Date.now(),
      remoteJoined: true,
      deviceName: 'Dispositivo Remoto',
      brandModel: 'Dispositivo Web',
      kind: 'phone',
      hasInstalledAI: true,
      aiName: 'Asistente Remoto IA',
      state: sanitizeChanges(state),
      pendingCommands: [],
      dialogueFeed: [],
      lastSeen: Date.now(),
    };
    bridgeRooms.set(cleanCode, room);
    saveBridgeRooms();
  }
  if (!room) {
    res.status(404).json({ error: 'Sala no encontrada o cerrada.' });
    return;
  }
  if (!room.remoteToken || !cleanRemoteToken || cleanRemoteToken !== room.remoteToken) {
    res.status(403).json({ error: 'Sesión remota no autorizada para esta sala.' });
    return;
  }

  let changed = !room.remoteJoined;
  room.lastSeen = Date.now();
  room.remoteJoined = true;

  if (typeof hasInstalledAI === 'boolean' && room.hasInstalledAI !== hasInstalledAI) {
    room.hasInstalledAI = hasInstalledAI;
    changed = true;
  }
  if (typeof aiName === 'string' && aiName.trim() && room.aiName !== aiName.trim().slice(0, 64)) {
    room.aiName = aiName.trim().slice(0, 64);
    changed = true;
  }

  if (Array.isArray(ackCommandIds) && ackCommandIds.length > 0) {
    const ackSet = new Set(ackCommandIds);
    const prevLen = room.pendingCommands.length;
    room.pendingCommands = room.pendingCommands.filter((c) => !ackSet.has(c.id));
    if (room.pendingCommands.length !== prevLen) {
      changed = true;
    }
  }

  const safeState = sanitizeChanges(state);
  if (Object.keys(safeState).length > 0 && room.pendingCommands.length === 0) {
    const nextState = { ...room.state, ...safeState };
    if (JSON.stringify(nextState) !== JSON.stringify(room.state)) {
      room.state = nextState;
      changed = true;
    }
  }
  if (changed) {
    saveBridgeRooms();
  }

  res.json({
    approvedByHost: room.approvedByHost,
    pendingCommands: room.approvedByHost ? room.pendingCommands : [],
    state: room.state,
    dialogueFeed: room.approvedByHost ? room.dialogueFeed.slice(-20) : [],
    hasInstalledAI: room.hasInstalledAI,
    aiName: room.aiName,
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.get('/@vite/client', async (req, res, next) => {
      try {
        const transformed = await vite.transformRequest(req.originalUrl);
        if (transformed?.code) {
          const cleanCode = transformed.code.replace(
            /const transport = normalizeModuleRunnerTransport\(\(\(\) => \{[\s\S]*?\}\)\(\)\);/,
            'const transport = normalizeModuleRunnerTransport({ async connect() {}, async disconnect() {}, send() {} });'
          );
          res.type('application/javascript').send(cleanCode);
          return;
        }
      } catch {
        // Continuar al middleware normal de Vite
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`NexoBLE server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
