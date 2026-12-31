import React, { useEffect, useState } from 'react';
import { Coffee } from 'lucide-react';

interface AppImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackTitle?: string;
  loading?: 'lazy' | 'eager';
}

export const AppImage: React.FC<AppImageProps> = ({
  src,
  alt,
  className = 'w-full h-44 object-cover',
  fallbackTitle,
  loading = 'lazy',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#8E1B1B]/10 via-[#F6EDE0] to-[#C49A3F]/15 text-[#7A675C] p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Coffee className="w-7 h-7 text-[#8E1B1B]/70 mb-1.5" aria-hidden="true" />
        {fallbackTitle && <span className="text-xs font-medium text-[#2A1A14]/80">{fallbackTitle}</span>}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading={loading}
      decoding="async"
    />
  );
};
