import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { CheckCircle2, Loader2, LocateFixed, MapPin } from 'lucide-react';
import {
  GeoCoords,
  GOVERNORATE_CENTERS,
  isValidIraqCoords,
  MAP_PROVIDER_CONFIG,
  parseCoordinatesInput,
} from '../../config/mapConfig';
import { IraqiGovernorate } from '../../types';

export interface LeafletLocationPickerProps {
  governorate: IraqiGovernorate;
  value: GeoCoords | null;
  onChange: (coords: GeoCoords) => void;
  entityType?: 'cafe' | 'supplier' | 'roastery';
  label?: string;
}

function createDraggablePinIcon(entityType: 'cafe' | 'supplier' | 'roastery'): L.DivIcon {
  const fill = entityType === 'cafe' ? '#8E1B1B' : entityType === 'roastery' ? '#4A2B1D' : '#C49A3F';
  const stroke = entityType === 'cafe' ? '#FFFDF9' : entityType === 'roastery' ? '#C49A3F' : '#2A1A14';
  const inner = entityType === 'cafe' ? '#FFFDF9' : entityType === 'roastery' ? '#F6EDE0' : '#2A1A14';
  return L.divIcon({
    html: `
      <svg xmlns="http://www.w3.org/2000/svg" width="38" height="38" viewBox="0 0 36 36" aria-hidden="true" style="filter: drop-shadow(0 2px 5px rgba(42,26,20,0.4)); cursor: grab;">
        <path d="M18 3C11.37 3 6 8.37 6 15c0 8.65 10.65 17.4 11.1 17.77a1.4 1.4 0 0 0 1.8 0C19.35 32.4 30 23.65 30 15c0-6.63-5.37-12-12-12z" fill="${fill}" stroke="${stroke}" stroke-width="2.2"/>
        <circle cx="18" cy="14.5" r="4.8" fill="${inner}"/>
      </svg>
    `,
    className: 'iqc-picker-pin',
    iconSize: [38, 38],
    iconAnchor: [19, 36],
  });
}

const LeafletLocationPicker: React.FC<LeafletLocationPickerProps> = ({
  governorate,
  value,
  onChange,
  entityType = 'cafe',
  label = 'حدد الموقع الدقيق على الخريطة (اسحب الدبوس أو اضغط على المكان)',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const [pasteInput, setPasteInput] = useState(
    value && isValidIraqCoords(value.lat, value.lng)
      ? `${value.lat.toFixed(5)}, ${value.lng.toFixed(5)}`
      : ''
  );
  const [locating, setLocating] = useState(false);
  const [pickerError, setPickerError] = useState<string | null>(null);

  const validValue = value && isValidIraqCoords(value.lat, value.lng) ? value : null;

  const commitCoords = (lat: number, lng: number) => {
    const cleanLat = Number(lat.toFixed(6));
    const cleanLng = Number(lng.toFixed(6));
    if (!isValidIraqCoords(cleanLat, cleanLng)) {
      setPickerError('الموقع المختار خارج حدود العراق (خط العرض 29–37.5 وخط الطول 38.7–48.7).');
      return;
    }
    setPickerError(null);
    setPasteInput(`${cleanLat.toFixed(5)}, ${cleanLng.toFixed(5)}`);
    onChangeRef.current({ lat: cleanLat, lng: cleanLng });
  };

  // Mount Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const start = validValue || GOVERNORATE_CENTERS[governorate] || MAP_PROVIDER_CONFIG.defaultCenter;
    const map = L.map(el, {
      center: [start.lat, start.lng],
      zoom: validValue ? 15 : 12,
      zoomControl: true,
      attributionControl: true,
    });

    L.tileLayer(MAP_PROVIDER_CONFIG.tileUrl, {
      attribution: MAP_PROVIDER_CONFIG.attribution,
      maxZoom: MAP_PROVIDER_CONFIG.maxZoom,
    }).addTo(map);

    map.on('click', (ev: L.LeafletMouseEvent) => {
      commitCoords(ev.latlng.lat, ev.latlng.lng);
    });

    mapRef.current = map;
    const t = window.setTimeout(() => map.invalidateSize(), 120);

    return () => {
      window.clearTimeout(t);
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Re-center map when governorate changes and no pin is placed yet
  useEffect(() => {
    const map = mapRef.current;
    if (!map || validValue) return;
    const govCenter = GOVERNORATE_CENTERS[governorate] || MAP_PROVIDER_CONFIG.defaultCenter;
    map.setView([govCenter.lat, govCenter.lng], 12);
  }, [governorate, validValue]);

  // Sync draggable pin marker with current value
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (!validValue) {
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      return;
    }

    if (!markerRef.current) {
      const marker = L.marker([validValue.lat, validValue.lng], {
        draggable: true,
        icon: createDraggablePinIcon(entityType),
        title: 'اسحب الدبوس لتعديل الموقع بدقة',
      }).addTo(map);

      marker.on('dragend', () => {
        const pos = marker.getLatLng();
        commitCoords(pos.lat, pos.lng);
      });

      markerRef.current = marker;
    } else {
      markerRef.current.setLatLng([validValue.lat, validValue.lng]);
    }

    map.panTo([validValue.lat, validValue.lng]);
    setPasteInput(`${validValue.lat.toFixed(5)}, ${validValue.lng.toFixed(5)}`);
  }, [validValue?.lat, validValue?.lng, entityType]);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) {
      setPickerError('متصفحك لا يدعم تحديد الموقع تلقائياً. اضغط على الخريطة أو الصق الإحداثيات يدوياً.');
      return;
    }
    setLocating(true);
    setPickerError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        if (!isValidIraqCoords(lat, lng)) {
          setPickerError('موقعك الحالي خارج حدود العراق. يرجى سحب الدبوس داخل العراق أو لصق الإحداثيات.');
          return;
        }
        onChange({ lat, lng });
        mapRef.current?.setView([lat, lng], 16);
      },
      () => {
        setLocating(false);
        setPickerError('تعذّر الوصول لموقعك أو تم رفض الإذن. يمكنك الضغط على الخريطة أو لصق الإحداثيات.');
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleApplyPastedCoords = () => {
    const parsed = parseCoordinatesInput(pasteInput);
    if (!parsed.valid) {
      setPickerError(parsed.error);
      return;
    }
    setPickerError(null);
    onChange(parsed.coords);
    mapRef.current?.setView([parsed.coords.lat, parsed.coords.lng], 16);
  };

  return (
    <div data-testid="map-location-picker" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[#2A1A14] flex items-center gap-1">
          <MapPin className="w-3.5 h-3.5 text-[#8E1B1B]" />
          <span>{label} *</span>
        </span>
        <button
          type="button"
          onClick={handleUseMyLocation}
          disabled={locating}
          className="min-h-[38px] px-3 rounded-lg bg-[#F6EDE0] border border-[#C49A3F] text-xs font-bold text-[#2A1A14] inline-flex items-center gap-1.5 hover:bg-[#efe1cc] disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8E1B1B]" />
          ) : (
            <LocateFixed className="w-3.5 h-3.5 text-[#8E1B1B]" />
          )}
          <span>استخدم موقعي الحالي</span>
        </button>
      </div>

      {/* Paste coordinates input */}
      <div className="flex gap-2">
        <input
          type="text"
          dir="ltr"
          aria-label="لصق الإحداثيات مثل 30.5085, 47.7804"
          value={pasteInput}
          onChange={(e) => {
            const raw = e.target.value;
            setPasteInput(raw);
            const parsed = parseCoordinatesInput(raw);
            if (parsed.valid) {
              setPickerError(null);
              onChangeRef.current(parsed.coords);
              mapRef.current?.setView([parsed.coords.lat, parsed.coords.lng], 16);
            }
          }}
          onBlur={() => {
            if (!pasteInput.trim()) return;
            const parsed = parseCoordinatesInput(pasteInput);
            if (parsed.valid) {
              setPickerError(null);
              onChangeRef.current(parsed.coords);
              mapRef.current?.setView([parsed.coords.lat, parsed.coords.lng], 16);
            }
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              handleApplyPastedCoords();
            }
          }}
          placeholder="الصق إحداثيات مثل: 30.5085, 47.7804"
          className="flex-1 min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-mono text-left"
        />
        <button
          type="button"
          onClick={handleApplyPastedCoords}
          className="min-h-[42px] px-3.5 rounded-xl bg-[#2A1A14] text-white text-xs font-bold shrink-0 hover:bg-[#3e2920]"
        >
          تطبيق
        </button>
      </div>

      {/* Interactive draggable-pin Leaflet map */}
      <div className="w-full h-[230px] rounded-xl overflow-hidden border border-[#E6D8C6] bg-[#F6EDE0] relative z-0">
        <div ref={containerRef} className="w-full h-full z-0" />
      </div>

      {pickerError && (
        <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 p-2 rounded-xl" role="alert">
          {pickerError}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-[#F6EDE0]/70 rounded-xl px-3 py-2 border border-[#E6D8C6]/70">
        {validValue ? (
          <>
            <span className="inline-flex items-center gap-1 font-bold text-[#1E6B3A]">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>تم تحديد الموقع داخل العراق (يمكنك سحب الدبوس لتعديله)</span>
            </span>
            <span dir="ltr" className="font-mono font-bold text-[#2A1A14] tabular-nums">
              {validValue.lat.toFixed(5)}, {validValue.lng.toFixed(5)}
            </span>
          </>
        ) : (
          <span className="text-[#8E1B1B] font-semibold">
            الموقع إلزامي: اضغط على الخريطة لوضع الدبوس أو استخدم زر «استخدم موقعي الحالي» أو الصق الإحداثيات أعلاه.
          </span>
        )}
      </div>
    </div>
  );
};

export default LeafletLocationPicker;
