import React, { useEffect, useMemo, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useMap,
} from '@vis.gl/react-google-maps';
import { Compass, ExternalLink, Loader2, LocateFixed, MapPin, Navigation, Sparkles, Star } from 'lucide-react';
import { IraqiGovernorate } from '../../types';
import { haversineDistanceKm } from '../../lib/coffeeLogic';
import { useApp } from '../../context/AppContext';

// Geographic city centers for camera framing across Iraq's 19 governorates
export const GOVERNORATE_CENTERS: Record<IraqiGovernorate, { lat: number; lng: number }> = {
  بغداد: { lat: 33.3152, lng: 44.3661 },
  البصرة: { lat: 30.5085, lng: 47.7804 },
  نينوى: { lat: 36.3489, lng: 43.1577 },
  أربيل: { lat: 36.1911, lng: 44.0092 },
  السليمانية: { lat: 35.5613, lng: 45.4309 },
  دهوك: { lat: 36.8669, lng: 42.9503 },
  كركوك: { lat: 35.4681, lng: 44.3922 },
  النجف: { lat: 32.0003, lng: 44.3358 },
  كربلاء: { lat: 32.616, lng: 44.0249 },
  بابل: { lat: 32.4637, lng: 44.4196 },
  الأنبار: { lat: 33.4258, lng: 43.2992 },
  ديالى: { lat: 33.7481, lng: 44.6056 },
  'ذي قار': { lat: 31.0579, lng: 46.2573 },
  ميسان: { lat: 31.8359, lng: 47.1448 },
  المثنى: { lat: 31.3319, lng: 45.2944 },
  القادسية: { lat: 31.9879, lng: 44.9255 },
  واسط: { lat: 32.5128, lng: 45.8182 },
  'صلاح الدين': { lat: 34.6158, lng: 43.6786 },
  حلبجة: { lat: 35.1778, lng: 45.9861 },
};

const IRAQ_DEFAULT_CENTER = { lat: 33.3152, lng: 44.3661 };

export interface RegisteredMapPlace {
  id: string;
  name: string;
  subtitle: string;
  governorate: IraqiGovernorate;
  lat?: number;
  lng?: number;
  rating?: number;
  badgeText?: string;
  secondaryMeta?: string;
}

export function getRegisteredCoords(place: {
  governorate: IraqiGovernorate;
  lat?: number;
  lng?: number;
}): { lat: number; lng: number } {
  if (typeof place.lat === 'number' && typeof place.lng === 'number' && !Number.isNaN(place.lat) && !Number.isNaN(place.lng)) {
    return { lat: place.lat, lng: place.lng };
  }
  return GOVERNORATE_CENTERS[place.governorate] || IRAQ_DEFAULT_CENTER;
}

export function buildGoogleDirectionsUrl(coords: { lat: number; lng: number }, fallbackLabel?: string): string {
  const params = new URLSearchParams({ api: '1' });
  params.set('destination', `${coords.lat.toFixed(6)},${coords.lng.toFixed(6)}`);
  if (fallbackLabel && !coords.lat) {
    params.set('destination', fallbackLabel);
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

interface MapCameraControllerProps {
  center: { lat: number; lng: number };
  zoom: number;
}

const MapCameraController: React.FC<MapCameraControllerProps> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.panTo(center);
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom]);
  return null;
};

export interface RegisteredPlacesMapProps {
  entityType: 'cafe' | 'supplier';
  title: string;
  subtitle: string;
  governorate: IraqiGovernorate | 'الكل';
  places: RegisteredMapPlace[];
  focusedPlaceId?: string;
  onOpenPlace?: (id: string) => void;
  testId?: string;
}

/**
 * Interactive Google Map displaying ONLY registered, approved places from our app
 * (Cafes or Suppliers), with in-app InfoWindow preview, nearest-to-user distance sorting,
 * and direct Google Maps turn-by-turn directions.
 */
export const RegisteredPlacesMap: React.FC<RegisteredPlacesMapProps> = ({
  entityType,
  title,
  subtitle,
  governorate,
  places,
  focusedPlaceId,
  onOpenPlace,
  testId = 'google-cafes-map',
}) => {
  const { lang, t } = useApp();
  const mapsLang = lang === 'en' ? 'en' : 'ar';
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';

  const normalizedPlaces = useMemo(
    () =>
      places.map((p) => ({
        ...p,
        coords: getRegisteredCoords(p),
      })),
    [places]
  );

  const focusedItem = useMemo(
    () => (focusedPlaceId ? normalizedPlaces.find((p) => p.id === focusedPlaceId) || null : null),
    [normalizedPlaces, focusedPlaceId]
  );

  const initialCenter = focusedItem
    ? focusedItem.coords
    : governorate !== 'الكل'
    ? GOVERNORATE_CENTERS[governorate]
    : IRAQ_DEFAULT_CENTER;

  const [center, setCenter] = useState<{ lat: number; lng: number }>(initialCenter);
  const [zoom, setZoom] = useState<number>(focusedItem ? 15 : governorate !== 'الكل' ? 12 : 6);
  const [selectedId, setSelectedId] = useState<string | null>(focusedPlaceId || null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    if (focusedItem) {
      setCenter(focusedItem.coords);
      setZoom(15);
      setSelectedId(focusedItem.id);
      return;
    }
    if (governorate !== 'الكل') {
      const govPlaces = normalizedPlaces.filter((p) => p.governorate === governorate);
      if (govPlaces.length > 0) {
        setCenter(govPlaces[0].coords);
        setZoom(12);
      } else {
        setCenter(GOVERNORATE_CENTERS[governorate]);
        setZoom(11);
      }
      setSelectedId(null);
    } else {
      setCenter(IRAQ_DEFAULT_CENTER);
      setZoom(6);
      setSelectedId(null);
    }
  }, [governorate, focusedItem?.id]);

  const sortedPlaces = useMemo(() => {
    if (!userCoords) return normalizedPlaces.map((p) => ({ ...p, distanceKm: null as number | null }));
    return normalizedPlaces
      .map((p) => ({
        ...p,
        distanceKm: haversineDistanceKm(userCoords, p.coords),
      }))
      .sort((a, b) => (a.distanceKm ?? 99999) - (b.distanceKm ?? 99999));
  }, [normalizedPlaces, userCoords]);

  const activePlace = sortedPlaces.find((p) => p.id === selectedId) || null;

  const handleLocateMe = () => {
    if (!navigator.geolocation) {
      setGeoError(t.map.geoUnsupported);
      return;
    }
    setLocating(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const next = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setUserCoords(next);
        setCenter(next);
        setZoom(12);
        setLocating(false);
      },
      () => {
        setLocating(false);
        setGeoError(t.map.geoDenied);
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const directNavPlace = focusedItem || activePlace;
  const directGoogleMapsUrl = directNavPlace
    ? buildGoogleDirectionsUrl(directNavPlace.coords, `${directNavPlace.name}, ${directNavPlace.governorate}`)
    : null;

  const pinPrimaryBg = entityType === 'supplier' ? '#2A1A14' : '#8E1B1B';
  const pinBorder = entityType === 'supplier' ? '#C49A3F' : '#6F1414';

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

        <div className="flex flex-wrap items-center gap-2">
          {!focusedItem && (
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={locating}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-xs font-semibold hover:bg-[#efe1cc] transition-colors inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              {locating ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#8E1B1B]" />
              ) : (
                <LocateFixed className="w-4 h-4 text-[#8E1B1B]" />
              )}
              <span>{entityType === 'cafe' ? t.map.nearestCafe : t.map.nearestSupplier}</span>
            </button>
          )}

          {directGoogleMapsUrl && (
            <a
              href={directGoogleMapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] transition-colors inline-flex items-center gap-1.5 shrink-0"
            >
              <Navigation className="w-4 h-4" aria-hidden="true" />
              <span>{t.map.directionsGoogle}</span>
            </a>
          )}
        </div>
      </div>

      {/* Explicit-Height Registered Map Container */}
      {apiKey ? (
        <div
          data-testid={testId}
          className="w-full h-[300px] sm:h-[360px] rounded-2xl overflow-hidden border border-[#E6D8C6] bg-[#F6EDE0] relative"
        >
          <APIProvider apiKey={apiKey} language={mapsLang} region="IQ" libraries={['marker']}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={center}
              defaultZoom={zoom}
              gestureHandling="greedy"
              mapTypeControl={false}
              streetViewControl={false}
              className="w-full h-full"
            >
              <MapCameraController center={center} zoom={zoom} />

              {userCoords && (
                <AdvancedMarker position={userCoords} title="موقعك الحالي">
                  <div className="w-4 h-4 rounded-full bg-blue-600 border-2 border-white shadow-md" />
                </AdvancedMarker>
              )}

              {sortedPlaces.map((place) => {
                const isSelected = place.id === selectedId;
                return (
                  <AdvancedMarker
                    key={place.id}
                    position={place.coords}
                    title={place.name}
                    onClick={() => {
                      setSelectedId(place.id);
                      setCenter(place.coords);
                      setZoom(14);
                    }}
                  >
                    <Pin
                      background={isSelected ? '#C49A3F' : pinPrimaryBg}
                      borderColor={pinBorder}
                      glyphColor={isSelected ? '#2A1A14' : '#FFFDF9'}
                      scale={isSelected ? 1.25 : 1}
                    />
                  </AdvancedMarker>
                );
              })}

              {activePlace && (
                <InfoWindow
                  position={activePlace.coords}
                  onCloseClick={() => setSelectedId(null)}
                  maxWidth={270}
                >
                  <div dir={lang === 'en' ? 'ltr' : 'rtl'} className="p-1 text-start space-y-1.5 font-sans">
                    <div className="font-bold text-sm text-[#2A1A14]">{activePlace.name}</div>
                    <div className="text-xs text-[#7A675C] leading-snug">{activePlace.subtitle}</div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      {typeof activePlace.rating === 'number' && activePlace.rating > 0 && (
                        <span className="font-semibold text-[#8E1B1B] inline-flex items-center gap-1 tabular-nums">
                          <Star className="w-3.5 h-3.5 fill-[#C49A3F] text-[#C49A3F]" />
                          {activePlace.rating.toFixed(1)}
                        </span>
                      )}
                      {activePlace.badgeText && (
                        <span className="px-2 py-0.5 rounded-md bg-[#C49A3F]/20 text-[#6F4F0F] font-semibold inline-flex items-center gap-1">
                          <Sparkles className="w-3 h-3" />
                          {activePlace.badgeText}
                        </span>
                      )}
                    </div>
                    {activePlace.secondaryMeta && (
                      <div className="text-[11px] text-[#7A675C]">{activePlace.secondaryMeta}</div>
                    )}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      {onOpenPlace && !focusedPlaceId && (
                        <button
                          type="button"
                          onClick={() => onOpenPlace(activePlace.id)}
                          className="px-2.5 py-1.5 rounded-lg bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold hover:bg-[#efe1cc]"
                        >
                          {t.map.openPage}
                        </button>
                      )}
                      <a
                        href={buildGoogleDirectionsUrl(activePlace.coords, activePlace.name)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414]"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>{t.map.directionsShort}</span>
                      </a>
                    </div>
                  </div>
                </InfoWindow>
              )}
            </GoogleMap>
          </APIProvider>

          {/* Registered Count Badge */}
          <div className="absolute bottom-3 start-3 px-2.5 py-1 rounded-xl bg-[#FFFDF9]/95 border border-[#E6D8C6] text-[11px] font-bold text-[#2A1A14] shadow-xs pointer-events-none tabular-nums">
            {entityType === 'cafe'
              ? `${sortedPlaces.length} ${t.map.registeredCafesCount}`
              : `${sortedPlaces.length} ${t.map.registeredSuppliersCount}`}
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] text-xs text-[#7A675C]">
          {t.map.missingKey}
        </div>
      )}

      {geoError && (
        <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
          {geoError}
        </p>
      )}

      {/* Nearest Registered Places Quick Strip when user locates themselves */}
      {!focusedItem && userCoords && sortedPlaces.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="text-xs font-bold text-[#2A1A14]">
            {entityType === 'cafe' ? t.map.nearestCafesHeading : t.map.nearestSuppliersHeading}
          </div>
          <div className="space-y-1.5 max-h-48 overflow-y-auto pe-1">
            {sortedPlaces.slice(0, 5).map((p) => (
              <div
                key={p.id}
                className="p-2.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedId(p.id);
                    setCenter(p.coords);
                    setZoom(15);
                  }}
                  className="flex-1 min-w-0 text-start"
                >
                  <div className="text-xs font-bold text-[#2A1A14] truncate flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#8E1B1B] shrink-0" />
                    <span className="truncate">{p.name}</span>
                  </div>
                  <div className="text-[11px] text-[#7A675C] tabular-nums">
                    {p.subtitle} · {t.map.distanceAway} {p.distanceKm} km
                  </div>
                </button>
                <a
                  href={buildGoogleDirectionsUrl(p.coords, p.name)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>{t.map.directionsShort}</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

/* ================= INTERACTIVE LOCATION PIN PICKER FOR REGISTRATION FORMS ================= */
export interface MapLocationPickerProps {
  governorate: IraqiGovernorate;
  value: { lat: number; lng: number };
  onChange: (coords: { lat: number; lng: number }) => void;
  label?: string;
}

export const MapLocationPicker: React.FC<MapLocationPickerProps> = ({
  governorate,
  value,
  onChange,
  label = 'حدد الموقع الدقيق على خريطة Google (اضغط على الخريطة لوضع الدبوس)',
}) => {
  const { lang, t } = useApp();
  const mapsLang = lang === 'en' ? 'en' : 'ar';
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined) || '';
  const [locating, setLocating] = useState(false);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onChange({
          lat: Number(pos.coords.latitude.toFixed(5)),
          lng: Number(pos.coords.longitude.toFixed(5)),
        });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#2A1A14] flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-[#8E1B1B]" />
          {label}
        </span>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="min-h-[36px] px-2.5 rounded-lg bg-[#F6EDE0] border border-[#C49A3F] text-[11px] font-semibold text-[#2A1A14] inline-flex items-center gap-1"
        >
          {locating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <LocateFixed className="w-3.5 h-3.5 text-[#8E1B1B]" />}
          <span>{t.map.myLocation}</span>
        </button>
      </div>

      {apiKey ? (
        <div
          data-testid="map-location-picker"
          className="w-full h-[220px] rounded-xl overflow-hidden border border-[#E6D8C6] bg-[#F6EDE0]"
        >
          <APIProvider apiKey={apiKey} language={mapsLang} region="IQ" libraries={['marker']}>
            <GoogleMap
              mapId="DEMO_MAP_ID"
              internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
              defaultCenter={value || GOVERNORATE_CENTERS[governorate]}
              defaultZoom={12}
              gestureHandling="greedy"
              mapTypeControl={false}
              streetViewControl={false}
              className="w-full h-full"
              onClick={(ev) => {
                const ll = ev.detail.latLng;
                if (ll) {
                  onChange({
                    lat: Number(ll.lat.toFixed(5)),
                    lng: Number(ll.lng.toFixed(5)),
                  });
                }
              }}
            >
              <MapCameraController center={value} zoom={13} />
              <AdvancedMarker position={value} title={t.map.selectedCoords}>
                <Pin background="#8E1B1B" borderColor="#C49A3F" glyphColor="#FFFDF9" scale={1.15} />
              </AdvancedMarker>
            </GoogleMap>
          </APIProvider>
        </div>
      ) : null}

      <div className="flex items-center justify-between text-[11px] text-[#7A675C] bg-[#F6EDE0]/60 rounded-lg px-3 py-1.5 tabular-nums">
        <span>{t.map.selectedCoords} ({governorate}):</span>
        <span dir="ltr" className="font-mono font-semibold text-[#2A1A14]">
          {value.lat.toFixed(4)}, {value.lng.toFixed(4)}
        </span>
      </div>
    </div>
  );
};

// Backwards-compatible named export alias if referenced elsewhere
export const IraqiCafesMap = RegisteredPlacesMap;
