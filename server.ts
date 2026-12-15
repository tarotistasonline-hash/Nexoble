import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'node:fs';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import {
  GUIDE_SLUGS,
  GUIDE_UI_BY_LANG,
  THEMATIC_GUIDES,
  resolveGuideSlug,
  type GuideSlug,
} from './src/data/seoGuides.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '4mb' }));

const PORT = 3000;
const ADMIN_EMAIL = 'tarotistasonline@gmail.com';
const FREE_DAILY_VOICE_LIMIT = 3;

type ServerLang = 'es' | 'en' | 'pt' | 'fr' | 'zh' | 'it' | 'de';

function resolveServerLang(raw: unknown): ServerLang {
  if (
    raw === 'en' ||
    raw === 'pt' ||
    raw === 'fr' ||
    raw === 'zh' ||
    raw === 'it' ||
    raw === 'de' ||
    raw === 'es'
  ) {
    return raw;
  }
  return 'es';
}

const SERVER_LANG_CFG: Record<
  ServerLang,
  {
    promptLangName: string;
    defaultTopic: string;
    ttsSingleLocalStyle: string;
    ttsSingleRemoteStyle: string;
    ttsBatchStyle: string;
    ttsPairLocalStyle: string;
    ttsPairRemoteStyle: string;
    errPromptInvalid: string;
    errNoConnected: string;
    errNoInstalledAi: string;
    errQuotaVoice: string;
    errNoValidTurns: string;
    errRateLimit: string;
    errOverloaded: string;
    errPermission: string;
    errBadRequest: string;
    errGenericAi: string;
  }
> = {
  es: {
    promptLangName: 'natural Spanish (español claro, cercano y natural)',
    defaultTopic: 'Conversar sobre un tema de interés general o particular y explorar posibles mejoras útiles para mis equipos',
    ttsSingleLocalStyle: 'Voz clara, cálida y coordinadora en español',
    ttsSingleRemoteStyle: 'Voz expresiva, técnica y amable en español',
    ttsBatchStyle: 'Conversacional, natural y clara en español',
    ttsPairLocalStyle: 'Clara, amable y resolutiva en español',
    ttsPairRemoteStyle: 'Natural, curiosa y colaborativa en español',
    errPromptInvalid: 'Debes enviar una instrucción de texto válida.',
    errNoConnected: 'Conecta al menos un dispositivo Bluetooth para ejecutar el análisis.',
    errNoInstalledAi:
      'El dispositivo seleccionado no cuenta con una inteligencia artificial instalada para dialogar.',
    errQuotaVoice:
      'Alcanzaste los 3 diálogos con voz gratis de hoy. Puedes seguir generando diálogos ilimitados en modo texto o ampliar tu capacidad en Planes y Cuenta.',
    errNoValidTurns: 'No hay mensajes válidos para convertir a audio.',
    errRateLimit:
      'Se alcanzó el límite temporal de consultas a la IA. Inténtalo de nuevo en unos momentos.',
    errOverloaded:
      'El servicio de inteligencia artificial está con alta demanda en este momento. Vuelve a intentarlo en unos segundos.',
    errPermission: 'La clave de Gemini no tiene permiso para esta operación.',
    errBadRequest: 'La solicitud o clave de Gemini no es válida.',
    errGenericAi: 'No se pudo obtener respuesta de la IA en este momento. Inténtalo de nuevo.',
  },
  en: {
    promptLangName: 'natural, clear, friendly English',
    defaultTopic: 'Coordinate preferences, share ideas, and optimize the joint experience',
    ttsSingleLocalStyle: 'Clear, warm, coordinating voice in natural English',
    ttsSingleRemoteStyle: 'Expressive, technical, and friendly voice in natural English',
    ttsBatchStyle: 'Conversational, natural, and clear in English',
    ttsPairLocalStyle: 'Clear, friendly, and decisive voice in English',
    ttsPairRemoteStyle: 'Natural, curious, and collaborative voice in English',
    errPromptInvalid: 'Please provide a valid text instruction.',
    errNoConnected: 'Connect at least one device to run the analysis.',
    errNoInstalledAi: 'The selected device does not have an AI installed for dialogue.',
    errQuotaVoice:
      'You reached today’s limit of 3 free voiced dialogues. You can keep using unlimited text dialogue or upgrade in Plans & Account.',
    errNoValidTurns: 'No valid messages to convert into audio.',
    errRateLimit: 'AI rate limit temporarily reached. Please try again shortly.',
    errOverloaded: 'The AI service is experiencing high demand right now. Please try again in a few seconds.',
    errPermission: 'The AI key does not have permission for this operation.',
    errBadRequest: 'The AI request is invalid.',
    errGenericAi: 'Could not get a response from AI right now. Please try again.',
  },
  pt: {
    promptLangName: 'natural Brazilian Portuguese (português claro e natural)',
    defaultTopic: 'Coordenar preferências, trocar ideias e otimizar a experiência conjunta',
    ttsSingleLocalStyle: 'Voz clara, acolhedora e coordenadora em português brasileiro natural',
    ttsSingleRemoteStyle: 'Voz expressiva, técnica e gentil em português brasileiro natural',
    ttsBatchStyle: 'Conversacional, natural e clara em português brasileiro',
    ttsPairLocalStyle: 'Clara, gentil e objetiva em português brasileiro',
    ttsPairRemoteStyle: 'Natural, curiosa e colaborativa em português brasileiro',
    errPromptInvalid: 'Envie uma instrução de texto válida.',
    errNoConnected: 'Conecte pelo menos um dispositivo para executar a análise.',
    errNoInstalledAi: 'O dispositivo selecionado não possui inteligência artificial instalada para dialogar.',
    errQuotaVoice:
      'Você atingiu o limite de 3 diálogos com voz gratuitos de hoje. Você pode continuar usando o diálogo em texto ilimitado ou ampliar em Planos e Conta.',
    errNoValidTurns: 'Não há mensagens válidas para converter em áudio.',
    errRateLimit: 'Limite temporário de consultas à IA atingido. Tente novamente em instantes.',
    errOverloaded: 'O serviço de inteligência artificial está com alta demanda agora. Tente em alguns segundos.',
    errPermission: 'A chave de IA não tem permissão para esta operação.',
    errBadRequest: 'A solicitação para a IA não é válida.',
    errGenericAi: 'Não foi possível obter resposta da IA agora. Tente novamente.',
  },
  fr: {
    promptLangName: 'natural, clear, warm French (français naturel et fluide)',
    defaultTopic: 'Coordonner les préférences, échanger des idées et optimiser l’expérience commune',
    ttsSingleLocalStyle: 'Voix claire, chaleureuse et coordinatrice en français naturel',
    ttsSingleRemoteStyle: 'Voix expressive, technique et aimable en français naturel',
    ttsBatchStyle: 'Conversationnelle, naturelle et claire en français',
    ttsPairLocalStyle: 'Claire, aimable et posée en français',
    ttsPairRemoteStyle: 'Naturelle, curieuse et collaborative en français',
    errPromptInvalid: 'Veuillez envoyer une instruction textuelle valide.',
    errNoConnected: 'Connectez au moins un appareil pour lancer l’analyse.',
    errNoInstalledAi: 'L’appareil sélectionné ne dispose pas d’une IA installée pour dialoguer.',
    errQuotaVoice:
      'Vous avez atteint les 3 dialogues vocaux gratuits d’aujourd’hui. Vous pouvez continuer en texte illimité ou passer à un forfait dans Offres et Compte.',
    errNoValidTurns: 'Aucun message valide à convertir en audio.',
    errRateLimit: 'Limite temporaire de requêtes IA atteinte. Veuillez réessayer dans quelques instants.',
    errOverloaded: 'Le service d’intelligence artificielle connaît une forte demande. Réessayez dans quelques secondes.',
    errPermission: 'La clé IA n’a pas l’autorisation pour cette opération.',
    errBadRequest: 'La requête IA est invalide.',
    errGenericAi: 'Impossible d’obtenir une réponse de l’IA pour le moment. Veuillez réessayer.',
  },
  zh: {
    promptLangName: 'natural Simplified Mandarin Chinese (自然流畅的简体中文 / 普通话)',
    defaultTopic: '协调偏好、交流想法并优化多设备共同体验',
    ttsSingleLocalStyle: '自然清晰、温暖沉稳的普通话协调女声',
    ttsSingleRemoteStyle: '富有表现力、友好专业且自然的普通话男声',
    ttsBatchStyle: '自然流畅、清晰对话式的普通话语音',
    ttsPairLocalStyle: '清晰、友善、果断的普通话语音',
    ttsPairRemoteStyle: '自然、好奇、乐于协作的普通话语音',
    errPromptInvalid: '请发送有效的文本指令。',
    errNoConnected: '请至少连接一台设备以运行分析。',
    errNoInstalledAi: '所选设备未安装可用于对话的人工智能。',
    errQuotaVoice:
      '您已用完今天 3 次免费语音对话。您可以继续无限制使用文字对话，或在“套餐与账户”中升级。',
    errNoValidTurns: '没有可转换为语音的有效消息。',
    errRateLimit: 'AI 查询暂时达到上限，请稍后再试。',
    errOverloaded: '人工智能服务当前请求较多，请在几秒后重试。',
    errPermission: 'AI 密钥没有执行此操作的权限。',
    errBadRequest: 'AI 请求格式或参数无效。',
    errGenericAi: '暂时无法获取 AI 回复，请稍后重试。',
  },
  it: {
    promptLangName: 'natural, clear, warm Italian (italiano chiaro e naturale)',
    defaultTopic: 'Coordinare preferenze, scambiare idee e ottimizzare l’esperienza condivisa',
    ttsSingleLocalStyle: 'Voce chiara, accogliente e coordinatrice in italiano naturale',
    ttsSingleRemoteStyle: 'Voce espressiva, tecnica e cordiale in italiano naturale',
    ttsBatchStyle: 'Conversazionale, naturale e chiara in italiano',
    ttsPairLocalStyle: 'Chiara, cordiale e risolutiva in italiano',
    ttsPairRemoteStyle: 'Naturale, curiosa e collaborativa in italiano',
    errPromptInvalid: 'Invia un’istruzione testuale valida.',
    errNoConnected: 'Collega almeno un dispositivo per eseguire l’analisi.',
    errNoInstalledAi:
      'Il dispositivo selezionato non dispone di un’intelligenza artificiale installata per dialogare.',
    errQuotaVoice:
      'Hai raggiunto il limite di 3 dialoghi vocali gratuiti di oggi. Puoi continuare con i dialoghi testuali illimitati o ampliare in Piani e Account.',
    errNoValidTurns: 'Nessun messaggio valido da convertire in audio.',
    errRateLimit: 'Limite temporaneo di richieste all’IA raggiunto. Riprova tra qualche istante.',
    errOverloaded:
      'Il servizio di intelligenza artificiale è molto richiesto in questo momento. Riprova tra pochi secondi.',
    errPermission: 'La chiave IA non dispone dell’autorizzazione per questa operazione.',
    errBadRequest: 'La richiesta IA non è valida.',
    errGenericAi: 'Impossibile ottenere una risposta dall’IA in questo momento. Riprova.',
  },
  de: {
    promptLangName: 'natural, clear, friendly German (natürliches, klares Deutsch)',
    defaultTopic: 'Vorlieben abstimmen, Ideen austauschen und das gemeinsame Erlebnis optimieren',
    ttsSingleLocalStyle: 'Klare, herzliche und koordinierende Stimme auf natürlichem Deutsch',
    ttsSingleRemoteStyle: 'Ausdrucksstarke, fachkundige und freundliche Stimme auf natürlichem Deutsch',
    ttsBatchStyle: 'Gesprächig, natürlich und klar auf Deutsch',
    ttsPairLocalStyle: 'Klar, freundlich und lösungsorientiert auf Deutsch',
    ttsPairRemoteStyle: 'Natürlich, neugierig und kooperativ auf Deutsch',
    errPromptInvalid: 'Bitte gib eine gültige Textanweisung ein.',
    errNoConnected: 'Verbinde mindestens ein Gerät, um die Analyse auszuführen.',
    errNoInstalledAi:
      'Das ausgewählte Gerät hat keine künstliche Intelligenz für Dialoge installiert.',
    errQuotaVoice:
      'Du hast das heutige Limit von 3 kostenlosen Sprachdialogen erreicht. Du kannst unbegrenzt per Text weitermachen oder unter Tarife & Konto upgraden.',
    errNoValidTurns: 'Keine gültigen Nachrichten zur Audioumwandlung vorhanden.',
    errRateLimit: 'Vorübergehendes KI-Anfragelimit erreicht. Bitte versuche es gleich erneut.',
    errOverloaded:
      'Der KI-Dienst ist derzeit stark ausgelastet. Bitte versuche es in wenigen Sekunden erneut.',
    errPermission: 'Der KI-Schlüssel hat keine Berechtigung für diesen Vorgang.',
    errBadRequest: 'Die KI-Anfrage ist ungültig.',
    errGenericAi: 'Antwort der KI konnte gerade nicht abgerufen werden. Bitte erneut versuchen.',
  },
};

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

interface ServerUserEntitlement {
  credits: number;
  proExpiresAt: number | null;
  updatedAt: number;
}

interface RedeemedPaymentRecord {
  uid: string;
  plan: 'pack' | 'pro';
  provider: 'paypal' | 'mercadopago';
  amount: string;
  redeemedAt: number;
}

interface ServerEntitlementsFile {
  users: Record<string, ServerUserEntitlement>;
  redeemed: Record<string, RedeemedPaymentRecord>;
}

const ENTITLEMENTS_FILE = path.resolve(__dirname, 'server_entitlements.json');

function loadEntitlements(): ServerEntitlementsFile {
  try {
    if (fs.existsSync(ENTITLEMENTS_FILE)) {
      const raw = fs.readFileSync(ENTITLEMENTS_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ServerEntitlementsFile>;
      if (parsed && typeof parsed === 'object') {
        return {
          users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
          redeemed: parsed.redeemed && typeof parsed.redeemed === 'object' ? parsed.redeemed : {},
        };
      }
    }
  } catch {
    // Continuar con registro vacío
  }
  return { users: {}, redeemed: {} };
}

const serverEntitlements = loadEntitlements();

function saveEntitlements() {
  try {
    fs.writeFileSync(ENTITLEMENTS_FILE, JSON.stringify(serverEntitlements, null, 2), 'utf-8');
  } catch {
    // Error de escritura no crítico
  }
}

function getEffectiveUserState(
  verifiedUser: VerifiedFirebaseUser | null,
  firestorePlan: { plan: 'free' | 'pack' | 'pro'; voiceCredits: number } | null
) {
  const serverEnt = verifiedUser ? serverEntitlements.users[verifiedUser.uid] : undefined;
  const serverCredits = Math.max(0, serverEnt?.credits ?? 0);
  const firestoreCredits = Math.max(0, firestorePlan?.voiceCredits ?? 0);
  const serverProExpiresAt =
    serverEnt?.proExpiresAt && serverEnt.proExpiresAt > Date.now() ? serverEnt.proExpiresAt : null;
  const serverProActive = Boolean(serverProExpiresAt);
  const firestoreProActive = firestorePlan?.plan === 'pro';
  const totalCredits = serverCredits + firestoreCredits;
  const plan: 'free' | 'pack' | 'pro' =
    firestoreProActive || serverProActive
      ? 'pro'
      : totalCredits > 0 || firestorePlan?.plan === 'pack'
        ? 'pack'
        : 'free';

  return {
    plan,
    totalCredits,
    serverCredits,
    firestoreCredits,
    proExpiresAt: serverProExpiresAt,
  };
}

function resolveAppBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL?.trim().replace(/\/+$/, '');
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured;
  }
  const forwardedProto = (req.header('x-forwarded-proto') || '').split(',')[0].trim();
  const proto = forwardedProto || req.protocol || 'https';
  const host = req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

function getPayPalApiBase(): string {
  return process.env.PAYPAL_SANDBOX === 'true'
    ? 'https://api-m.sandbox.paypal.com'
    : 'https://api-m.paypal.com';
}

async function getPayPalAccessToken(): Promise<string> {
  const clientId = process.env.PAYPAL_CLIENT_ID?.trim();
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET?.trim();
  if (!clientId || !clientSecret) {
    throw new Error('PayPal automático no está configurado todavía en el servidor.');
  }
  const creds = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const res = await fetch(`${getPayPalApiBase()}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${creds}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(10000),
  });
  const data = (await res.json().catch(() => null)) as { access_token?: string; error_description?: string } | null;
  if (!res.ok || !data?.access_token) {
    throw new Error(data?.error_description || 'No se pudo autenticar con PayPal.');
  }
  return data.access_token;
}

function grantServerEntitlement(
  uid: string,
  plan: 'pack' | 'pro',
  redeemKey: string,
  provider: 'paypal' | 'mercadopago',
  amount: string
) {
  const current = serverEntitlements.users[uid] || {
    credits: 0,
    proExpiresAt: null,
    updatedAt: Date.now(),
  };

  if (plan === 'pack') {
    current.credits = Math.min(100000, (current.credits || 0) + 100);
  } else {
    const baseTime = current.proExpiresAt && current.proExpiresAt > Date.now() ? current.proExpiresAt : Date.now();
    current.proExpiresAt = baseTime + 30 * 24 * 60 * 60 * 1000;
  }
  current.updatedAt = Date.now();

  serverEntitlements.users[uid] = current;
  serverEntitlements.redeemed[redeemKey] = {
    uid,
    plan,
    provider,
    amount,
    redeemedAt: Date.now(),
  };
  saveEntitlements();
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

function isTransientOrQuotaError(err: unknown): {
  transient: boolean;
  timeout: boolean;
  quota: boolean;
  msg: string;
} {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const upper = msg.toUpperCase();
  const timeout =
    upper.includes('ABORT') ||
    upper.includes('TIMEOUT') ||
    upper.includes('DEADLINE_EXCEEDED');
  const transient =
    timeout ||
    upper.includes('503') ||
    upper.includes('UNAVAILABLE') ||
    upper.includes('HIGH DEMAND') ||
    upper.includes('ECONNRESET') ||
    upper.includes('FETCH FAILED');
  const quota = upper.includes('RESOURCE_EXHAUSTED') || upper.includes('429');
  return { transient, timeout, quota, msg };
}

async function generateContentWithRetry(
  ai: GoogleGenAI,
  buildRequest: (model: string) => Parameters<typeof ai.models.generateContent>[0]
) {
  let lastErr: unknown;
  const deadlineAt = Date.now() + 55000;

  for (const model of AI_MODEL_CHAIN) {
    const remainingMs = deadlineAt - Date.now();
    if (remainingMs < 8000) {
      break;
    }

    const maxAttempts = 2;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const attemptRemainingMs = deadlineAt - Date.now();
      if (attemptRemainingMs < 8000) {
        break;
      }
      const timeoutMs = Math.min(35000, attemptRemainingMs);

      try {
        const req = buildRequest(model);
        const config = {
          ...(req.config ?? {}),
          abortSignal: AbortSignal.timeout(timeoutMs),
          thinkingConfig: {
            thinkingLevel:
              model === 'gemini-3.5-flash-lite'
                ? ThinkingLevel.MINIMAL
                : ThinkingLevel.LOW,
          },
        };
        return await ai.models.generateContent({
          ...req,
          config,
        });
      } catch (err) {
        lastErr = err;
        const { transient, timeout, quota } = isTransientOrQuotaError(err);
        console.warn(
          `Gemini call failed (model=${model}, attempt=${attempt}):`,
          err instanceof Error ? err.message : err
        );

        if (quota || timeout) {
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

function handleGeminiError(err: unknown, res: express.Response, lang: ServerLang = 'es') {
  const cfg = SERVER_LANG_CFG[lang];
  const rawMessage =
    err instanceof Error ? err.message : cfg.errGenericAi;
  const upper = rawMessage.toUpperCase();

  if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
    console.warn('Gemini API quota reached (429 RESOURCE_EXHAUSTED).');
    res.status(429).json({
      error: cfg.errRateLimit,
    });
    return;
  }

  if (
    upper.includes('ABORT') ||
    upper.includes('TIMEOUT') ||
    upper.includes('DEADLINE_EXCEEDED')
  ) {
    console.warn('Gemini API request timed out:', rawMessage);
    res.status(504).json({
      error: cfg.errOverloaded,
    });
    return;
  }

  if (
    rawMessage.includes('503') ||
    upper.includes('UNAVAILABLE') ||
    rawMessage.toLowerCase().includes('high demand')
  ) {
    console.warn('Gemini API temporarily overloaded (503 UNAVAILABLE).');
    res.status(503).json({
      error: cfg.errOverloaded,
    });
    return;
  }

  if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('403')) {
    console.warn('Gemini API permission denied (403).');
    res.status(403).json({
      error: cfg.errPermission,
    });
    return;
  }

  if (rawMessage.includes('API_KEY_INVALID') || rawMessage.includes('400')) {
    console.warn('Gemini API invalid request or key (400).');
    res.status(400).json({
      error: cfg.errBadRequest,
    });
    return;
  }

  console.error('Gemini API error:', rawMessage);
  res.status(500).json({ error: cfg.errGenericAi });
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
    restart: {
      type: Type.BOOLEAN,
      description: 'true para ejecutar un reinicio limpio del dispositivo conectado o restablecer su enlace Bluetooth/puente',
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
  const lang = resolveServerLang(req.body?.lang);
  const cfg = SERVER_LANG_CFG[lang];
  try {
    const { prompt, devices, activeDeviceId, history } = req.body ?? {};
    if (!prompt || typeof prompt !== 'string') {
      res.status(400).json({ error: cfg.errPromptInvalid });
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
              text: `Target response language: ${cfg.promptLangName}

Connected Bluetooth/Internet devices context:
${JSON.stringify(connectedDevices, null, 2)}

Currently selected device on screen: ${activeDeviceId || 'none'}
Recent conversation history: ${JSON.stringify(Array.isArray(history) ? history.slice(-6) : [])}

User request:
"${prompt}"`,
            },
          ],
        },
      ],
      config: {
        systemInstruction: `Eres Nexo IA, un especialista técnico práctico en celulares, Smart TVs, equipos de audio (parlantes, barras de sonido, auriculares, receptores AV) y otros dispositivos inteligentes (tablets, relojes inteligentes, PCs, sensores o periféricos BLE) dentro de DialogIA.
Tu función es ayudar a personas comunes a detectar fallas en el funcionamiento, sugerir o aplicar mejoras reales en la configuración y reiniciar dispositivos cuando haga falta (cortes o latencia de audio Bluetooth, distorsión o voces tapadas por música, batería que dura poco, celular lento o caliente, imagen TV con efecto artificial o HDMI-CEC trabado, sensores o enlaces Bluetooth bloqueados).
Reglas estrictas:
1. Solo puedes modificar dispositivos que aparezcan con "connected": true en el contexto y usando exactamente su "deviceId" (el campo "id"). Nunca inventes ni supongas dispositivos que no estén en la lista.
2. Evita respuestas obvias o superficiales como simplemente "baja el brillo" o "activa No Molestar", salvo que el usuario lo pida explícitamente. Prioriza diagnóstico de fallas y recomendaciones técnicas útiles según el equipo:
   - En equipos de audio (barras de sonido, parlantes, receptores, auriculares): desincronía A2DP/lip-sync, ecualización o modo Vocal para voces claras, compresión/nivelador nocturno, clipping por ganancia alta, selección de códec Bluetooth o HDMI ARC/eARC y reinicio de buffer DSP.
   - En Smart TVs: desactivar interpolación/suavizado de movimiento (TruMotion / Auto Motion Plus), pasar de Vívido a Estándar/Cine cálido, activar realce de diálogos y destrabar HDMI-CEC o apps mediante reinicio.
   - En celulares, tablets, wearables y otros dispositivos: detectar drenaje anormal en segundo plano, carga adaptativa hasta 80-85%, tasa de refresco adaptativa, interferencia Bluetooth/Wi-Fi o servicios GATT bloqueados.
3. Si el usuario pide reiniciar un equipo conectado o resolver una falla de bloqueo que amerite reinicio, devuelve en "actions" un objeto con "changes": { "restart": true }.
4. Si el usuario pregunta cómo resolver una falla o pide sugerencias de configuración, explica los pasos claros dentro del menú del dispositivo en "reply" (dejando "actions": [] si no pidió cambiar nada todavía) o incluye un ajuste directo en "actions" solo si aplica claramente a los controles conectados.
5. Si el usuario pregunta cómo conectar otro celular, TV, equipo de audio u otro dispositivo, devuelve "actions": [] y explica únicamente los pasos reales de DialogIA ("Bluetooth" o "Vía Internet" / código privado). Nunca inventes URLs, direcciones ni puertos inexistentes.
6. No inventes campos fuera del esquema de "changes". En "changes.playback" usa exactamente "playing", "paused" o "stopped". En "changes.mode" conserva tokens estándar como "Cine", "Estándar", "Deporte", "Noche", "Enfoque", "Ahorro", "Vocal", "Graves" o "Plano".
7. CRITICAL LANGUAGE RULE: Write ALL human-readable fields ("reply", "actions[].reason", "proactiveNote") strictly in ${cfg.promptLangName}.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            reply: {
              type: Type.STRING,
              description: 'Conversational answer in the requested target language explaining actions or tips',
            },
            actions: {
              type: Type.ARRAY,
              items: actionItemSchema,
              description: 'Exact state mutations to send to connected devices',
            },
            proactiveNote: {
              type: Type.STRING,
              description: 'Optional brief additional improvement tip in the requested language',
            },
          },
          required: ['reply', 'actions'],
        },
      },
    }));

    const parsed = parseAIJsonResponse(response.text);
    res.json(parsed);
  } catch (err) {
    handleGeminiError(err, res, lang);
  }
});

app.post('/api/ai/autonomous', async (req, res) => {
  const lang = resolveServerLang(req.body?.lang);
  const cfg = SERVER_LANG_CFG[lang];
  try {
    const { devices, context, mode } = req.body ?? {};
    const autonomousMode: 'suggest' | 'apply' = mode === 'suggest' ? 'suggest' : 'apply';
    const connectedDevices = Array.isArray(devices)
      ? devices.filter((d: { connected?: boolean }) => d.connected)
      : [];

    if (connectedDevices.length === 0) {
      res.status(400).json({ error: cfg.errNoConnected });
      return;
    }

    const ai = getGeminiClient();
    const response = await generateContentWithRetry(ai, (model) => ({
      model,
      contents: `Target response language: ${cfg.promptLangName}
Requested mode: ${
        autonomousMode === 'suggest'
          ? 'SUGGESTIONS ONLY (no direct mutations yet; user wants practical technical recommendations to review)'
          : 'DIRECT OPTIMIZATION & APPLY'
      }.

Evaluate connected devices and provide valuable day-to-day technical improvements, configuration tweaks, and operating fault detection (battery longevity, smoothness, natural TV picture calibration, audio clarity/EQ/codec sync for speakers or soundbars, wearables/PCs/other devices, and detecting when a clean restart is advisable).

Current context:
${JSON.stringify(context ?? {}, null, 2)}

Connected devices:
${JSON.stringify(connectedDevices, null, 2)}`,
      config: {
        systemInstruction: `Eres Nexo IA operando como asesor técnico de confianza para celulares, Smart TVs, equipos de audio (parlantes, barras de sonido, auriculares, receptores) y otros dispositivos inteligentes (relojes, tablets, PCs, periféricos BLE/IoT) en DialogIA.
Analizas todos los dispositivos conectados (marca/modelo si aparece, tipo de equipo, batería, modos activos, audio, imagen y posibles señales de falla).
IMPORTANTE: NO propongas obviedades que cualquiera hace solo (como "baja el brillo", "activa No Molestar" o "silencia distracciones"). Entrega diagnóstico de fallas real y consejos de configuración de alto valor:
- En equipos de audio (barras de sonido, parlantes, receptores AV, auriculares): detectar riesgo de distorsión/clipping o cortes por señal baja (RSSI débil), activar modo Vocal o nivelación de diálogo, ajustar audio espacial según contenido, revisar retraso HDMI ARC / Bluetooth (lip-sync) o sugerir un reinicio ("restart": true) si el canal de audio está desincronizado.
- En Smart TVs: desactivar suavizado de movimiento ("efecto telenovela" / TruMotion / Auto Motion Plus), pasar de Vívido/Dinámico a Estándar o Cine cálido, activar realce de diálogos y revisar HDMI-CEC o ahorro de panel.
- En celulares y otros dispositivos (relojes, tablets, PCs, periféricos): proteger batería (límite 80-85%), detectar procesos o búsqueda Wi-Fi/BLE en segundo plano que causan calor o fallos de conectividad, y sugerir reinicio cuando convenga refrescar el estado.
Reglas estrictas:
- Si el modo es "SUGGESTIONS ONLY": deja "actions": [] vacío y entrega de 3 a 5 tarjetas en "suggestions" concretas para detectar fallas o mejorar la configuración del equipo conectado. Solo incluye "changes" en una sugerencia si realmente aporta una acción útil mediante DialogIA (incluyendo "restart": true si conviene reiniciar); para pasos propios de los ajustes del dispositivo, omite "changes" y explica exactamente qué opción tocar.
- Si el modo es "DIRECT OPTIMIZATION & APPLY": aplica mejoras útiles seguras en "actions" y además entrega en "suggestions" las recomendaciones clave de configuración y detección de fallas.
- Usa exactamente los "id" de los dispositivos conectados en "deviceId". En "changes.playback" usa "playing"/"paused"/"stopped" y en "changes.mode" conserva los tokens estándar ("Cine", "Estándar", "Deporte", "Noche", "Enfoque", "Ahorro", "Vocal", "Graves", "Plano").
- CRITICAL LANGUAGE RULE: Write ALL human-readable fields ("summary", "rationale", "actions[].reason", "suggestions[].category", "suggestions[].title", "suggestions[].recommendation") strictly in ${cfg.promptLangName}.`,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Brief diagnostic or optimization title in the target language',
            },
            rationale: {
              type: Type.STRING,
              description: 'Clear explanation of the analysis in the target language',
            },
            actions: {
              type: Type.ARRAY,
              items: actionItemSchema,
            },
            suggestions: {
              type: Type.ARRAY,
              description: 'List of device-specific recommendations in the target language',
              items: {
                type: Type.OBJECT,
                properties: {
                  deviceId: { type: Type.STRING },
                  deviceName: { type: Type.STRING },
                  category: {
                    type: Type.STRING,
                    description: 'Short category label in the target language',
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
    handleGeminiError(err, res, lang);
  }
});

app.post('/api/ai/dialogue', async (req, res) => {
  const lang = resolveServerLang(req.body?.lang);
  const cfg = SERVER_LANG_CFG[lang];
  try {
    const { topic, device, allDevices, previousMessages, transport } = req.body ?? {};
    if (!device || !device.hasInstalledAI) {
      res.status(400).json({
        error: cfg.errNoInstalledAi,
      });
      return;
    }

    const activeTransport =
      transport === 'internet'
        ? 'Internet Bridge (IP / WebSocket-HTTP)'
        : transport === 'hybrid'
          ? 'Hybrid Channel (Bluetooth GATT + Internet fallback)'
          : 'Direct Bluetooth GATT';

    const compactDevice = {
      id: device.id,
      name: device.name,
      brandModel: device.brandModel,
      kind: device.kind,
      connected: device.connected,
      hasInstalledAI: device.hasInstalledAI,
      aiProfile: device.aiProfile,
      state: device.state,
    };
    const compactAllDevices = Array.isArray(allDevices)
      ? allDevices.map((d: Record<string, unknown>) => ({
          id: d.id,
          name: d.name,
          kind: d.kind,
          connected: d.connected,
          state: d.state,
        }))
      : [];

    const ai = getGeminiClient();
    const response = await generateContentWithRetry(ai, (model) => ({
      model,
      contents: `Target dialogue language: ${cfg.promptLangName}
Active communication channel: ${activeTransport}
Topic or user intervention:
"${topic || cfg.defaultTopic}"

Remote AI-enabled device:
${JSON.stringify(compactDevice)}

Other connected devices in environment:
${JSON.stringify(compactAllDevices)}

Previous messages in this AI-to-AI session:
${JSON.stringify(Array.isArray(previousMessages) ? previousMessages.slice(-8) : [])}`,
      config: {
        systemInstruction: `Simulas y ejecutas un diálogo real a través de ${activeTransport} entre dos inteligencias artificiales distintas (en el que tanto el usuario principal como un amigo o familiar conectado desde el otro dispositivo pueden intervenir libremente con cualquier tema):
1. "Nexo IA" (la IA principal del controlador, abierta a conversar en el idioma solicitado sobre cualquier tema de interés general o particular y experta en coordinación y asesoramiento técnico).
2. "${device.aiProfile?.name || 'Remote AI'}" (la inteligencia residente o IA delegada asignada a "${device.name}", que puede ser otro equipo propio o el dispositivo de un amigo/familiar, con rol: "${device.aiProfile?.persona || 'Device resident assistant'}", capaz de debatir ideas generales o personales con criterio propio, representar la perspectiva de quien comparte ese dispositivo y asesorar o ajustar su funcionamiento).

Instrucciones del intercambio:
- En principio, ambas IAs pueden dialogar libremente sobre cualquier tema de interés general o particular que proponga el usuario o el amigo/familiar conectado (ciencia, cultura, vida cotidiana, hábitos, entretenimiento, aprendizaje, planificación, debates de actualidad o preguntas personales), respondiendo directamente con profundidad, naturalidad y puntos de vista complementarios.
- Además, si piden asesoramiento técnico, detección de fallas o cambios de configuración (en celulares, Smart TVs, equipos de audio, auriculares, tablets, relojes o PCs), o si surge una mejora práctica ligada al equipo, pueden asesorar e incluir cambios concretos listos para aplicar en "agreedActions" (incluyendo "restart": true si conviene reiniciar).
- Si la conversación es puramente un debate o charla sobre un tema general o particular sin necesidad de tocar ajustes del equipo, deja "agreedActions": [] vacío y resume las ideas o conclusiones principales en "consensusSummary".
- Incluye para cada turno un breve "blePacketPreview" técnico realista acorde al canal activo (Bluetooth: "GATT_NOTIFY [0xFFE1] INTENT=..."; Internet: "HTTPS_BRIDGE [ROOM_SYNC] INTENT=..."; Híbrido: "BLE+IP_SYNC [...]").
- Genera exactamente 4 turnos alternados (local_ai -> remote_ai -> local_ai -> remote_ai) vivos, cercanos y útiles.
- CRITICAL LANGUAGE RULE: Every single turn "message" and "consensusSummary" and "agreedActions[].reason" MUST be written completely in ${cfg.promptLangName}.`,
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
                    description: 'Must be exactly "local_ai" or "remote_ai"',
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
              description: 'Summary of consensus or shared idea in the target language',
            },
            agreedActions: {
              type: Type.ARRAY,
              items: actionItemSchema,
              description: 'Technical changes agreed after the AI dialogue',
            },
          },
          required: ['turns', 'consensusSummary', 'agreedActions'],
        },
      },
    }));

    const parsed = parseAIJsonResponse(response.text);
    res.json(parsed);
  } catch (err) {
    handleGeminiError(err, res, lang);
  }
});

app.get('/api/quota/status', async (req, res) => {
  const verifiedUser = await verifyFirebaseIdToken(req);
  const isAdmin = Boolean(
    verifiedUser?.emailVerified && verifiedUser.email === ADMIN_EMAIL
  );
  const userPlan = verifiedUser ? await fetchFirestoreUserPlan(verifiedUser) : null;
  const effective = getEffectiveUserState(verifiedUser, userPlan);
  const actorKey = resolveQuotaActorKey(req, verifiedUser);
  const record = getActorQuotaRecord(actorKey);
  const used = record.usedKeys.length;
  const unlimited = isAdmin || effective.plan === 'pro';
  const remaining = unlimited ? null : Math.max(0, FREE_DAILY_VOICE_LIMIT - used);

  res.json({
    used,
    limit: FREE_DAILY_VOICE_LIMIT,
    remaining,
    unlimited,
    isAdmin,
    plan: effective.plan,
    voiceCredits: effective.totalCredits,
    proExpiresAt: effective.proExpiresAt,
    date: record.date,
  });
});

app.get('/api/payments/providers', (_req, res) => {
  res.json({
    paypalApiReady: Boolean(
      process.env.PAYPAL_CLIENT_ID?.trim() && process.env.PAYPAL_CLIENT_SECRET?.trim()
    ),
    mercadopagoApiReady: Boolean(process.env.MP_ACCESS_TOKEN?.trim()),
  });
});

app.post('/api/payments/create-checkout', async (req, res) => {
  try {
    const verifiedUser = await verifyFirebaseIdToken(req);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Debes iniciar sesión con Google antes de iniciar el pago automático.' });
      return;
    }

    const { provider, plan } = req.body ?? {};
    if (plan !== 'pack' && plan !== 'pro') {
      res.status(400).json({ error: 'Plan de pago inválido.' });
      return;
    }
    if (provider !== 'paypal' && provider !== 'mercadopago') {
      res.status(400).json({ error: 'Proveedor de pago inválido.' });
      return;
    }

    const baseUrl = resolveAppBaseUrl(req);
    const title = plan === 'pro' ? 'DialogIA Pro — Pase 30 días' : 'DialogIA — Pack 100 Voces';
    const usdAmount = plan === 'pro' ? '4.99' : '2.99';

    if (provider === 'paypal') {
      const accessToken = await getPayPalAccessToken();
      const orderRes = await fetch(`${getPayPalApiBase()}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: plan,
              custom_id: `${verifiedUser.uid}:${plan}`,
              description: title,
              amount: {
                currency_code: 'USD',
                value: usdAmount,
              },
            },
          ],
          application_context: {
            brand_name: 'DialogIA',
            shipping_preference: 'NO_SHIPPING',
            user_action: 'PAY_NOW',
            return_url: `${baseUrl}/?payment_provider=paypal&payment_plan=${plan}`,
            cancel_url: `${baseUrl}/?payment_status=cancelled`,
          },
        }),
        signal: AbortSignal.timeout(12000),
      });

      const orderData = (await orderRes.json().catch(() => null)) as {
        id?: string;
        links?: { rel?: string; href?: string }[];
        message?: string;
      } | null;

      const approvalUrl = orderData?.links?.find((l) => l.rel === 'approve')?.href;
      if (!orderRes.ok || !approvalUrl) {
        throw new Error(orderData?.message || 'PayPal no devolvió un enlace de aprobación válido.');
      }
      res.json({ approvalUrl, orderId: orderData?.id });
      return;
    }

    const mpToken = process.env.MP_ACCESS_TOKEN?.trim();
    if (!mpToken) {
      throw new Error('Mercado Pago automático no está configurado todavía en el servidor.');
    }
    const currencyId = (process.env.MP_CURRENCY_ID || 'USD').trim().toUpperCase();
    const mpPrice =
      plan === 'pro'
        ? Number(process.env.MP_PRO_PRICE || 4.99)
        : Number(process.env.MP_PACK_PRICE || 2.99);

    const prefRes = await fetch('https://api.mercadopago.com/checkout/preferences', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${mpToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [
          {
            id: `nexoble-${plan}`,
            title,
            quantity: 1,
            currency_id: currencyId,
            unit_price: Number.isFinite(mpPrice) && mpPrice > 0 ? mpPrice : Number(usdAmount),
          },
        ],
        external_reference: `${verifiedUser.uid}:${plan}:${randomBytes(4).toString('hex')}`,
        back_urls: {
          success: `${baseUrl}/?payment_provider=mercadopago&payment_plan=${plan}`,
          failure: `${baseUrl}/?payment_status=cancelled`,
          pending: `${baseUrl}/?payment_provider=mercadopago&payment_plan=${plan}`,
        },
        auto_return: 'approved',
      }),
      signal: AbortSignal.timeout(12000),
    });

    const prefData = (await prefRes.json().catch(() => null)) as {
      init_point?: string;
      message?: string;
    } | null;

    if (!prefRes.ok || !prefData?.init_point) {
      throw new Error(prefData?.message || 'Mercado Pago no devolvió un enlace de pago válido.');
    }

    res.json({ approvalUrl: prefData.init_point });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'No se pudo iniciar el checkout automático.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/payments/confirm', async (req, res) => {
  try {
    const verifiedUser = await verifyFirebaseIdToken(req);
    if (!verifiedUser) {
      res.status(401).json({ error: 'Inicia sesión con Google para confirmar y acreditar tu pago.' });
      return;
    }

    const { provider, token, paymentId, plan } = req.body ?? {};
    const expectedPlan: 'pack' | 'pro' = plan === 'pro' ? 'pro' : 'pack';

    if (provider === 'paypal') {
      const orderId = typeof token === 'string' ? token.trim() : '';
      if (!/^[A-Za-z0-9_-]{8,64}$/.test(orderId)) {
        res.status(400).json({ error: 'Identificador de orden PayPal inválido.' });
        return;
      }

      const redeemKey = `paypal:${orderId}`;
      const already = serverEntitlements.redeemed[redeemKey];
      if (already) {
        if (already.uid !== verifiedUser.uid) {
          res.status(403).json({ error: 'Esta orden de PayPal ya fue acreditada en otra cuenta.' });
          return;
        }
        const ent = serverEntitlements.users[verifiedUser.uid];
        res.json({
          ok: true,
          alreadyProcessed: true,
          plan: already.plan,
          credits: ent?.credits ?? 0,
          proExpiresAt: ent?.proExpiresAt ?? null,
        });
        return;
      }

      const accessToken = await getPayPalAccessToken();
      const getOrderRes = await fetch(`${getPayPalApiBase()}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        signal: AbortSignal.timeout(10000),
      });
      let orderData = (await getOrderRes.json().catch(() => null)) as {
        status?: string;
        purchase_units?: {
          reference_id?: string;
          custom_id?: string;
          amount?: { value?: string; currency_code?: string };
          payments?: { captures?: { status?: string; amount?: { value?: string; currency_code?: string } }[] };
        }[];
      } | null;

      if (!getOrderRes.ok || !orderData) {
        throw new Error('No se pudo consultar la orden en PayPal.');
      }

      if (orderData.status === 'APPROVED') {
        const capRes = await fetch(
          `${getPayPalApiBase()}/v2/checkout/orders/${encodeURIComponent(orderId)}/capture`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(12000),
          }
        );
        const capData = (await capRes.json().catch(() => null)) as typeof orderData;
        if (!capRes.ok || !capData) {
          throw new Error('No se pudo completar la captura del pago en PayPal.');
        }
        orderData = capData;
      }

      const unit = orderData.purchase_units?.[0];
      const capture = unit?.payments?.captures?.[0];
      if (orderData.status !== 'COMPLETED' || capture?.status !== 'COMPLETED') {
        res.status(402).json({ error: 'El pago de PayPal aún no aparece completado.' });
        return;
      }

      const customId = unit?.custom_id || '';
      if (!customId.startsWith(`${verifiedUser.uid}:`)) {
        res.status(403).json({ error: 'Esta orden de PayPal no corresponde a tu cuenta actual.' });
        return;
      }

      const purchasedPlan: 'pack' | 'pro' =
        customId.endsWith(':pro') || unit?.reference_id === 'pro'
          ? 'pro'
          : customId.endsWith(':pack') || unit?.reference_id === 'pack'
            ? 'pack'
            : expectedPlan;
      const minRequired = purchasedPlan === 'pro' ? 4.99 : 2.99;
      const paidVal = Number(capture?.amount?.value ?? 0);
      if (capture?.amount?.currency_code !== 'USD' || paidVal + 0.001 < minRequired) {
        res.status(402).json({ error: 'El importe cobrado en PayPal no coincide con el plan.' });
        return;
      }

      const updated = grantServerEntitlement(
        verifiedUser.uid,
        purchasedPlan,
        redeemKey,
        'paypal',
        `${paidVal.toFixed(2)} USD`
      );
      res.json({
        ok: true,
        alreadyProcessed: false,
        plan: purchasedPlan,
        credits: updated.credits,
        proExpiresAt: updated.proExpiresAt,
      });
      return;
    }

    if (provider === 'mercadopago') {
      const mpToken = process.env.MP_ACCESS_TOKEN?.trim();
      if (!mpToken) {
        throw new Error('Mercado Pago automático no está configurado en el servidor.');
      }
      const cleanPaymentId = typeof paymentId === 'string' ? paymentId.trim() : '';
      if (!/^[0-9]{4,32}$/.test(cleanPaymentId)) {
        res.status(400).json({ error: 'Identificador de pago de Mercado Pago inválido.' });
        return;
      }

      const redeemKey = `mp:${cleanPaymentId}`;
      const already = serverEntitlements.redeemed[redeemKey];
      if (already) {
        if (already.uid !== verifiedUser.uid) {
          res.status(403).json({ error: 'Este pago ya fue acreditado en otra cuenta.' });
          return;
        }
        const ent = serverEntitlements.users[verifiedUser.uid];
        res.json({
          ok: true,
          alreadyProcessed: true,
          plan: already.plan,
          credits: ent?.credits ?? 0,
          proExpiresAt: ent?.proExpiresAt ?? null,
        });
        return;
      }

      const mpRes = await fetch(`https://api.mercadopago.com/v1/payments/${encodeURIComponent(cleanPaymentId)}`, {
        headers: { Authorization: `Bearer ${mpToken}` },
        signal: AbortSignal.timeout(10000),
      });
      const mpData = (await mpRes.json().catch(() => null)) as {
        status?: string;
        external_reference?: string;
        transaction_amount?: number;
        currency_id?: string;
      } | null;

      if (!mpRes.ok || !mpData) {
        throw new Error('No se pudo verificar el pago en Mercado Pago.');
      }
      if (mpData.status !== 'approved') {
        res.status(402).json({ error: 'El pago en Mercado Pago aún no figura aprobado.' });
        return;
      }

      const extRef = mpData.external_reference || '';
      if (!extRef.startsWith(`${verifiedUser.uid}:`)) {
        res.status(403).json({ error: 'Este pago no corresponde a tu cuenta actual.' });
        return;
      }

      const purchasedPlan: 'pack' | 'pro' = extRef.includes(':pro:') ? 'pro' : 'pack';
      const updated = grantServerEntitlement(
        verifiedUser.uid,
        purchasedPlan,
        redeemKey,
        'mercadopago',
        `${mpData.transaction_amount ?? ''} ${mpData.currency_id ?? ''}`.trim()
      );
      res.json({
        ok: true,
        alreadyProcessed: false,
        plan: purchasedPlan,
        credits: updated.credits,
        proExpiresAt: updated.proExpiresAt,
      });
      return;
    }

    res.status(400).json({ error: 'Proveedor de pago no soportado.' });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'No se pudo verificar el pago.';
    res.status(500).json({ error: msg });
  }
});

app.post('/api/ai/transcribe', async (req, res) => {
  const lang = resolveServerLang(req.body?.lang);
  const cfg = SERVER_LANG_CFG[lang];
  try {
    const rawAudio = req.body?.audioBase64;
    const rawMime = req.body?.mimeType;
    if (typeof rawAudio !== 'string' || !rawAudio.trim()) {
      res.status(400).json({ error: 'Audio vacío o inválido.' });
      return;
    }

    const base64Clean = rawAudio.replace(/^data:[^;]+;base64,/, '').trim();
    if (base64Clean.length < 400) {
      res.json({ transcript: '' });
      return;
    }

    const mimeBase =
      typeof rawMime === 'string' && rawMime.includes('/')
        ? rawMime.split(';')[0].trim().toLowerCase()
        : 'audio/webm';
    const allowedMime = /^audio\/(webm|mp4|mpeg|mp3|ogg|wav|aac|flac)$/.test(mimeBase)
      ? mimeBase
      : 'audio/webm';

    const ai = getGeminiClient();
    const audioPart = {
      inlineData: {
        mimeType: allowedMime,
        data: base64Clean,
      },
    };
    const promptText = `Transcribe accurately what the user says in ${cfg.promptLangName}. Return ONLY the spoken words or question with natural punctuation, without timestamps, quotes, or commentary. If the recording contains only silence or noise, return an empty string.`;

    let response;
    try {
      response = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: { parts: [audioPart, { text: promptText }] },
        config: {
          abortSignal: AbortSignal.timeout(30000),
        },
      });
    } catch (primaryErr) {
      const { transient, quota } = isTransientOrQuotaError(primaryErr);
      if (quota || (!transient && !String(primaryErr).includes('404'))) {
        throw primaryErr;
      }
      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: { parts: [audioPart, { text: promptText }] },
        config: {
          abortSignal: AbortSignal.timeout(30000),
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });
    }

    const transcript = (response.text ?? '')
      .trim()
      .replace(/^["'«»“”]+|["'«»“”]+$/g, '')
      .trim();

    res.json({ transcript });
  } catch (err) {
    handleGeminiError(err, res, lang);
  }
});

app.post('/api/ai/dialogue-audio', async (req, res) => {
  const lang = resolveServerLang(req.body?.lang);
  const cfg = SERVER_LANG_CFG[lang];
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
    const effective = getEffectiveUserState(verifiedUser, userPlan);
    const actorKey = resolveQuotaActorKey(req, verifiedUser);
    const quotaRecord = getActorQuotaRecord(actorKey);

    const normalizedQuotaKey =
      typeof quotaKey === 'string' && quotaKey.trim()
        ? quotaKey.trim().slice(0, 120)
        : `adhoc:${createHash('sha256')
            .update(JSON.stringify(singleTurn || turns || Date.now()))
            .digest('hex')
            .slice(0, 16)}`;

    const unlimited = isAdmin || effective.plan === 'pro';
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
    } else if (effective.totalCredits > 0) {
      slotType = 'credit';
    } else {
      res.status(402).json({
        error: cfg.errQuotaVoice,
        code: 'VOICE_QUOTA_REACHED',
        used: quotaRecord.usedKeys.length,
        limit: FREE_DAILY_VOICE_LIMIT,
        remaining: 0,
        voiceCredits: effective.totalCredits,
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
                    style: isLocal ? cfg.ttsSingleLocalStyle : cfg.ttsSingleRemoteStyle,
                  },
                },
              ],
            },
          ],
          config: {
            abortSignal: AbortSignal.timeout(35000),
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
        res.status(400).json({ error: cfg.errNoValidTurns });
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
                    style: cfg.ttsBatchStyle,
                  },
                },
              ],
            },
          ],
          config: {
            abortSignal: AbortSignal.timeout(35000),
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
            style: isLocal ? cfg.ttsPairLocalStyle : cfg.ttsPairRemoteStyle,
          },
        };
      });

      return await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-tts',
        contents: [{ role: 'user', parts }],
        config: {
          abortSignal: AbortSignal.timeout(40000),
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
      throw new Error(cfg.errGenericAi);
    }

    let usedCreditSource: 'server' | 'firestore' | null = null;
    if (slotType === 'free' && !quotaRecord.usedKeys.includes(normalizedQuotaKey)) {
      quotaRecord.usedKeys.push(normalizedQuotaKey);
      saveVoiceQuotaMap();
    } else if (slotType === 'credit' && !quotaRecord.creditKeys.includes(normalizedQuotaKey)) {
      quotaRecord.creditKeys.push(normalizedQuotaKey);
      saveVoiceQuotaMap();
      if (verifiedUser && effective.serverCredits > 0 && serverEntitlements.users[verifiedUser.uid]) {
        serverEntitlements.users[verifiedUser.uid].credits = Math.max(
          0,
          serverEntitlements.users[verifiedUser.uid].credits - 1
        );
        serverEntitlements.users[verifiedUser.uid].updatedAt = Date.now();
        saveEntitlements();
        usedCreditSource = 'server';
      } else {
        usedCreditSource = 'firestore';
      }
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
        usedCredit: usedCreditSource === 'firestore',
        usedCreditSource,
        slotType,
      },
    });
  } catch (err) {
    handleGeminiError(err, res, lang);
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
  kind: 'tv' | 'phone' | 'audio' | 'ble_real';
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
        kind:
          kind === 'tv'
            ? 'tv'
            : kind === 'audio'
              ? 'audio'
              : kind === 'ble_real'
                ? 'ble_real'
                : 'phone',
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

  const resolvedKind: 'tv' | 'phone' | 'audio' | 'ble_real' =
    kind === 'tv' ? 'tv' : kind === 'audio' ? 'audio' : kind === 'ble_real' ? 'ble_real' : 'phone';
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
    room.deviceName =
      resolvedKind === 'tv'
        ? 'Mi Smart TV'
        : resolvedKind === 'audio'
          ? 'Mi Equipo de Audio'
          : resolvedKind === 'ble_real'
            ? 'Mi Dispositivo'
            : 'Mi Celular';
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

  const resolvedKind: 'tv' | 'phone' | 'audio' | 'ble_real' =
    kind === 'tv' ? 'tv' : kind === 'audio' ? 'audio' : kind === 'ble_real' ? 'ble_real' : 'phone';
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

const SEO_BY_LANG: Record<
  ServerLang,
  {
    htmlLang: string;
    title: string;
    description: string;
    keywords: string;
    ogLocale: string;
    imageAlt: string;
  }
> = {
  es: {
    htmlLang: 'es',
    title: 'DialogIA — Diálogo con IAs en varios idiomas conectando dispositivos',
    description:
      'Dialoga con IAs sobre cualquier tema y en varios idiomas conectando tus dispositivos o los de un amigo o familiar, quien también puede proponer debates. Además recibe asesoría, mejora la configuración, detecta fallas, reinicia o delega una IA.',
    keywords:
      'DialogIA, diálogo con IAs, varios idiomas, conectar dispositivos de amigos o familiares, debates entre inteligencias artificiales, IA delegada, equipos de audio Bluetooth, Smart TV, detección de fallas, reiniciar dispositivo',
    ogLocale: 'es_ES',
    imageAlt: 'DialogIA — Dos inteligencias artificiales dialogando entre dispositivos',
  },
  en: {
    htmlLang: 'en',
    title: 'DialogIA — AI Dialogue in Multiple Languages Across Devices',
    description:
      'Converse with AIs on any topic in multiple languages by connecting your devices or a friend’s or family member’s—who can also join and propose debate topics—plus get advice, adjust settings, detect faults, restart, or delegate an AI.',
    keywords:
      'DialogIA, AI dialogue, multiple languages, connect friend or family devices, two AI debate, delegated AI, Bluetooth audio troubleshooting, Smart TV calibration, fault detection, remote restart',
    ogLocale: 'en_US',
    imageAlt: 'DialogIA — Two artificial intelligences conversing across devices',
  },
  pt: {
    htmlLang: 'pt',
    title: 'DialogIA — Diálogo com IAs em vários idiomas conectando dispositivos',
    description:
      'Dialogue com IAs sobre qualquer tema e em vários idiomas conectando seus dispositivos ou os de um amigo ou familiar, que também pode propor debates. Além disso receba consultoria, ajuste configurações, detecte falhas, reinicie ou delegue uma IA.',
    keywords:
      'DialogIA, diálogo com IAs, vários idiomas, conectar dispositivos de amigos ou familiares, debate entre IAs, IA delegada, áudio Bluetooth, Smart TV, detecção de falhas, reiniciar dispositivo',
    ogLocale: 'pt_BR',
    imageAlt: 'DialogIA — Duas inteligências artificiais dialogando entre dispositivos',
  },
  fr: {
    htmlLang: 'fr',
    title: 'DialogIA — Dialogue avec des IA en plusieurs langues via vos appareils',
    description:
      'Dialoguez avec des IA sur tout sujet et en plusieurs langues en connectant vos appareils ou ceux d’un ami ou proche, qui peut aussi proposer des débats. Profitez en plus de conseils, réglages, détection de pannes, redémarrage et IA déléguée.',
    keywords:
      'DialogIA, dialogue IA, plusieurs langues, connecter appareils amis ou famille, débat entre deux IA, IA déléguée, audio Bluetooth, Smart TV, détection de pannes, redémarrage appareil',
    ogLocale: 'fr_FR',
    imageAlt: 'DialogIA — Deux intelligences artificielles dialoguant entre appareils',
  },
  zh: {
    htmlLang: 'zh-CN',
    title: 'DialogIA — 连接设备，用多种语言与 AI 畅聊任意话题',
    description:
      '连接您自己或亲友的设备，用多种语言与 AI 畅聊任意话题，亲友也能随时参与讨论并提出辩题；同时提供配置建议、参数调节、故障检测、设备重启与托管 AI。',
    keywords:
      'DialogIA, 双AI对话, 多语言AI, 连接亲友设备, 蓝牙音箱调试, 智能电视校准, 故障检测, 托管AI, 远程重启',
    ogLocale: 'zh_CN',
    imageAlt: 'DialogIA — 双智能体跨设备实时语音对话',
  },
  it: {
    htmlLang: 'it',
    title: 'DialogIA — Dialogo tra IA in più lingue collegando dispositivi',
    description:
      'Dialoga con le IA su qualsiasi tema e in più lingue collegando i tuoi dispositivi o quelli di un amico o familiare, che può anche proporre dibattiti. Ricevi consulenza, migliora le impostazioni, rileva guasti, riavvia o delega un’IA.',
    keywords:
      'DialogIA, dialogo IA, più lingue, collegare dispositivi amici o famiglia, dibattito tra due IA, IA delegata, audio Bluetooth, Smart TV, diagnosi guasti, riavvio dispositivo',
    ogLocale: 'it_IT',
    imageAlt: 'DialogIA — Due intelligenze artificiali in dialogo tra dispositivi',
  },
  de: {
    htmlLang: 'de',
    title: 'DialogIA — KI-Dialoge in mehreren Sprachen über verbundene Geräte',
    description:
      'Diskutiere mit KIs über jedes Thema in mehreren Sprachen, indem du deine Geräte oder die von Freunden bzw. Familie verbindest – inklusive Themenvorschlägen, Beratung, Einstellungsoptimierung, Fehlerdiagnose, Neustart und delegierter KI.',
    keywords:
      'DialogIA, KI-Dialog, mehrere Sprachen, Geräte von Freunden verbinden, Debatte zwischen KIs, delegierte KI, Bluetooth-Audio, Smart-TV, Fehlerdiagnose, Gerät neu starten',
    ogLocale: 'de_DE',
    imageAlt: 'DialogIA — Zwei künstliche Intelligenzen im Dialog zwischen Geräten',
  },
};

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildLangPath(pathSegment: string, lang: ServerLang): string {
  const normalized = pathSegment.startsWith('/') ? pathSegment : `/${pathSegment}`;
  return lang === 'es' ? normalized : `${normalized}?lang=${lang}`;
}

function buildCrawlableRootHtml(lang: ServerLang, guideSlug: GuideSlug | null): string {
  const seo = SEO_BY_LANG[lang];
  const ui = GUIDE_UI_BY_LANG[lang];
  const guidesBySlug = THEMATIC_GUIDES[lang];

  if (guideSlug) {
    const guide = guidesBySlug[guideSlug];
    const otherLinks = GUIDE_SLUGS.filter((slug) => slug !== guideSlug)
      .map((slug) => {
        const g = guidesBySlug[slug];
        return `<li><a href="${escapeHtmlAttr(buildLangPath(`/${slug}`, lang))}">${escapeHtmlText(g.title)}</a> — ${escapeHtmlText(g.summary)}</li>`;
      })
      .join('');
    const faqsHtml = guide.faqs
      .map(
        (faq) =>
          `<div><dt>${escapeHtmlText(faq.q)}</dt><dd>${escapeHtmlText(faq.a)}</dd></div>`
      )
      .join('');

    return `<div class="mx-auto max-w-4xl px-6 py-12 text-slate-200"><header><a href="${escapeHtmlAttr(buildLangPath('/', lang))}">DialogIA</a><nav aria-label="Breadcrumb"><a href="${escapeHtmlAttr(buildLangPath('/', lang))}">${escapeHtmlText(ui.backHome)}</a></nav></header><main><article><p>${escapeHtmlText(guide.eyebrow)}</p><h1>${escapeHtmlText(guide.title)}</h1><p>${escapeHtmlText(guide.summary)}</p><p>${escapeHtmlText(guide.body)}</p><section><h2>${escapeHtmlText(ui.faqTitle)}</h2><dl>${faqsHtml}</dl></section></article><nav aria-label="${escapeHtmlAttr(ui.otherGuidesTitle)}"><h2>${escapeHtmlText(ui.otherGuidesTitle)}</h2><ul>${otherLinks}</ul></nav></main></div>`;
  }

  const guideItemsHtml = GUIDE_SLUGS.map((slug) => {
    const g = guidesBySlug[slug];
    const faqPreview = g.faqs[0]
      ? `<p><strong>${escapeHtmlText(g.faqs[0].q)}</strong> ${escapeHtmlText(g.faqs[0].a)}</p>`
      : '';
    return `<li><h3><a href="${escapeHtmlAttr(buildLangPath(`/${slug}`, lang))}">${escapeHtmlText(g.title)}</a></h3><p>${escapeHtmlText(g.summary)}</p>${faqPreview}</li>`;
  }).join('');

  return `<div class="mx-auto max-w-4xl px-6 py-12 text-slate-200"><header><strong>DialogIA</strong></header><main><h1>${escapeHtmlText(seo.title)}</h1><p>${escapeHtmlText(seo.description)}</p><section><h2>${escapeHtmlText(ui.sectionTitle)}</h2><p>${escapeHtmlText(ui.sectionSubtitle)}</p><ul>${guideItemsHtml}</ul></section></main></div>`;
}

function injectSeoMetadata(
  html: string,
  baseUrl: string,
  rawLang: unknown,
  rawPathname: string = '/'
): string {
  const lang = resolveServerLang(rawLang);
  const seo = SEO_BY_LANG[lang];
  const guideSlug = resolveGuideSlug(rawPathname);
  const guide = guideSlug ? THEMATIC_GUIDES[lang][guideSlug] : null;
  const routePath = guideSlug ? `/${guideSlug}` : '/';
  const canonicalUrl = `${baseUrl}${buildLangPath(routePath, lang)}`;
  const ogImageUrl = `${baseUrl}/og-cover.jpg`;
  const pageTitle = guide ? guide.seoTitle : seo.title;
  const pageDesc = guide ? guide.seoDescription : seo.description;
  const pageKeywords = guide ? guide.keywords : seo.keywords;
  const safeTitle = escapeHtmlAttr(pageTitle);
  const safeDesc = escapeHtmlAttr(pageDesc);
  const safeKeywords = escapeHtmlAttr(pageKeywords);
  const safeAlt = escapeHtmlAttr(seo.imageAlt);

  let out = html
    .replace(/<html lang="[^"]*"/, `<html lang="${seo.htmlLang}"`)
    .replace(/<title>[\s\S]*?<\/title>/, `<title>${safeTitle}</title>`)
    .replace(
      /(<meta\s+name="description"\s+content=")[^"]*(")/,
      `$1${safeDesc}$2`
    )
    .replace(
      /(<meta\s+name="keywords"\s+content=")[^"]*(")/,
      `$1${safeKeywords}$2`
    )
    .replace(
      /(<link\s+rel="canonical"\s+href=")[^"]*(")/,
      `$1${canonicalUrl}$2`
    )
    .replace(
      /(<link\s+rel="alternate"\s+hreflang="es"\s+href=")[^"]*(")/,
      `$1${baseUrl}${routePath}$2`
    )
    .replace(
      /(<link\s+rel="alternate"\s+hreflang="x-default"\s+href=")[^"]*(")/,
      `$1${baseUrl}${routePath}$2`
    )
    .replace(
      /(<link\s+rel="alternate"\s+hreflang="(en|pt|fr|it|de|zh)"\s+href=")[^"]*(")/g,
      `$1${baseUrl}${routePath}?lang=$2$3`
    )
    .replace(
      /(<meta\s+property="og:title"\s+content=")[^"]*(")/,
      `$1${safeTitle}$2`
    )
    .replace(
      /(<meta\s+property="og:description"\s+content=")[^"]*(")/,
      `$1${safeDesc}$2`
    )
    .replace(
      /(<meta\s+property="og:locale"\s+content=")[^"]*(")/,
      `$1${seo.ogLocale}$2`
    )
    .replace(
      /(<meta\s+property="og:url"\s+content=")[^"]*(")/,
      `$1${canonicalUrl}$2`
    )
    .replace(
      /(<meta\s+property="og:image"\s+content=")[^"]*(")/,
      `$1${ogImageUrl}$2`
    )
    .replace(
      /(<meta\s+property="og:image:alt"\s+content=")[^"]*(")/,
      `$1${safeAlt}$2`
    )
    .replace(
      /(<meta\s+name="twitter:title"\s+content=")[^"]*(")/,
      `$1${safeTitle}$2`
    )
    .replace(
      /(<meta\s+name="twitter:description"\s+content=")[^"]*(")/,
      `$1${safeDesc}$2`
    )
    .replace(
      /(<meta\s+name="twitter:image"\s+content=")[^"]*(")/,
      `$1${ogImageUrl}$2`
    )
    .replace(
      /(<meta\s+name="twitter:image:alt"\s+content=")[^"]*(")/,
      `$1${safeAlt}$2`
    );

  const faqItems = guide
    ? guide.faqs
    : GUIDE_SLUGS.flatMap((slug) => THEMATIC_GUIDES[lang][slug].faqs.slice(0, 1));

  const graph: Array<Record<string, unknown>> = [
    {
      '@type': 'WebApplication',
      name: 'DialogIA',
      alternateName: 'DialogIA — Diálogo entre IAs',
      url: canonicalUrl,
      image: ogImageUrl,
      applicationCategory: 'UtilitiesApplication',
      operatingSystem: 'All',
      browserRequirements: 'Requires JavaScript. Web Bluetooth supported on Chrome and Edge.',
      inLanguage: ['es', 'en', 'pt', 'fr', 'it', 'de', 'zh'],
      description: pageDesc,
      offers: {
        '@type': 'Offer',
        price: '0',
        priceCurrency: 'USD',
      },
    },
    {
      '@type': 'FAQPage',
      mainEntity: faqItems.map((faq) => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: faq.a,
        },
      })),
    },
  ];

  if (guide) {
    graph.push({
      '@type': 'BreadcrumbList',
      itemListElement: [
        {
          '@type': 'ListItem',
          position: 1,
          name: 'DialogIA',
          item: `${baseUrl}${buildLangPath('/', lang)}`,
        },
        {
          '@type': 'ListItem',
          position: 2,
          name: guide.title,
          item: canonicalUrl,
        },
      ],
    });
  }

  const jsonLdPayload = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': graph,
  }).replace(/</g, '\\u003c');

  out = out.replace(
    /(<script id="dialogia-jsonld" type="application\/ld\+json">)[\s\S]*?(<\/script>)/,
    `$1${jsonLdPayload}$2`
  );

  const crawlableHtml = buildCrawlableRootHtml(lang, guideSlug);
  out = out.replace('<div id="root"></div>', `<div id="root">${crawlableHtml}</div>`);

  return out;
}

async function startServer() {
  app.get('/googlee814d7c05b3fbac6.html', (_req, res) => {
    res
      .type('text/html; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send('google-site-verification: googlee814d7c05b3fbac6.html');
  });

  app.get('/robots.txt', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req);
    res
      .type('text/plain; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send(
        [
          'User-agent: *',
          'Allow: /',
          'Disallow: /api/',
          '',
          `Sitemap: ${baseUrl}/sitemap.xml`,
          '',
        ].join('\n')
      );
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = resolveAppBaseUrl(req);
    const lastmod = new Date().toISOString().split('T')[0];
    const routePaths = ['/', ...GUIDE_SLUGS.map((slug) => `/${slug}`)];
    const langs: ServerLang[] = ['es', 'en', 'pt', 'fr', 'it', 'de', 'zh'];

    const urlNodes = routePaths
      .flatMap((routePath) => {
        const alternates = [
          { hreflang: 'es', href: `${baseUrl}${routePath}` },
          { hreflang: 'en', href: `${baseUrl}${routePath}?lang=en` },
          { hreflang: 'pt', href: `${baseUrl}${routePath}?lang=pt` },
          { hreflang: 'fr', href: `${baseUrl}${routePath}?lang=fr` },
          { hreflang: 'it', href: `${baseUrl}${routePath}?lang=it` },
          { hreflang: 'de', href: `${baseUrl}${routePath}?lang=de` },
          { hreflang: 'zh', href: `${baseUrl}${routePath}?lang=zh` },
          { hreflang: 'x-default', href: `${baseUrl}${routePath}` },
        ];
        const alternateTags = alternates
          .map(
            (alt) =>
              `    <xhtml:link rel="alternate" hreflang="${alt.hreflang}" href="${escapeHtmlAttr(alt.href)}" />`
          )
          .join('\n');

        return langs.map((lang) => {
          const loc = `${baseUrl}${buildLangPath(routePath, lang)}`;
          const priority =
            routePath === '/'
              ? lang === 'es'
                ? '1.0'
                : '0.8'
              : lang === 'es'
                ? '0.9'
                : '0.8';
          return `  <url>\n    <loc>${escapeHtmlAttr(loc)}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${priority}</priority>\n${alternateTags}\n  </url>`;
        });
      })
      .join('\n');

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urlNodes}\n</urlset>\n`;

    res
      .type('application/xml; charset=utf-8')
      .set('Cache-Control', 'public, max-age=3600')
      .send(xml);
  });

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
    const devHtmlRoutes = ['/', '/index.html', ...GUIDE_SLUGS.map((slug) => `/${slug}`)];
    app.get(devHtmlRoutes, async (req, res, next) => {
      try {
        const template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        const transformed = await vite.transformIndexHtml(req.originalUrl, template);
        const finalHtml = injectSeoMetadata(
          transformed,
          resolveAppBaseUrl(req),
          req.query.lang,
          req.path
        );
        res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(finalHtml);
      } catch (err) {
        next(err);
      }
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    const prodTemplatePath = path.join(distPath, 'index.html');
    const prodTemplate = fs.existsSync(prodTemplatePath)
      ? fs.readFileSync(prodTemplatePath, 'utf-8')
      : '';
    app.use(express.static(distPath, { index: false }));
    app.get('*', (req, res) => {
      if (!prodTemplate) {
        res.sendFile(prodTemplatePath);
        return;
      }
      const finalHtml = injectSeoMetadata(
        prodTemplate,
        resolveAppBaseUrl(req),
        req.query.lang,
        req.path
      );
      res.status(200).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(finalHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`DialogIA server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
