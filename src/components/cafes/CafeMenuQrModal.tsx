import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download, QrCode, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import type { Cafe } from '../../types';
import { QrCodeSvg } from '../ui/QrCodeSvg';

interface CafeMenuQrModalProps {
  cafe: Cafe;
  open: boolean;
  onClose: () => void;
}

export const CafeMenuQrModal: React.FC<CafeMenuQrModalProps> = ({ cafe, open, onClose }) => {
  const { showToast, t } = useApp();
  const [printableQrDataUrl, setPrintableQrDataUrl] = useState('');

  useModalBackHandler(open, onClose, `cafe-menu-qr-${cafe.id}`);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://iraqicoffee.iq';
  const menuUrl = `${origin}/cafes/${encodeURIComponent(cafe.id)}/menu`;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    QRCode.toDataURL(menuUrl, {
      width: 520,
      margin: 2,
      color: { dark: '#2A1A14', light: '#FFFDF9' },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelled) setPrintableQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setPrintableQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [open, menuUrl]);

  if (!open) return null;

  const handleDownloadPrintable = () => {
    if (!printableQrDataUrl) return;
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 1200;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Background
      ctx.fillStyle = '#FFFDF9';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Top burgundy header
      ctx.fillStyle = '#8E1B1B';
      ctx.fillRect(0, 0, canvas.width, 230);

      // Gold accent bar
      ctx.fillStyle = '#C49A3F';
      ctx.fillRect(0, 230, canvas.width, 10);

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';

      // Brand header
      ctx.fillStyle = '#E8CFA0';
      ctx.font = 'bold 28px "Tajawal", sans-serif';
      ctx.fillText('مجتمع القهوة العراقي · المنيو الرقمي', canvas.width / 2, 82);

      // Cafe Name
      ctx.fillStyle = '#FFFDF9';
      ctx.font = 'bold 46px "Cairo", "Tajawal", sans-serif';
      const displayName = cafe.name.length > 34 ? `${cafe.name.slice(0, 34)}…` : cafe.name;
      ctx.fillText(displayName, canvas.width / 2, 165);

      // QR card border
      const qrBoxSize = 540;
      const qrBoxX = (canvas.width - qrBoxSize) / 2;
      const qrBoxY = 300;
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#C49A3F';
      ctx.lineWidth = 6;
      ctx.fillRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);
      ctx.strokeRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize);

      ctx.drawImage(img, qrBoxX + 24, qrBoxY + 24, qrBoxSize - 48, qrBoxSize - 48);

      // Call to action
      ctx.fillStyle = '#2A1A14';
      ctx.font = 'bold 36px "Cairo", "Tajawal", sans-serif';
      ctx.fillText('امسح الرمز لتصفح المنيو', canvas.width / 2, 935);

      ctx.fillStyle = '#7A675C';
      ctx.font = '24px "Tajawal", sans-serif';
      ctx.fillText(
        `${cafe.governorate}${cafe.neighborhood ? ` · ${cafe.neighborhood}` : ''}`,
        canvas.width / 2,
        995
      );

      ctx.direction = 'ltr';
      ctx.fillStyle = '#8E1B1B';
      ctx.font = '600 20px monospace';
      ctx.fillText(menuUrl.replace(/^https?:\/\//, ''), canvas.width / 2, 1085);

      // Footer border
      ctx.fillStyle = '#E6D8C6';
      ctx.fillRect(100, 1130, 700, 2);

      const link = document.createElement('a');
      link.download = `menu-qr-${cafe.id}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast(t.cafeMenu.qrDownloadedToast);
    };
    img.src = printableQrDataUrl;
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.cafeMenu.qrModalTitle}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl w-full max-w-md p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-2">
            <QrCode className="w-5 h-5 text-[#8E1B1B] shrink-0" />
            <span>{t.cafeMenu.qrModalTitle}</span>
          </h3>
          <button
            type="button"
            aria-label={t.common.close}
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] rounded-xl flex items-center justify-center text-[#7A675C]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 rounded-2xl bg-[#F6EDE0]/70 border border-[#E6D8C6] flex flex-col items-center text-center space-y-3">
          <div className="font-heading text-sm font-bold text-[#2A1A14] break-words">
            <bdi dir="auto">{cafe.name}</bdi>
          </div>
          <QrCodeSvg
            value={menuUrl}
            size={184}
            label={`${t.cafeMenu.qrModalTitle} — ${cafe.name}`}
          />
          <div dir="ltr" className="text-[11px] font-mono text-[#7A675C] break-all">
            {menuUrl}
          </div>
        </div>

        <p className="text-xs text-[#7A675C] leading-relaxed">{t.cafeMenu.qrModalHint}</p>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!printableQrDataUrl}
            onClick={handleDownloadPrintable}
            className="flex-1 min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 hover:bg-[#6F1414] disabled:opacity-50"
          >
            <Download className="w-4 h-4 shrink-0" />
            <span>{t.cafeMenu.qrDownloadButton}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#2A1A14]"
          >
            {t.common.close}
          </button>
        </div>
      </div>
    </div>
  );
};
