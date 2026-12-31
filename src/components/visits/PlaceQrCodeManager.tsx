import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, Loader2, Printer, QrCode, RefreshCw } from 'lucide-react';
import { buildPlaceQrCheckInUrl, VisitTargetType } from '../../lib/visitCheckInLogic';
import { PlaceQrCodeRecord } from '../../types';

export interface PlaceQrCodeManagerProps {
  entityType: VisitTargetType;
  entityId: string;
  placeName: string;
  governorate: string;
  onLoadQr: (entityType: VisitTargetType, entityId: string) => Promise<PlaceQrCodeRecord | null>;
  onRotateQr: (entityType: VisitTargetType, entityId: string) => Promise<PlaceQrCodeRecord | null>;
}

/**
 * Owner / Manager / Admin QR Code panel (Rules 11.ب & 11.و):
 * - Displays printable QR code unique to this Cafe or Roastery
 * - Supports regenerating (rotating) the token, immediately invalidating older QR prints
 * - Supports high-res PNG poster download & in-page printable card (no window.open)
 */
export const PlaceQrCodeManager: React.FC<PlaceQrCodeManagerProps> = ({
  entityType,
  entityId,
  placeName,
  governorate,
  onLoadQr,
  onRotateQr,
}) => {
  const [expanded, setExpanded] = useState(false);
  const [record, setRecord] = useState<PlaceQrCodeRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [rotating, setRotating] = useState(false);
  const [confirmRotate, setConfirmRotate] = useState(false);
  const [printPreviewOpen, setPrintPreviewOpen] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://iraqicoffee.iq';
  const checkInUrl = record
    ? buildPlaceQrCheckInUrl(origin, entityType, entityId, record.token)
    : '';

  useEffect(() => {
    if (!expanded || record) return;
    let cancelled = false;
    setLoading(true);
    onLoadQr(entityType, entityId)
      .then((res) => {
        if (!cancelled) setRecord(res);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [expanded, entityType, entityId, record, onLoadQr]);

  useEffect(() => {
    if (!checkInUrl) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(checkInUrl, {
      width: 480,
      margin: 2,
      color: {
        dark: '#2A1A14',
        light: '#FFFDF9',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [checkInUrl]);

  const handleRotate = async () => {
    setRotating(true);
    const updated = await onRotateQr(entityType, entityId);
    if (updated) {
      setRecord(updated);
      setConfirmRotate(false);
    }
    setRotating(false);
  };

  const handleDownloadPoster = () => {
    if (!qrDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1220;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Top brand header
      ctx.fillStyle = '#8E1B1B';
      ctx.fillRect(0, 0, canvas.width, 210);

      // Gold accent line
      ctx.fillStyle = '#C49A3F';
      ctx.fillRect(0, 210, canvas.width, 10);

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';

      ctx.fillStyle = '#E8CFA0';
      ctx.font = 'bold 30px Tajawal, sans-serif';
      ctx.fillText('مجتمع القهوة العراقي · زيارة مؤكدة', canvas.width / 2, 78);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 46px Cairo, Tajawal, sans-serif';
      ctx.fillText(placeName.slice(0, 36), canvas.width / 2, 148);

      ctx.fillStyle = '#F6EDE0';
      ctx.font = '600 24px Tajawal, sans-serif';
      ctx.fillText(governorate, canvas.width / 2, 190);

      // QR Frame
      ctx.strokeStyle = '#C49A3F';
      ctx.lineWidth = 6;
      ctx.strokeRect(185, 275, 530, 530);
      ctx.drawImage(img, 200, 290, 500, 500);

      // Instructions
      ctx.fillStyle = '#2A1A14';
      ctx.font = 'bold 34px Cairo, Tajawal, sans-serif';
      ctx.fillText('امسح الرمز لتأكيد زيارتك', canvas.width / 2, 885);

      ctx.fillStyle = '#5A463B';
      ctx.font = '600 25px Tajawal, sans-serif';
      ctx.fillText('احصل على ختم «زيارة مؤكدة» في جواز القهوة العراقي', canvas.width / 2, 945);
      ctx.fillText('وشارك تقييمك وتجربتك مع مجتمع القهوة', canvas.width / 2, 990);

      // Bottom badge
      ctx.fillStyle = '#F6EDE0';
      ctx.fillRect(100, 1065, 700, 86);
      ctx.fillStyle = '#8E1B1B';
      ctx.font = 'bold 26px Tajawal, sans-serif';
      ctx.fillText('يُمسح من داخل المكان فقط (ضمن 150 متراً)', canvas.width / 2, 1118);

      const link = document.createElement('a');
      link.download = `qr-${entityType}-${entityId}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    img.src = qrDataUrl;
  };

  return (
    <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <QrCode className="w-4 h-4 text-[#8E1B1B] shrink-0" />
          <div>
            <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
              رمز QR لتأكيد الزيارات («زيارة مؤكدة»)
            </h3>
            <p className="text-[11px] text-[#7A675C]">
              اطبع البطاقة وضعها داخل {entityType === 'cafe' ? 'الكافيه' : 'المحمصة'} ليحصل زوارك على
              شارة «زيارة مؤكدة»
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="min-h-[40px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-xs font-bold text-[#2A1A14] hover:bg-[#F6E6C2]"
        >
          {expanded ? 'إخفاء رمز QR' : 'عرض وطباعة رمز QR'}
        </button>
      </div>

      {expanded && (
        <div className="pt-2 border-t border-[#E6D8C6] space-y-3">
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-[#7A675C]">
              <Loader2 className="w-4 h-4 animate-spin text-[#8E1B1B]" />
              <span>جارٍ تجهيز رمز QR الخاص بالمكان...</span>
            </div>
          ) : !record ? (
            <div className="text-center py-4 space-y-2.5">
              <p className="text-xs text-[#5A463B]">
                لم يتم إنشاء رمز QR لهذا المكان بعد. أنشئ رمزاً خاصاً الآن للطباعة.
              </p>
              <button
                type="button"
                disabled={rotating}
                onClick={() => void handleRotate()}
                className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                {rotating ? <Loader2 className="w-4 h-4 animate-spin" /> : <QrCode className="w-4 h-4" />}
                <span>إنشاء رمز QR الآن</span>
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row items-center gap-4 bg-[#F6EDE0]/60 border border-[#E6D8C6] rounded-2xl p-4">
                {qrDataUrl && (
                  <img
                    src={qrDataUrl}
                    alt={`رمز QR لـ ${placeName}`}
                    className="w-44 h-44 rounded-xl border-2 border-[#C49A3F] bg-[#FFFDF9] p-1.5 shrink-0"
                  />
                )}
                <div className="space-y-2 text-xs text-[#5A463B] flex-1 text-center sm:text-start">
                  <div className="font-heading text-sm font-bold text-[#2A1A14]">{placeName}</div>
                  <p className="leading-relaxed">
                    عندما يمسح العضو هذا الرمز من داخل المكان (ضمن 150 متراً)، يتم توثيق زيارته بشارة{' '}
                    <strong>«زيارة مؤكدة»</strong> في جوازه وبجانب تقييمه.
                  </p>
                  {record.rotatedAt && (
                    <p className="text-[11px] text-[#7A675C] tabular-nums">
                      آخر تجديد للرمز: {record.rotatedAt.slice(0, 10)}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setPrintPreviewOpen(true)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#6F1414]"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>معاينة وطباعة</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadPoster}
                      className="min-h-[40px] px-3.5 rounded-xl border border-[#C49A3F] bg-white text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#FDF6E7]"
                    >
                      <Download className="w-3.5 h-3.5 text-[#8E1B1B]" />
                      <span>تحميل البطاقة (PNG)</span>
                    </button>
                    {!confirmRotate ? (
                      <button
                        type="button"
                        onClick={() => setConfirmRotate(true)}
                        className="min-h-[40px] px-3 rounded-xl border border-[#E6D8C6] bg-white text-[#7A675C] text-xs font-semibold inline-flex items-center gap-1.5 hover:text-[#8E1B1B]"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>تجديد الرمز</span>
                      </button>
                    ) : (
                      <div className="w-full p-2.5 rounded-xl bg-[#FDF6E7] border border-[#C49A3F] space-y-2">
                        <p className="text-[11px] font-semibold text-[#2A1A14]">
                          تجديد الرمز سيُبطل الرمز المطبوع القديم فوراً. هل تريد المتابعة؟
                        </p>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={rotating}
                            onClick={() => void handleRotate()}
                            className="min-h-[36px] px-3 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                          >
                            {rotating ? 'جارٍ التجديد...' : 'تأكيد التجديد'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmRotate(false)}
                            className="min-h-[36px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-xs"
                          >
                            إلغاء
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Printable Poster Modal (uses window.print without window.open) */}
      {printPreviewOpen && qrDataUrl && (
        <div
          className="fixed inset-0 z-50 bg-[#2A1A14]/75 flex items-center justify-center safe-modal-backdrop print:bg-white print:p-0"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#FFFDF9] border-2 border-[#C49A3F] overflow-x-hidden safe-modal-panel shadow-2xl print:shadow-none print:max-w-md">
            <div className="bg-[#8E1B1B] text-white px-5 py-5 text-center space-y-1 border-b-4 border-[#C49A3F]">
              <p className="text-xs font-bold text-[#E8CFA0]">مجتمع القهوة العراقي · زيارة مؤكدة</p>
              <h4 className="font-heading text-xl font-bold">{placeName}</h4>
              <p className="text-xs text-[#F6EDE0]">{governorate}</p>
            </div>
            <div className="p-6 text-center space-y-3">
              <img
                src={qrDataUrl}
                alt={`رمز QR لـ ${placeName}`}
                className="w-56 h-56 mx-auto rounded-xl border-2 border-[#C49A3F] p-2 bg-white"
              />
              <div className="space-y-1">
                <p className="font-heading text-base font-bold text-[#2A1A14]">
                  امسح الرمز لتأكيد زيارتك
                </p>
                <p className="text-xs text-[#5A463B]">
                  وثّق زيارتك في جواز القهوة العراقي واحصل على شارة «زيارة مؤكدة»
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="min-h-[42px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Printer className="w-4 h-4" />
                  <span>طباعة الآن</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintPreviewOpen(false)}
                  className="min-h-[42px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#5A463B]"
                >
                  إغلاق
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
