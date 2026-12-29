import React, { useEffect, useState } from 'react';
import { ConfirmationResult } from 'firebase/auth';
import {
  AlertCircle,
  CheckCircle2,
  Coffee,
  Flag,
  Lock,
  Phone,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IRAQI_GOVERNORATES, MEMBER_CATEGORIES } from '../../lib/constants';
import { formatIraqiPhoneE164, validateIraqiPhone } from '../../lib/coffeeLogic';
import { IraqiGovernorate, MemberCategory } from '../../types';
import { BrandLogo } from './BrandLogo';

export const EmptyState: React.FC<{
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}> = ({ title, description, actionLabel, onAction }) => (
  <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-8 text-center flex flex-col items-center gap-3">
    <div className="w-12 h-12 rounded-2xl bg-[#F6EDE0] flex items-center justify-center text-[#8E1B1B]">
      <Coffee className="w-6 h-6" aria-hidden="true" />
    </div>
    <h3 className="font-heading text-base font-semibold text-[#2A1A14]">{title}</h3>
    {description && <p className="text-sm text-[#7A675C] max-w-md">{description}</p>}
    {actionLabel && onAction && (
      <button
        type="button"
        onClick={onAction}
        className="mt-1 min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-medium hover:bg-[#6F1414] transition-colors"
      >
        {actionLabel}
      </button>
    )}
  </div>
);

export const LoadingState: React.FC<{ label?: string }> = ({ label }) => {
  const { t } = useApp();
  return (
    <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-8 text-center" role="status">
      <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#E6D8C6] border-t-[#8E1B1B] animate-spin mb-3" />
      <p className="text-sm text-[#7A675C]">{label || t.common.loading}</p>
    </div>
  );
};

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => {
  const { t } = useApp();
  return (
    <div
      className="bg-[#FFFDF9] border border-[#8E1B1B]/30 rounded-2xl p-6 text-center flex flex-col items-center gap-3"
      role="alert"
    >
      <AlertCircle className="w-7 h-7 text-[#8E1B1B]" aria-hidden="true" />
      <p className="text-sm font-medium text-[#2A1A14]">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="min-h-[44px] px-4 rounded-xl border border-[#8E1B1B] text-[#8E1B1B] text-sm font-medium hover:bg-[#8E1B1B]/5"
        >
          {t.common.retry}
        </button>
      )}
    </div>
  );
};

export const GuestGate: React.FC<{ sectionTitle: string }> = ({ sectionTitle }) => {
  const { setAuthModalOpen, t } = useApp();
  return (
    <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-7 text-center flex flex-col items-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-[#8E1B1B]/10 text-[#8E1B1B] flex items-center justify-center">
        <Lock className="w-7 h-7" aria-hidden="true" />
      </div>
      <div className="space-y-1.5 max-w-md">
        <h2 className="font-heading text-lg font-bold text-[#2A1A14]">
          {t.guestGate.titlePrefix}
          {sectionTitle}
          {t.guestGate.titleSuffix}
        </h2>
        <p className="text-sm text-[#7A675C] leading-relaxed">{t.guestGate.description}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="min-h-[48px] px-6 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] transition-colors"
        >
          {t.guestGate.actionButton}
        </button>
      </div>
    </div>
  );
};

export const ToastBanner: React.FC = () => {
  const { toast } = useApp();
  if (!toast) return null;
  const isError = toast.tone === 'error';
  return (
    <div
      role={isError ? 'alert' : 'status'}
      aria-live="polite"
      className={`fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md px-4 py-3 rounded-2xl shadow-lg border flex items-center gap-2.5 text-sm ${
        isError
          ? 'bg-[#8E1B1B] text-[#FFFDF9] border-[#FFFDF9]/30'
          : 'bg-[#2A1A14] text-[#FFFDF9] border-[#C49A3F]/50'
      }`}
    >
      {isError ? (
        <AlertCircle className="w-5 h-5 text-[#F6EDE0] shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-5 h-5 text-[#C49A3F] shrink-0" aria-hidden="true" />
      )}
      <span className="leading-snug">{toast.message}</span>
    </div>
  );
};

export const ReportModal: React.FC = () => {
  const { reportDraft, closeReportModal, submitReport, t } = useApp();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!reportDraft) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeReportModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportDraft, closeReportModal]);

  if (!reportDraft) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setError('يرجى كتابة سبب واضح للبلاغ (5 أحرف على الأقل).');
      return;
    }
    setSubmitting(true);
    const ok = await submitReport(reason);
    setSubmitting(false);
    if (ok) {
      setReason('');
      setError('');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) closeReportModal();
      }}
    >
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#8E1B1B]">
            <Flag className="w-5 h-5" aria-hidden="true" />
            <h2 id="report-modal-title" className="font-heading text-base font-bold">
              {t.common.report}
            </h2>
          </div>
          <button
            type="button"
            onClick={closeReportModal}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#7A675C] hover:bg-[#F6EDE0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#7A675C]">
          <strong className="text-[#2A1A14]">{reportDraft.targetLabel}</strong>
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="report-reason" className="block text-sm font-medium text-[#2A1A14] mb-1.5">
              {t.common.report}
            </label>
            <textarea
              id="report-reason"
              rows={3}
              value={reason}
              onChange={(e) => {
                setReason(e.target.value);
                setError('');
              }}
              placeholder="اكتب تفاصيل المخالفة أو الملاحظة..."
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3.5 py-2.5 text-sm text-[#2A1A14]"
            />
            {error && <p className="mt-1 text-xs text-[#8E1B1B]">{error}</p>}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60"
            >
              {submitting ? t.common.loading : t.common.submit}
            </button>
            <button
              type="button"
              onClick={closeReportModal}
              className="min-h-[48px] px-4 rounded-xl border border-[#E6D8C6] text-sm text-[#7A675C] hover:bg-[#F6EDE0]"
            >
              {t.common.cancel}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const AuthModal: React.FC = () => {
  const {
    authModalOpen,
    setAuthModalOpen,
    registerMember,
    signInWithGoogle,
    sendPhoneOtp,
    verifyPhoneOtp,
    firebaseUser,
    currentMember,
    t,
  } = useApp();

  // Phone Auth state (real Firebase Phone Auth — zero hardcoded OTP!)
  const [phoneInput, setPhoneInput] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [confirmation, setConfirmation] = useState<ConfirmationResult | null>(null);
  const [sendingSms, setSendingSms] = useState(false);
  const [verifyingSms, setVerifyingSms] = useState(false);

  // Profile completion state (runs after Google or Firebase Phone Auth succeeds)
  const [fullName, setFullName] = useState('');
  const [profilePhone, setProfilePhone] = useState('');
  const [category, setCategory] = useState<MemberCategory>('باريستا');
  const [governorate, setGovernorate] = useState<IraqiGovernorate>('البصرة');
  const [workplace, setWorkplace] = useState('');
  // Optional consent: defaults to false, saved exactly as user chooses!
  const [consent, setConsent] = useState(false);

  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);

  const isProfileStep = Boolean(firebaseUser && !currentMember);

  const resetAndClose = () => {
    setError('');
    setSmsCode('');
    setConfirmation(null);
    setAuthModalOpen(false);
  };

  useEffect(() => {
    if (!authModalOpen) return;
    if (firebaseUser?.displayName && !fullName) {
      setFullName(firebaseUser.displayName);
    }
    if (firebaseUser?.phoneNumber && !profilePhone) {
      const digits = firebaseUser.phoneNumber.replace(/\D/g, '');
      if (digits.startsWith('9647') && digits.length === 13) {
        setProfilePhone(`0${digits.slice(3)}`);
      }
    }
    if (firebaseUser && currentMember) {
      setAuthModalOpen(false);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setError('');
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, firebaseUser, currentMember, fullName, profilePhone, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError('');
    try {
      await signInWithGoogle();
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateIraqiPhone(phoneInput);
    if (!check.valid) {
      setError(check.error || 'رقم الهاتف العراقي غير صالح.');
      return;
    }
    const e164 = formatIraqiPhoneE164(check.normalized);
    if (!e164) {
      setError('أدخل رقم هاتف عراقي صحيح يبدأ بـ 07.');
      return;
    }
    setSendingSms(true);
    setError('');
    try {
      const result = await sendPhoneOtp(e164, 'iqc-recaptcha-container');
      setConfirmation(result);
      setProfilePhone(check.normalized);
    } catch (err) {
      console.error('Phone Auth send failed:', err);
      const msg = err instanceof Error ? err.message : '';
      if (msg.includes('operation-not-allowed') || msg.includes('auth/operation-not-allowed')) {
        setError('خدمة التحقق بالهاتف غير مفعّلة بعد في إعدادات Firebase. استخدم تسجيل الدخول بحساب Google حالياً.');
      } else if (msg.includes('too-many-requests')) {
        setError('تم إرسال عدة محاولات متتالية. انتظر قليلاً ثم أعد المحاولة.');
      } else {
        setError('تعذّر إرسال رسالة SMS حالياً. تحقق من الرقم أو استخدم تسجيل الدخول بحساب Google.');
      }
    } finally {
      setSendingSms(false);
    }
  };

  const handleVerifySmsCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmation) return;
    if (smsCode.trim().length < 6) {
      setError('يرجى إدخال رمز التحقق المكوّن من 6 أرقام.');
      return;
    }
    setVerifyingSms(true);
    setError('');
    try {
      await verifyPhoneOtp(confirmation, smsCode.trim());
      setConfirmation(null);
      setSmsCode('');
    } catch (err) {
      console.error('Phone Auth verify failed:', err);
      setError('رمز التحقق غير صحيح أو منتهي الصلاحية. تحقق من الرسالة وأعد المحاولة.');
    } finally {
      setVerifyingSms(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 2) {
      setError('يرجى كتابة الاسم الكامل (حرفين على الأقل).');
      return;
    }
    const check = validateIraqiPhone(profilePhone);
    if (!check.valid) {
      setError(check.error || 'رقم الهاتف العراقي غير صالح.');
      return;
    }
    setSavingProfile(true);
    setError('');
    const created = await registerMember({
      fullName: fullName.trim(),
      phone: check.normalized,
      category,
      governorate,
      workplace: workplace.trim(),
      consentTonBonContact: consent,
    });
    setSavingProfile(false);
    if (created) {
      setFullName('');
      setProfilePhone('');
      setWorkplace('');
      setConsent(false);
    } else {
      setError('تعذّر حفظ ملفك في قاعدة البيانات. تحقق من البيانات وحاول مجدداً.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) resetAndClose();
      }}
    >
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-md p-5 my-auto space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <BrandLogo size={40} />
            <div>
              <h2 id="auth-modal-title" className="font-heading text-base font-bold text-[#2A1A14]">
                {isProfileStep ? t.auth.completeProfileTitle : t.auth.joinTitle}
              </h2>
              <p className="text-xs text-[#7A675C]">{t.auth.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#7A675C] hover:bg-[#F6EDE0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invisible reCAPTCHA anchor for real Firebase Phone Auth */}
        <div id="iqc-recaptcha-container" />

        {!isProfileStep ? (
          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4 text-[#E8CFA0]" aria-hidden="true" />
              <span>{googleLoading ? t.auth.googleConnecting : t.auth.googleButton}</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-[#7A675C]">
              <div className="flex-1 h-px bg-[#E6D8C6]" />
              <span>{t.auth.orPhone}</span>
              <div className="flex-1 h-px bg-[#E6D8C6]" />
            </div>

            {!confirmation ? (
              <form onSubmit={handleSendPhoneOtp} className="space-y-3">
                <div>
                  <label htmlFor="auth-phone-input" className="block text-sm font-medium text-[#2A1A14] mb-1">
                    {t.auth.phoneLabel}
                  </label>
                  <div className="relative flex items-center">
                    <Phone className="w-4 h-4 text-[#7A675C] absolute start-3.5" aria-hidden="true" />
                    <input
                      id="auth-phone-input"
                      type="tel"
                      dir="ltr"
                      value={phoneInput}
                      onChange={(e) => setPhoneInput(e.target.value)}
                      placeholder="07701234567"
                      className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white ps-10 pe-3.5 text-sm text-left tabular-nums"
                    />
                  </div>
                </div>

                {error && (
                  <p className="text-xs text-[#8E1B1B] font-medium bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={sendingSms}
                  className="w-full min-h-[48px] rounded-xl border border-[#C49A3F] bg-[#F6EDE0] text-[#2A1A14] text-sm font-semibold hover:bg-[#efe1cc] transition-colors disabled:opacity-60"
                >
                  {sendingSms ? t.auth.sendingSms : t.auth.sendSmsCode}
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifySmsCode} className="space-y-3">
                <div className="p-3 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] text-xs text-[#2A1A14]">
                  {t.auth.smsSentNotice} <strong dir="ltr">{phoneInput}</strong>
                </div>

                <div>
                  <label htmlFor="sms-code-input" className="block text-sm font-medium text-[#2A1A14] mb-1">
                    {t.auth.smsCodeLabel}
                  </label>
                  <input
                    id="sms-code-input"
                    type="text"
                    inputMode="numeric"
                    maxLength={6}
                    dir="ltr"
                    value={smsCode}
                    onChange={(e) => setSmsCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="000000"
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-4 text-center text-lg font-bold tracking-[0.35em] tabular-nums"
                  />
                </div>

                {error && (
                  <p className="text-xs text-[#8E1B1B] font-medium bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
                    {error}
                  </p>
                )}

                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={verifyingSms}
                    className="flex-1 min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60"
                  >
                    {verifyingSms ? t.auth.verifying : t.auth.verifySmsButton}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmation(null);
                      setSmsCode('');
                      setError('');
                    }}
                    className="min-h-[48px] px-4 rounded-xl border border-[#E6D8C6] text-sm text-[#7A675C]"
                  >
                    {t.auth.changePhone}
                  </button>
                </div>
              </form>
            )}
          </div>
        ) : (
          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div className="p-2.5 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] text-xs text-[#2A1A14]">
              {t.auth.signedInAs}{' '}
              <strong dir="ltr">{firebaseUser?.email || firebaseUser?.phoneNumber}</strong>
            </div>

            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-[#2A1A14] mb-1">
                {t.auth.fullNameLabel}
              </label>
              <input
                id="reg-name"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="مثال: علي الحسني"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
              />
            </div>

            <div>
              <label htmlFor="reg-phone" className="block text-sm font-medium text-[#2A1A14] mb-1">
                {t.auth.privatePhoneLabel}
              </label>
              <input
                id="reg-phone"
                type="tel"
                dir="ltr"
                value={profilePhone}
                onChange={(e) => setProfilePhone(e.target.value)}
                placeholder="07701234567"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm text-left tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-category" className="block text-sm font-medium text-[#2A1A14] mb-1">
                  {t.auth.categoryLabel}
                </label>
                <select
                  id="reg-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as MemberCategory)}
                  className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                >
                  {MEMBER_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="reg-gov" className="block text-sm font-medium text-[#2A1A14] mb-1">
                  {t.auth.governorateLabel}
                </label>
                <select
                  id="reg-gov"
                  value={governorate}
                  onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)}
                  className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                >
                  {IRAQI_GOVERNORATES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="reg-workplace" className="block text-sm font-medium text-[#2A1A14] mb-1">
                {t.auth.workplaceLabel}
              </label>
              <input
                id="reg-workplace"
                type="text"
                value={workplace}
                onChange={(e) => setWorkplace(e.target.value)}
                placeholder="مثال: محمصة طن بن"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm"
              />
            </div>

            <label className="flex items-start gap-2.5 p-3 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-1 w-5 h-5 accent-[#8E1B1B] shrink-0"
              />
              <span className="text-xs text-[#2A1A14] leading-relaxed">{t.auth.consentLabel}</span>
            </label>

            {error && (
              <p className="text-xs text-[#8E1B1B] font-medium bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] transition-colors disabled:opacity-60"
            >
              {savingProfile ? t.auth.savingProfile : t.auth.saveProfileButton}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
