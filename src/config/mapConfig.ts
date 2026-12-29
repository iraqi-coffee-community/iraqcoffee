import { IraqiGovernorate } from '../types';
import { haversineDistanceKm } from '../lib/coffeeLogic';

/**
 * Single centralized map provider configuration.
 * Change `tileUrl`, `attribution`, or `maxZoom` here to switch map tile providers in the future.
 */
export const MAP_PROVIDER_CONFIG = {
  providerId: 'openstreetmap',
  tileUrl: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
  attribution: '© OpenStreetMap contributors',
  maxZoom: 19,
  defaultCenter: { lat: 33.2, lng: 43.7 },
  defaultZoom: 6,
  iraqBounds: {
    minLat: 29.0,
    maxLat: 37.5,
    minLng: 38.7,
    maxLng: 48.7,
  },
} as const;

export const PROXIMITY_RADIUS_OPTIONS: { value: number | 'all'; label: string }[] = [
  { value: 5, label: '5 كم' },
  { value: 10, label: '10 كم' },
  { value: 25, label: '25 كم' },
  { value: 'all', label: 'كل العراق' },
];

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

export interface GeoCoords {
  lat: number;
  lng: number;
}

/**
 * Validates that lat/lng are finite numbers within Iraq's approximate bounding box:
 * lat in [29, 37.5], lng in [38.7, 48.7].
 */
export function isValidIraqCoords(lat?: number | null, lng?: number | null): boolean {
  if (typeof lat !== 'number' || typeof lng !== 'number') return false;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  const { minLat, maxLat, minLng, maxLng } = MAP_PROVIDER_CONFIG.iraqBounds;
  return lat >= minLat && lat <= maxLat && lng >= minLng && lng <= maxLng;
}

/**
 * Parses pasted coordinate strings such as "30.5085, 47.7804" (including Arabic digits
 * or Google Maps links containing @lat,lng / q=lat,lng) and validates Iraq bounds.
 */
export function parseCoordinatesInput(
  raw: string
): { valid: true; coords: GeoCoords } | { valid: false; error: string } {
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/،/g, ',');

  if (!normalized) {
    return { valid: false, error: 'أدخل الإحداثيات بصيغة مثل: 30.5085, 47.7804' };
  }

  // Try matching standard "lat, lng" or Google Maps URL patterns (@lat,lng or q=lat,lng or destination=lat,lng)
  const match = normalized.match(/(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,2}(?:\.\d+)?)/);
  if (!match) {
    return {
      valid: false,
      error: 'صيغة الإحداثيات غير مفهومة. مثال صحيح: 30.5085, 47.7804',
    };
  }

  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return { valid: false, error: 'يرجى إدخال أرقام إحداثيات صالحة.' };
  }

  if (!isValidIraqCoords(lat, lng)) {
    return {
      valid: false,
      error: 'الإحداثيات يجب أن تكون داخل حدود العراق (خط العرض 29–37.5 وخط الطول 38.7–48.7).',
    };
  }

  return {
    valid: true,
    coords: {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
    },
  };
}

/**
 * Formats distance in Arabic: "850 م" for distances under 1 km, or "2.4 كم" for >= 1 km.
 */
export function formatDistanceArabic(distanceKm: number): string {
  const safe = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
  if (safe < 1) {
    const meters = Math.max(10, Math.round((safe * 1000) / 10) * 10);
    if (meters >= 1000) return '1.0 كم';
    return `${meters} م`;
  }
  return `${safe.toFixed(1)} كم`;
}

/**
 * Exact Google Maps turn-by-turn directions URL.
 */
export function buildGoogleDirectionsUrl(coords: GeoCoords): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${coords.lat},${coords.lng}`;
}

/**
 * Computes exact great-circle distance in km with high precision (suitable for meter display).
 */
export function exactHaversineKm(a: GeoCoords, b: GeoCoords): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

export interface ProximityItem<T> {
  item: T;
  hasValidLocation: boolean;
  distanceKm: number | null;
  distanceLabel: string | null;
}

export interface ProximityResult<T> {
  items: ProximityItem<T>[];
  nearestFallback: ProximityItem<T> | null;
  radiusApplied: boolean;
}

/**
 * Calculates browser-side Haversine distances, sorts nearest-first when `userCoords` is provided,
 * applies optional radius filter (5/10/25 km or 'all'), and returns `nearestFallback` if the radius
 * yields zero matches.
 */
export function filterAndSortByProximity<T extends { lat?: number; lng?: number }>(
  list: T[],
  userCoords: GeoCoords | null,
  radiusKm: number | 'all'
): ProximityResult<T> {
  const enriched: ProximityItem<T>[] = list.map((item) => {
    const valid = isValidIraqCoords(item.lat, item.lng);
    if (!userCoords || !valid) {
      return {
        item,
        hasValidLocation: valid,
        distanceKm: null,
        distanceLabel: null,
      };
    }
    const km = exactHaversineKm(userCoords, { lat: item.lat as number, lng: item.lng as number });
    return {
      item,
      hasValidLocation: true,
      distanceKm: km,
      distanceLabel: formatDistanceArabic(km),
    };
  });

  if (!userCoords) {
    return {
      items: enriched,
      nearestFallback: null,
      radiusApplied: false,
    };
  }

  const sorted = [...enriched].sort((a, b) => {
    if (a.distanceKm === null && b.distanceKm === null) return 0;
    if (a.distanceKm === null) return 1;
    if (b.distanceKm === null) return -1;
    return a.distanceKm - b.distanceKm;
  });

  if (radiusKm === 'all') {
    return {
      items: sorted,
      nearestFallback: null,
      radiusApplied: false,
    };
  }

  const withinRadius = sorted.filter(
    (entry) => entry.distanceKm !== null && entry.distanceKm <= radiusKm
  );
  const nearestFallback =
    withinRadius.length === 0
      ? sorted.find((entry) => entry.distanceKm !== null) || null
      : null;

  // Keep haversineDistanceKm imported reference aligned for consistency
  void haversineDistanceKm;

  return {
    items: withinRadius,
    nearestFallback,
    radiusApplied: true,
  };
}
