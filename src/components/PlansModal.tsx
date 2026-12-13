import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Copy, Crown, ExternalLink, LogIn, LogOut, ShieldCheck, Users, Volume2, X } from 'lucide-react';
import {
  ADMIN_EMAIL,
  FREE_DAILY_VOICE_LIMIT,
  PaymentSettings,
  UserPlan,
  UserProfile,
  adminListUserProfiles,
  adminSavePaymentSettings,
  adminUpdateUserPlan,
  getPaymentSettings,
  isInsideIframe,
  isOwnerVisitExcluded,
  markOwnerDeviceExcluded,
  signInWithGoogle,
  signOutUser,
} from '../services/firebase';
import { useI18n } from '../i18n/I18nContext';

export interface VoiceQuotaStatus {
  used: number;
  limit: number;
  remaining: number | null;
  unlimited: boolean;
  voiceCredits: number;
  plan?: UserPlan;
  proExpiresAt?: number | null;
}

interface PlansModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  profile: UserProfile | null;
  voiceQuota: VoiceQuotaStatus;
  totalVisits: number | null;
  isOwnerExcluded?: boolean;
  onToggleOwnerExcluded?: (excluded: boolean) => void;
  getAuthHeaders: () => Promise<Record<string, string>>;
  onRefreshQuotaAndProfile: () => Promise<void>;
}

const PAYMENT_LINK_PACK = (import.meta.env.VITE_PAYMENT_LINK_PACK as string | undefined)?.trim() || '';
const PAYMENT_LINK_PRO = (import.meta.env.VITE_PAYMENT_LINK_PRO as string | undefined)?.trim() || '';

function formatPlanLabel(
  plan: UserPlan | undefined,
  labels: { planPro: string; planPack: string; planFree: string }
): string {
  if (plan === 'pro') return labels.planPro;
  if (plan === 'pack') return labels.planPack;
  return labels.planFree;
}

export function PlansModal({
  isOpen,
  onClose,
  user,
  profile,
  voiceQuota,
  totalVisits,
  isOwnerExcluded,
  onToggleOwnerExcluded,
  getAuthHeaders,
  onRefreshQuotaAndProfile,
}: PlansModalProps) {
  const { dict, locale, fmt } = useI18n();
  const [excludeCopied, setExcludeCopied] = useState(false);
  const effectiveExcluded = isOwnerExcluded ?? isOwnerVisitExcluded();
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [adminUsers, setAdminUsers] = useState<UserProfile[]>([]);
  const [adminLoading, setAdminLoading] = useState(false);
  const [adminError, setAdminError] = useState<string | null>(null);
  const [updatingUid, setUpdatingUid] = useState<string | null>(null);

  const [paymentSettings, setPaymentSettings] = useState<PaymentSettings | null>(null);
  const [paypalInput, setPaypalInput] = useState('');
  const [customPackInput, setCustomPackInput] = useState('');
  const [customProInput, setCustomProInput] = useState('');
  const [savingPayments, setSavingPayments] = useState(false);
  const [paymentSavedNotice, setPaymentSavedNotice] = useState<string | null>(null);
  const [showSupportContact, setShowSupportContact] = useState(false);
  const [copiedSupport, setCopiedSupport] = useState(false);
  const [apiProviders, setApiProviders] = useState<{
    paypalApiReady: boolean;
    mercadopagoApiReady: boolean;
  }>({ paypalApiReady: false, mercadopagoApiReady: false });
  const [checkoutBusy, setCheckoutBusy] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  const supportEmail = ['azulbaires', 'gmail.com'].join('@');

  const isAdmin = Boolean(
    user?.emailVerified && user.email?.toLowerCase() === ADMIN_EMAIL
  );

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    getPaymentSettings()
      .then((cfg) => {
        if (cancelled || !cfg) return;
        setPaymentSettings(cfg);
        setPaypalInput(cfg.paypalUser);
        setCustomPackInput(cfg.packUrl);
        setCustomProInput(cfg.proUrl);
      })
      .catch(() => undefined);

    fetch('/api/payments/providers')
      .then((r) => (r.ok ? r.json() : null))
      .then((p: { paypalApiReady?: boolean; mercadopagoApiReady?: boolean } | null) => {
        if (!cancelled && p) {
          setApiProviders({
            paypalApiReady: Boolean(p.paypalApiReady),
            mercadopagoApiReady: Boolean(p.mercadopagoApiReady),
          });
        }
      })
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen || !isAdmin) return;
    let cancelled = false;
    setAdminLoading(true);
    setAdminError(null);
    adminListUserProfiles()
      .then((list) => {
        if (!cancelled) setAdminUsers(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setAdminError(err instanceof Error ? err.message : dict.plans.loadUsersErr);
        }
      })
      .finally(() => {
        if (!cancelled) setAdminLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isAdmin]);

  if (!isOpen) return null;

  const cleanSavedPaypal = (paymentSettings?.paypalUser || '')
    .trim()
    .replace(/^https?:\/\/(www\.)?(paypal\.me|paypal\.com\/paypalme)\//i, '')
    .replace(/^@/, '')
    .replace(/[/?#].*$/, '');
  const resolvedPackUrl =
    paymentSettings?.packUrl ||
    (cleanSavedPaypal ? `https://www.paypal.com/paypalme/${encodeURIComponent(cleanSavedPaypal)}/2.99USD` : '') ||
    PAYMENT_LINK_PACK;
  const resolvedProUrl =
    paymentSettings?.proUrl ||
    (cleanSavedPaypal ? `https://www.paypal.com/paypalme/${encodeURIComponent(cleanSavedPaypal)}/4.99USD` : '') ||
    PAYMENT_LINK_PRO;

  async function handleGoogleLogin() {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const msg = err instanceof Error ? err.message : '';
      if (code === 'auth/popup-closed-by-user' || msg.includes('popup-closed-by-user')) {
        return;
      }
      if (
        code === 'auth/popup-blocked' ||
        code === 'auth/cancelled-popup-request' ||
        msg.includes('popup-blocked')
      ) {
        setAuthError(
          `${dict.plans.authError} (El navegador bloqueó la ventana emergente de Google. Permite ventanas emergentes o abre DialogIA en una pestaña nueva.)`
        );
      } else if (code === 'auth/unauthorized-domain' || msg.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `${dict.plans.authError} (Dominio no autorizado en Firebase Auth: ${host})`
        );
      } else if (code === 'auth/network-request-failed') {
        setAuthError(`${dict.plans.authError} (Sin conexión estable con Google.)`);
      } else {
        setAuthError(code ? `${dict.plans.authError} (${code})` : dict.plans.authError);
      }
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleLogout() {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signOutUser();
    } catch {
      setAuthError(dict.plans.logoutError);
    } finally {
      setAuthBusy(false);
    }
  }

  async function handleAdminGrant(target: UserProfile, plan: UserPlan, credits: number) {
    setUpdatingUid(target.ownerId);
    setAdminError(null);
    try {
      await adminUpdateUserPlan(target.ownerId, plan, credits);
      const updated = await adminListUserProfiles();
      setAdminUsers(updated);
      await onRefreshQuotaAndProfile();
    } catch (err) {
      setAdminError(err instanceof Error ? err.message : dict.plans.updatePlanErr);
    } finally {
      setUpdatingUid(null);
    }
  }

  async function startAutoCheckout(provider: 'paypal' | 'mercadopago', plan: 'pack' | 'pro') {
    setCheckoutError(null);
    if (!user) {
      setCheckoutError(dict.plans.mustLoginFirst);
      return;
    }
    const key = `${provider}:${plan}`;
    setCheckoutBusy(key);
    try {
      const headers = await getAuthHeaders();
      const res = await fetch('/api/payments/create-checkout', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...headers,
        },
        body: JSON.stringify({ provider, plan }),
      });
      const data = (await res.json().catch(() => null)) as { approvalUrl?: string; error?: string } | null;
      if (!res.ok || !data?.approvalUrl) {
        throw new Error(data?.error || dict.plans.autoPayError);
      }
      window.location.assign(data.approvalUrl);
    } catch (err) {
      setCheckoutError(err instanceof Error ? err.message : dict.plans.autoPayError);
    } finally {
      setCheckoutBusy(null);
    }
  }

  const currentPlan: UserPlan =
    voiceQuota.plan === 'pro' || profile?.plan === 'pro'
      ? 'pro'
      : voiceQuota.plan === 'pack' || profile?.plan === 'pack'
        ? 'pack'
        : 'free';
  const effectiveCredits = Math.max(voiceQuota.voiceCredits ?? 0, profile?.voiceCredits ?? 0);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="plans-modal-title"
    >
      <div className="bg-[#0e1219] border border-white/[0.1] rounded-xl max-w-4xl w-full shadow-2xl shadow-black/60 overflow-hidden my-auto">
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-4">
          <div>
            <h2 id="plans-modal-title" className="font-display text-lg font-semibold text-white">
              {dict.plans.title}
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {dict.plans.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={dict.plans.closeAria}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/[0.06] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 max-h-[82vh] overflow-y-auto">
          {/* Cuenta activa y cupo */}
          <div className="bg-[#090c11] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              {user ? (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-white">
                      {profile?.displayName || user.displayName || user.email}
                    </span>
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-blue-950/60 text-blue-300 border border-blue-800/70">
                      {isAdmin ? dict.plans.ownerFullAccess : formatPlanLabel(currentPlan, dict.plans)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{user.email}</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-white">{dict.plans.guestSession}</p>
                  <p className="text-xs text-slate-400 text-justify">
                    {dict.plans.guestDesc}
                  </p>
                </>
              )}
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-blue-400" />
                  {voiceQuota.unlimited
                    ? dict.plans.voiceUnlimitedActive
                    : fmt(dict.plans.voiceFreeToday, {
                        remaining: voiceQuota.remaining ?? FREE_DAILY_VOICE_LIMIT,
                        limit: voiceQuota.limit,
                      })}
                </span>
                {effectiveCredits > 0 && (
                  <span className="text-emerald-300 font-medium">
                    {fmt(dict.plans.extraCredits, { credits: effectiveCredits })}
                  </span>
                )}
              </div>
            </div>

            <div className="shrink-0">
              {user ? (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleLogout()}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-200 bg-[#0e1219] hover:bg-white/[0.06] border border-white/[0.1] rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{dict.plans.logout}</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleGoogleLogin()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{authBusy ? dict.plans.connecting : dict.plans.loginGoogle}</span>
                </button>
              )}
            </div>
          </div>

          {authError && (
            <div className="px-4 py-2.5 text-xs text-rose-200 bg-rose-950/50 border border-rose-800/70 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <span>{authError}</span>
              {isInsideIframe() && typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-blue-300 hover:text-blue-200 underline shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir en pestaña nueva</span>
                </a>
              )}
            </div>
          )}

          {checkoutError && (
            <div className="px-4 py-2.5 text-xs text-amber-200 bg-amber-950/50 border border-amber-800/70 rounded-lg">
              {checkoutError}
            </div>
          )}

          {/* Planes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Plan Gratis */}
            <div className="bg-[#090c11] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white">{dict.plans.planFree}</h3>
                  {currentPlan === 'free' && !isAdmin && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-white/[0.06] text-slate-300 border border-white/[0.1]">
                      {dict.plans.currentBadge}
                    </span>
                  )}
                </div>
                <p className="text-2xl font-display font-bold text-white">{dict.plans.freePrice}</p>
                <p className="text-xs text-slate-400 leading-relaxed text-justify">
                  {dict.plans.freeDesc}
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-300">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>{dict.plans.freeFeat1}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>{dict.plans.freeFeat2}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>{dict.plans.freeFeat3}</span>
                  </li>
                </ul>
              </div>
              <div className="pt-2 border-t border-white/[0.07] text-[11px] text-slate-400">
                {dict.plans.freeFooter}
              </div>
            </div>

            {/* Pack 100 Voces */}
            <div className="bg-[#090c11] border border-blue-900/50 rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white">{dict.plans.packTitle}</h3>
                  {currentPlan === 'pack' && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-blue-950/70 text-blue-300 border border-blue-800/70">
                      {dict.plans.activeBadge}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-2xl font-display font-bold text-white">{dict.plans.packPrice}</p>
                  <p className="text-[11px] text-slate-400">{dict.plans.packBilling}</p>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed text-justify">
                  {dict.plans.packDesc}
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-300">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>{dict.plans.packFeat1}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>{dict.plans.packFeat2}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>{dict.plans.packFeat3}</span>
                  </li>
                </ul>
              </div>
              <div className="pt-2 border-t border-white/[0.07] space-y-2">
                {apiProviders.paypalApiReady && (
                  <button
                    type="button"
                    disabled={checkoutBusy !== null}
                    onClick={() => void startAutoCheckout('paypal', 'pack')}
                    className="block w-full text-center px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {checkoutBusy === 'paypal:pack' ? dict.plans.connectingPaypal : dict.plans.payPaypalAuto}
                  </button>
                )}
                {apiProviders.mercadopagoApiReady && (
                  <button
                    type="button"
                    disabled={checkoutBusy !== null}
                    onClick={() => void startAutoCheckout('mercadopago', 'pack')}
                    className="block w-full text-center px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {checkoutBusy === 'mercadopago:pack' ? dict.plans.connectingMp : dict.plans.payMpAuto}
                  </button>
                )}
                {!apiProviders.paypalApiReady && !apiProviders.mercadopagoApiReady && (
                  resolvedPackUrl ? (
                    <a
                      href={resolvedPackUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full text-center px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                    >
                      {dict.plans.buyPack}
                    </a>
                  ) : (
                    <p className="text-[11px] text-slate-400 leading-relaxed text-justify">
                      {isAdmin ? dict.plans.adminConfigPaypal : dict.plans.comingSoon}
                    </p>
                  )
                )}
              </div>
            </div>

            {/* DialogIA Pro */}
            <div className="bg-[#090c11] border border-white/[0.12] rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white inline-flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-300" />
                    <span>{dict.plans.proTitle}</span>
                  </h3>
                  {currentPlan === 'pro' && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-950/60 text-amber-200 border border-amber-800/70">
                      {dict.plans.activeBadge}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-2xl font-display font-bold text-white">{dict.plans.proPrice}</p>
                  <p className="text-[11px] text-slate-400">
                    {voiceQuota.proExpiresAt
                      ? fmt(dict.plans.proActiveUntil, {
                          date: new Date(voiceQuota.proExpiresAt).toLocaleDateString(locale),
                        })
                      : dict.plans.proMonthly}
                  </p>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed text-justify">
                  {dict.plans.proDesc}
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-300">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    <span>{dict.plans.proFeat1}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    <span>{dict.plans.proFeat2}</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    <span>{dict.plans.proFeat3}</span>
                  </li>
                </ul>
              </div>
              <div className="pt-2 border-t border-white/[0.07] space-y-2">
                {apiProviders.paypalApiReady && (
                  <button
                    type="button"
                    disabled={checkoutBusy !== null}
                    onClick={() => void startAutoCheckout('paypal', 'pro')}
                    className="block w-full text-center px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {checkoutBusy === 'paypal:pro' ? dict.plans.connectingPaypal : dict.plans.payPaypalAuto}
                  </button>
                )}
                {apiProviders.mercadopagoApiReady && (
                  <button
                    type="button"
                    disabled={checkoutBusy !== null}
                    onClick={() => void startAutoCheckout('mercadopago', 'pro')}
                    className="block w-full text-center px-4 py-2 text-xs font-semibold text-white bg-sky-600 hover:bg-sky-500 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {checkoutBusy === 'mercadopago:pro' ? dict.plans.connectingMp : dict.plans.payMpAuto}
                  </button>
                )}
                {!apiProviders.paypalApiReady && !apiProviders.mercadopagoApiReady && (
                  resolvedProUrl ? (
                    <a
                      href={resolvedProUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block w-full text-center px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                    >
                      {dict.plans.buyPro}
                    </a>
                  ) : (
                    <p className="text-[11px] text-slate-400 leading-relaxed text-justify">
                      {isAdmin ? dict.plans.adminConfigPaypal : dict.plans.comingSoon}
                    </p>
                  )
                )}
              </div>
            </div>
          </div>

          <div className="bg-[#090c11] border border-white/[0.08] rounded-xl px-4 py-3.5 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="leading-relaxed text-justify flex-1">
              <span className="font-semibold text-white">{dict.plans.supportLabel}</span>{' '}
              {showSupportContact ? dict.plans.supportPromptShown : dict.plans.supportPromptHidden}
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {showSupportContact ? (
                <>
                  <a
                    href={`mailto:${supportEmail}?subject=DialogIA%20-%20Activaci%C3%B3n%20o%20consulta`}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-md transition-colors"
                  >
                    {supportEmail}
                  </a>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(supportEmail);
                      setCopiedSupport(true);
                      setTimeout(() => setCopiedSupport(false), 2000);
                    }}
                    className="px-2.5 py-1.5 text-[11px] font-medium text-slate-200 bg-[#0e1219] hover:bg-white/[0.06] border border-white/[0.1] rounded-md cursor-pointer"
                  >
                    {copiedSupport ? dict.common.copied : dict.common.copy}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSupportContact(true)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-200 bg-[#0e1219] hover:bg-white/[0.06] border border-white/[0.12] rounded-md cursor-pointer"
                >
                  {dict.plans.supportBtn}
                </button>
              )}
            </div>
          </div>

          {/* Panel privado del titular */}
          {isAdmin && (
            <div className="bg-[#090c11] border border-white/[0.1] rounded-xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] pb-3">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-blue-400" />
                  <div>
                    <h3 className="font-display text-sm font-semibold text-white">
                      {dict.plans.adminTitle}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {effectiveExcluded ? dict.plans.adminExcluded : dict.plans.adminCounting}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !effectiveExcluded;
                      markOwnerDeviceExcluded(next);
                      onToggleOwnerExcluded?.(next);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition-colors ${
                      effectiveExcluded
                        ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300 hover:bg-emerald-900/60'
                        : 'bg-amber-950/60 border-amber-500/40 text-amber-300 hover:bg-amber-900/60'
                    }`}
                  >
                    {effectiveExcluded ? `✓ ${dict.plans.adminToggleInclude}` : dict.plans.adminToggleExclude}
                  </button>
                  <div className="flex items-center gap-4 text-xs text-slate-300">
                    <span>
                      {dict.plans.totalVisits}{' '}
                      <strong className="text-white font-mono">
                        {totalVisits !== null ? totalVisits.toLocaleString(locale) : '—'}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-slate-400" />
                      {fmt(dict.plans.accountsCount, { count: adminUsers.length })}
                    </span>
                  </div>
                </div>
              </div>

              {/* Atajo para excluir otros dispositivos fácilmente */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 bg-[#0e1219] border border-blue-500/20 rounded-lg px-3.5 py-2.5 text-[11px] text-slate-300">
                <p className="text-slate-300 text-justify">
                  {dict.plans.adminMultiDeviceTip}
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      const origin =
                        typeof window !== 'undefined'
                          ? window.location.origin + window.location.pathname
                          : '';
                      const excludeUrl = `${origin}?exclude=1`;
                      await navigator.clipboard.writeText(excludeUrl);
                      setExcludeCopied(true);
                      setTimeout(() => setExcludeCopied(false), 2500);
                    } catch {
                      // Ignorar si el portapapeles falla
                    }
                  }}
                  className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium text-blue-300 bg-blue-950/50 hover:bg-blue-900/60 border border-blue-500/30 rounded cursor-pointer transition-colors"
                >
                  {excludeCopied ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{dict.plans.adminLinkCopied}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-blue-400" />
                      <span>{dict.plans.adminCopyExcludeLink}</span>
                    </>
                  )}
                </button>
              </div>

              {adminError && (
                <p className="text-xs text-rose-300">{adminError}</p>
              )}

              {(apiProviders.paypalApiReady || apiProviders.mercadopagoApiReady) && (
                <div className="bg-[#0e1219] border border-emerald-800/50 rounded-lg px-3.5 py-2.5 text-[11px] text-emerald-300">
                  {fmt(dict.plans.autoActiveLabel, {
                    providers: [
                      apiProviders.paypalApiReady ? 'PayPal' : '',
                      apiProviders.mercadopagoApiReady ? 'Mercado Pago' : '',
                    ]
                      .filter(Boolean)
                      .join(' · '),
                  })}
                </div>
              )}

              {/* Configuración directa de PayPal / enlaces de cobro */}
              <div className="bg-[#0e1219] border border-white/[0.08] rounded-lg p-4 space-y-3">
                <div>
                  <h4 className="text-xs font-semibold text-white">
                    {dict.plans.paypalMeTitle}
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5 text-justify">
                    {dict.plans.paypalMeDesc}
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="admin-paypal-user" className="block text-[11px] text-slate-300 mb-1">
                      {dict.plans.paypalUserLabel}
                    </label>
                    <input
                      id="admin-paypal-user"
                      type="text"
                      value={paypalInput}
                      onChange={(e) => {
                        setPaypalInput(e.target.value);
                        setPaymentSavedNotice(null);
                      }}
                      placeholder={dict.plans.paypalUserPlaceholder}
                      className="w-full px-3 py-1.5 text-xs bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-md placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-pack-url" className="block text-[11px] text-slate-400 mb-1">
                      {dict.plans.packUrlLabel}
                    </label>
                    <input
                      id="admin-pack-url"
                      type="url"
                      value={customPackInput}
                      onChange={(e) => {
                        setCustomPackInput(e.target.value);
                        setPaymentSavedNotice(null);
                      }}
                      placeholder="https://..."
                      className="w-full px-3 py-1.5 text-xs bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-md placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-pro-url" className="block text-[11px] text-slate-400 mb-1">
                      {dict.plans.proUrlLabel}
                    </label>
                    <input
                      id="admin-pro-url"
                      type="url"
                      value={customProInput}
                      onChange={(e) => {
                        setCustomProInput(e.target.value);
                        setPaymentSavedNotice(null);
                      }}
                      placeholder="https://..."
                      className="w-full px-3 py-1.5 text-xs bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-md placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="text-[11px] text-emerald-300">
                    {paymentSavedNotice || ''}
                  </div>
                  <button
                    type="button"
                    disabled={savingPayments}
                    onClick={async () => {
                      setSavingPayments(true);
                      setAdminError(null);
                      setPaymentSavedNotice(null);
                      try {
                        const saved = await adminSavePaymentSettings({
                          paypalUser: paypalInput,
                          packUrl: customPackInput,
                          proUrl: customProInput,
                        });
                        setPaymentSettings(saved);
                        setPaypalInput(saved.paypalUser);
                        setCustomPackInput(saved.packUrl);
                        setCustomProInput(saved.proUrl);
                        setPaymentSavedNotice(dict.plans.linksSaved);
                      } catch (err) {
                        setAdminError(
                          err instanceof Error ? err.message : dict.plans.saveLinksErr
                        );
                      } finally {
                        setSavingPayments(false);
                      }
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-md cursor-pointer disabled:opacity-50"
                  >
                    {savingPayments ? dict.plans.saving : dict.plans.saveLinks}
                  </button>
                </div>
              </div>

              {adminLoading ? (
                <p className="text-xs text-slate-400">{dict.plans.loadingUsers}</p>
              ) : adminUsers.length === 0 ? (
                <p className="text-xs text-slate-400">{dict.plans.noUsersYet}</p>
              ) : (
                <div className="space-y-2">
                  {adminUsers.map((u) => {
                    const isBusy = updatingUid === u.ownerId;
                    return (
                      <div
                        key={u.ownerId}
                        className="bg-[#0e1219] border border-white/[0.07] rounded-lg px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-white truncate">
                            {u.displayName} <span className="text-slate-400 font-normal">({u.email})</span>
                          </p>
                          <p className="text-[11px] text-slate-400 mt-0.5">
                            {dict.plans.planLabel}{' '}
                            <span className="text-slate-200">{formatPlanLabel(u.plan, dict.plans)}</span> ·{' '}
                            {dict.plans.creditsLabel}{' '}
                            <span className="font-mono text-slate-200">{u.voiceCredits || 0}</span>
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              void handleAdminGrant(u, 'pack', (u.voiceCredits || 0) + 100)
                            }
                            className="px-2.5 py-1 text-[11px] font-medium bg-blue-950/60 hover:bg-blue-900/60 text-blue-200 border border-blue-800/70 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            {dict.plans.add100Btn}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAdminGrant(u, 'pro', u.voiceCredits || 0)}
                            className="px-2.5 py-1 text-[11px] font-medium bg-amber-950/50 hover:bg-amber-900/50 text-amber-200 border border-amber-800/70 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            {dict.plans.activateProBtn}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAdminGrant(u, 'free', 0)}
                            className="px-2.5 py-1 text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 border border-white/[0.08] rounded-md cursor-pointer disabled:opacity-50"
                          >
                            {dict.plans.freeBtn}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
