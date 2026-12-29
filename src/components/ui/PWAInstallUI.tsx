import React, { useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, PlusSquare, Share, Smartphone, WifiOff, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../../hooks/usePWAInstall';
import { BrandLogo } from './BrandLogo';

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
  const [platformTab, setPlatformTab] = useState<'ios' | 'android'>(isIOS ? 'ios' : 'android');

  if (!open || typeof document === 'undefined') return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label="تثبيت تطبيق مجتمع القهوة العراقي"
      data-testid="pwa-install-modal"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-4"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FFFDF9] border border-[#E6D8C6] p-5 space-y-4 shadow-xl text-[#2A1A14]">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size={46} className="shrink-0" />
            <div>
              <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                ثبّت التطبيق على هاتفك
              </h3>
              <p className="text-xs text-[#7A675C]">
                يفتح بشاشة كاملة وأيقونة رسمية بدون الحاجة لمتجر
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] rounded-xl border border-[#E6D8C6] flex items-center justify-center text-[#7A675C] hover:bg-[#F6EDE0]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Direct One-Tap Install if browser supports beforeinstallprompt */}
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
            <span>تثبيت مباشر الآن بضغطة واحدة</span>
          </button>
        )}

        {/* Platform Guide Switcher */}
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
            آيفون / آيباد (Safari)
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
            أندرويد (Chrome)
          </button>
        </div>

        {platformTab === 'ios' ? (
          <ol className="space-y-2.5 text-xs text-[#2A1A14] leading-relaxed bg-[#F6EDE0]/60 border border-[#E6D8C6] rounded-xl p-3.5">
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                1
              </span>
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
              <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                2
              </span>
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
              <span className="w-6 h-6 rounded-full bg-[#C49A3F] text-[#2A1A14] font-bold flex items-center justify-center shrink-0 text-[11px]">
                3
              </span>
              <span>
                اضغط <strong>إضافة (Add)</strong> — وستظهر أيقونة <strong>قهوة العراق</strong> مباشرة على شاشتك الرئيسية!
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-xs text-[#2A1A14] leading-relaxed bg-[#F6EDE0]/60 border border-[#E6D8C6] rounded-xl p-3.5">
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                1
              </span>
              <span>
                افتح التطبيق في متصفح <strong>Google Chrome</strong> ثم اضغط على قائمة النقاط الثلاث <strong>(⋮)</strong> أعلى الزاوية.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#8E1B1B] text-white font-bold flex items-center justify-center shrink-0 text-[11px]">
                2
              </span>
              <span>
                اختر <strong className="text-[#8E1B1B]">تثبيت التطبيق (Install app)</strong> أو{' '}
                <strong>إضافة إلى الشاشة الرئيسية</strong>.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <span className="w-6 h-6 rounded-full bg-[#C49A3F] text-[#2A1A14] font-bold flex items-center justify-center shrink-0 text-[11px]">
                3
              </span>
              <span>
                أكّد التثبيت، وسيعمل التطبيق بأيقونته الرسمية وشاشة كاملة مثل تطبيقات Google Play.
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white text-xs font-bold text-[#2A1A14] hover:bg-[#F6EDE0]"
        >
          حسناً، فهمت
        </button>
      </div>
    </div>,
    document.body
  );
};

/**
 * Compact header install trigger. Automatically hides when already running in standalone PWA mode.
 */
export const PWAInstallButton: React.FC = () => {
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
        aria-label="تثبيت التطبيق على الهاتف"
        title="تثبيت التطبيق"
        className="min-h-[40px] px-2.5 rounded-xl bg-[#C49A3F] text-[#2A1A14] hover:bg-[#d4aa4f] transition-colors flex items-center gap-1.5 text-xs font-bold shrink-0"
      >
        <Download className="w-4 h-4" />
        <span className="hidden sm:inline">تثبيت التطبيق</span>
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

/**
 * Home / Settings install card so members on both Android and iPhone can install easily.
 * Automatically suppresses itself once launched in standalone installed mode.
 */
export const PWAInstallCard: React.FC = () => {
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
            <div className="text-sm font-bold text-[#2A1A14]">
              ثبّت التطبيق على هاتفك (أندرويد وآيفون)
            </div>
            <p className="text-xs text-[#7A675C]">
              وصول فوري من الشاشة الرئيسية وبشاشة كاملة بدون متجر
            </p>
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
          <span>{isInstallable ? 'تثبيت الآن' : 'طريقة التثبيت'}</span>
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

/**
 * Non-intrusive offline connectivity indicator above the bottom tab bar.
 */
export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      data-testid="pwa-offline-banner"
      className="fixed bottom-[70px] inset-x-4 max-w-[688px] mx-auto z-50 rounded-xl bg-[#2A1A14] text-[#FFFDF9] border border-[#C49A3F]/60 px-3.5 py-2.5 text-xs font-semibold shadow-lg flex items-center justify-center gap-2 no-print"
    >
      <WifiOff className="w-4 h-4 text-[#C49A3F] shrink-0" />
      <span>وضع بدون إنترنت — يتم عرض البيانات المحفوظة مؤقتاً</span>
    </div>
  );
};
