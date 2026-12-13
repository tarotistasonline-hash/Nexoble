import { initializeApp } from 'firebase/app';
import {
  GoogleAuthProvider,
  User,
  getAuth,
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

export const ADMIN_EMAIL = 'tarotistasonline@gmail.com';
export const FREE_DAILY_VOICE_LIMIT = 3;

export type UserPlan = 'free' | 'pack' | 'pro';

export interface UserProfile {
  ownerId: string;
  displayName: string;
  email: string;
  plan: UserPlan;
  voiceCredits: number;
  dailyVoiceDate: string;
  dailyVoiceUsed: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

function isOfflineNetworkError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error ?? '')).toLowerCase();
  return (
    msg.includes('client is offline') ||
    msg.includes('failed to get document because the client is offline') ||
    msg.includes('unavailable') ||
    msg.includes('network error')
  );
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function getTodayDateString(): string {
  return new Date().toISOString().slice(0, 10);
}

export function getOrCreateVisitorId(): string {
  const key = 'nexoble_visitor_id_v1';
  try {
    const existing = localStorage.getItem(key);
    if (existing && existing.length >= 8) return existing;
    const created = crypto.randomUUID();
    localStorage.setItem(key, created);
    return created;
  } catch {
    return 'guest-session';
  }
}

export function isInsideIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

export async function consumeRedirectSignInResult() {
  try {
    return await getRedirectResult(auth);
  } catch (err) {
    console.warn('Redirect sign-in check:', err);
    return null;
  }
}

export async function signInWithGoogle() {
  try {
    return await signInWithPopup(auth, googleProvider);
  } catch (err: unknown) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    const canRedirect = !isInsideIframe();
    if (
      canRedirect &&
      (code === 'auth/popup-blocked' ||
        code === 'auth/operation-not-supported-in-this-environment')
    ) {
      await signInWithRedirect(auth, googleProvider);
      return null;
    }
    throw err;
  }
}

export async function signOutUser() {
  return signOut(auth);
}

const OWNER_DEVICE_KEY = 'nexoble_owner_device_excluded_v2';
const OWNER_LEGACY_KEY = 'nexoble_owner_device_excluded';
const OWNER_COOKIE_NAME = 'nexoble_owner_excluded';
const SESSION_VISIT_KEY = 'nexoble_visit_counted_v2';
const LOCAL_VISIT_DATE_KEY = 'nexoble_last_visit_date_v2';

export function isOwnerVisitExcluded(): boolean {
  if (auth.currentUser?.email?.toLowerCase() === ADMIN_EMAIL) {
    return true;
  }
  if (typeof window !== 'undefined') {
    try {
      if (
        localStorage.getItem(OWNER_DEVICE_KEY) === '1' ||
        localStorage.getItem(OWNER_LEGACY_KEY) === '1'
      ) {
        return true;
      }
      if (
        sessionStorage.getItem(OWNER_DEVICE_KEY) === '1' ||
        sessionStorage.getItem(OWNER_LEGACY_KEY) === '1'
      ) {
        return true;
      }
      if (document.cookie && document.cookie.includes(`${OWNER_COOKIE_NAME}=1`)) {
        return true;
      }
    } catch {
      // Storage access blocked or restricted
    }
  }
  return false;
}

export function markOwnerDeviceExcluded(excluded: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (excluded) {
      localStorage.setItem(OWNER_DEVICE_KEY, '1');
      localStorage.setItem(OWNER_LEGACY_KEY, '1');
      sessionStorage.setItem(OWNER_DEVICE_KEY, '1');
      sessionStorage.setItem(OWNER_LEGACY_KEY, '1');
      document.cookie = `${OWNER_COOKIE_NAME}=1; path=/; max-age=315360000; SameSite=Lax`;
    } else {
      localStorage.removeItem(OWNER_DEVICE_KEY);
      localStorage.removeItem(OWNER_LEGACY_KEY);
      sessionStorage.removeItem(OWNER_DEVICE_KEY);
      sessionStorage.removeItem(OWNER_LEGACY_KEY);
      document.cookie = `${OWNER_COOKIE_NAME}=0; path=/; max-age=0; SameSite=Lax`;
    }
  } catch {
    // Storage access blocked or restricted
  }
}

export async function recordSiteVisitOnce(skipIncrement = false): Promise<number | null> {
  const path = 'stats/site';
  const statsRef = doc(db, 'stats', 'site');
  const today = getTodayDateString();

  let alreadyCounted = false;
  try {
    const sessionCounted =
      sessionStorage.getItem(SESSION_VISIT_KEY) === '1' ||
      sessionStorage.getItem('nexoble_visit_counted') === '1';
    const localLastDate = localStorage.getItem(LOCAL_VISIT_DATE_KEY);
    alreadyCounted = sessionCounted || localLastDate === today;
  } catch {
    alreadyCounted = false;
  }

  const isExcluded = skipIncrement || isOwnerVisitExcluded();

  if (alreadyCounted || isExcluded) {
    try {
      const snap = await getDoc(statsRef);
      if (snap.exists()) {
        const val = snap.data().totalVisits;
        return typeof val === 'number' ? val : null;
      }
      return null;
    } catch (error) {
      if (isOfflineNetworkError(error)) return null;
      handleFirestoreError(error, OperationType.GET, path);
    }
  }

  try {
    const totalVisits = await runTransaction(db, async (tx) => {
      const snap = await tx.get(statsRef);
      if (!snap.exists()) {
        tx.set(statsRef, {
          totalVisits: 1,
          updatedAt: serverTimestamp(),
        });
        return 1;
      }
      const prev = Number(snap.data().totalVisits) || 0;
      const next = prev + 1;
      tx.update(statsRef, {
        totalVisits: next,
        updatedAt: serverTimestamp(),
      });
      return next;
    });

    try {
      sessionStorage.setItem(SESSION_VISIT_KEY, '1');
      sessionStorage.setItem('nexoble_visit_counted', '1');
      localStorage.setItem(LOCAL_VISIT_DATE_KEY, today);
    } catch {
      // Ignorar si el storage está restringido
    }
    return totalVisits;
  } catch (error) {
    if (isOfflineNetworkError(error)) return null;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function getOrCreateUserProfile(user: User): Promise<UserProfile | null> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const today = getTodayDateString();

  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    if (isOfflineNetworkError(error)) return null;
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    return snap.data() as UserProfile;
  }

  const safeDisplayName =
    (user.displayName || user.email?.split('@')[0] || 'Usuario DialogIA').trim().slice(0, 100) ||
    'Usuario DialogIA';
  const safeEmail = (user.email || 'usuario@nexoble.app').trim().slice(0, 160);

  const initialProfile: UserProfile = {
    ownerId: user.uid,
    displayName: safeDisplayName,
    email: safeEmail,
    plan: 'free',
    voiceCredits: 0,
    dailyVoiceDate: today,
    dailyVoiceUsed: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(userRef, initialProfile);
    const createdSnap = await getDoc(userRef);
    return (createdSnap.exists() ? createdSnap.data() : initialProfile) as UserProfile;
  } catch (error) {
    if (isOfflineNetworkError(error)) return null;
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function incrementUserDailyVoice(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);
  const today = getTodayDateString();

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) return null;
      const existing = snap.data() as UserProfile;
      const nextUsed =
        existing.dailyVoiceDate === today ? (existing.dailyVoiceUsed || 0) + 1 : 1;

      tx.update(userRef, {
        displayName: existing.displayName,
        dailyVoiceDate: today,
        dailyVoiceUsed: nextUsed,
        updatedAt: serverTimestamp(),
      });

      return {
        ...existing,
        dailyVoiceDate: today,
        dailyVoiceUsed: nextUsed,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function consumeUserVoiceCredit(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    return await runTransaction(db, async (tx) => {
      const snap = await tx.get(userRef);
      if (!snap.exists()) return null;
      const existing = snap.data() as UserProfile;
      if ((existing.voiceCredits || 0) <= 0) return existing;

      const nextCredits = existing.voiceCredits - 1;
      tx.update(userRef, {
        voiceCredits: nextCredits,
        updatedAt: serverTimestamp(),
      });

      return {
        ...existing,
        voiceCredits: nextCredits,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function adminListUserProfiles(): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const q = query(collection(db, path), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as UserProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function adminUpdateUserPlan(
  targetUid: string,
  plan: UserPlan,
  voiceCredits: number
): Promise<void> {
  const path = `users/${targetUid}`;
  const safeCredits = Math.max(0, Math.min(100000, Math.floor(voiceCredits)));
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      plan,
      voiceCredits: safeCredits,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface PaymentSettings {
  paypalUser: string;
  packUrl: string;
  proUrl: string;
}

export async function getPaymentSettings(): Promise<PaymentSettings | null> {
  const path = 'settings/payments';
  try {
    const snap = await getDoc(doc(db, 'settings', 'payments'));
    if (!snap.exists()) return null;
    const data = snap.data() as Partial<PaymentSettings>;
    return {
      paypalUser: typeof data.paypalUser === 'string' ? data.paypalUser : '',
      packUrl: typeof data.packUrl === 'string' ? data.packUrl : '',
      proUrl: typeof data.proUrl === 'string' ? data.proUrl : '',
    };
  } catch (error) {
    if (isOfflineNetworkError(error)) return null;
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function adminSavePaymentSettings(
  settings: PaymentSettings
): Promise<PaymentSettings> {
  const path = 'settings/payments';
  const cleanPaypal = settings.paypalUser.trim().replace(/^@/, '').slice(0, 80);
  const cleanPack = settings.packUrl.trim().slice(0, 300);
  const cleanPro = settings.proUrl.trim().slice(0, 300);

  if (cleanPack && !cleanPack.startsWith('https://')) {
    throw new Error('El enlace del Pack debe comenzar con https://');
  }
  if (cleanPro && !cleanPro.startsWith('https://')) {
    throw new Error('El enlace del Pase mensual debe comenzar con https://');
  }

  try {
    await setDoc(doc(db, 'settings', 'payments'), {
      paypalUser: cleanPaypal,
      packUrl: cleanPack,
      proUrl: cleanPro,
      updatedAt: serverTimestamp(),
    });
    return {
      paypalUser: cleanPaypal,
      packUrl: cleanPack,
      proUrl: cleanPro,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}
