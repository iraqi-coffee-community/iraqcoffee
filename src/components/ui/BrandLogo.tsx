import React from 'react';

export const OFFICIAL_BRAND_LOGO_URL =
  '/assets/aistudio/1280B05B-5BD8-4078-9DF8-591BFE4212B0_f00f77f7.png';

interface BrandLogoProps {
  size?: number;
  className?: string;
  rounded?: 'full' | 'xl';
}

/**
 * Official Iraqi Coffee Community emblem (Dallah & Portafilter infinity mark).
 * Framed in a crisp white medallion with subtle antique-gold trim so it reads
 * cleanly on both crimson headers/cards and light cream surfaces.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 44,
  className = '',
  rounded = 'full',
}) => {
  const radiusClass = rounded === 'xl' ? 'rounded-2xl' : 'rounded-full';
  const padPx = Math.max(2, Math.round(size * 0.07));

  return (
    <span
      style={{ width: size, height: size, padding: padPx }}
      className={`inline-flex items-center justify-center bg-white ${radiusClass} border border-[#C49A3F]/75 shadow-xs overflow-hidden shrink-0 ${className}`}
    >
      <img
        src={OFFICIAL_BRAND_LOGO_URL}
        alt="شعار مجتمع القهوة العراقي"
        width={size}
        height={size}
        className="w-full h-full object-contain select-none"
        decoding="async"
      />
    </span>
  );
};
