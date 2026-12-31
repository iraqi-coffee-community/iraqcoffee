import React, { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Coffee } from 'lucide-react';
import { AppImage } from './AppImage';

interface CropPhotoGalleryProps {
  images: string[];
  cropName: string;
  roasteryName?: string;
  roasteryLogoImage?: string;
  roasteryLogoText?: string;
}

/**
 * Touch-swipeable 1:1 photo gallery for Crop detail pages.
 * - Uses full-resolution URLs (`photo` + up to 4 `photos`).
 * - Supports finger swipe (RTL-friendly), prev/next buttons, dots, and thumbnails.
 * - When the crop has no photos, falls back cleanly to the parent roastery's logo.
 */
export const CropPhotoGallery: React.FC<CropPhotoGalleryProps> = ({
  images,
  cropName,
  roasteryName,
  roasteryLogoImage,
  roasteryLogoText,
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const touchStartX = useRef<number | null>(null);
  const touchStartY = useRef<number | null>(null);
  const touchDeltaX = useRef(0);

  useEffect(() => {
    setActiveIndex(0);
  }, [images.join('|')]);

  const safeIndex = images.length > 0 ? Math.min(activeIndex, images.length - 1) : 0;

  const goNext = () => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev + 1) % images.length);
  };

  const goPrev = () => {
    if (images.length <= 1) return;
    setActiveIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (images.length <= 1 || e.touches.length !== 1) return;
    touchStartX.current = e.touches[0].clientX;
    touchStartY.current = e.touches[0].clientY;
    touchDeltaX.current = 0;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartX.current === null || touchStartY.current === null || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - touchStartX.current;
    const dy = e.touches[0].clientY - touchStartY.current;
    if (Math.abs(dx) > Math.abs(dy)) {
      touchDeltaX.current = dx;
    }
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null) return;
    const dx = touchDeltaX.current;
    touchStartX.current = null;
    touchStartY.current = null;
    touchDeltaX.current = 0;

    if (Math.abs(dx) < 40 || images.length <= 1) return;
    // In RTL, swiping finger to the right reveals the next item (natural forward progression),
    // while swiping left reveals the previous item.
    if (dx > 0) {
      goNext();
    } else {
      goPrev();
    }
  };

  if (images.length === 0) {
    return (
      <div className="bg-[#F6EDE0]/50 border-b border-[#E6D8C6]/60">
        <div className="w-full max-w-md mx-auto aspect-square overflow-hidden">
          {roasteryLogoImage ? (
            <div className="w-full h-full bg-white p-8 flex items-center justify-center">
              <AppImage
                src={roasteryLogoImage}
                alt={roasteryName ? `شعار ${roasteryName}` : cropName}
                className="w-full h-full object-contain"
                loading="eager"
              />
            </div>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center bg-[#F6EDE0] text-[#7A675C] p-6 text-center">
              <Coffee className="w-9 h-9 text-[#8E1B1B]/45 mb-2" aria-hidden="true" />
              <span className="text-sm font-heading font-bold text-[#2A1A14]">
                {roasteryLogoText || roasteryName || cropName}
              </span>
              <span className="text-[11px] text-[#7A675C] mt-1">لا توجد صورة للمحصول بعد</span>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="bg-[#F6EDE0]/50 border-b border-[#E6D8C6]/60" data-testid="crop-photo-gallery">
      <div
        className="w-full max-w-md mx-auto aspect-square overflow-hidden relative select-none touch-pan-y"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
      >
        <AppImage
          src={images[safeIndex]}
          alt={`${cropName}${images.length > 1 ? ` — صورة ${safeIndex + 1} من ${images.length}` : ''}`}
          className="w-full h-full object-cover"
          loading="eager"
        />

        {images.length > 1 && (
          <>
            <span
              className="absolute top-3 start-3 px-2.5 py-1 rounded-lg bg-black/60 text-white text-[11px] font-bold tabular-nums"
              dir="ltr"
            >
              {safeIndex + 1} / {images.length}
            </span>

            <button
              type="button"
              onClick={goPrev}
              aria-label="الصورة السابقة"
              className="absolute start-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#2A1A14] border border-[#E6D8C6] shadow-sm flex items-center justify-center hover:bg-white"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="الصورة التالية"
              className="absolute end-2.5 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-[#2A1A14] border border-[#E6D8C6] shadow-sm flex items-center justify-center hover:bg-white"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="absolute bottom-3 inset-x-0 flex items-center justify-center gap-1.5">
              {images.map((url, idx) => (
                <button
                  key={`${url}-${idx}`}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={`عرض الصورة ${idx + 1}`}
                  aria-current={idx === safeIndex ? 'true' : undefined}
                  className={`h-2 rounded-full transition-all ${
                    idx === safeIndex ? 'w-5 bg-[#8E1B1B]' : 'w-2 bg-white/80 hover:bg-white'
                  }`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {images.length > 1 && (
        <div className="max-w-md mx-auto px-3 py-2.5 flex items-center justify-center gap-2 overflow-x-auto">
          {images.map((url, idx) => (
            <button
              key={`${url}-thumb-${idx}`}
              type="button"
              onClick={() => setActiveIndex(idx)}
              aria-label={`اختيار الصورة ${idx + 1}`}
              className={`w-14 h-14 rounded-xl overflow-hidden border-2 shrink-0 transition-colors ${
                idx === safeIndex ? 'border-[#8E1B1B]' : 'border-[#E6D8C6] opacity-75 hover:opacity-100'
              }`}
            >
              <img
                src={url}
                alt={`${cropName} مصغّرة ${idx + 1}`}
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
