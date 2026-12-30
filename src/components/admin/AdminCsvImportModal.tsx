import React, { useMemo, useState } from 'react';
import { AlertCircle, CheckCircle2, Download, FileSpreadsheet, Upload, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { generatePlacesCsvTemplate, parsePlacesCsv } from '../../lib/ownershipLogic';
import { PlaceEntityType } from '../../types';

interface AdminCsvImportModalProps {
  onClose: () => void;
}

export const AdminCsvImportModal: React.FC<AdminCsvImportModalProps> = ({ onClose }) => {
  const { hasAdminPerm, adminBulkImportPlacesCsv } = useApp();

  const availableTypes: { id: PlaceEntityType; label: string }[] = [
    ...(hasAdminPerm('manage_cafes') ? [{ id: 'cafe' as const, label: 'كافيهات' }] : []),
    ...(hasAdminPerm('manage_suppliers') ? [{ id: 'supplier' as const, label: 'مجهّزون' }] : []),
    ...(hasAdminPerm('manage_roasteries') ? [{ id: 'roastery' as const, label: 'محامص' }] : []),
  ];

  const [entityType, setEntityType] = useState<PlaceEntityType>(availableTypes[0]?.id || 'cafe');
  const [csvText, setCsvText] = useState('');
  const [importing, setImporting] = useState(false);

  useModalBackHandler(true, onClose, 'admin-csv-import');

  const parsedRows = useMemo(() => {
    if (!csvText.trim()) return [];
    return parsePlacesCsv(entityType, csvText);
  }, [entityType, csvText]);

  const validRows = useMemo(() => parsedRows.filter((r) => r.valid && r.data), [parsedRows]);
  const invalidRows = useMemo(() => parsedRows.filter((r) => !r.valid), [parsedRows]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setCsvText(String(reader.result || ''));
    reader.readAsText(file, 'UTF-8');
  };

  const handleDownloadTemplate = () => {
    const content = generatePlacesCsvTemplate(entityType);
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `iqc-${entityType}-template.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImport = async (publishMode: 'draft' | 'approved') => {
    if (validRows.length === 0) return;
    setImporting(true);
    const rows = validRows.map((r) => r.data as Record<string, unknown>);
    const res = await adminBulkImportPlacesCsv(entityType, rows, publishMode);
    setImporting(false);
    if (res.created > 0) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-2xl p-5 my-auto space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-5 h-5 text-[#8E1B1B]" />
            <div>
              <h2 className="font-heading text-base font-bold text-[#2A1A14]">
                استيراد جماعي من ملف CSV
              </h2>
              <p className="text-xs text-[#7A675C]">
                يدعم استيراد الكافيهات والمجهّزين والمحامص (تُحفظ بلا مالك مع إمكانية النشر أو المسودة).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7A675C] hover:bg-[#F6EDE0]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Entity type pills */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex gap-1.5">
            {availableTypes.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setEntityType(t.id)}
                className={`min-h-[38px] px-3.5 rounded-xl text-xs font-semibold border ${
                  entityType === t.id
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-white text-[#2A1A14] border-[#E6D8C6]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleDownloadTemplate}
            className="min-h-[38px] px-3 rounded-xl border border-[#C49A3F] bg-[#F6EDE0] text-xs font-semibold text-[#2A1A14] inline-flex items-center gap-1.5 hover:bg-[#E6D8C6]"
          >
            <Download className="w-3.5 h-3.5 text-[#8E1B1B]" />
            <span>تحميل نموذج CSV</span>
          </button>
        </div>

        {/* File picker + raw paste */}
        <div className="space-y-2">
          <label className="flex items-center justify-center gap-2 min-h-[48px] px-4 rounded-xl border border-dashed border-[#C49A3F] bg-[#F6EDE0]/50 text-xs font-medium text-[#2A1A14] cursor-pointer hover:bg-[#F6EDE0]">
            <Upload className="w-4 h-4 text-[#8E1B1B]" />
            <span>اختر ملف CSV من جهازك (UTF-8)</span>
            <input type="file" accept=".csv,text/csv" className="hidden" onChange={handleFileUpload} />
          </label>
          <textarea
            rows={5}
            dir="ltr"
            value={csvText}
            onChange={(e) => setCsvText(e.target.value)}
            placeholder="أو الصق محتوى CSV هنا مباشرة (السطر الأول يجب أن يحتوي أسماء الأعمدة بالعربية أو الإنجليزية)..."
            className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-xs font-mono"
          />
        </div>

        {/* Preview & validation summary */}
        {parsedRows.length > 0 && (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                صفوف صالحة: {validRows.length}
              </span>
              {invalidRows.length > 0 && (
                <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                  <AlertCircle className="w-4 h-4" />
                  صفوف بها أخطاء (سيتم تجاهلها): {invalidRows.length}
                </span>
              )}
            </div>

            <div className="max-h-48 overflow-y-auto border border-[#E6D8C6] rounded-xl divide-y divide-[#E6D8C6] bg-white text-xs">
              {parsedRows.slice(0, 30).map((row) => (
                <div
                  key={row.rowNumber}
                  className={`px-3 py-2 flex items-center justify-between gap-2 ${
                    row.valid ? '' : 'bg-rose-50/70'
                  }`}
                >
                  <span className="font-medium text-[#2A1A14]">
                    سطر {row.rowNumber}:{' '}
                    {row.valid && row.data
                      ? `${String((row.data as { name?: string }).name || '')} — ${String(
                          (row.data as { governorate?: string; city?: string }).governorate ||
                            (row.data as { city?: string }).city ||
                            ''
                        )}`
                      : row.error}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold ${
                      row.valid ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {row.valid ? 'جاهز' : 'خطأ'}
                  </span>
                </div>
              ))}
              {parsedRows.length > 30 && (
                <div className="px-3 py-2 text-center text-[#7A675C]">
                  ... و {parsedRows.length - 30} صف إضافي
                </div>
              )}
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6D8C6]">
          <button
            type="button"
            disabled={importing || validRows.length === 0}
            onClick={() => void handleImport('draft')}
            className="flex-1 min-h-[46px] px-4 rounded-xl border border-[#C49A3F] bg-[#F6EDE0] text-[#2A1A14] text-sm font-semibold hover:bg-[#E6D8C6] disabled:opacity-50"
          >
            {importing ? 'جارٍ الاستيراد...' : `استيراد كمسودات (${validRows.length})`}
          </button>
          <button
            type="button"
            disabled={importing || validRows.length === 0}
            onClick={() => void handleImport('approved')}
            className="flex-1 min-h-[46px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-50"
          >
            {importing ? 'جارٍ الاستيراد...' : `استيراد ونشر مباشرة (${validRows.length})`}
          </button>
        </div>
      </div>
    </div>
  );
};
