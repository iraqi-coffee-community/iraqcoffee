import {
  BrewMethod,
  Crop,
  Grinder,
  GrinderMethodRange,
  GrinderRangeMethodKey,
  GrinderRanges,
  GrinderType,
  Recipe,
  Roastery,
} from '../types';

export const GRINDER_STARTING_POINT_NOTICE = 'نقطة بداية فقط، عاير حسب طاحونتك ومحصولك';

export const GRINDER_CSV_HEADERS = [
  'model',
  'brand',
  'type',
  'unit',
  'clicks_per_rotation',
  'espresso_min',
  'espresso_max',
  'moka_min',
  'moka_max',
  'aeropress_min',
  'aeropress_max',
  'pour_over_min',
  'pour_over_max',
  'chemex_min',
  'chemex_max',
  'french_press_min',
  'french_press_max',
  'cold_brew_min',
  'cold_brew_max',
  'note',
  'source_type',
  'source_url',
] as const;

export const GRINDER_RANGE_METHODS: Array<{
  key: GrinderRangeMethodKey;
  labelAr: string;
  shortLabel: string;
  minCol: (typeof GRINDER_CSV_HEADERS)[number];
  maxCol: (typeof GRINDER_CSV_HEADERS)[number];
}> = [
  { key: 'espresso', labelAr: 'إسبريسو (Espresso)', shortLabel: 'إسبريسو', minCol: 'espresso_min', maxCol: 'espresso_max' },
  { key: 'moka', labelAr: 'موكا بوت (Moka)', shortLabel: 'موكا', minCol: 'moka_min', maxCol: 'moka_max' },
  { key: 'aeropress', labelAr: 'إيروبريس (AeroPress)', shortLabel: 'إيروبريس', minCol: 'aeropress_min', maxCol: 'aeropress_max' },
  { key: 'pour_over', labelAr: 'تقطير يدوي (V60 / Pour Over)', shortLabel: 'تقطير يدوي', minCol: 'pour_over_min', maxCol: 'pour_over_max' },
  { key: 'chemex', labelAr: 'كيمكس (Chemex)', shortLabel: 'كيمكس', minCol: 'chemex_min', maxCol: 'chemex_max' },
  { key: 'french_press', labelAr: 'فرينش برس (French Press)', shortLabel: 'فرينش برس', minCol: 'french_press_min', maxCol: 'french_press_max' },
  { key: 'cold_brew', labelAr: 'كولد برو (Cold Brew)', shortLabel: 'كولد برو', minCol: 'cold_brew_min', maxCol: 'cold_brew_max' },
];

export const GRINDER_RANGE_KEYS: GrinderRangeMethodKey[] = GRINDER_RANGE_METHODS.map((m) => m.key);

export function normalizeGrinderModelKey(value: string): string {
  return (value || '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();
}

export function normalizeLooseSlug(value: string): string {
  return (value || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[_\-\s./\\]+/g, '')
    .replace(/[^\p{L}\p{N}]+/gu, '');
}

export function findDuplicateGrinderByName(
  grinders: Grinder[],
  name: string,
  excludeId?: string
): Grinder | undefined {
  const key = normalizeGrinderModelKey(name);
  if (!key) return undefined;
  return grinders.find((g) => g.id !== excludeId && normalizeGrinderModelKey(g.name) === key);
}

export function normalizeGrinderTypeInput(raw: string): GrinderType | null {
  const v = (raw || '').trim().toLowerCase();
  if (!v) return null;
  if (v === 'يدوية' || v === 'يدوي' || v === 'manual' || v === 'hand') return 'يدوية';
  if (v === 'كهربائية' || v === 'كهربائي' || v === 'electric') return 'كهربائية';
  if (v === 'تجارية' || v === 'تجاري' || v === 'commercial') return 'تجارية';
  return null;
}

export function mapBrewMethodToGrinderRangeKey(method: BrewMethod | string): GrinderRangeMethodKey | null {
  const m = String(method || '').toLowerCase();
  if (m.includes('espresso') || m.includes('إسبريسو')) return 'espresso';
  if (m.includes('moka') || m.includes('موكا')) return 'moka';
  if (m.includes('aeropress') || m.includes('إيروبريس')) return 'aeropress';
  if (m.includes('chemex') || m.includes('كيمكس')) return 'chemex';
  if (m.includes('french') || m.includes('فرينش')) return 'french_press';
  if (m.includes('cold') || m.includes('كولد')) return 'cold_brew';
  if (m.includes('v60') || m.includes('kalita') || m.includes('pour') || m.includes('تقطير')) return 'pour_over';
  return null;
}

/**
 * Formats a grinder method range string cleanly:
 * - min & max present => "min–max" (e.g. "9E–12E" or "18–24")
 * - min present & max empty => "min+" (e.g. "45+")
 * - only max present => "حتى max"
 * - both empty => ""
 */
export function formatGrinderMethodRange(range?: GrinderMethodRange, unit?: string): string {
  if (!range) return '';
  const min = (range.min || '').trim();
  const max = (range.max || '').trim();
  let base = '';
  if (min && max) {
    base = min === max ? min : `${min}–${max}`;
  } else if (min) {
    base = `${min}+`;
  } else if (max) {
    base = `حتى ${max}`;
  }
  if (!base) return '';
  const cleanUnit = (unit || '').trim();
  return cleanUnit ? `${base} ${cleanUnit}` : base;
}

export function hasAnyGrinderRanges(grinder?: Grinder | null): boolean {
  if (!grinder?.ranges) return false;
  return GRINDER_RANGE_KEYS.some((k) => {
    const r = grinder.ranges?.[k];
    return Boolean(r && ((r.min || '').trim() || (r.max || '').trim()));
  });
}

export function getSuggestedRangeForMethod(
  grinder: Grinder | undefined | null,
  method: BrewMethod | string
): { methodKey: GrinderRangeMethodKey; labelAr: string; formatted: string; range: GrinderMethodRange } | null {
  if (!grinder?.ranges) return null;
  const key = mapBrewMethodToGrinderRangeKey(method);
  if (!key) return null;
  const range = grinder.ranges[key];
  const formatted = formatGrinderMethodRange(range, grinder.unit);
  if (!range || !formatted) return null;
  const meta = GRINDER_RANGE_METHODS.find((m) => m.key === key);
  return {
    methodKey: key,
    labelAr: meta?.labelAr || key,
    formatted,
    range,
  };
}

/**
 * Extracts a numeric grind setting for statistical aggregation.
 * Supports Arabic-Indic numerals (٠-٩), decimals, and suffixes like "23 كليك" or "رقم 7.2".
 * Returns null for purely qualitative strings (e.g. "ناعم") or alphanumeric codes like "9E".
 */
export function parseNumericGrindSetting(raw: string): number | null {
  if (!raw || typeof raw !== 'string') return null;
  const normalized = raw
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/٫/g, '.');
  // Reject alphanumeric dial codes like "9E", "3A", "2.5C"
  if (/\d[a-zA-Z]/.test(normalized) || /[a-zA-Z]\d/.test(normalized)) return null;
  // Reject explicit ranges like "18-22" or "18–22" so we don't misread only the first number
  if (/\d\s*[-–—]\s*\d/.test(normalized)) return null;
  const matches = normalized.match(/\d+(?:\.\d+)?/g);
  if (!matches || matches.length !== 1) return null;
  const val = Number(matches[0]);
  if (!Number.isFinite(val) || val < 0 || val > 5000) return null;
  return val;
}

export interface MemberGrindMethodStat {
  method: BrewMethod;
  count: number;
  min: number;
  median: number;
  max: number;
}

function roundStat(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Computes Member Grind Settings statistics (min, median, max) per brew method
 * ONLY when there are at least `minRecipes` (default 3) parseable recipes for that grinder & method.
 */
export function computeMemberGrindStats(
  recipes: Recipe[],
  grinderId: string,
  minRecipes = 3
): MemberGrindMethodStat[] {
  if (!grinderId) return [];
  const byMethod = new Map<BrewMethod, number[]>();
  for (const r of recipes) {
    if (r.grinderId !== grinderId) continue;
    const val = parseNumericGrindSetting(r.grindSetting);
    if (val === null) continue;
    const arr = byMethod.get(r.method) || [];
    arr.push(val);
    byMethod.set(r.method, arr);
  }

  const out: MemberGrindMethodStat[] = [];
  for (const [method, values] of byMethod.entries()) {
    if (values.length < minRecipes) continue;
    const sorted = [...values].sort((a, b) => a - b);
    const mid = Math.floor(sorted.length / 2);
    const median =
      sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
    out.push({
      method,
      count: sorted.length,
      min: roundStat(sorted[0]),
      median: roundStat(median),
      max: roundStat(sorted[sorted.length - 1]),
    });
  }
  return out.sort((a, b) => b.count - a.count || a.method.localeCompare(b.method));
}

/**
 * Parses an Espresso yield input string accepting either a single number (e.g. "36", "٣٨")
 * or a range (e.g. "38–40", "38-40", "38.5 - 40.5").
 */
export function parseEspressoYieldInput(raw: string): {
  valid: boolean;
  yieldGrams?: number;
  yieldGramsMax?: number;
  error?: string;
} {
  const cleaned = (raw || '')
    .trim()
    .replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)))
    .replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)))
    .replace(/٫/g, '.');

  if (!cleaned) {
    return { valid: true, yieldGrams: undefined, yieldGramsMax: undefined };
  }

  const rangeMatch = cleaned.match(/^(\d+(?:\.\d+)?)\s*[-–—~إلى]+\s*(\d+(?:\.\d+)?)$/);
  if (rangeMatch) {
    const a = Number(rangeMatch[1]);
    const b = Number(rangeMatch[2]);
    if (!Number.isFinite(a) || !Number.isFinite(b) || a <= 0 || b <= 0 || a > 5000 || b > 5000) {
      return { valid: false, error: 'يرجى إدخال ناتج إسبريسو صحيح بين 1 و 5000 غرام.' };
    }
    const min = Math.round(Math.min(a, b) * 10) / 10;
    const max = Math.round(Math.max(a, b) * 10) / 10;
    return {
      valid: true,
      yieldGrams: min,
      yieldGramsMax: max > min ? max : undefined,
    };
  }

  const singleMatch = cleaned.match(/^(\d+(?:\.\d+)?)$/);
  if (singleMatch) {
    const n = Number(singleMatch[1]);
    if (!Number.isFinite(n) || n <= 0 || n > 5000) {
      return { valid: false, error: 'يرجى إدخال ناتج إسبريسو صحيح بين 1 و 5000 غرام.' };
    }
    return { valid: true, yieldGrams: Math.round(n * 10) / 10, yieldGramsMax: undefined };
  }

  return {
    valid: false,
    error: 'صيغة الناتج غير صالحة. اكتب رقماً مثل 36 أو مدى مثل 38–40.',
  };
}

export function formatEspressoYieldValue(
  yieldGrams?: number,
  yieldGramsMax?: number,
  unit: 'short' | 'ar' = 'ar'
): string {
  if (typeof yieldGrams !== 'number' || !Number.isFinite(yieldGrams) || yieldGrams <= 0) {
    return '';
  }
  const hasRange =
    typeof yieldGramsMax === 'number' && Number.isFinite(yieldGramsMax) && yieldGramsMax > yieldGrams;
  const numPart = hasRange ? `${yieldGrams}–${yieldGramsMax}` : `${yieldGrams}`;
  return unit === 'short' ? `${numPart}g ناتج` : `${numPart} غرام`;
}

export function formatEspressoYieldForInput(yieldGrams?: number, yieldGramsMax?: number): string {
  if (typeof yieldGrams !== 'number' || !Number.isFinite(yieldGrams) || yieldGrams <= 0) return '';
  if (typeof yieldGramsMax === 'number' && Number.isFinite(yieldGramsMax) && yieldGramsMax > yieldGrams) {
    return `${yieldGrams}–${yieldGramsMax}`;
  }
  return String(yieldGrams);
}

/**
 * Bulk photo filename -> Grinder model matcher (Item 16.ج).
 * Strips extension, normalizes separators & casing, and matches against model name or brand+model.
 */
export function matchGrinderImageFileToModel(
  filename: string,
  grinders: Grinder[]
): { grinder: Grinder; matchType: 'exact_model' | 'slug_model' | 'brand_model' } | null {
  const baseName = (filename || '').replace(/\.[^/.]+$/, '').trim();
  if (!baseName) return null;

  const normBase = normalizeGrinderModelKey(baseName.replace(/[_]+/g, ' '));
  const slugBase = normalizeLooseSlug(baseName);
  if (!slugBase) return null;

  // 1. Exact normalized model match
  const exact = grinders.find((g) => normalizeGrinderModelKey(g.name) === normBase);
  if (exact) return { grinder: exact, matchType: 'exact_model' };

  // 2. Loose slug match against model name
  const slugMatches = grinders.filter((g) => normalizeLooseSlug(g.name) === slugBase);
  if (slugMatches.length === 1) {
    return { grinder: slugMatches[0], matchType: 'slug_model' };
  }

  // 3. Loose slug match against brand + model
  const brandModelMatches = grinders.filter(
    (g) => normalizeLooseSlug(`${g.brand} ${g.name}`) === slugBase
  );
  if (brandModelMatches.length === 1) {
    return { grinder: brandModelMatches[0], matchType: 'brand_model' };
  }

  return null;
}

// === CSV Parsing & Exporting for Grinders (Item 17) ===

function escapeCsvCell(val: string | undefined): string {
  const str = (val ?? '').toString();
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Parses RFC-4180 CSV text (supporting UTF-8 BOM, quoted commas, CRLF/LF, and escaped double quotes).
 */
export function parseCsvRows(rawText: string): string[][] {
  const text = (rawText || '').replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell);
        cell = '';
      } else if (ch === '\r') {
        if (text[i + 1] === '\n') i++;
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else if (ch === '\n') {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

export function generateGrindersCsv(grinders: Grinder[]): string {
  const lines: string[] = [GRINDER_CSV_HEADERS.join(',')];
  for (const g of grinders) {
    const r = g.ranges || {};
    const cells: string[] = [
      g.name,
      g.brand,
      g.type,
      g.unit || '',
      g.clicksPerRotation || '',
      r.espresso?.min || '',
      r.espresso?.max || '',
      r.moka?.min || '',
      r.moka?.max || '',
      r.aeropress?.min || '',
      r.aeropress?.max || '',
      r.pour_over?.min || '',
      r.pour_over?.max || '',
      r.chemex?.min || '',
      r.chemex?.max || '',
      r.french_press?.min || '',
      r.french_press?.max || '',
      r.cold_brew?.min || '',
      r.cold_brew?.max || '',
      g.note || '',
      g.sourceType || '',
      g.sourceUrl || '',
    ];
    lines.push(cells.map(escapeCsvCell).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export function generateGrindersCsvTemplate(): string {
  const sample = [
    'Comandante C40 MK4',
    'Comandante',
    'يدوية',
    'كليك',
    '40',
    '10',
    '15',
    '15',
    '20',
    '18',
    '25',
    '22',
    '30',
    '26',
    '34',
    '30',
    '38',
    '40',
    '',
    'العدّ من نقطة الصفر الكاملة',
    'official',
    'https://www.comandantegrinder.com',
  ];
  return `\uFEFF${GRINDER_CSV_HEADERS.join(',')}\r\n${sample.map(escapeCsvCell).join(',')}`;
}

export interface GrinderCsvPreviewRow {
  rowNumber: number;
  status: 'new' | 'update' | 'error';
  model: string;
  brand?: string;
  type?: GrinderType;
  existingGrinderId?: string;
  mergedGrinder?: Omit<Grinder, 'id' | 'addedByMemberId'>;
  changedFields?: string[];
  error?: string;
}

/**
 * Parses and previews a Grinders CSV against existing grinders:
 * - Supports UTF-8 with BOM
 * - Matches by `model` (case/space-normalized)
 * - Empty cells NEVER erase existing values during updates
 * - Preserves text values such as "9E"
 * - Validates `source_url` (https:// only) and required fields for new entries
 * - Reports exact status per row: 'new' | 'update' | 'error'
 */
export function previewGrindersCsvImport(
  csvText: string,
  existingGrinders: Grinder[]
): {
  headerError?: string;
  rows: GrinderCsvPreviewRow[];
  counts: { newCount: number; updateCount: number; errorCount: number };
} {
  const matrix = parseCsvRows(csvText);
  if (matrix.length < 2) {
    return {
      headerError: 'الملف فارغ أو لا يحتوي على صفوف بيانات بعد صف العناوين.',
      rows: [],
      counts: { newCount: 0, updateCount: 0, errorCount: 0 },
    };
  }

  const rawHeaders = matrix[0].map((h) => h.trim().toLowerCase());
  const colIndex = new Map<string, number>();
  rawHeaders.forEach((h, idx) => {
    if (h) colIndex.set(h, idx);
  });

  if (!colIndex.has('model')) {
    return {
      headerError: 'عمود model مفقود من السطر الأول. يجب استخدام الأعمدة القياسية للطواحين.',
      rows: [],
      counts: { newCount: 0, updateCount: 0, errorCount: 0 },
    };
  }

  const existingByKey = new Map<string, Grinder>();
  for (const g of existingGrinders) {
    const k = normalizeGrinderModelKey(g.name);
    if (k && !existingByKey.has(k)) existingByKey.set(k, g);
  }

  const seenInCsv = new Set<string>();
  const rows: GrinderCsvPreviewRow[] = [];

  const getCell = (cols: string[], name: string): string => {
    const idx = colIndex.get(name);
    if (idx === undefined) return '';
    return (cols[idx] ?? '').trim();
  };

  for (let i = 1; i < matrix.length; i++) {
    const cols = matrix[i];
    const rowNumber = i + 1;
    const model = getCell(cols, 'model');
    if (!model || model.length < 2) {
      rows.push({
        rowNumber,
        status: 'error',
        model: model || '(فارغ)',
        error: 'عمود model مطلوب (حرفان على الأقل).',
      });
      continue;
    }
    if (model.length > 100) {
      rows.push({
        rowNumber,
        status: 'error',
        model: model.slice(0, 40),
        error: 'اسم الموديل يتجاوز 100 حرف.',
      });
      continue;
    }

    const modelKey = normalizeGrinderModelKey(model);
    if (seenInCsv.has(modelKey)) {
      rows.push({
        rowNumber,
        status: 'error',
        model,
        error: 'موديل مكرر داخل نفس ملف CSV.',
      });
      continue;
    }
    seenInCsv.add(modelKey);

    const existing = existingByKey.get(modelKey);
    const brandRaw = getCell(cols, 'brand');
    const typeRaw = getCell(cols, 'type');
    const unitRaw = getCell(cols, 'unit');
    const cprRaw = getCell(cols, 'clicks_per_rotation');
    const noteRaw = getCell(cols, 'note');
    const sourceTypeRaw = getCell(cols, 'source_type');
    const sourceUrlRaw = getCell(cols, 'source_url');

    if (sourceUrlRaw && !/^https:\/\/.+/i.test(sourceUrlRaw)) {
      rows.push({
        rowNumber,
        status: 'error',
        model,
        error: 'رابط المصدر source_url يجب أن يبدأ بـ https://.',
      });
      continue;
    }
    if (sourceUrlRaw.length > 500) {
      rows.push({
        rowNumber,
        status: 'error',
        model,
        error: 'رابط المصدر طويل جداً (الحد 500 حرف).',
      });
      continue;
    }
    if (brandRaw.length > 80) {
      rows.push({
        rowNumber,
        status: 'error',
        model,
        error: 'اسم الماركة يتجاوز 80 حرفاً.',
      });
      continue;
    }
    if (noteRaw.length > 500) {
      rows.push({
        rowNumber,
        status: 'error',
        model,
        error: 'الملاحظة تتجاوز 500 حرف.',
      });
      continue;
    }

    const parsedType = typeRaw ? normalizeGrinderTypeInput(typeRaw) : null;
    if (typeRaw && !parsedType) {
      rows.push({
        rowNumber,
        status: 'error',
        model,
        error: `قيمة النوع غير صالحة («${typeRaw}»). القيم المسموحة: يدوية، كهربائية، تجارية.`,
      });
      continue;
    }

    // Validate range cell lengths
    let rangeErr: string | undefined;
    const incomingRanges: GrinderRanges = {};
    for (const m of GRINDER_RANGE_METHODS) {
      const minV = getCell(cols, m.minCol);
      const maxV = getCell(cols, m.maxCol);
      if (minV.length > 30 || maxV.length > 30) {
        rangeErr = `قيمة مدى ${m.shortLabel} طويلة جداً (الحد 30 حرفاً).`;
        break;
      }
      if (minV || maxV) {
        incomingRanges[m.key] = {
          ...(minV ? { min: minV } : {}),
          ...(maxV ? { max: maxV } : {}),
        };
      }
    }
    if (rangeErr) {
      rows.push({ rowNumber, status: 'error', model, error: rangeErr });
      continue;
    }

    if (!existing) {
      if (!brandRaw || brandRaw.length < 2) {
        rows.push({
          rowNumber,
          status: 'error',
          model,
          error: 'عمود brand مطلوب للطاحونة الجديدة (حرفان على الأقل).',
        });
        continue;
      }
      const finalType = parsedType || 'يدوية';
      const merged: Omit<Grinder, 'id' | 'addedByMemberId'> = {
        name: model,
        brand: brandRaw,
        type: finalType,
        ...(unitRaw ? { unit: unitRaw.slice(0, 40) } : {}),
        ...(cprRaw ? { clicksPerRotation: cprRaw.slice(0, 30) } : {}),
        ...(Object.keys(incomingRanges).length > 0 ? { ranges: incomingRanges } : {}),
        ...(noteRaw ? { note: noteRaw.slice(0, 500) } : {}),
        ...(sourceTypeRaw ? { sourceType: sourceTypeRaw.slice(0, 60) } : {}),
        ...(sourceUrlRaw ? { sourceUrl: sourceUrlRaw.slice(0, 500) } : {}),
      };
      rows.push({
        rowNumber,
        status: 'new',
        model,
        brand: merged.brand,
        type: merged.type,
        mergedGrinder: merged,
        changedFields: Object.keys(merged),
      });
    } else {
      // Non-destructive merge: empty CSV cells NEVER clear existing grinder values
      const changedFields: string[] = [];
      const nextBrand = brandRaw || existing.brand;
      if (brandRaw && brandRaw !== existing.brand) changedFields.push('brand');
      const nextType = parsedType || existing.type;
      if (parsedType && parsedType !== existing.type) changedFields.push('type');
      const nextUnit = unitRaw ? unitRaw.slice(0, 40) : existing.unit;
      if (unitRaw && unitRaw !== existing.unit) changedFields.push('unit');
      const nextCpr = cprRaw ? cprRaw.slice(0, 30) : existing.clicksPerRotation;
      if (cprRaw && cprRaw !== existing.clicksPerRotation) changedFields.push('clicks_per_rotation');
      const nextNote = noteRaw ? noteRaw.slice(0, 500) : existing.note;
      if (noteRaw && noteRaw !== existing.note) changedFields.push('note');
      const nextSourceType = sourceTypeRaw ? sourceTypeRaw.slice(0, 60) : existing.sourceType;
      if (sourceTypeRaw && sourceTypeRaw !== existing.sourceType) changedFields.push('source_type');
      const nextSourceUrl = sourceUrlRaw ? sourceUrlRaw.slice(0, 500) : existing.sourceUrl;
      if (sourceUrlRaw && sourceUrlRaw !== existing.sourceUrl) changedFields.push('source_url');

      const mergedRanges: GrinderRanges = {};
      for (const m of GRINDER_RANGE_METHODS) {
        const prevR = existing.ranges?.[m.key];
        const incR = incomingRanges[m.key];
        const minVal = incR?.min || prevR?.min;
        const maxVal = incR?.max || prevR?.max;
        if (incR?.min && incR.min !== prevR?.min) changedFields.push(m.minCol);
        if (incR?.max && incR.max !== prevR?.max) changedFields.push(m.maxCol);
        if (minVal || maxVal) {
          mergedRanges[m.key] = {
            ...(minVal ? { min: minVal } : {}),
            ...(maxVal ? { max: maxVal } : {}),
          };
        }
      }

      const merged: Omit<Grinder, 'id' | 'addedByMemberId'> = {
        name: existing.name,
        brand: nextBrand,
        type: nextType,
        ...(existing.photo ? { photo: existing.photo } : {}),
        ...(existing.photoThumb ? { photoThumb: existing.photoThumb } : {}),
        ...(nextUnit ? { unit: nextUnit } : {}),
        ...(nextCpr ? { clicksPerRotation: nextCpr } : {}),
        ...(Object.keys(mergedRanges).length > 0 ? { ranges: mergedRanges } : {}),
        ...(nextNote ? { note: nextNote } : {}),
        ...(nextSourceType ? { sourceType: nextSourceType } : {}),
        ...(nextSourceUrl ? { sourceUrl: nextSourceUrl } : {}),
      };

      rows.push({
        rowNumber,
        status: 'update',
        model: existing.name,
        brand: merged.brand,
        type: merged.type,
        existingGrinderId: existing.id,
        mergedGrinder: merged,
        changedFields,
      });
    }
  }

  let newCount = 0;
  let updateCount = 0;
  let errorCount = 0;
  for (const r of rows) {
    if (r.status === 'new') newCount++;
    else if (r.status === 'update') updateCount++;
    else errorCount++;
  }

  return {
    rows,
    counts: { newCount, updateCount, errorCount },
  };
}

// === Filter & Sort Grinders (Item 16.ب) ===

export type GrinderSortKey = 'name' | 'brand' | 'type' | 'recipes_desc';

export function filterAndSortGrinders(
  grinders: Grinder[],
  options: {
    query?: string;
    brand?: string;
    type?: string;
    sortBy?: GrinderSortKey;
    recipeCountByGrinderId?: Map<string, number>;
  }
): Grinder[] {
  const q = normalizeGrinderModelKey(options.query || '');
  const brandFilter = options.brand && options.brand !== 'الكل' ? options.brand : '';
  const typeFilter = options.type && options.type !== 'الكل' ? options.type : '';
  const sortBy = options.sortBy || 'name';

  const filtered = grinders.filter((g) => {
    if (typeFilter && g.type !== typeFilter) return false;
    if (brandFilter && g.brand !== brandFilter) return false;
    if (q) {
      const hay = normalizeGrinderModelKey(
        `${g.name} ${g.brand} ${g.type} ${g.unit || ''} ${g.note || ''}`
      );
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  sorted.sort((a, b) => {
    if (sortBy === 'brand') {
      const cmp = a.brand.localeCompare(b.brand, 'ar');
      return cmp !== 0 ? cmp : a.name.localeCompare(b.name, 'ar');
    }
    if (sortBy === 'type') {
      const cmp = a.type.localeCompare(b.type, 'ar');
      return cmp !== 0 ? cmp : a.name.localeCompare(b.name, 'ar');
    }
    if (sortBy === 'recipes_desc') {
      const ca = options.recipeCountByGrinderId?.get(a.id) || 0;
      const cb = options.recipeCountByGrinderId?.get(b.id) || 0;
      if (cb !== ca) return cb - ca;
      return a.name.localeCompare(b.name, 'ar');
    }
    return a.name.localeCompare(b.name, 'ar');
  });

  return sorted;
}

// === Unified Search Across Public Recipes & Published Crops (Item 18ج) ===

export function searchRecipesAndCrops(
  query: string,
  data: {
    recipes: Recipe[];
    crops: Crop[];
    roasteries: Roastery[];
    grinders: Grinder[];
  },
  blockedUserIds: string[] = []
): {
  recipes: Recipe[];
  crops: Crop[];
} {
  const q = normalizeGrinderModelKey(query);
  const publishedCrops = data.crops.filter((c) => c.status !== 'draft');
  const cropById = new Map<string, Crop>();
  publishedCrops.forEach((c) => cropById.set(c.id, c));

  const roasteryNameById = new Map<string, string>();
  data.roasteries.forEach((r) => roasteryNameById.set(r.id, r.name));

  const grinderById = new Map<string, Grinder>();
  data.grinders.forEach((g) => grinderById.set(g.id, g));

  if (!q) {
    return {
      recipes: data.recipes.filter((r) => !blockedUserIds.includes(r.authorId)),
      crops: [],
    };
  }

  const matchedCrops = publishedCrops.filter((c) => {
    const rName = roasteryNameById.get(c.roasteryId) || '';
    const hay = normalizeGrinderModelKey(
      [
        c.name,
        c.origin,
        c.region,
        c.producer,
        c.process,
        c.variety,
        c.roastLevel,
        c.suitableFor === 'أومني' ? 'أومني فلتر وإسبريسو' : c.suitableFor,
        ...(c.tastingNotes || []),
        c.description,
        rName,
      ]
        .filter(Boolean)
        .join(' ')
    );
    return hay.includes(q);
  });

  const matchedRecipes = data.recipes.filter((r) => {
    if (blockedUserIds.includes(r.authorId)) return false;
    const linkedCrop = r.cropId ? cropById.get(r.cropId) : undefined;
    const linkedRoastery = linkedCrop ? roasteryNameById.get(linkedCrop.roasteryId) || '' : '';
    const linkedGrinder = r.grinderId ? grinderById.get(r.grinderId) : undefined;
    const hay = normalizeGrinderModelKey(
      [
        r.title,
        r.method,
        r.grindSetting,
        r.customCoffeeName,
        r.customGrinderName,
        r.authorName,
        linkedCrop?.name,
        linkedCrop?.origin,
        linkedCrop?.process,
        linkedRoastery,
        linkedGrinder?.name,
        linkedGrinder?.brand,
      ]
        .filter(Boolean)
        .join(' ')
    );
    return hay.includes(q);
  });

  return { recipes: matchedRecipes, crops: matchedCrops };
}
