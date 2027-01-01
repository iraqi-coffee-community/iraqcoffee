import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Clock,
  History,
  Search,
  ShieldOff,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { getEffectivePlaceOwnership, getPlaceOwnerUid, OwnablePlaceLike } from '../../lib/ownershipLogic';
import { PlaceEntityType } from '../../types';

interface AdminPlaceOwnershipModalProps {
  entityType: PlaceEntityType;
  place: OwnablePlaceLike;
  onClose: () => void;
}

export const AdminPlaceOwnershipModal: React.FC<AdminPlaceOwnershipModalProps> = ({
  entityType,
  place,
  onClose,
}) => {
  const {
    members,
    placeAuditLogs,
    auditLogsHasMore,
    loadingMoreAuditLogs,
    loadMoreAuditLogs,
    adminTransferPlaceOwnership,
    adminRevokePlaceOwnership,
    updatePlaceManagers,
    t,
  } = useApp();

  const [tab, setTab] = useState<'ownership' | 'managers' | 'audit'>('ownership');
  const [ownerSearch, setOwnerSearch] = useState('');
  const [managerSearch, setManagerSearch] = useState('');
  const [busy, setBusy] = useState(false);

  useModalBackHandler(true, onClose, `admin-ownership-${place.id}`);

  const ownerUid = getPlaceOwnerUid(place);
  const effectiveOwnership = getEffectivePlaceOwnership(place);
  const currentOwner = ownerUid ? members.find((m) => m.id === ownerUid) || null : null;
  const currentManagers = Array.isArray(place.managers) ? place.managers : [];

  const ownerCandidates = useMemo(() => {
    const q = ownerSearch.trim().toLowerCase();
    return members
      .filter((m) => m.id !== ownerUid)
      .filter((m) => {
        if (!q) return true;
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.memberNumber.toLowerCase().includes(q) ||
          m.governorate.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [members, ownerUid, ownerSearch]);

  const managerCandidates = useMemo(() => {
    const q = managerSearch.trim().toLowerCase();
    return members
      .filter((m) => m.id !== ownerUid && !currentManagers.includes(m.id))
      .filter((m) => {
        if (!q) return true;
        return (
          m.fullName.toLowerCase().includes(q) ||
          m.memberNumber.toLowerCase().includes(q) ||
          m.governorate.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [members, ownerUid, currentManagers, managerSearch]);

  const logsForPlace = useMemo(
    () =>
      placeAuditLogs
        .filter((l) => l.entityType === entityType && l.entityId === place.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    [placeAuditLogs, entityType, place.id]
  );

  const handleTransfer = async (memberId: string) => {
    setBusy(true);
    await adminTransferPlaceOwnership(entityType, place.id, memberId);
    setBusy(false);
    setOwnerSearch('');
  };

  const handleRevoke = async () => {
    setBusy(true);
    await adminRevokePlaceOwnership(entityType, place.id);
    setBusy(false);
  };

  const handleAddManager = async (memberId: string) => {
    if (currentManagers.length >= 3) return;
    setBusy(true);
    await updatePlaceManagers(entityType, place.id, [...currentManagers, memberId]);
    setBusy(false);
    setManagerSearch('');
  };

  const handleRemoveManager = async (memberId: string) => {
    setBusy(true);
    await updatePlaceManagers(
      entityType,
      place.id,
      currentManagers.filter((id) => id !== memberId)
    );
    setBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-modal-backdrop"
      role="dialog"
      aria-modal="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-lg p-5 space-y-4 safe-modal-panel">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="font-heading text-base font-bold text-[#2A1A14]">
              الملكية وسجل التعديلات — {place.name}
            </h3>
            <p className="text-xs text-[#7A675C]">
              الحالة الحالية:{' '}
              <strong>
                {effectiveOwnership === 'claimed'
                  ? 'يديرها المالك'
                  : effectiveOwnership === 'claim_pending'
                  ? 'طلب ملكية قيد المراجعة'
                  : 'بلا مالك (أضافته الإدارة)'}
              </strong>
            </p>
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

        {/* Sub-tabs */}
        <div className="flex flex-wrap gap-1.5 border-b border-[#E6D8C6] pb-2">
          <button
            type="button"
            onClick={() => setTab('ownership')}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'ownership' ? 'bg-[#8E1B1B] text-white' : 'bg-[#F6EDE0] text-[#2A1A14]'
            }`}
          >
            <ArrowLeftRight className="w-3.5 h-3.5" />
            <span>نقل / سحب الملكية</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('managers')}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'managers' ? 'bg-[#8E1B1B] text-white' : 'bg-[#F6EDE0] text-[#2A1A14]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>المديرون ({currentManagers.length}/3)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('audit')}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 ${
              tab === 'audit' ? 'bg-[#8E1B1B] text-white' : 'bg-[#F6EDE0] text-[#2A1A14]'
            }`}
          >
            <History className="w-3.5 h-3.5" />
            <span>سجل التعديلات ({logsForPlace.length})</span>
          </button>
        </div>

        {tab === 'ownership' && (
          <div className="space-y-4">
            <div className="p-3 rounded-xl bg-white border border-[#E6D8C6] flex items-center justify-between gap-2">
              <div className="text-xs">
                <p className="text-[#7A675C]">المالك الحالي:</p>
                <p className="font-bold text-[#2A1A14] mt-0.5">
                  {currentOwner
                    ? `${currentOwner.fullName} (${currentOwner.memberNumber})`
                    : ownerUid
                    ? ownerUid
                    : 'بلا مالك (أضافته الإدارة)'}
                </p>
              </div>
              {ownerUid && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleRevoke()}
                  className="min-h-[38px] px-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-800 text-xs font-semibold hover:bg-rose-100 inline-flex items-center gap-1"
                >
                  <ShieldOff className="w-3.5 h-3.5" />
                  <span>سحب الملكية</span>
                </button>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-semibold text-[#2A1A14]">
                نقل الملكية مباشرة إلى عضو (ابحث بالاسم أو رقم العضوية IQC)
              </label>
              <p className="text-[11px] text-[#7A675C]">
                نقل الملكية يحافظ تلقائياً على جميع التقييمات والعروض والمحاصيل وأختام الجواز.
              </p>
              <div className="relative">
                <Search className="w-4 h-4 text-[#7A675C] absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={ownerSearch}
                  onChange={(e) => setOwnerSearch(e.target.value)}
                  placeholder="ابحث بالاسم أو IQC-000..."
                  className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white pr-9 pl-3 text-sm"
                />
              </div>
              <div className="max-h-52 overflow-y-auto space-y-1.5">
                {ownerCandidates.map((m) => (
                  <div
                    key={m.id}
                    className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#E6D8C6]"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#2A1A14] truncate">{m.fullName}</p>
                      <p className="text-[11px] text-[#7A675C]">
                        {m.memberNumber} · {m.governorate}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleTransfer(m.id)}
                      className="min-h-[34px] px-3 rounded-lg bg-[#8E1B1B] text-white text-xs font-semibold hover:bg-[#6F1414] inline-flex items-center gap-1"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>نقل له</span>
                    </button>
                  </div>
                ))}
                {ownerCandidates.length === 0 && (
                  <p className="text-xs text-[#7A675C] text-center py-3">
                    لا توجد نتائج مطابقة.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'managers' && (
          <div className="space-y-3">
            {currentManagers.length === 0 ? (
              <p className="text-xs text-[#7A675C] p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6]">
                لا يوجد مديرون مضافون حالياً لهذا المكان.
              </p>
            ) : (
              <div className="space-y-1.5">
                {currentManagers.map((mUid) => {
                  const member = members.find((m) => m.id === mUid);
                  return (
                    <div
                      key={mUid}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white border border-[#E6D8C6]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#2A1A14] truncate">
                          {member?.fullName || mUid}
                        </p>
                        {member?.memberNumber && (
                          <p className="text-[11px] text-[#7A675C]" dir="ltr">
                            {member.memberNumber}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleRemoveManager(mUid)}
                        className="min-h-[34px] px-2.5 rounded-lg text-xs text-[#8E1B1B] hover:bg-[#8E1B1B]/10 inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>إزالة</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {currentManagers.length < 3 && (
              <div className="space-y-2 pt-2 border-t border-[#E6D8C6]">
                <div className="relative">
                  <Search className="w-4 h-4 text-[#7A675C] absolute right-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={managerSearch}
                    onChange={(e) => setManagerSearch(e.target.value)}
                    placeholder="ابحث لإضافة مدير (الاسم أو رقم IQC)..."
                    className="w-full min-h-[40px] rounded-xl border border-[#E6D8C6] bg-white pr-9 pl-3 text-sm"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1">
                  {managerCandidates.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 p-2 rounded-xl bg-white border border-[#E6D8C6]/70"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[#2A1A14] truncate">{m.fullName}</p>
                        <p className="text-[11px] text-[#7A675C]">
                          {m.memberNumber} · {m.governorate}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleAddManager(m.id)}
                        className="min-h-[34px] px-3 rounded-lg bg-[#8E1B1B] text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>إضافة</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {tab === 'audit' && (
          <div className="max-h-72 overflow-y-auto space-y-2">
            {logsForPlace.length === 0 ? (
              <p className="text-xs text-[#7A675C] text-center py-6">
                لا توجد تعديلات مسجلة لهذا المكان بعد.
              </p>
            ) : (
              logsForPlace.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl bg-white border border-[#E6D8C6] space-y-1 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#2A1A14]">{log.actorName}</span>
                    <span className="text-[11px] text-[#7A675C] inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {log.createdAt.slice(0, 16).replace('T', ' ')}
                    </span>
                  </div>
                  <p className="text-[#2A1A14]">{log.summary}</p>
                  {log.changedFields.length > 0 && (
                    <p className="text-[10px] text-[#7A675C]" dir="ltr">
                      Fields: {log.changedFields.join(', ')}
                    </p>
                  )}
                </div>
              ))
            )}
            {auditLogsHasMore && (
              <button
                type="button"
                disabled={loadingMoreAuditLogs}
                onClick={() => void loadMoreAuditLogs()}
                className="w-full min-h-[40px] rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#8E1B1B] hover:border-[#C49A3F] disabled:opacity-60"
              >
                {loadingMoreAuditLogs ? t.common.loadingMore : t.common.loadMore}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
