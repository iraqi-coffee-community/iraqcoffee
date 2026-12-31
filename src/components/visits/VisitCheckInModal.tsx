import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertCircle,
  BadgeCheck,
  Camera,
  CheckCircle2,
  Loader2,
  MapPin,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Stamp,
  X,
} from 'lucide-react';
import { isValidIraqCoords } from '../../config/mapConfig';
import {
  describeGeolocationErrorArabic,
  parsePlaceQrPayload,
  VISIT_CHECKIN_UNAVAILABLE_MESSAGE,
  VISIT_MAX_ACCURACY_METERS,
  VISIT_MAX_DISTANCE_METERS,
  VisitTargetType,
} from '../../lib/visitCheckInLogic';
import { PassportStamp } from '../../types';

export interface VerifyVisitResult {
  ok: boolean;
  error?: string;
  code?: string;
  qrVerified?: boolean;
  stamp?: PassportStamp;
}

export interface VisitCheckInModalProps {
  open: boolean;
  available?: boolean;
  targetType: VisitTargetType;
  targetId: string;
  targetName: string;
  placeLat?: number;
  placeLng?: number;
  initialQrToken?: string | null;
  onClose: () => void;
  onVerify: (payload: {
    targetType: VisitTargetType;
    targetId: string;
    lat: number;
    lng: number;
    accuracy: number;
    qrToken?: string;
  }) => Promise<VerifyVisitResult>;
  onStampedSuccess?: (result: { qrVerified: boolean; stamp?: PassportStamp }) => void;
}

/**
 * Unified GPS + QR Visit Check-In Modal for both Cafes and Roasteries (11.أ–11.و).
 * - Enforces <= 150m proximity and <= 100m GPS accuracy via server API (/api/verify-visit)
 * - Supports live camera QR scan (jsQR — works across iOS Safari, Android Chrome, Desktop)
 * - NEVER saves user coordinates; displays clear Arabic help on location permission denial
 */
export const VisitCheckInModal: React.FC<VisitCheckInModalProps> = ({
  open,
  available = true,
  targetType,
  targetId,
  targetName,
  placeLat,
  placeLng,
  initialQrToken,
  onClose,
  onVerify,
  onStampedSuccess,
}) => {
  const [qrToken, setQrToken] = useState<string>(initialQrToken || '');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState('');
  const [status, setStatus] = useState<'idle' | 'locating' | 'verifying' | 'success' | 'error'>('idle');
  const [errorTitle, setErrorTitle] = useState('');
  const [errorBody, setErrorBody] = useState('');
  const [errorSteps, setErrorSteps] = useState<string[]>([]);
  const [successInfo, setSuccessInfo] = useState<{ qrVerified: boolean; distanceMeters?: number } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  const hasValidPlaceLocation = isValidIraqCoords(placeLat, placeLng);
  const placeLabel = targetType === 'cafe' ? 'الكافيه' : 'المحمصة';

  // Reset state when modal opens/closes or initialQrToken changes
  useEffect(() => {
    if (open) {
      setQrToken(initialQrToken || '');
      setStatus('idle');
      setErrorTitle('');
      setErrorBody('');
      setErrorSteps([]);
      setSuccessInfo(null);
      setScannerError('');
      setScannerOpen(false);
    } else {
      stopScanner();
    }
  }, [open, initialQrToken, targetId]);

  const stopScanner = () => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setScannerOpen(false);
  };

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, []);

  const startQrScanner = async () => {
    setScannerError('');
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setScannerError('الكاميرا غير مدعومة في هذا المتصفح. يمكنك مسح الرمز بكاميرا هاتفك مباشرة.');
      return;
    }
    setScannerOpen(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) {
        stopScanner();
        return;
      }
      video.srcObject = stream;
      video.setAttribute('playsinline', 'true');
      await video.play();

      const scanFrame = () => {
        const v = videoRef.current;
        const c = canvasRef.current;
        if (!v || !c || !streamRef.current) return;
        if (v.readyState >= 2 && v.videoWidth > 0 && v.videoHeight > 0) {
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          const ctx = c.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(v, 0, 0, c.width, c.height);
            const imgData = ctx.getImageData(0, 0, c.width, c.height);
            const decoded = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (decoded?.data) {
              const parsed = parsePlaceQrPayload(decoded.data);
              if (!parsed) {
                setScannerError('هذا الرمز ليس رمز ختم زيارة صالحاً لمجتمع القهوة العراقي.');
              } else if (parsed.entityType !== targetType || parsed.entityId !== targetId) {
                setScannerError(`هذا الرمز خاص بمكان آخر، وليس لـ «${targetName}».`);
              } else {
                setQrToken(parsed.token);
                setScannerError('');
                stopScanner();
                // Immediately trigger GPS verification with the scanned QR token
                void runGpsCheckIn(parsed.token);
                return;
              }
            }
          }
        }
        rafRef.current = window.requestAnimationFrame(scanFrame);
      };

      rafRef.current = window.requestAnimationFrame(scanFrame);
    } catch {
      stopScanner();
      setScannerError(
        'تعذّر فتح الكاميرا. اسمح بإذن الكاميرا للمتصفح أو وجّه كاميرا هاتفك مباشرة نحو بطاقة QR داخل المكان.'
      );
    }
  };

  const runGpsCheckIn = async (overrideToken?: string) => {
    const activeToken = (overrideToken !== undefined ? overrideToken : qrToken).trim();
    setErrorTitle('');
    setErrorBody('');
    setErrorSteps([]);

    if (!hasValidPlaceLocation) {
      setStatus('error');
      setErrorTitle('الموقع غير مسجّل بعد');
      setErrorBody(
        `إحداثيات ${placeLabel} غير محددة على الخريطة بعد، لذا لا يمكن التحقق من قربك حالياً.`
      );
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      const info = describeGeolocationErrorArabic(undefined);
      setStatus('error');
      setErrorTitle(info.title);
      setErrorBody(info.body);
      return;
    }

    setStatus('locating');

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lng = position.coords.longitude;
        const accuracy = position.coords.accuracy;

        setStatus('verifying');
        const result = await onVerify({
          targetType,
          targetId,
          lat,
          lng,
          accuracy,
          qrToken: activeToken || undefined,
        });

        if (!result.ok) {
          setStatus('error');
          if (result.code === 'CHECKIN_UNAVAILABLE') {
            setErrorTitle(VISIT_CHECKIN_UNAVAILABLE_MESSAGE);
            setErrorBody('يرجى المحاولة لاحقاً.');
          } else {
            setErrorTitle('تعذّر إتمام ختم الزيارة');
            setErrorBody(result.error || 'لم نستطع التحقق من موقعك حالياً.');
          }
          return;
        }

        setStatus('success');
        setSuccessInfo({
          qrVerified: Boolean(result.qrVerified),
          distanceMeters: result.stamp?.distanceMeters,
        });
        onStampedSuccess?.({
          qrVerified: Boolean(result.qrVerified),
          stamp: result.stamp,
        });
      },
      (geoErr) => {
        const info = describeGeolocationErrorArabic(geoErr.code);
        setStatus('error');
        setErrorTitle(info.title);
        setErrorBody(info.body);
        setErrorSteps(info.steps || []);
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#2A1A14]/65 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="visit-checkin-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#FFFDF9] border border-[#E6D8C6] shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="bg-[#8E1B1B] text-white px-5 py-4 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Stamp className="w-5 h-5 text-[#E8CFA0] shrink-0" />
            <div className="min-w-0">
              <h3 id="visit-checkin-title" className="font-heading text-base font-bold truncate">
                اختم زيارتي
              </h3>
              <p className="text-[11px] text-[#E8CFA0] truncate">{targetName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              stopScanner();
              onClose();
            }}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {!hasValidPlaceLocation && (
            <div className="p-3.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F] text-xs text-[#5A463B] space-y-1">
              <p className="font-bold text-[#2A1A14]">إحداثيات {placeLabel} غير مسجّلة بعد</p>
              <p>
                لا يمكن ختم الزيارة قبل إضافة موقع {placeLabel} على الخريطة من قِبل الإدارة أو المالك.
              </p>
            </div>
          )}

          {qrToken && status !== 'success' && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex items-center gap-2">
              <BadgeCheck className="w-4 h-4 text-emerald-700 shrink-0" />
              <span>
                تم التقاط رمز QR للمكان! اضغط «تأكيد الموقع وختم الزيارة» لتوثيقها كـ{' '}
                <strong>زيارة مؤكدة</strong>.
              </span>
            </div>
          )}

          {/* Rules & Privacy Summary (11.أ, 11.ج, 11.هـ) */}
          {status !== 'success' && (
            <div className="p-3.5 rounded-xl bg-[#F6EDE0]/70 border border-[#E6D8C6] space-y-1.5 text-xs text-[#5A463B]">
              <p className="font-bold text-[#2A1A14] flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#8E1B1B]" />
                <span>شروط التحقق والخصوصية</span>
              </p>
              <ul className="space-y-1 list-disc list-inside text-[11px] leading-relaxed">
                <li>
                  يجب أن تكون داخل مسافة <strong>{VISIT_MAX_DISTANCE_METERS} متراً</strong> من{' '}
                  {placeLabel} وبدقة GPS <strong>{VISIT_MAX_ACCURACY_METERS} متر أو أفضل</strong>.
                </li>
                <li>
                  مسح <strong>رمز QR</strong> المطبوع داخل {placeLabel} يمنحك شارة{' '}
                  <strong>«زيارة مؤكدة»</strong>.
                </li>
                <li>يُسمح بختم واحد لكل مكان كل 12 ساعة، وتُحفظ كل زيارة بتاريخها.</li>
                <li>
                  <strong>الخصوصية:</strong> لا يتم حفظ موقعك الجغرافي أبداً — يُحفظ فقط نجاح
                  التحقق.
                </li>
              </ul>
            </div>
          )}

          {/* Live Camera QR Scanner (11.ب & 11.و) */}
          {scannerOpen && (
            <div className="space-y-2">
              <div className="relative rounded-2xl overflow-hidden border-2 border-[#C49A3F] bg-black aspect-square max-h-[260px] mx-auto">
                <video ref={videoRef} className="w-full h-full object-cover" muted playsInline />
                <canvas ref={canvasRef} className="hidden" />
                <div className="pointer-events-none absolute inset-6 border-2 border-[#E8CFA0]/90 rounded-2xl" />
              </div>
              <p className="text-[11px] text-center text-[#7A675C]">
                وجّه الكاميرا نحو رمز QR المطبوع داخل {placeLabel}
              </p>
              <button
                type="button"
                onClick={stopScanner}
                className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#5A463B]"
              >
                إغلاق الكاميرا
              </button>
            </div>
          )}

          {scannerError && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-[#8E1B1B]/5 border border-[#8E1B1B]/25 text-xs text-[#8E1B1B]"
            >
              {scannerError}
            </div>
          )}

          {/* Progress State */}
          {(status === 'locating' || status === 'verifying') && (
            <div className="p-4 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/60 flex items-center gap-3 text-xs font-semibold text-[#2A1A14]">
              <Loader2 className="w-5 h-5 animate-spin text-[#8E1B1B] shrink-0" />
              <span>
                {status === 'locating'
                  ? 'جارٍ التقاط إشارة GPS عالية الدقة...'
                  : 'جارٍ التحقق من موقعك على الخادم...'}
              </span>
            </div>
          )}

          {/* Error State with Clear Geolocation Permission Guidance (11.هـ) */}
          {status === 'error' && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-[#8E1B1B]/5 border border-[#8E1B1B]/30 space-y-2 text-xs text-[#2A1A14]"
            >
              <div className="flex items-start gap-2 text-[#8E1B1B] font-bold">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorTitle}</span>
              </div>
              <p className="leading-relaxed text-[#5A463B]">{errorBody}</p>
              {errorSteps.length > 0 && (
                <ol className="space-y-1 list-decimal list-inside text-[11px] text-[#5A463B] bg-white/80 rounded-lg p-2.5 border border-[#E6D8C6]">
                  {errorSteps.map((step, idx) => (
                    <li key={idx} className="leading-relaxed">
                      {step}
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}

          {/* Success State */}
          {status === 'success' && successInfo && (
            <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-2 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
              <h4 className="font-heading text-base font-bold text-emerald-950">
                {successInfo.qrVerified ? 'تم توثيق زيارتك كـ «زيارة مؤكدة»!' : 'تم ختم زيارتك بنجاح!'}
              </h4>
              <p className="text-xs text-emerald-900">
                أُضيفت الزيارة إلى جواز القهوة العراقي الخاص بك
                {typeof successInfo.distanceMeters === 'number'
                  ? ` (المسافة وقت التحقق: ~${successInfo.distanceMeters} م)`
                  : ''}
                .
              </p>
              <button
                type="button"
                onClick={onClose}
                className="min-h-[44px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold mt-2"
              >
                تم
              </button>
            </div>
          )}

          {/* Action Buttons */}
          {status !== 'success' && (
            <div className="space-y-2.5 pt-1">
              {!available ? (
                <button
                  type="button"
                  disabled
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#E6D8C6] text-[#7A675C] text-sm font-bold cursor-not-allowed flex items-center justify-center gap-2"
                >
                  <Stamp className="w-4 h-4" />
                  <span>{VISIT_CHECKIN_UNAVAILABLE_MESSAGE}</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={!hasValidPlaceLocation || status === 'locating' || status === 'verifying'}
                    onClick={() => void runGpsCheckIn()}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414] disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {status === 'error' ? (
                      <>
                        <RefreshCw className="w-4 h-4" />
                        <span>إعادة المحاولة وختم الزيارة</span>
                      </>
                    ) : (
                      <>
                        <MapPin className="w-4 h-4" />
                        <span>
                          {qrToken ? 'تأكيد الموقع وتوثيق «زيارة مؤكدة»' : 'اختم زيارتي بالموقع الحالي'}
                        </span>
                      </>
                    )}
                  </button>

                  {!scannerOpen && (
                    <button
                      type="button"
                      disabled={!hasValidPlaceLocation || status === 'locating' || status === 'verifying'}
                      onClick={() => void startQrScanner()}
                      className="w-full min-h-[46px] px-4 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold hover:bg-[#F6E6C2] disabled:opacity-50 flex items-center justify-center gap-2"
                    >
                      {qrToken ? <Camera className="w-4 h-4 text-[#8E1B1B]" /> : <QrCode className="w-4 h-4 text-[#8E1B1B]" />}
                      <span>
                        {qrToken ? 'إعادة مسح رمز QR' : 'امسح رمز QR داخل المكان («زيارة مؤكدة»)'}
                      </span>
                    </button>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
