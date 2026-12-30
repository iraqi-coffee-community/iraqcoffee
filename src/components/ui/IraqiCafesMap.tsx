import React, { Suspense } from 'react';
import { Compass, Loader2, Navigation } from 'lucide-react';
import {
  buildGoogleDirectionsUrl,
  GeoCoords,
  GOVERNORATE_CENTERS,
  isValidIraqCoords,
} from '../../config/mapConfig';
import { IraqiGovernorate } from '../../types';
import type { LeafletLocationPreviewProps, LeafletMapPlace } from '../maps/LeafletPlacesMap';
import type { LeafletLocationPickerProps } from '../maps/LeafletLocationPicker';

// Lazy-load Leaflet bundles ONLY when a map screen/form is actually rendered
const LazyLeafletPlacesMap = React.lazy(() => import('../maps/LeafletPlacesMap'));
const LazyLeafletLocationPreview = React.lazy(() =>
  import('../maps/LeafletPlacesMap').then((mod) => ({ default: mod.LeafletLocationPreview }))
);
const LazyLeafletLocationPicker = React.lazy(() => import('../maps/LeafletLocationPicker'));

export { buildGoogleDirectionsUrl, GOVERNORATE_CENTERS, isValidIraqCoords };
export type { GeoCoords };
export type RegisteredMapPlace = LeafletMapPlace;

const MapLoadingFallback: React.FC<{ heightClass?: string }> = ({ heightClass = 'h-[320px]' }) => (
  <div
    className={`w-full ${heightClass} rounded-2xl border border-[#E6D8C6] bg-[#F6EDE0]/80 flex items-center justify-center gap-2 text-xs font-semibold text-[#7A675C]`}
  >
    <Loader2 className="w-4 h-4 animate-spin text-[#8E1B1B]" />
    <span>جارٍ تحميل الخريطة...</span>
  </div>
);

export interface RegisteredPlacesMapProps {
  entityType: 'cafe' | 'supplier' | 'roastery';
  title: string;
  subtitle: string;
  governorate: IraqiGovernorate | 'الكل';
  places: RegisteredMapPlace[];
  userCoords?: GeoCoords | null;
  focusedPlaceId?: string;
  onOpenPlace?: (id: string) => void;
  testId?: string;
}

/**
 * Lazy-loaded OpenStreetMap (Leaflet) map wrapper showing ONLY approved places
 * with valid Iraq coordinates. Zero API keys required.
 */
export const RegisteredPlacesMap: React.FC<RegisteredPlacesMapProps> = ({
  entityType,
  title,
  subtitle,
  governorate,
  places,
  userCoords,
  focusedPlaceId,
  onOpenPlace,
  testId = 'osm-places-map',
}) => {
  const focusedItem = focusedPlaceId
    ? places.find((p) => p.id === focusedPlaceId && isValidIraqCoords(p.lat, p.lng)) || null
    : null;

  const directDirectionsUrl =
    focusedItem && isValidIraqCoords(focusedItem.lat, focusedItem.lng)
      ? buildGoogleDirectionsUrl({ lat: focusedItem.lat as number, lng: focusedItem.lng as number })
      : null;

  if (focusedPlaceId && !focusedItem) {
    return (
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-1.5">
        <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
          <Compass className="w-4 h-4 text-[#8E1B1B]" aria-hidden="true" />
          <span>{title}</span>
        </h3>
        <p className="text-xs text-[#7A675C]">الموقع غير محدد لهذا السجل حالياً.</p>
      </div>
    );
  }

  return (
    <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-heading text-sm sm:text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
            <Compass className="w-4 h-4 text-[#8E1B1B]" aria-hidden="true" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-[#7A675C]">{subtitle}</p>
        </div>

        {directDirectionsUrl && (
          <a
            href={directDirectionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
            <span>الاتجاهات</span>
          </a>
        )}
      </div>

      <Suspense fallback={<MapLoadingFallback heightClass="h-[340px] sm:h-[400px]" />}>
        <LazyLeafletPlacesMap
          entityType={entityType}
          places={places}
          governorate={governorate}
          userCoords={userCoords}
          focusedPlaceId={focusedPlaceId}
          onOpenPlace={onOpenPlace}
          testId={testId}
        />
      </Suspense>
    </div>
  );
};

export type MapLocationPickerProps = LeafletLocationPickerProps;

export const MapLocationPicker: React.FC<MapLocationPickerProps> = (props) => (
  <Suspense fallback={<MapLoadingFallback heightClass="h-[230px]" />}>
    <LazyLeafletLocationPicker {...props} />
  </Suspense>
);

export type MapLocationPreviewProps = LeafletLocationPreviewProps;

export const MapLocationPreview: React.FC<MapLocationPreviewProps> = (props) => (
  <Suspense fallback={<MapLoadingFallback heightClass="h-[180px]" />}>
    <LazyLeafletLocationPreview {...props} />
  </Suspense>
);

export const IraqiCafesMap = RegisteredPlacesMap;
