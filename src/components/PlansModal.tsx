import { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Check, Crown, LogIn, LogOut, ShieldCheck, Users, Volume2, X } from 'lucide-react';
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
  signInWithGoogle,
  signOutUser,
} from '../services/firebase';

export interface VoiceQuotaStatus {
  used: number;
  limit: number;
  remaining: number | null;
  unlimited: boolean;
  voiceCredits: number;
}

interface PlansModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  profile: UserProfile | null;
  voiceQuota: VoiceQuotaStatus;
  totalVisits: number | null;
  onRefreshQuotaAndProfile: () => Promise<void>;
}

const PAYMENT_LINK_PACK = (import.meta.env.VITE_PAYMENT_LINK_PACK as string | undefined)?.trim() || '';
const PAYMENT_LINK_PRO = (import.meta.env.VITE_PAYMENT_LINK_PRO as string | undefined)?.trim() || '';

function formatPlanLabel(plan?: UserPlan): string {
  if (plan === 'pro') return 'NexoBLE Pro';
  if (plan === 'pack') return 'Pack 100 Voces';
  return 'Plan Gratis';
}

export function PlansModal({
  isOpen,
  onClose,
  user,
  profile,
  voiceQuota,
  totalVisits,
  onRefreshQuotaAndProfile,
}: PlansModalProps) {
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
          setAdminError(err instanceof Error ? err.message : 'No se pudo cargar la lista de usuarios.');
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
      const msg = err instanceof Error ? err.message : '';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('No se pudo completar el inicio de sesión con Google.');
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
      setAuthError('No se pudo cerrar la sesión.');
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
      setAdminError(err instanceof Error ? err.message : 'No se pudo actualizar el plan del usuario.');
    } finally {
      setUpdatingUid(null);
    }
  }

  const currentPlan: UserPlan = profile?.plan || 'free';
  const effectiveCredits = profile?.voiceCredits ?? voiceQuota.voiceCredits ?? 0;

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
              Planes y Cuenta NexoBLE
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              3 diálogos IA ↔ IA con voz gratis por día · Texto y control de dispositivos siempre ilimitados
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Planes y Cuenta"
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
                      {isAdmin ? 'Propietario · Acceso completo' : formatPlanLabel(currentPlan)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">{user.email}</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-semibold text-white">Sesión de invitado</p>
                  <p className="text-xs text-slate-400 text-justify">
                    Inicia sesión con Google para guardar tus créditos de voz y conservar tu plan en cualquier dispositivo.
                  </p>
                </>
              )}
              <div className="flex flex-wrap items-center gap-4 pt-1 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Volume2 className="w-3.5 h-3.5 text-blue-400" />
                  {voiceQuota.unlimited
                    ? 'Voz IA ↔ IA ilimitada activa'
                    : `Voz gratis hoy: ${voiceQuota.remaining ?? FREE_DAILY_VOICE_LIMIT} de ${voiceQuota.limit}`}
                </span>
                {effectiveCredits > 0 && (
                  <span className="text-emerald-300 font-medium">
                    Créditos extra: {effectiveCredits} voces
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
                  <span>Cerrar sesión</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={() => void handleGoogleLogin()}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg cursor-pointer disabled:opacity-50"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>{authBusy ? 'Conectando...' : 'Entrar con Google'}</span>
                </button>
              )}
            </div>
          </div>

          {authError && (
            <div className="px-4 py-2.5 text-xs text-rose-200 bg-rose-950/50 border border-rose-800/70 rounded-lg">
              {authError}
            </div>
          )}

          {/* Planes */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Plan Gratis */}
            <div className="bg-[#090c11] border border-white/[0.08] rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white">Plan Gratis</h3>
                  {currentPlan === 'free' && !isAdmin && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-white/[0.06] text-slate-300 border border-white/[0.1]">
                      Actual
                    </span>
                  )}
                </div>
                <p className="text-2xl font-display font-bold text-white">USD $0</p>
                <p className="text-xs text-slate-400 leading-relaxed text-justify">
                  Ideal para probar NexoBLE y usar el diálogo por texto todos los días sin límites.
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-300">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>3 diálogos IA ↔ IA con doble voz por día</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>Diálogos IA ↔ IA en texto ilimitados</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>Control por Bluetooth y Puente por Internet</span>
                  </li>
                </ul>
              </div>
              <div className="pt-2 border-t border-white/[0.07] text-[11px] text-slate-400">
                Incluido automáticamente al ingresar.
              </div>
            </div>

            {/* Pack 100 Voces */}
            <div className="bg-[#090c11] border border-blue-900/50 rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white">Pack 100 Voces</h3>
                  {currentPlan === 'pack' && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-blue-950/70 text-blue-300 border border-blue-800/70">
                      Activo
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-2xl font-display font-bold text-white">USD $2,99</p>
                  <p className="text-[11px] text-slate-400">Pago único · sin vencimiento</p>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed text-justify">
                  Suma 100 diálogos adicionales con voz cuando superes los 3 diarios gratis.
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-300">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>100 diálogos adicionales con doble voz</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>Mantiene los 3 diálogos gratis diarios</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-blue-400 shrink-0 mt-0.5" />
                    <span>Los créditos nunca caducan</span>
                  </li>
                </ul>
              </div>
              <div className="pt-2 border-t border-white/[0.07]">
                {resolvedPackUrl ? (
                  <a
                    href={resolvedPackUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full text-center px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                  >
                    Adquirir Pack 100 Voces
                  </a>
                ) : (
                  <p className="text-[11px] text-slate-400 leading-relaxed text-justify">
                    {isAdmin
                      ? 'Ingresa tu usuario de PayPal.Me abajo en "Administración del titular" para activar este botón.'
                      : 'Enlace de pago disponible próximamente.'}
                  </p>
                )}
              </div>
            </div>

            {/* NexoBLE Pro */}
            <div className="bg-[#090c11] border border-white/[0.12] rounded-xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-white inline-flex items-center gap-1.5">
                    <Crown className="w-4 h-4 text-amber-300" />
                    <span>NexoBLE Pro</span>
                  </h3>
                  {currentPlan === 'pro' && (
                    <span className="px-2 py-0.5 text-[11px] font-medium rounded-md bg-amber-950/60 text-amber-200 border border-amber-800/70">
                      Activo
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-2xl font-display font-bold text-white">USD $4,99</p>
                  <p className="text-[11px] text-slate-400">Pase mensual (30 días)</p>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed text-justify">
                  Pensado para uso intensivo diario sin límite de audio ni preocupaciones por créditos.
                </p>
                <ul className="space-y-2 pt-2 text-xs text-slate-300">
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    <span>Diálogos IA ↔ IA con voz ilimitados</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    <span>Reproducción individual y completa sin tope</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Check className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />
                    <span>Respaldo de cuenta en todos tus dispositivos</span>
                  </li>
                </ul>
              </div>
              <div className="pt-2 border-t border-white/[0.07]">
                {resolvedProUrl ? (
                  <a
                    href={resolvedProUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full text-center px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 rounded-lg transition-colors"
                  >
                    Adquirir NexoBLE Pro
                  </a>
                ) : (
                  <p className="text-[11px] text-slate-400 leading-relaxed text-justify">
                    {isAdmin
                      ? 'Ingresa tu usuario de PayPal.Me abajo en "Administración del titular" para activar este botón.'
                      : 'Enlace de pago disponible próximamente.'}
                  </p>
                )}
              </div>
            </div>
          </div>

          <div className="bg-[#090c11] border border-white/[0.08] rounded-xl px-4 py-3.5 text-xs text-slate-300 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="leading-relaxed text-justify flex-1">
              <span className="font-semibold text-white">Activación y soporte:</span>{' '}
              {showSupportContact
                ? 'Envía el correo con el que ingresaste a NexoBLE y tu comprobante de PayPal a la dirección de contacto:'
                : '¿Ya realizaste tu pago por PayPal o tienes alguna consulta sobre tu cuenta?'}
            </p>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {showSupportContact ? (
                <>
                  <a
                    href={`mailto:${supportEmail}?subject=NexoBLE%20-%20Activaci%C3%B3n%20o%20consulta`}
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
                    {copiedSupport ? 'Copiado' : 'Copiar'}
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowSupportContact(true)}
                  className="px-3.5 py-1.5 text-xs font-medium text-slate-200 bg-[#0e1219] hover:bg-white/[0.06] border border-white/[0.12] rounded-md cursor-pointer"
                >
                  Comunícate con soporte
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
                  <h3 className="font-display text-sm font-semibold text-white">
                    Administración del titular
                  </h3>
                </div>
                <div className="flex items-center gap-4 text-xs text-slate-300">
                  <span>
                    Visitas totales:{' '}
                    <strong className="text-white font-mono">
                      {totalVisits !== null ? totalVisits.toLocaleString('es-ES') : '—'}
                    </strong>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Users className="w-3.5 h-3.5 text-slate-400" />
                    {adminUsers.length} cuentas
                  </span>
                </div>
              </div>

              {adminError && (
                <p className="text-xs text-rose-300">{adminError}</p>
              )}

              {/* Configuración directa de PayPal / enlaces de cobro */}
              <div className="bg-[#0e1219] border border-white/[0.08] rounded-lg p-4 space-y-3">
                <div>
                  <h4 className="text-xs font-semibold text-white">
                    Tus enlaces de cobro (PayPal.Me)
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5 text-justify">
                    Escribe tu usuario de PayPal.Me (por ejemplo, si tu enlace es paypal.me/MiUsuario, escribe MiUsuario) y se activarán automáticamente ambos botones de pago arriba.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="admin-paypal-user" className="block text-[11px] text-slate-300 mb-1">
                      Usuario de PayPal.Me
                    </label>
                    <input
                      id="admin-paypal-user"
                      type="text"
                      value={paypalInput}
                      onChange={(e) => {
                        setPaypalInput(e.target.value);
                        setPaymentSavedNotice(null);
                      }}
                      placeholder="Ej. MiUsuario"
                      className="w-full px-3 py-1.5 text-xs bg-[#090c11] text-slate-100 border border-white/[0.1] rounded-md placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label htmlFor="admin-pack-url" className="block text-[11px] text-slate-400 mb-1">
                      URL Pack opcional (si no usas PayPal.Me)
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
                      URL Pro opcional (si no usas PayPal.Me)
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
                        setPaymentSavedNotice('Enlaces guardados. Los botones de cobro ya están activos.');
                      } catch (err) {
                        setAdminError(
                          err instanceof Error ? err.message : 'No se pudieron guardar los enlaces.'
                        );
                      } finally {
                        setSavingPayments(false);
                      }
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-md cursor-pointer disabled:opacity-50"
                  >
                    {savingPayments ? 'Guardando...' : 'Guardar enlaces de cobro'}
                  </button>
                </div>
              </div>

              {adminLoading ? (
                <p className="text-xs text-slate-400">Cargando usuarios registrados...</p>
              ) : adminUsers.length === 0 ? (
                <p className="text-xs text-slate-400">Todavía no hay usuarios registrados aparte de tu sesión.</p>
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
                            Plan: <span className="text-slate-200">{formatPlanLabel(u.plan)}</span> · Créditos:{' '}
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
                            +100 Voces
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAdminGrant(u, 'pro', u.voiceCredits || 0)}
                            className="px-2.5 py-1 text-[11px] font-medium bg-amber-950/50 hover:bg-amber-900/50 text-amber-200 border border-amber-800/70 rounded-md cursor-pointer disabled:opacity-50"
                          >
                            Activar Pro
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleAdminGrant(u, 'free', 0)}
                            className="px-2.5 py-1 text-[11px] font-medium bg-white/[0.04] hover:bg-white/[0.08] text-slate-300 border border-white/[0.08] rounded-md cursor-pointer disabled:opacity-50"
                          >
                            Gratis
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
