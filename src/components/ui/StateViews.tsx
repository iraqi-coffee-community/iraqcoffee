import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, Coffee, Flag, Lock, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IRAQI_GOVERNORATES, MEMBER_CATEGORIES } from '../../lib/constants';
import { validateIraqiPhone } from '../../lib/coffeeLogic';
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

export const LoadingState: React.FC<{ label?: string }> = ({ label = 'جارٍ التحميل...' }) => (
  <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-8 text-center" role="status">
    <div className="w-8 h-8 mx-auto rounded-full border-2 border-[#E6D8C6] border-t-[#8E1B1B] animate-spin mb-3" />
    <p className="text-sm text-[#7A675C]">{label}</p>
  </div>
);

export const ErrorState: React.FC<{ message: string; onRetry?: () => void }> = ({ message, onRetry }) => (
  <div className="bg-[#FFFDF9] border border-[#8E1B1B]/30 rounded-2xl p-6 text-center flex flex-col items-center gap-3" role="alert">
    <AlertCircle className="w-7 h-7 text-[#8E1B1B]" aria-hidden="true" />
    <p className="text-sm font-medium text-[#2A1A14]">{message}</p>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[44px] px-4 rounded-xl border border-[#8E1B1B] text-[#8E1B1B] text-sm font-medium hover:bg-[#8E1B1B]/5"
      >
        إعادة المحاولة
      </button>
    )}
  </div>
);

export const GuestGate: React.FC<{ sectionTitle: string }> = ({ sectionTitle }) => {
  const { setAuthModalOpen, setRoleMode } = useApp();
  return (
    <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-7 text-center flex flex-col items-center gap-4">
      <div className="w-14 h-14 rounded-2xl bg-[#8E1B1B]/10 text-[#8E1B1B] flex items-center justify-center">
        <Lock className="w-7 h-7" aria-hidden="true" />
      </div>
      <div className="space-y-1.5 max-w-md">
        <h2 className="font-heading text-lg font-bold text-[#2A1A14]">
          قسم «{sectionTitle}» مخصص لأعضاء المجتمع
        </h2>
        <p className="text-sm text-[#7A675C] leading-relaxed">
          يمكن للزوار تصفح المحامص العراقية والمحاصيل والوصفات، أما المنشورات والوظائف وملفات الباريستات فتتطلب تسجيل عضوية مجانية لحماية خصوصية الأعضاء.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
        <button
          type="button"
          onClick={() => setAuthModalOpen(true)}
          className="min-h-[48px] px-6 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] transition-colors"
        >
          سجّل عضويتك مجاناً
        </button>
        <button
          type="button"
          onClick={() => setRoleMode('member')}
          className="min-h-[48px] px-5 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] text-[#2A1A14] text-sm font-medium hover:border-[#C49A3F] transition-colors"
        >
          دخول سريع كعضو تجريبي
        </button>
      </div>
    </div>
  );
};

export const ToastBanner: React.FC = () => {
  const { toast } = useApp();
  if (!toast) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md bg-[#2A1A14] text-[#FFFDF9] px-4 py-3 rounded-2xl shadow-lg border border-[#C49A3F]/50 flex items-center gap-2.5 text-sm"
    >
      <CheckCircle2 className="w-5 h-5 text-[#C49A3F] shrink-0" aria-hidden="true" />
      <span className="leading-snug">{toast}</span>
    </div>
  );
};

export const ReportModal: React.FC = () => {
  const { reportDraft, closeReportModal, submitReport } = useApp();
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!reportDraft) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeReportModal();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [reportDraft, closeReportModal]);

  if (!reportDraft) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (reason.trim().length < 5) {
      setError('يرجى كتابة سبب واضح للبلاغ (5 أحرف على الأقل).');
      return;
    }
    submitReport(reason);
    setReason('');
    setError('');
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
              إرسال بلاغ للإدارة
            </h2>
          </div>
          <button
            type="button"
            onClick={closeReportModal}
            aria-label="إغلاق نافذة البلاغ"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#7A675C] hover:bg-[#F6EDE0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[#7A675C]">
          العنصر المُبلّغ عنه: <strong className="text-[#2A1A14]">{reportDraft.targetLabel}</strong>
        </p>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label htmlFor="report-reason" className="block text-sm font-medium text-[#2A1A14] mb-1.5">
              سبب البلاغ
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
              className="flex-1 min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
            >
              إرسال البلاغ
            </button>
            <button
              type="button"
              onClick={closeReportModal}
              className="min-h-[48px] px-4 rounded-xl border border-[#E6D8C6] text-sm text-[#7A675C] hover:bg-[#F6EDE0]"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export const AuthModal: React.FC = () => {
  const { authModalOpen, setAuthModalOpen, registerMember, signInWithGoogle, firebaseUser } = useApp();
  const [step, setStep] = useState<'form' | 'otp'>('form');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [category, setCategory] = useState<MemberCategory>('باريستا');
  const [governorate, setGovernorate] = useState<IraqiGovernorate>('البصرة');
  const [workplace, setWorkplace] = useState('');
  const [consent, setConsent] = useState(false);
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);

  const resetAndClose = () => {
    setStep('form');
    setError('');
    setOtp('');
    setAuthModalOpen(false);
  };

  useEffect(() => {
    if (!authModalOpen) return;
    if (firebaseUser?.displayName && !fullName) {
      setFullName(firebaseUser.displayName);
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setStep('form');
        setError('');
        setOtp('');
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [authModalOpen, firebaseUser, fullName, setAuthModalOpen]);

  if (!authModalOpen) return null;

  const handleProceedToOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (fullName.trim().length < 3) {
      setError('يرجى كتابة الاسم الكامل (3 أحرف على الأقل).');
      return;
    }
    const check = validateIraqiPhone(phone);
    if (!check.valid) {
      setError(check.error || 'رقم الهاتف غير صالح.');
      return;
    }
    if (!consent) {
      setError('يجب الموافقة على شرط التواصل مع إدارة المجتمع ومحمصة طن بن لإكمال التسجيل.');
      return;
    }
    setPhone(check.normalized);
    setError('');
    setStep('otp');
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otp.trim() !== '1234') {
      setError('رمز التحقق التجريبي الصحيح هو 1234.');
      return;
    }
    registerMember({
      fullName,
      phone,
      category,
      governorate,
      workplace,
      consentTonBonContact: consent,
    });
    setStep('form');
    setFullName('');
    setPhone('');
    setWorkplace('');
    setConsent(false);
    setOtp('');
  };

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true);
    setError('');
    try {
      const user = await signInWithGoogle();
      if (user?.displayName) {
        setFullName(user.displayName);
        setError('تم ربط حساب Google بنجاح! أدخل رقم هاتفك العراقي ووافق على شرط التواصل لإصدار بطاقتك.');
      }
    } finally {
      setGoogleLoading(false);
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
                {step === 'form' ? 'انضم إلى مجتمع القهوة العراقي' : 'تأكيد رقم الهاتف (OTP)'}
              </h2>
              <p className="text-xs text-[#7A675C]">احصل على بطاقة عضويتك الرقمية IQC مجاناً</p>
            </div>
          </div>
          <button
            type="button"
            onClick={resetAndClose}
            aria-label="إغلاق نافذة التسجيل"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-[#7A675C] hover:bg-[#F6EDE0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {step === 'form' ? (
          <form onSubmit={handleProceedToOtp} className="space-y-3">
            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white text-sm font-medium text-[#2A1A14] hover:bg-[#F6EDE0] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <ShieldCheck className="w-4 h-4 text-[#8E1B1B]" aria-hidden="true" />
              <span>{googleLoading ? 'جارٍ الاتصال بـ Google...' : 'متابعة بحساب Google (مزامنة سحابية)'}</span>
            </button>

            <div className="flex items-center gap-2 text-xs text-[#7A675C]">
              <div className="flex-1 h-px bg-[#E6D8C6]" />
              <span>أو التسجيل المباشر</span>
              <div className="flex-1 h-px bg-[#E6D8C6]" />
            </div>

            <div>
              <label htmlFor="reg-name" className="block text-sm font-medium text-[#2A1A14] mb-1">
                الاسم الكامل *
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
                رقم الهاتف العراقي (سري – لا يظهر للأعضاء) *
              </label>
              <input
                id="reg-phone"
                type="tel"
                dir="ltr"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="07701234567"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3.5 text-sm text-left tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="reg-category" className="block text-sm font-medium text-[#2A1A14] mb-1">
                  الفئة *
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
                  المحافظة *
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
                مكان العمل (كافيه أو محمصة – اختياري)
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
              <span className="text-xs text-[#2A1A14] leading-relaxed">
                أوافق أن إدارة المجتمع ومحمصة طن بن تتواصل وياي على هذا الرقم. (رقمك يبقى سرياً ولا يظهر لأي عضو آخر).
              </span>
            </label>

            {error && (
              <p className="text-xs text-[#8E1B1B] font-medium bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] transition-colors"
            >
              إرسال رمز التحقق (OTP)
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div className="p-3.5 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] text-sm text-[#2A1A14]">
              أرسلنا رمز تحقق تجريبي إلى <strong dir="ltr">{phone}</strong>.
              <br />
              <span className="text-xs text-[#7A675C]">رمز التجربة للعرض التوضيحي هو: </span>
              <strong className="text-[#8E1B1B] tabular-nums">1234</strong>
            </div>

            <div>
              <label htmlFor="otp-code" className="block text-sm font-medium text-[#2A1A14] mb-1">
                أدخل رمز التحقق (4 أرقام)
              </label>
              <input
                id="otp-code"
                type="text"
                inputMode="numeric"
                maxLength={4}
                dir="ltr"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="1234"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-4 text-center text-lg font-bold tracking-[0.4em] tabular-nums"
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
                className="flex-1 min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414]"
              >
                تأكيد وإنشاء العضوية
              </button>
              <button
                type="button"
                onClick={() => setStep('form')}
                className="min-h-[48px] px-4 rounded-xl border border-[#E6D8C6] text-sm text-[#7A675C]"
              >
                تعديل الرقم
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
