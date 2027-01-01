import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Coffee,
  Download,
  Edit3,
  FileSpreadsheet,
  ImagePlus,
  Images,
  Plus,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { GRINDER_TYPES } from '../../lib/constants';
import {
  filterAndSortGrinders,
  findDuplicateGrinderByName,
  formatGrinderMethodRange,
  generateGrindersCsv,
  generateGrindersCsvTemplate,
  GRINDER_RANGE_METHODS,
  GrinderSortKey,
  matchGrinderImageFileToModel,
  previewGrindersCsvImport,
} from '../../lib/grindersLogic';
import { uploadGrinderImageToBlob } from '../../lib/imageUpload';
import { Grinder, GrinderRanges, GrinderType } from '../../types';
import { AppImage } from '../ui/AppImage';
import { EmptyState } from '../ui/StateViews';

interface BulkPhotoItem {
  id: string;
  file: File;
  filename: string;
  matchedGrinderId: string;
  autoMatched: boolean;
  status: 'pending' | 'uploading' | 'done' | 'error';
  message?: string;
}

const emptyRangeDraft = (): Record<string, { min: string; max: string }> => {
  const out: Record<string, { min: string; max: string }> = {};
  for (const m of GRINDER_RANGE_METHODS) {
    out[m.key] = { min: '', max: '' };
  }
  return out;
};

export const AdminGrindersManager: React.FC = () => {
  const {
    grinders,
    recipes,
    currentMember,
    addGrinder,
    adminUpdateGrinder,
    adminDeleteGrinder,
    adminBulkImportGrindersCsv,
    showToast,
  } = useApp();

  const [query, setQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState('الكل');
  const [typeFilter, setTypeFilter] = useState('الكل');
  const [sortBy, setSortBy] = useState<GrinderSortKey>('name');
  const [visibleCount, setVisibleCount] = useState(25);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add / Edit Form state
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Grinder | null>(null);
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [type, setType] = useState<GrinderType>('يدوية');
  const [unit, setUnit] = useState('');
  const [clicksPerRotation, setClicksPerRotation] = useState('');
  const [rangeDraft, setRangeDraft] = useState<Record<string, { min: string; max: string }>>(emptyRangeDraft);
  const [note, setNote] = useState('');
  const [sourceType, setSourceType] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [photo, setPhoto] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // CSV Import panel
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [csvText, setCsvText] = useState('');
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvProgress, setCsvProgress] = useState<{ done: number; total: number } | null>(null);

  // Bulk Photo Upload panel (Item 16.ج)
  const [showBulkPhotoPanel, setShowBulkPhotoPanel] = useState(false);
  const [bulkItems, setBulkItems] = useState<BulkPhotoItem[]>([]);
  const [bulkUploading, setBulkUploading] = useState(false);

  const uniqueBrands = useMemo(
    () => Array.from(new Set(grinders.map((g) => g.brand).filter(Boolean))).sort((a, b) => a.localeCompare(b, 'ar')),
    [grinders]
  );

  const recipeCountByGrinderId = useMemo(() => {
    const map = new Map<string, number>();
    for (const r of recipes) {
      if (r.grinderId) map.set(r.grinderId, (map.get(r.grinderId) || 0) + 1);
    }
    return map;
  }, [recipes]);

  const filteredGrinders = useMemo(
    () =>
      filterAndSortGrinders(grinders, {
        query,
        brand: brandFilter,
        type: typeFilter,
        sortBy,
        recipeCountByGrinderId,
      }),
    [grinders, query, brandFilter, typeFilter, sortBy, recipeCountByGrinderId]
  );

  const csvPreview = useMemo(() => {
    if (!csvText.trim()) return null;
    return previewGrindersCsvImport(csvText, grinders);
  }, [csvText, grinders]);

  const openCreateForm = () => {
    setEditing(null);
    setName('');
    setBrand('');
    setType('يدوية');
    setUnit('');
    setClicksPerRotation('');
    setRangeDraft(emptyRangeDraft());
    setNote('');
    setSourceType('');
    setSourceUrl('');
    setPhoto('');
    setFormError('');
    setShowForm(true);
    setShowCsvPanel(false);
    setShowBulkPhotoPanel(false);
  };

  const openEditForm = (g: Grinder) => {
    setEditing(g);
    setName(g.name);
    setBrand(g.brand);
    setType(g.type);
    setUnit(g.unit || '');
    setClicksPerRotation(g.clicksPerRotation || '');
    const draft = emptyRangeDraft();
    for (const m of GRINDER_RANGE_METHODS) {
      draft[m.key] = {
        min: g.ranges?.[m.key]?.min || '',
        max: g.ranges?.[m.key]?.max || '',
      };
    }
    setRangeDraft(draft);
    setNote(g.note || '');
    setSourceType(g.sourceType || '');
    setSourceUrl(g.sourceUrl || '');
    setPhoto(g.photo || '');
    setFormError('');
    setShowForm(true);
    setShowCsvPanel(false);
    setShowBulkPhotoPanel(false);
  };

  const handleSinglePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const uploaded = await uploadGrinderImageToBlob(file, editing?.id || 'new');
      setPhoto(uploaded.url);
      showToast(`تم رفع الصورة بنجاح (${Math.round(uploaded.bytes / 1024)} KB)`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'تعذّر رفع صورة الطاحونة.', 'error');
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSaveGrinder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2 || brand.trim().length < 2) {
      setFormError('يرجى إدخال اسم الموديل والشركة المصنّعة (حرفان على الأقل).');
      return;
    }
    const dup = findDuplicateGrinderByName(grinders, name, editing?.id);
    if (dup) {
      setFormError(`يوجد بالفعل طاحونة بنفس الاسم «${dup.name}». لا يُسمح بتكرار الاسم.`);
      return;
    }
    if (sourceUrl.trim() && !/^https:\/\/.+/i.test(sourceUrl.trim())) {
      setFormError('رابط المصدر يجب أن يبدأ بـ https://.');
      return;
    }

    const ranges: GrinderRanges = {};
    for (const m of GRINDER_RANGE_METHODS) {
      const r = rangeDraft[m.key];
      const min = (r?.min || '').trim();
      const max = (r?.max || '').trim();
      if (min || max) {
        ranges[m.key] = {
          ...(min ? { min } : {}),
          ...(max ? { max } : {}),
        };
      }
    }

    const payload: Partial<Grinder> = {
      name: name.trim(),
      brand: brand.trim(),
      type,
      unit: unit.trim() || undefined,
      clicksPerRotation: clicksPerRotation.trim() || undefined,
      ranges: Object.keys(ranges).length > 0 ? ranges : undefined,
      note: note.trim() || undefined,
      sourceType: sourceType.trim() || undefined,
      sourceUrl: sourceUrl.trim() || undefined,
      photo: photo.trim() || undefined,
      photoThumb: photo.trim() || undefined,
    };

    setSaving(true);
    const ok = editing
      ? await adminUpdateGrinder(editing.id, payload)
      : await addGrinder({
          name: name.trim(),
          brand: brand.trim(),
          type,
          unit: payload.unit,
          clicksPerRotation: payload.clicksPerRotation,
          ranges: payload.ranges,
          note: payload.note,
          sourceType: payload.sourceType,
          sourceUrl: payload.sourceUrl,
          photo: payload.photo,
          photoThumb: payload.photoThumb,
          addedByMemberId: currentMember?.id || '',
        });
    setSaving(false);
    if (ok) {
      setShowForm(false);
      setEditing(null);
    }
  };

  const downloadCsvFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportCsv = () => {
    const csv = generateGrindersCsv(grinders);
    downloadCsvFile(csv, 'iqc-grinders.csv');
    showToast(`تم تصدير ${grinders.length} طاحونة إلى ملف CSV`);
  };

  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleConfirmCsvImport = async () => {
    if (!csvPreview || csvPreview.headerError) return;
    const actionable = csvPreview.rows.filter((r) => r.status === 'new' || r.status === 'update');
    if (actionable.length === 0) return;
    setCsvImporting(true);
    setCsvProgress({ done: 0, total: actionable.length });
    const res = await adminBulkImportGrindersCsv(csvPreview.rows, (done, total) => {
      setCsvProgress({ done, total });
    });
    setCsvImporting(false);
    setCsvProgress(null);
    if (res.created > 0 || res.updated > 0) {
      setCsvText('');
      setShowCsvPanel(false);
    }
  };

  const handleSelectBulkPhotos = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const items: BulkPhotoItem[] = files.map((file, idx) => {
      const matched = matchGrinderImageFileToModel(file.name, grinders);
      return {
        id: `${file.name}_${idx}_${Date.now()}`,
        file,
        filename: file.name,
        matchedGrinderId: matched?.grinder.id || '',
        autoMatched: Boolean(matched),
        status: 'pending',
      };
    });
    setBulkItems(items);
    e.target.value = '';
  };

  const handleRunBulkPhotoUpload = async () => {
    const targets = bulkItems.filter((item) => item.matchedGrinderId && item.status !== 'done');
    if (targets.length === 0) return;
    setBulkUploading(true);
    let successCount = 0;
    let failCount = 0;

    for (const item of targets) {
      setBulkItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, status: 'uploading', message: 'جارٍ الضغط والرفع...' } : x))
      );
      try {
        const uploaded = await uploadGrinderImageToBlob(item.file, item.matchedGrinderId);
        const ok = await adminUpdateGrinder(item.matchedGrinderId, {
          photo: uploaded.url,
          photoThumb: uploaded.thumbUrl,
        });
        if (ok) {
          successCount++;
          setBulkItems((prev) =>
            prev.map((x) =>
              x.id === item.id
                ? { ...x, status: 'done', message: `تم (${Math.round(uploaded.bytes / 1024)} KB)` }
                : x
            )
          );
        } else {
          failCount++;
          setBulkItems((prev) =>
            prev.map((x) => (x.id === item.id ? { ...x, status: 'error', message: 'فشل حفظ الرابط' } : x))
          );
        }
      } catch (err) {
        failCount++;
        setBulkItems((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? { ...x, status: 'error', message: err instanceof Error ? err.message : 'فشل الرفع' }
              : x
          )
        );
      }
    }

    setBulkUploading(false);
    showToast(
      `الرفع الجماعي للصور: نجح ${successCount}${failCount ? `، فشل ${failCount}` : ''}.`,
      failCount > 0 && successCount === 0 ? 'error' : 'success'
    );
  };

  return (
    <div className="space-y-4">
      {/* Admin Actions Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={openCreateForm}
          className="min-h-[42px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>إضافة طاحونة</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowCsvPanel((v) => !v);
            setShowForm(false);
            setShowBulkPhotoPanel(false);
          }}
          className="min-h-[42px] px-3.5 rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1.5"
        >
          <FileSpreadsheet className="w-4 h-4 text-[#8E1B1B]" />
          <span>استيراد CSV</span>
        </button>
        <button
          type="button"
          onClick={handleExportCsv}
          className="min-h-[42px] px-3.5 rounded-xl border border-[#E6D8C6] bg-white text-[#2A1A14] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#C49A3F]"
        >
          <Download className="w-4 h-4 text-[#8E1B1B]" />
          <span>تصدير CSV ({grinders.length})</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setShowBulkPhotoPanel((v) => !v);
            setShowForm(false);
            setShowCsvPanel(false);
          }}
          className="min-h-[42px] px-3.5 rounded-xl border border-[#E6D8C6] bg-white text-[#2A1A14] text-xs font-semibold inline-flex items-center gap-1.5 hover:border-[#C49A3F]"
        >
          <Images className="w-4 h-4 text-[#8E1B1B]" />
          <span>رفع صور جماعي</span>
        </button>
      </div>

      {/* CSV Import Panel (Item 17) */}
      {showCsvPanel && (
        <div className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-sm font-bold text-[#2A1A14]">استيراد CSV للطواحين</h3>
              <p className="text-xs text-[#7A675C]">
                يدعم UTF-8 مع BOM. المطابقة حسب model (الخانة الفارغة لا تمسح قيمة موجودة).
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => downloadCsvFile(generateGrindersCsvTemplate(), 'iqc-grinders-template.csv')}
                className="min-h-[36px] px-2.5 rounded-lg border border-[#C49A3F] bg-[#F6EDE0] text-[11px] font-semibold inline-flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5 text-[#8E1B1B]" />
                <span>نموذج CSV</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCsvPanel(false)}
                aria-label="إغلاق"
                className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-[#F6EDE0] flex items-center justify-center text-[#7A675C]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <label className="flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs font-semibold text-[#2A1A14] cursor-pointer hover:bg-[#F6EDE0]">
            <Upload className="w-4 h-4 text-[#8E1B1B]" />
            <span>اختر ملف CSV للطواحين (UTF-8 / BOM)</span>
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleCsvFileChange} />
          </label>

          <textarea
            rows={4}
            dir="ltr"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="model,brand,type,unit,clicks_per_rotation,espresso_min,espresso_max,..."
            className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs font-mono"
          />

          {csvPreview && (
            <div className="space-y-2.5">
              {csvPreview.headerError ? (
                <p className="text-xs text-[#8E1B1B] bg-[#FBEAEA] p-2.5 rounded-xl font-semibold">
                  {csvPreview.headerError}
                </p>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-3 text-xs font-bold tabular-nums">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      جديد: {csvPreview.counts.newCount}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200">
                      <Edit3 className="w-3.5 h-3.5" />
                      تحديث: {csvPreview.counts.updateCount}
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                      <AlertCircle className="w-3.5 h-3.5" />
                      خطأ: {csvPreview.counts.errorCount}
                    </span>
                  </div>

                  <div className="max-h-60 overflow-y-auto border border-[#E6D8C6] rounded-xl divide-y divide-[#E6D8C6] bg-white text-xs">
                    {csvPreview.rows.slice(0, 60).map((row) => {
                      const sampleRange = row.mergedGrinder?.ranges
                        ? GRINDER_RANGE_METHODS.map((m) => {
                            const f = formatGrinderMethodRange(row.mergedGrinder?.ranges?.[m.key]);
                            return f ? `${m.shortLabel}: ${f}` : '';
                          })
                            .filter(Boolean)
                            .slice(0, 3)
                            .join(' · ')
                        : '';
                      return (
                        <div
                          key={`${row.rowNumber}_${row.model}`}
                          className={`px-3 py-2 flex items-start justify-between gap-2 ${
                            row.status === 'error' ? 'bg-rose-50/70' : ''
                          }`}
                        >
                          <div className="min-w-0 space-y-0.5">
                            <div className="font-bold text-[#2A1A14]">
                              سطر {row.rowNumber}: {row.model}
                              {row.brand ? ` — ${row.brand}` : ''}
                              {row.type ? ` (${row.type})` : ''}
                            </div>
                            {row.error ? (
                              <div className="text-rose-700">{row.error}</div>
                            ) : sampleRange ? (
                              <div className="text-[11px] text-[#7A675C] tabular-nums">{sampleRange}</div>
                            ) : null}
                          </div>
                          <span
                            className={`px-2 py-0.5 rounded-lg text-[10px] font-bold shrink-0 ${
                              row.status === 'new'
                                ? 'bg-emerald-50 text-emerald-700'
                                : row.status === 'update'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {row.status === 'new' ? 'جديد' : row.status === 'update' ? 'تحديث' : 'خطأ'}
                          </span>
                        </div>
                      );
                    })}
                    {csvPreview.rows.length > 60 && (
                      <div className="px-3 py-2 text-center text-[#7A675C]">
                        ... و {csvPreview.rows.length - 60} صف إضافي
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={
                      csvImporting || csvPreview.counts.newCount + csvPreview.counts.updateCount === 0
                    }
                    onClick={() => void handleConfirmCsvImport()}
                    className="w-full min-h-[46px] rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414] disabled:opacity-50"
                  >
                    {csvImporting && csvProgress
                      ? `جارٍ الحفظ (${csvProgress.done} / ${csvProgress.total})...`
                      : `حفظ التغييرات (${csvPreview.counts.newCount} جديد + ${csvPreview.counts.updateCount} تحديث)`}
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Bulk Photo Upload Panel (Item 16.ج) */}
      {showBulkPhotoPanel && (
        <div className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
                رفع صور جماعي للطواحين (WebP 400px وأقل من 40KB)
              </h3>
              <p className="text-xs text-[#7A675C]">
                يطابق اسم الملف تلقائياً مع اسم الموديل (مثال: Comandante C40 MK4.png أو c40-mk4.webp).
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowBulkPhotoPanel(false)}
              aria-label="إغلاق"
              className="min-w-[36px] min-h-[36px] rounded-lg hover:bg-[#F6EDE0] flex items-center justify-center text-[#7A675C]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <label className="flex items-center justify-center gap-2 min-h-[46px] px-4 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs font-semibold text-[#2A1A14] cursor-pointer hover:bg-[#F6EDE0]">
            <Images className="w-4 h-4 text-[#8E1B1B]" />
            <span>اختر عدة صور للطواحين دفعة واحدة</span>
            <input
              type="file"
              accept="image/*"
              multiple
              className="hidden"
              onChange={handleSelectBulkPhotos}
            />
          </label>

          {bulkItems.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                <span className="text-emerald-700">
                  مطابقة تلقائية: {bulkItems.filter((i) => i.matchedGrinderId).length}
                </span>
                <span className="text-amber-700">
                  غير مطابقة: {bulkItems.filter((i) => !i.matchedGrinderId).length}
                </span>
              </div>

              <div className="max-h-64 overflow-y-auto border border-[#E6D8C6] rounded-xl divide-y divide-[#E6D8C6] bg-white text-xs">
                {bulkItems.map((item) => (
                  <div key={item.id} className="p-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-mono text-[11px] font-bold text-[#2A1A14] truncate" dir="ltr">
                        {item.filename}
                      </div>
                      {item.message && (
                        <div
                          className={`text-[11px] ${
                            item.status === 'error'
                              ? 'text-rose-700'
                              : item.status === 'done'
                              ? 'text-emerald-700'
                              : 'text-[#7A675C]'
                          }`}
                        >
                          {item.message}
                        </div>
                      )}
                    </div>
                    <select
                      aria-label={`اختر طاحونة للصورة ${item.filename}`}
                      value={item.matchedGrinderId}
                      disabled={bulkUploading || item.status === 'done'}
                      onChange={(e) =>
                        setBulkItems((prev) =>
                          prev.map((x) =>
                            x.id === item.id ? { ...x, matchedGrinderId: e.target.value, autoMatched: false } : x
                          )
                        )
                      }
                      className="min-h-[36px] rounded-lg border border-[#E6D8C6] bg-[#FFFDF9] px-2 text-xs max-w-xs"
                    >
                      <option value="">— غير مطابق (تخطّي) —</option>
                      {grinders.map((g) => (
                        <option key={g.id} value={g.id}>
                          {g.brand} — {g.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>

              <button
                type="button"
                disabled={
                  bulkUploading ||
                  bulkItems.filter((i) => i.matchedGrinderId && i.status !== 'done').length === 0
                }
                onClick={() => void handleRunBulkPhotoUpload()}
                className="w-full min-h-[46px] rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414] disabled:opacity-50"
              >
                {bulkUploading
                  ? 'جارٍ ضغط ورفع الصور...'
                  : `بدء الرفع الجماعي (${bulkItems.filter((i) => i.matchedGrinderId && i.status !== 'done').length} صورة)`}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Add / Edit Single Grinder Form (Items 16.ج, 16.د, 16.و) */}
      {showForm && (
        <form
          onSubmit={handleSaveGrinder}
          className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3.5"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
              {editing ? `تعديل الطاحونة: ${editing.name}` : 'إضافة طاحونة جديدة'}
            </h3>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditing(null);
              }}
              className="text-xs text-[#7A675C] px-2 min-h-[36px]"
            >
              إلغاء
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-medium mb-1">اسم الموديل (model) *</label>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Comandante C40 MK4"
                className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">الماركة (brand) *</label>
              <input
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Comandante"
                className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">النوع (type)</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value as GrinderType)}
                className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {GRINDER_TYPES.map((gt) => (
                  <option key={gt} value={gt}>
                    {gt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium mb-1">وحدة القياس (unit)</label>
              <input
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="كليك / رقم / درجة"
                className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">درجات لكل دورة (clicks_per_rotation)</label>
              <input
                value={clicksPerRotation}
                onChange={(e) => setClicksPerRotation(e.target.value)}
                placeholder="مثال: 40"
                className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
          </div>

          {/* Per-method ranges */}
          <div className="space-y-2 pt-1">
            <div className="text-xs font-bold text-[#2A1A14]">
              مدى الدرجات لكل طريقة تحضير (قيم نصية تقبل مثل 9E — اترك max فارغاً لعرض +)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {GRINDER_RANGE_METHODS.map((m) => (
                <div key={m.key} className="p-2.5 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-1.5">
                  <div className="text-xs font-semibold text-[#2A1A14]">{m.labelAr}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={rangeDraft[m.key]?.min || ''}
                      onChange={(e) =>
                        setRangeDraft((prev) => ({
                          ...prev,
                          [m.key]: { ...prev[m.key], min: e.target.value },
                        }))
                      }
                      placeholder="من (min)"
                      className="min-h-[38px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                    />
                    <input
                      value={rangeDraft[m.key]?.max || ''}
                      onChange={(e) =>
                        setRangeDraft((prev) => ({
                          ...prev,
                          [m.key]: { ...prev[m.key], max: e.target.value },
                        }))
                      }
                      placeholder="إلى (max)"
                      className="min-h-[38px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-xs font-medium mb-1">نوع المصدر (source_type)</label>
              <input
                value={sourceType}
                onChange={(e) => setSourceType(e.target.value)}
                placeholder="official / manufacturer / guide"
                className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">رابط المصدر (source_url — https فقط)</label>
              <input
                dir="ltr"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                placeholder="https://..."
                className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">ملاحظة (note)</label>
            <textarea
              rows={2}
              maxLength={500}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ملاحظات المعايرة أو نقطة الصفر..."
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
            />
          </div>

          {/* Grinder Photo (WebP 400px <40KB) */}
          <div className="flex flex-wrap items-center gap-3 pt-1">
            {photo ? (
              <AppImage
                src={photo}
                alt={name || 'صورة الطاحونة'}
                className="w-16 h-16 rounded-xl object-contain bg-white p-1 border border-[#E6D8C6]"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-[#F6EDE0] flex items-center justify-center text-[#8E1B1B]/50">
                <Coffee className="w-6 h-6" />
              </div>
            )}
            <label className="min-h-[40px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
              <ImagePlus className="w-4 h-4" />
              <span>{uploadingPhoto ? 'جارٍ الضغط والرفع...' : photo ? 'تغيير الصورة (WebP <40KB)' : 'رفع صورة (WebP <40KB)'}</span>
              <input
                type="file"
                accept="image/*"
                disabled={uploadingPhoto}
                onChange={handleSinglePhotoUpload}
                className="hidden"
              />
            </label>
            {photo && (
              <button
                type="button"
                onClick={() => setPhoto('')}
                className="text-xs font-semibold text-[#8E1B1B]"
              >
                حذف الصورة
              </button>
            )}
          </div>

          {formError && (
            <p className="text-xs text-[#8E1B1B] bg-[#FBEAEA] p-2.5 rounded-xl font-semibold" role="alert">
              {formError}
            </p>
          )}

          <button
            type="submit"
            disabled={saving || uploadingPhoto}
            className="w-full min-h-[46px] rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414] disabled:opacity-50"
          >
            {saving ? 'جارٍ الحفظ...' : editing ? 'حفظ التعديلات' : 'إضافة الطاحونة للدليل'}
          </button>
        </form>
      )}

      {/* Search, Brand/Type Filter & Sort */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
        <div className="relative sm:col-span-2 flex items-center">
          <Search className="w-4 h-4 text-[#7A675C] absolute start-3 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setVisibleCount(25);
            }}
            placeholder="بحث بالموديل أو الماركة..."
            className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white ps-9 pe-3 text-sm"
          />
        </div>
        <select
          aria-label="فلتر الماركة"
          value={brandFilter}
          onChange={(e) => {
            setBrandFilter(e.target.value);
            setVisibleCount(25);
          }}
          className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
        >
          <option value="الكل">كل الماركات ({uniqueBrands.length})</option>
          {uniqueBrands.map((b) => (
            <option key={b} value={b}>
              {b}
            </option>
          ))}
        </select>
        <div className="grid grid-cols-2 gap-1.5">
          <select
            aria-label="فلتر النوع"
            value={typeFilter}
            onChange={(e) => {
              setTypeFilter(e.target.value);
              setVisibleCount(25);
            }}
            className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2 text-xs"
          >
            <option value="الكل">كل الأنواع</option>
            {GRINDER_TYPES.map((gt) => (
              <option key={gt} value={gt}>
                {gt}
              </option>
            ))}
          </select>
          <select
            aria-label="ترتيب الطواحين"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as GrinderSortKey)}
            className="min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-2 text-xs"
          >
            <option value="name">بالاسم</option>
            <option value="brand">بالماركة</option>
            <option value="type">بالنوع</option>
            <option value="recipes_desc">الأكثر وصفات</option>
          </select>
        </div>
      </div>

      {/* Grinders List */}
      {filteredGrinders.length === 0 ? (
        <EmptyState title="لا توجد طواحين مطابقة" />
      ) : (
        <div className="space-y-2.5">
          {filteredGrinders.slice(0, visibleCount).map((g) => {
            const configuredCount = GRINDER_RANGE_METHODS.filter(
              (m) => g.ranges?.[m.key]?.min || g.ranges?.[m.key]?.max
            ).length;
            return (
              <div
                key={g.id}
                className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  {g.photo ? (
                    <AppImage
                      src={g.photoThumb || g.photo}
                      alt={g.name}
                      className="w-12 h-12 rounded-xl object-contain bg-white p-1 border border-[#E6D8C6] shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-xl bg-[#F6EDE0] flex items-center justify-center text-[#8E1B1B]/60 shrink-0">
                      <Coffee className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-[#2A1A14] truncate">{g.name}</div>
                    <div className="text-xs text-[#7A675C] flex flex-wrap items-center gap-1.5">
                      <span>{g.brand} · {g.type}</span>
                      {configuredCount > 0 && (
                        <span className="px-2 py-0.5 rounded-md bg-[#E6F4EA] text-[#1E6B3A] text-[10px] font-bold">
                          {configuredCount} مدى مضاف
                        </span>
                      )}
                      {g.unit && (
                        <span className="px-1.5 py-0.5 rounded bg-[#F6EDE0] text-[10px] text-[#5A463B]">
                          {g.unit}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openEditForm(g)}
                    className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-[#F6EDE0] text-xs font-semibold text-[#2A1A14] inline-flex items-center gap-1"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>تعديل</span>
                  </button>
                  {confirmDeleteId === g.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === g.id}
                        onClick={async () => {
                          setBusyId(g.id);
                          await adminDeleteGrinder(g.id);
                          setBusyId(null);
                          setConfirmDeleteId(null);
                        }}
                        className="min-h-[38px] px-3 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold"
                      >
                        تأكيد
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="min-h-[38px] px-2 rounded-lg border border-[#E6D8C6] text-xs text-[#7A675C]"
                      >
                        إلغاء
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(g.id)}
                      className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-[#8E1B1B] text-xs font-semibold inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {filteredGrinders.length > visibleCount && (
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + 25)}
              className="w-full min-h-[44px] rounded-xl border border-[#C49A3F] bg-[#FFFDF9] text-[#8E1B1B] text-sm font-semibold"
            >
              عرض المزيد ({filteredGrinders.length - visibleCount} طاحونة متبقية)
            </button>
          )}
        </div>
      )}
    </div>
  );
};
