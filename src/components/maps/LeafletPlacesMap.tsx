import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MarkerCluster, MarkerClusterGroup } from 'leaflet.markercluster';
import 'leaflet.markercluster/dist/MarkerCluster.Default.css';
import {
  buildGoogleDirectionsUrl,
  GeoCoords,
  GOVERNORATE_CENTERS,
  isValidIraqCoords,
  MAP_PROVIDER_CONFIG,
} from '../../config/mapConfig';
import { IraqiGovernorate } from '../../types';

export interface LeafletMapPlace {
  id: string;
  name: string;
  governorate: IraqiGovernorate;
  subtitle?: string;
  lat?: number;
  lng?: number;
  rating?: number;
  categoryLabel?: string;
  distanceLabel?: string | null;
  distanceKm?: number | null;
  badgeText?: string;
  secondaryMeta?: string;
}

export interface LeafletPlacesMapProps {
  entityType: 'cafe' | 'supplier' | 'roastery';
  places: LeafletMapPlace[];
  governorate: IraqiGovernorate | 'الكل';
  userCoords?: GeoCoords | null;
  focusedPlaceId?: string;
  onOpenPlace?: (id: string) => void;
  heightClass?: string;
  testId?: string;
}

function createBrandPinIcon(
  entityType: 'cafe' | 'supplier' | 'roastery',
  highlighted = false
): L.DivIcon {
  const fill =
    entityType === 'cafe' ? '#8E1B1B' : entityType === 'roastery' ? '#4A2511' : '#C49A3F';
  const stroke =
    entityType === 'cafe' ? '#FFFDF9' : entityType === 'roastery' ? '#C49A3F' : '#2A1A14';
  const inner =
    entityType === 'cafe' ? '#FFFDF9' : entityType === 'roastery' ? '#FDF6E7' : '#2A1A14';
  const size = highlighted ? 38 : 32;
  const html = `
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 36 36" aria-hidden="true" style="filter: drop-shadow(0 2px 4px rgba(42,26,20,0.35));">
      <path d="M18 3C11.37 3 6 8.37 6 15c0 8.65 10.65 17.4 11.1 17.77a1.4 1.4 0 0 0 1.8 0C19.35 32.4 30 23.65 30 15c0-6.63-5.37-12-12-12z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
      <circle cx="18" cy="14.5" r="4.5" fill="${inner}"/>
    </svg>
  `;
  return L.divIcon({
    html,
    className: 'iqc-leaflet-pin',
    iconSize: [size, size],
    iconAnchor: [size / 2, size - 2],
    popupAnchor: [0, -size + 6],
  });
}

function createUserDotIcon(): L.DivIcon {
  const html = `
    <div style="position:relative;width:18px;height:18px;display:flex;align-items:center;justify-content:center;">
      <span style="position:absolute;inset:-5px;border-radius:9999px;background:rgba(37,99,235,0.25);"></span>
      <span style="width:14px;height:14px;border-radius:9999px;background:#2563EB;border:2.5px solid #FFFFFF;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></span>
    </div>
  `;
  return L.divIcon({
    html,
    className: 'iqc-user-dot',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function createProposedPinIcon(): L.DivIcon {
  const html = `
    <svg xmlns="http://www.w3.org/2000/svg" width="34" height="34" viewBox="0 0 36 36" aria-hidden="true" style="filter: drop-shadow(0 2px 4px rgba(30,107,58,0.4));">
      <path d="M18 3C11.37 3 6 8.37 6 15c0 8.65 10.65 17.4 11.1 17.77a1.4 1.4 0 0 0 1.8 0C19.35 32.4 30 23.65 30 15c0-6.63-5.37-12-12-12z" fill="#1E6B3A" stroke="#FFFDF9" stroke-width="2.2"/>
      <circle cx="18" cy="14.5" r="4.5" fill="#FFFDF9"/>
    </svg>
  `;
  return L.divIcon({
    html,
    className: 'iqc-proposed-pin',
    iconSize: [34, 34],
    iconAnchor: [17, 32],
  });
}

function createClusterIcon(entityType: 'cafe' | 'supplier' | 'roastery', count: number): L.DivIcon {
  const bg =
    entityType === 'cafe' ? '#8E1B1B' : entityType === 'roastery' ? '#4A2511' : '#C49A3F';
  const fg =
    entityType === 'cafe' ? '#FFFDF9' : entityType === 'roastery' ? '#FDF6E7' : '#2A1A14';
  const border =
    entityType === 'cafe' ? '#E8CFA0' : entityType === 'roastery' ? '#C49A3F' : '#2A1A14';
  const size = count >= 20 ? 44 : 38;
  return L.divIcon({
    html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${bg};color:${fg};border:2.5px solid ${border};display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;font-family:Tajawal,sans-serif;box-shadow:0 3px 8px rgba(42,26,20,0.3);">${count}</div>`,
    className: 'iqc-cluster-icon',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function buildPopupElement(
  place: LeafletMapPlace,
  entityType: 'cafe' | 'supplier' | 'roastery',
  coords: GeoCoords,
  onOpenPlace?: (id: string) => void
): HTMLElement {
  const root = document.createElement('div');
  root.dir = 'rtl';
  root.style.fontFamily = 'Tajawal, system-ui, sans-serif';
  root.style.minWidth = '200px';
  root.style.maxWidth = '250px';
  root.style.color = '#2A1A14';
  root.style.textAlign = 'right';

  const title = document.createElement('div');
  title.textContent = place.name;
  title.style.fontWeight = '700';
  title.style.fontSize = '14px';
  title.style.marginBottom = '4px';
  root.appendChild(title);

  const meta = document.createElement('div');
  meta.style.fontSize = '12px';
  meta.style.color = '#7A675C';
  meta.style.marginBottom = '6px';
  const parts: string[] = [place.governorate];
  if (place.distanceLabel) {
    parts.push(`يبعد ${place.distanceLabel}`);
  }
  meta.textContent = parts.join(' · ');
  root.appendChild(meta);

  const highlight = document.createElement('div');
  highlight.style.fontSize = '12px';
  highlight.style.fontWeight = '700';
  highlight.style.marginBottom = '8px';
  if (entityType === 'cafe') {
    highlight.style.color = '#8E1B1B';
    if (typeof place.rating === 'number' && place.rating > 0) {
      highlight.textContent = `★ التقييم: ${place.rating.toFixed(1)} / 5${
        place.categoryLabel ? ` · ${place.categoryLabel}` : ''
      }`;
      root.appendChild(highlight);
    } else if (place.categoryLabel) {
      highlight.textContent = place.categoryLabel;
      root.appendChild(highlight);
    }
  } else if (entityType === 'roastery') {
    highlight.style.color = '#4A2511';
    if (place.categoryLabel) {
      highlight.textContent = place.categoryLabel;
      root.appendChild(highlight);
    }
  } else {
    highlight.style.color = '#6F4F0F';
    if (place.categoryLabel) {
      highlight.textContent = `الفئة: ${place.categoryLabel}`;
      root.appendChild(highlight);
    }
  }

  const actions = document.createElement('div');
  actions.style.display = 'flex';
  actions.style.gap = '6px';
  actions.style.flexWrap = 'wrap';

  if (onOpenPlace) {
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.textContent = 'فتح الصفحة';
    openBtn.style.flex = '1';
    openBtn.style.padding = '7px 10px';
    openBtn.style.borderRadius = '8px';
    openBtn.style.border = '1px solid #C49A3F';
    openBtn.style.background = '#F6EDE0';
    openBtn.style.color = '#2A1A14';
    openBtn.style.fontSize = '12px';
    openBtn.style.fontWeight = '700';
    openBtn.style.cursor = 'pointer';
    openBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      onOpenPlace(place.id);
    });
    actions.appendChild(openBtn);
  }

  const dirLink = document.createElement('a');
  dirLink.href = buildGoogleDirectionsUrl(coords);
  dirLink.target = '_blank';
  dirLink.rel = 'noopener noreferrer';
  dirLink.textContent = 'الاتجاهات';
  dirLink.style.flex = '1';
  dirLink.style.textAlign = 'center';
  dirLink.style.textDecoration = 'none';
  dirLink.style.padding = '7px 10px';
  dirLink.style.borderRadius = '8px';
  dirLink.style.background = '#8E1B1B';
  dirLink.style.color = '#FFFFFF';
  dirLink.style.fontSize = '12px';
  dirLink.style.fontWeight = '700';
  actions.appendChild(dirLink);

  root.appendChild(actions);
  return root;
}

const LeafletPlacesMap: React.FC<LeafletPlacesMapProps> = ({
  entityType,
  places,
  governorate,
  userCoords,
  focusedPlaceId,
  onOpenPlace,
  heightClass = 'h-[340px] sm:h-[400px]',
  testId = 'osm-places-map',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const clusterRef = useRef<MarkerClusterGroup | null>(null);
  const userLayerRef = useRef<L.LayerGroup | null>(null);
  const onOpenRef = useRef(onOpenPlace);
  onOpenRef.current = onOpenPlace;

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const map = L.map(el, {
      center: [MAP_PROVIDER_CONFIG.defaultCenter.lat, MAP_PROVIDER_CONFIG.defaultCenter.lng],
      zoom: MAP_PROVIDER_CONFIG.defaultZoom,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer(MAP_PROVIDER_CONFIG.tileUrl, {
      attribution: MAP_PROVIDER_CONFIG.attribution,
      maxZoom: MAP_PROVIDER_CONFIG.maxZoom,
    }).addTo(map);

    const cluster = new MarkerClusterGroup({
      showCoverageOnHover: false,
      maxClusterRadius: 48,
      iconCreateFunction: (c: MarkerCluster) => createClusterIcon(entityType, c.getChildCount()),
    });
    map.addLayer(cluster as unknown as L.Layer);

    const userLayer = L.layerGroup().addTo(map);

    mapRef.current = map;
    clusterRef.current = cluster;
    userLayerRef.current = userLayer;

    // Ensure tiles size correctly after initial flex/grid layout paint
    const t = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      clusterRef.current = null;
      userLayerRef.current = null;
    };
  }, [entityType]);

  // Sync markers, user dot, and smart camera framing
  useEffect(() => {
    const map = mapRef.current;
    const cluster = clusterRef.current;
    const userLayer = userLayerRef.current;
    if (!map || !cluster || !userLayer) return;

    cluster.clearLayers();
    userLayer.clearLayers();

    const validPlaces = places.filter((p) => isValidIraqCoords(p.lat, p.lng));

    const markersById = new Map<string, L.Marker>();
    validPlaces.forEach((place) => {
      const coords = { lat: place.lat as number, lng: place.lng as number };
      const marker = L.marker([coords.lat, coords.lng], {
        icon: createBrandPinIcon(entityType, place.id === focusedPlaceId),
        title: place.name,
      });

      const popupEl = buildPopupElement(
        place,
        entityType,
        coords,
        focusedPlaceId ? undefined : (id) => onOpenRef.current?.(id)
      );
      marker.bindPopup(popupEl, { maxWidth: 260 });
      cluster.addLayer(marker);
      markersById.set(place.id, marker);
    });

    if (userCoords && Number.isFinite(userCoords.lat) && Number.isFinite(userCoords.lng)) {
      const userMarker = L.marker([userCoords.lat, userCoords.lng], {
        icon: createUserDotIcon(),
        title: 'موقعك الحالي',
        zIndexOffset: 1000,
      });
      userMarker.bindTooltip('موقعك الحالي', { direction: 'top', offset: [0, -10] });
      userLayer.addLayer(userMarker);
    }

    // Camera framing rules
    if (focusedPlaceId) {
      const target = validPlaces.find((p) => p.id === focusedPlaceId);
      if (target) {
        map.setView([target.lat as number, target.lng as number], 15, { animate: false });
        const marker = markersById.get(focusedPlaceId);
        if (marker) {
          marker.openPopup();
        }
        return;
      }
    }

    if (userCoords && validPlaces.length > 0) {
      // Fit map to user location + nearest 5 results
      const top5 = validPlaces.slice(0, 5);
      const pts: [number, number][] = [
        [userCoords.lat, userCoords.lng],
        ...top5.map((p) => [p.lat as number, p.lng as number] as [number, number]),
      ];
      map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 14 });
      return;
    }

    if (userCoords) {
      map.setView([userCoords.lat, userCoords.lng], 12);
      return;
    }

    if (governorate !== 'الكل') {
      if (validPlaces.length === 1) {
        map.setView([validPlaces[0].lat as number, validPlaces[0].lng as number], 13);
      } else if (validPlaces.length > 1) {
        const bounds = L.latLngBounds(
          validPlaces.map((p) => [p.lat as number, p.lng as number] as [number, number])
        );
        map.fitBounds(bounds, { padding: [32, 32], maxZoom: 13 });
      } else {
        const center = GOVERNORATE_CENTERS[governorate] || MAP_PROVIDER_CONFIG.defaultCenter;
        map.setView([center.lat, center.lng], 11);
      }
      return;
    }

    map.setView(
      [MAP_PROVIDER_CONFIG.defaultCenter.lat, MAP_PROVIDER_CONFIG.defaultCenter.lng],
      MAP_PROVIDER_CONFIG.defaultZoom
    );
  }, [places, entityType, governorate, userCoords?.lat, userCoords?.lng, focusedPlaceId]);

  const mappedCount = places.filter((p) => isValidIraqCoords(p.lat, p.lng)).length;

  return (
    <div
      data-testid={testId}
      className={`w-full ${heightClass} rounded-2xl overflow-hidden border border-[#E6D8C6] bg-[#F6EDE0] relative z-0`}
    >
      <div ref={containerRef} className="w-full h-full z-0" />
      <div className="absolute top-2.5 right-2.5 z-[400] px-2.5 py-1 rounded-lg bg-[#FFFDF9]/95 border border-[#E6D8C6] text-[11px] font-bold text-[#2A1A14] shadow-xs pointer-events-none tabular-nums">
        {entityType === 'cafe'
          ? `${mappedCount} كافيه على الخريطة`
          : entityType === 'roastery'
          ? `${mappedCount} محمصة على الخريطة`
          : `${mappedCount} مجهّز على الخريطة`}
      </div>
    </div>
  );
};

/* ================= READ-ONLY MINI PREVIEW MAP FOR ADMIN APPROVALS ================= */
export interface LeafletLocationPreviewProps {
  lat?: number;
  lng?: number;
  proposedLat?: number;
  proposedLng?: number;
  entityType?: 'cafe' | 'supplier' | 'roastery';
  label?: string;
}

export const LeafletLocationPreview: React.FC<LeafletLocationPreviewProps> = ({
  lat,
  lng,
  proposedLat,
  proposedLng,
  entityType = 'cafe',
  label,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const hasCurrent = isValidIraqCoords(lat, lng);
  const hasProposed = isValidIraqCoords(proposedLat, proposedLng);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || (!hasCurrent && !hasProposed)) return;

    const focusLat = hasProposed ? (proposedLat as number) : (lat as number);
    const focusLng = hasProposed ? (proposedLng as number) : (lng as number);

    const map = L.map(el, {
      center: [focusLat, focusLng],
      zoom: 14,
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    });

    L.tileLayer(MAP_PROVIDER_CONFIG.tileUrl, {
      attribution: MAP_PROVIDER_CONFIG.attribution,
      maxZoom: MAP_PROVIDER_CONFIG.maxZoom,
    }).addTo(map);

    const pts: [number, number][] = [];

    if (hasCurrent) {
      const pt: [number, number] = [lat as number, lng as number];
      pts.push(pt);
      L.marker(pt, {
        icon: createBrandPinIcon(entityType, false),
        title: hasProposed ? 'الموقع الحالي' : label || 'الموقع المسجل',
      })
        .bindTooltip(hasProposed ? 'الموقع الحالي' : label || 'الموقع المسجل', { direction: 'top' })
        .addTo(map);
    }

    if (hasProposed) {
      const pt: [number, number] = [proposedLat as number, proposedLng as number];
      pts.push(pt);
      L.marker(pt, {
        icon: createProposedPinIcon(),
        title: 'الموقع المقترح الجديد',
      })
        .bindTooltip('الموقع المقترح الجديد', { permanent: true, direction: 'top', offset: [0, -28] })
        .addTo(map);
    }

    if (pts.length > 1) {
      map.fitBounds(L.latLngBounds(pts), { padding: [36, 36], maxZoom: 15 });
    }

    const t = window.setTimeout(() => map.invalidateSize(), 120);
    mapRef.current = map;

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
    };
  }, [lat, lng, proposedLat, proposedLng, hasCurrent, hasProposed, entityType, label]);

  if (!hasCurrent && !hasProposed) {
    return (
      <div className="p-2.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] text-xs text-[#7A675C]">
        الموقع غير محدد
      </div>
    );
  }

  return (
    <div className="w-full h-[180px] rounded-xl overflow-hidden border border-[#E6D8C6] bg-[#F6EDE0] relative z-0">
      <div ref={containerRef} className="w-full h-full z-0" />
    </div>
  );
};

export default LeafletPlacesMap;
