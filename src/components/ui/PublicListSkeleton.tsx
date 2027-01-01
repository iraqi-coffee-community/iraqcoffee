import React from 'react';

export type PublicListSkeletonVariant =
  | 'roasteries'
  | 'crops'
  | 'cafes'
  | 'suppliers'
  | 'recipes'
  | 'grinders'
  | 'lessons'
  | 'events'
  | 'contests'
  | 'market'
  | 'compact';

interface PublicListSkeletonProps {
  variant: PublicListSkeletonVariant;
  count?: number;
  loadingLabel?: string;
}

/**
 * Branded loading skeleton cards in the site's warm cream / sand / crimson palette.
 * Displayed while each `/api/public/*` list is loading so pages never look blank or flash "لا توجد نتائج".
 */
export const PublicListSkeleton: React.FC<PublicListSkeletonProps> = ({
  variant,
  count,
  loadingLabel,
}) => {
  const itemCount = count ?? (variant === 'roasteries' || variant === 'compact' ? 3 : 4);
  const items = Array.from({ length: itemCount }, (_, idx) => idx);

  if (variant === 'lessons' || variant === 'events' || variant === 'contests' || variant === 'market') {
    const label = loadingLabel || 'جاري التحميل...';
    const showMedia = variant !== 'lessons';
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label={label}
        data-testid={`public-list-skeleton-${variant}`}
        className="space-y-3"
      >
        <div className="flex items-center justify-center gap-2 py-2 text-xs font-semibold text-[#7A675C]">
          <span className="w-2 h-2 rounded-full bg-[#8E1B1B] animate-pulse" aria-hidden="true" />
          <span>{label}</span>
        </div>
        {items.map((idx) => (
          <div
            key={idx}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden animate-pulse"
          >
            {showMedia && (
              <div className="w-full h-36 bg-gradient-to-br from-[#F6EDE0] via-[#EFE2CF] to-[#E6D8C6]/70" />
            )}
            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="h-4 w-2/3 rounded-lg bg-[#E6D8C6]/80" />
                <div className="h-5 w-16 rounded-lg bg-[#C49A3F]/20 shrink-0" />
              </div>
              <div className="h-3 w-1/2 rounded-md bg-[#F6EDE0]" />
              <div className="h-3 w-5/6 rounded-md bg-[#F6EDE0]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'roasteries') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="جاري تحميل المحامص..."
        data-testid="public-list-skeleton-roasteries"
        className="space-y-3"
      >
        <span className="sr-only">جاري تحميل المحامص...</span>
        {items.map((idx) => (
          <div
            key={idx}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden animate-pulse"
          >
            <div className="w-full h-36 bg-gradient-to-br from-[#F6EDE0] via-[#EFE2CF] to-[#E6D8C6]/70" />
            <div className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] shrink-0" />
                  <div className="h-4 w-40 rounded-lg bg-[#E6D8C6]/80" />
                </div>
                <div className="h-5 w-16 rounded-lg bg-[#8E1B1B]/15 shrink-0" />
              </div>
              <div className="h-3 w-32 rounded-md bg-[#F6EDE0]" />
              <div className="h-3 w-5/6 rounded-md bg-[#F6EDE0]" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'crops') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="جاري تحميل المحاصيل..."
        data-testid="public-list-skeleton-crops"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <span className="sr-only">جاري تحميل المحاصيل...</span>
        {items.map((idx) => (
          <div
            key={idx}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden animate-pulse"
          >
            <div className="w-full aspect-square bg-gradient-to-br from-[#F6EDE0] via-[#EFE2CF] to-[#E6D8C6]/65" />
            <div className="p-3.5 space-y-2">
              <div className="h-4 w-3/4 rounded-lg bg-[#E6D8C6]/80" />
              <div className="h-3 w-1/2 rounded-md bg-[#F6EDE0]" />
              <div className="flex gap-1.5 pt-1">
                <div className="h-5 w-14 rounded-md bg-[#C49A3F]/20" />
                <div className="h-5 w-16 rounded-md bg-[#F6EDE0]" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'grinders') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="جاري تحميل الطواحين..."
        data-testid="public-list-skeleton-grinders"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3"
      >
        <span className="sr-only">جاري تحميل الطواحين...</span>
        {items.map((idx) => (
          <div
            key={idx}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 flex items-center gap-3.5 animate-pulse"
          >
            <div className="w-14 h-14 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] shrink-0" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-32 rounded-lg bg-[#E6D8C6]/80" />
              <div className="h-3 w-24 rounded-md bg-[#F6EDE0]" />
              <div className="flex gap-1.5">
                <div className="h-5 w-14 rounded-md bg-[#C49A3F]/20" />
                <div className="h-5 w-16 rounded-md bg-[#8E1B1B]/12" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'recipes') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="جاري تحميل الوصفات..."
        data-testid="public-list-skeleton-recipes"
        className="space-y-3"
      >
        <span className="sr-only">جاري تحميل الوصفات...</span>
        {items.map((idx) => (
          <div
            key={idx}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 flex gap-3.5 animate-pulse"
          >
            <div className="w-24 h-24 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] shrink-0" />
            <div className="min-w-0 flex-1 space-y-2.5 py-0.5">
              <div className="h-4 w-3/4 rounded-lg bg-[#E6D8C6]/80" />
              <div className="h-3 w-1/2 rounded-md bg-[#F6EDE0]" />
              <div className="flex flex-wrap gap-1.5 pt-1">
                <div className="h-6 w-14 rounded-lg bg-[#8E1B1B]/12" />
                <div className="h-6 w-16 rounded-lg bg-[#C49A3F]/20" />
                <div className="h-6 w-14 rounded-lg bg-[#F6EDE0]" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'suppliers') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="جاري تحميل المجهّزين..."
        data-testid="public-list-skeleton-suppliers"
        className="space-y-3"
      >
        <span className="sr-only">جاري تحميل المجهّزين...</span>
        {items.map((idx) => (
          <div
            key={idx}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5 animate-pulse"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="h-4 w-24 rounded-md bg-[#8E1B1B]/15" />
              <div className="h-5 w-16 rounded-md bg-[#C49A3F]/20" />
            </div>
            <div className="h-5 w-48 rounded-lg bg-[#E6D8C6]/80" />
            <div className="h-3 w-36 rounded-md bg-[#F6EDE0]" />
            <div className="h-3 w-5/6 rounded-md bg-[#F6EDE0]" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div
        role="status"
        aria-live="polite"
        aria-label="جاري التحميل..."
        data-testid="public-list-skeleton-compact"
        className="space-y-2.5"
      >
        <span className="sr-only">جاري التحميل...</span>
        {items.map((idx) => (
          <div
            key={idx}
            className="rounded-xl border border-[#E6D8C6] bg-white px-3.5 py-3 flex items-center justify-between gap-3 animate-pulse"
          >
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] shrink-0" />
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="h-4 w-36 rounded-md bg-[#E6D8C6]/80" />
                <div className="h-3 w-24 rounded-md bg-[#F6EDE0]" />
              </div>
            </div>
            <div className="h-6 w-14 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/30 shrink-0" />
          </div>
        ))}
      </div>
    );
  }

  // cafes (default)
  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="جاري تحميل الكافيهات..."
      data-testid="public-list-skeleton-cafes"
      className="space-y-3"
    >
      <span className="sr-only">جاري تحميل الكافيهات...</span>
      {items.map((idx) => (
        <div
          key={idx}
          className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 flex items-center gap-3.5 animate-pulse"
        >
          <div className="w-16 h-16 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-40 rounded-lg bg-[#E6D8C6]/80" />
            <div className="h-3 w-28 rounded-md bg-[#F6EDE0]" />
            <div className="flex gap-1.5">
              <div className="h-5 w-16 rounded-md bg-[#C49A3F]/20" />
              <div className="h-5 w-14 rounded-md bg-[#8E1B1B]/12" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
};
