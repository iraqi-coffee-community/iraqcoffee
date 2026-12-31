import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, PlusSquare, RefreshCw, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { usePWAUpdate } from '../../hooks/usePWAUpdate';
import { BrandLogo } from './BrandLogo';

const PWA_COPY = {
  ar: {
    modalAria: 'تثبيت تطبيق مجتمع القهوة العراقي',
    title: 'ثبّت التطبيق على هاتفك',
    subtitle: 'يفتح بشاشة كاملة وأيقونة رسمية بدون الحاجة لمتجر',
    installNowOneTap: 'تثبيت مباشر الآن بضغطة واحدة',
    iosTab: 'آيفون / آيباد (Safari)',
    androidTab: 'أندرويد (Chrome)',
    gotIt: 'حسناً، فهمت',
    headerLabel: 'تثبيت التطبيق',
    headerAria: 'تثبيت التطبيق على الهاتف',
    cardTitle: 'ثبّت التطبيق على هاتفك (أندرويد وآيفون)',
    cardDesc: 'وصول فوري من الشاشة الرئيسية وبشاشة كاملة بدون متجر',
    installBtn: 'تثبيت الآن',
    howToBtn: 'طريقة التثبيت',
    offlineBanner: 'لا يوجد اتصال بالإنترنت حالياً',
    updateAvailable: 'يوجد تحديث جديد',
    updateNow: 'حدّث الآن',
    updating: 'جاري التحديث...',
  },
  ku: {
    modalAria: 'دامەزراندنی ئەپی کۆمەڵگای قاوەی عێراقی',
    title: 'ئەپەکە لەسەر مۆبایلەکەت دابمەزرێنە',
    subtitle: 'بە شاشەی تەواو و ئایکۆنی فەرمی بەبێ کۆگا دەکرێتەوە',
    installNowOneTap: 'دامەزراندنی ڕاستەوخۆ بە یەک کرتە',
    iosTab: 'ئایفۆن / ئایپاد (Safari)',
    androidTab: 'ئەندرۆید (Chrome)',
    gotIt: 'باشە، تێگەیشتم',
    headerLabel: 'دامەزراندنی ئەپ',
    headerAria: 'دامەزراندنی ئەپ لەسەر مۆبایل',
    cardTitle: 'ئەپەکە لەسەر مۆبایلەکەت دابمەزرێنە (ئەندرۆید و ئایفۆن)',
    cardDesc: 'دەستگەیشتنی خێرا لە شاشەی سەرەکی بە شاشەی تەواو',
    installBtn: 'ئێستا دایبمەزرێنە',
    howToBtn: 'چۆنیەتی دامەزراندن',
    offlineBanner: 'لە ئێستادا پەیوەندی ئینتەرنێت نییە',
    updateAvailable: 'نوێکردنەوەی نوێ بەردەستە',
    updateNow: 'ئێستا نوێی بکەرەوە',
    updating: 'نوێ دەکرێتەوە...',
  },
  en: {
    modalAria: 'Install Iraqi Coffee Community App',
    title: 'Install App on Your Phone',
    subtitle: 'Opens fullscreen with an app icon — no app store required',
    installNowOneTap: 'Install Directly Now (One Tap)',
    iosTab: 'iPhone / iPad (Safari)',
    androidTab: 'Android (Chrome)',
    gotIt: 'Got it',
    headerLabel: 'Install App',
    headerAria: 'Install app on phone',
    cardTitle: 'Install the App (Android & iPhone)',
    cardDesc: 'Instant fullscreen access directly from your home screen',
    installBtn: 'Install Now',
    howToBtn: 'How to Install',
    offlineBanner: 'You are currently offline',
    updateAvailable: 'A new update is available',
    updateNow: 'Update Now',
    updating: 'Updating...',
  },
} as const;

interface InstallGuideModalProps {
  open: boolean;
  onClose: () => void;
  isIOS: boolean;
  isInstallable: boolean;
  onNativeInstall: () => Promise<boolean>;
}

const InstallGuideModal: React.FC<InstallGuideModalProps> = ({
  open,
  onClose,
  isIOS,
  isInstallable,
  onNativeInstall,
}) => {
  const { lang, t } = useApp();
  const copy = PWA_COPY[lang];
  const [platformTab, setPlatformTab] = useState<'ios' | 'android'>(isIOS ? 'ios' : 'android');
  useModalBackHandler(open, onClose, 'pwa-install-guide');

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={copy.modalAria}
      data-testid="pwa-install-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 safe-modal-backdrop"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FFFDF9] border border-[#E6D8C6] p-5 space-y-4 shadow-xl text-[#2A1A14] safe-modal-panel">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size={46} className="shrink-0" />
            <div>
              <h3 className="font-heading text-base font-bold text-[#2A1A14]">{copy.title}</h3>
              <p className="text-xs text-[#7A675C]">{copy.subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.common.close}
            className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] flex items-center justify-center text-[#7A675C] hover:bg-[#F6EDE0] shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isInstallable && (
          <button
            type="button"
            onClick={async () => {
              const ok = await onNativeInstall();
              if (ok) onClose();
            }}
            className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414] flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>{copy.installNowOneTap}</span>
          </button>
        )}

        <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F6EDE0] rounded-xl border border-[#E6D8C6]">
          <button
            type="button"
            onClick={() => setPlatformTab('ios')}
            className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
              platformTab === 'ios'
                ? 'bg-[#8E1B1B] text-white'
                : 'text-[#7A675C] hover:text-[#2A1A14]'
            }`}
          >
            {copy.iosTab}
          </button>
          <button
            type="button"
            onClick={() => setPlatformTab('android')}
            className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors ${
              platformTab === 'android'
                ? 'bg-[#8E1B1B] text-white'
                : 'text-[#7A675C] hover:text-[#2A1A14]'
            }`}
          >
            {copy.androidTab}
          </button>
        </div>

        {platformTab === 'ios' ? (
          <ol className="space-y-2.5 text-xs text-[#2A1A14] leading-relaxed bg-[#F6EDE0]/60 border border-[#E6D8C6] rounded-xl p-3.5">
            {lang === 'en' ? (
              <>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">1</span>
                  <span>Open the app in <strong>Safari</strong> and tap the <strong className="text-[#8E1B1B] inline-flex items-center gap-1">Share <Share className="w-3.5 h-3.5 inline" /></strong> button at the bottom.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">2</span>
                  <span>Scroll down and choose <strong className="text-[#8E1B1B] inline-flex items-center gap-1">Add to Home Screen <PlusSquare className="w-3.5 h-3.5 inline" /></strong>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#C49A3F] text-[#2A1A14] font-bold flex items-center justify-center shrink-0 text-[11px]">3</span>
                  <span>Tap <strong>Add</strong> — the app icon will appear right on your home screen.</span>
                </li>
              </>
            ) : (
              <>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">1</span>
                  <span>
                    افتح التطبيق في متصفح <strong>Safari</strong> ثم اضغط على زر{' '}
                    <strong className="inline-flex items-center gap-1 text-[#8E1B1B]">
                      المشاركة
                      <Share className="w-3.5 h-3.5 inline" />
                    </strong>{' '}
                    أسفل الشاشة.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">2</span>
                  <span>
                    مرّر القائمة للأسفل واختر{' '}
                    <strong className="inline-flex items-center gap-1 text-[#8E1B1B]">
                      إضافة إلى الشاشة الرئيسية
                      <PlusSquare className="w-3.5 h-3.5 inline" />
                    </strong>
                    .
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#C49A3F] text-[#2A1A14] font-bold flex items-center justify-center shrink-0 text-[11px]">3</span>
                  <span>
                    اضغط <strong>إضافة (Add)</strong> — وستظهر أيقونة <strong>قهوة العراق</strong> مباشرة على شاشتك الرئيسية!
                  </span>
                </li>
              </>
            )}
          </ol>
        ) : (
          <ol className="space-y-2.5 text-xs text-[#2A1A14] leading-relaxed bg-[#F6EDE0]/60 border border-[#E6D8C6] rounded-xl p-3.5">
            {lang === 'en' ? (
              <>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">1</span>
                  <span>Open the app in <strong>Google Chrome</strong> and tap the menu icon <strong>(⋮)</strong>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">2</span>
                  <span>Tap <strong className="text-[#8E1B1B]">Install app</strong> or <strong>Add to Home screen</strong>.</span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#C49A3F] text-[#2A1A14] font-bold flex items-center justify-center shrink-0 text-[11px]">3</span>
                  <span>Confirm installation to launch fullscreen like a native app.</span>
                </li>
              </>
            ) : (
              <>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">1</span>
                  <span>
                    افتح التطبيق في متصفح <strong>Google Chrome</strong> ثم اضغط على قائمة النقاط الثلاث <strong>(⋮)</strong> أعلى الزاوية.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">2</span>
                  <span>
                    اختر <strong className="text-[#8E1B1B]">تثبيت التطبيق (Install app)</strong> أو{' '}
                    <strong>إضافة إلى الشاشة الرئيسية</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-6 h-6 rounded-full bg-[#C49A3F] text-[#2A1A14] font-bold flex items-center justify-center shrink-0 text-[11px]">3</span>
                  <span>
                    أكّد التثبيت، وسيعمل التطبيق بأيقونته الرسمية وشاشة كاملة مثل تطبيقات Google Play.
                  </span>
                </li>
              </>
            )}
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white text-xs font-bold text-[#2A1A14] hover:bg-[#F6EDE0]"
        >
          {copy.gotIt}
        </button>
      </div>
    </div>,
    document.body
  );
};

export const PWAInstallButton: React.FC = () => {
  const { lang } = useApp();
  const copy = PWA_COPY[lang];
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        data-testid="pwa-header-install-btn"
        aria-label={copy.headerAria}
        title={copy.headerLabel}
        className="min-w-[44px] min-h-[44px] px-2.5 rounded-xl bg-[#C49A3F] text-[#2A1A14] hover:bg-[#d4aa4f] transition-colors flex items-center justify-center gap-1.5 text-xs font-bold shrink-0"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">{copy.headerLabel}</span>
      </button>

      <InstallGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        isIOS={isIOS}
        isInstallable={isInstallable}
        onNativeInstall={install}
      />
    </>
  );
};

export const PWAInstallCard: React.FC = () => {
  const { lang } = useApp();
  const copy = PWA_COPY[lang];
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  return (
    <>
      <div
        data-testid="pwa-install-card"
        className="rounded-xl bg-[#F6EDE0]/80 border border-[#C49A3F]/60 p-3.5 flex flex-wrap items-center justify-between gap-3"
      >
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="w-10 h-10 rounded-xl bg-[#8E1B1B] text-[#FFFDF9] flex items-center justify-center shrink-0">
            <Smartphone className="w-5 h-5 text-[#E8CFA0]" />
          </div>
          <div className="min-w-0">
            <div className="text-sm font-bold text-[#2A1A14]">{copy.cardTitle}</div>
            <p className="text-xs text-[#7A675C]">{copy.cardDesc}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={async () => {
            if (isInstallable) {
              await install();
            } else {
              setShowGuide(true);
            }
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] flex items-center gap-1.5 shrink-0"
        >
          <Download className="w-4 h-4" />
          <span>{isInstallable ? copy.installBtn : copy.howToBtn}</span>
        </button>
      </div>

      <InstallGuideModal
        open={showGuide}
        onClose={() => setShowGuide(false)}
        isIOS={isIOS}
        isInstallable={isInstallable}
        onNativeInstall={install}
      />
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const { lang } = useApp();
  const copy = PWA_COPY[lang];
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="pwa-offline-banner"
      className="fixed safe-fixed-offline max-w-[688px] mx-auto z-50 rounded-xl bg-[#2A1A14] text-[#FFFDF9] border border-[#C49A3F]/60 px-3.5 py-2.5 text-xs font-semibold shadow-lg flex items-center justify-center gap-2 no-print"
    >
      <WifiOff className="w-4 h-4 text-[#C49A3F] shrink-0" />
      <span>{copy.offlineBanner}</span>
    </div>
  );
};

export const PWAUpdateBanner: React.FC = () => {
  const { lang, t } = useApp();
  const copy = PWA_COPY[lang];
  const { needRefresh, updating, applyUpdate, dismissUpdate } = usePWAUpdate();

  if (!needRefresh) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      data-testid="pwa-update-banner"
      className="fixed safe-fixed-update max-w-[688px] mx-auto z-50 rounded-2xl bg-[#2A1A14] text-[#FFFDF9] border border-[#C49A3F] px-4 py-3 shadow-xl flex items-center justify-between gap-3 no-print"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <RefreshCw className={`w-4 h-4 text-[#C49A3F] shrink-0 ${updating ? 'animate-spin' : ''}`} />
        <span className="text-xs sm:text-sm font-bold truncate">{copy.updateAvailable}</span>
      </div>
      <div className="flex items-center gap-1.5 shrink-0">
        <button
          type="button"
          onClick={() => void applyUpdate()}
          disabled={updating}
          className="min-h-[36px] px-3.5 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold hover:bg-[#d4aa4f] disabled:opacity-60"
        >
          {updating ? copy.updating : copy.updateNow}
        </button>
        <button
          type="button"
          onClick={dismissUpdate}
          aria-label={t.common.close}
          className="min-w-[36px] min-h-[36px] rounded-xl text-[#E8CFA0] hover:bg-white/10 flex items-center justify-center"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
