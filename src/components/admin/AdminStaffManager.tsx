import React, { useState } from 'react';
import { Check, Crown, Edit3, ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ADMIN_PERMISSION_META, ALL_ADMIN_PERMISSIONS } from '../../lib/coffeeLogic';
import { AdminPermission, AdminRole, AdminStaffRecord } from '../../types';

export const AdminStaffManager: React.FC = () => {
  const {
    firebaseUser,
    members,
    adminStaff,
    adminUpsertStaff,
    adminRemoveStaff,
    showToast,
  } = useApp();

  const [selectedMemberId, setSelectedMemberId] = useState('');
  const [targetUid, setTargetUid] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<AdminRole>('moderator');
  const [permissions, setPermissions] = useState<AdminPermission[]>(['manage_market', 'manage_cafes']);
  const [saving, setSaving] = useState(false);
  const [confirmRemoveUid, setConfirmRemoveUid] = useState<string | null>(null);
  const [editingUid, setEditingUid] = useState<string | null>(null);

  const togglePerm = (perm: AdminPermission) => {
    setPermissions((prev) =>
      prev.includes(perm) ? prev.filter((p) => p !== perm) : [...prev, perm]
    );
  };

  const resetForm = () => {
    setSelectedMemberId('');
    setTargetUid('');
    setDisplayName('');
    setEmail('');
    setRole('moderator');
    setPermissions(['manage_market', 'manage_cafes']);
    setEditingUid(null);
  };

  const handlePickMember = (memberId: string) => {
    setSelectedMemberId(memberId);
    const m = members.find((x) => x.id === memberId);
    if (!m) return;
    setTargetUid(m.id);
    setDisplayName(m.fullName);
    setEmail(m.email || '');
    const existing = adminStaff.find((s) => s.uid === m.id);
    if (existing) {
      setRole(existing.role);
      setPermissions(existing.permissions);
      setEditingUid(existing.uid);
    } else {
      setEditingUid(null);
    }
  };

  const handleLoadForEdit = (staff: AdminStaffRecord) => {
    setEditingUid(staff.uid);
    setSelectedMemberId(members.some((m) => m.id === staff.uid) ? staff.uid : '');
    setTargetUid(staff.uid);
    setDisplayName(staff.displayName);
    setEmail(staff.email);
    setRole(staff.role);
    setPermissions(staff.role === 'super_admin' ? [...ALL_ADMIN_PERMISSIONS] : [...staff.permissions]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUid = targetUid.trim();
    if (!cleanUid) {
      showToast('يرجى اختيار عضو مسجل أو إدخال معرّف المستخدم (UID).', 'error');
      return;
    }
    if (role === 'moderator' && permissions.length === 0) {
      showToast('يرجى تحديد صلاحية واحدة على الأقل للمشرف.', 'error');
      return;
    }
    setSaving(true);
    try {
      const ok = await adminUpsertStaff({
        uid: cleanUid,
        displayName: displayName.trim() || 'مشرف',
        email: email.trim(),
        role,
        permissions: role === 'super_admin' ? [...ALL_ADMIN_PERMISSIONS] : permissions,
      });
      if (ok) {
        resetForm();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <section data-testid="admin-staff-manager" className="space-y-4">
      {/* Info banner */}
      <div className="bg-[#FFFDF9] border border-[#C49A3F]/60 rounded-2xl p-4 flex items-start gap-3">
        <Crown className="w-5 h-5 text-[#C49A3F] shrink-0 mt-0.5" />
        <div className="space-y-1">
          <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
            تعيين أدمنية ومشرفين بصلاحيات مخصصة
          </h3>
          <p className="text-xs text-[#7A675C] leading-relaxed">
            يمكنك اختيار أي عضو مسجّل ومنحه صلاحيات محددة فقط (مثل قبول وتعديل سوق المستعمل أو الكافيهات) دون إعطائه صلاحية كاملة على باقي الموقع. كل صلاحية محمية مباشرة بقواعد Firestore الأمنية.
          </p>
        </div>
      </div>

      {/* Add / Edit Staff Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-4"
      >
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
            <UserPlus className="w-4 h-4 text-[#C49A3F]" />
            <span>{editingUid ? 'تعديل صلاحيات المشرف' : 'إضافة مشرف / أدمن جديد'}</span>
          </h4>
          {editingUid && (
            <button
              type="button"
              onClick={resetForm}
              className="text-xs font-semibold text-[#7A675C] hover:text-[#2A1A14]"
            >
              إلغاء التعديل
            </button>
          )}
        </div>

        {/* Member dropdown picker */}
        <div className="space-y-1.5">
          <label htmlFor="staff-member-select" className="block text-xs font-bold text-[#2A1A14]">
            1) اختر من الأعضاء المسجّلين (تعبئة تلقائية)
          </label>
          <select
            id="staff-member-select"
            value={selectedMemberId}
            onChange={(e) => handlePickMember(e.target.value)}
            className="w-full min-h-[46px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
          >
            <option value="">— اختر عضواً من مجتمع القهوة العراقي —</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.fullName} ({m.memberNumber} · {m.governorate}{m.email ? ` · ${m.email}` : ''})
              </option>
            ))}
          </select>
        </div>

        {/* UID + Display Name + Email */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div>
            <label htmlFor="staff-uid" className="block text-[11px] font-semibold text-[#7A675C] mb-1">
              معرّف الحساب (Firebase UID)
            </label>
            <input
              id="staff-uid"
              dir="ltr"
              required
              value={targetUid}
              onChange={(e) => setTargetUid(e.target.value)}
              placeholder="مثال: aB3x9..."
              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs font-mono text-left"
            />
          </div>
          <div>
            <label htmlFor="staff-name" className="block text-[11px] font-semibold text-[#7A675C] mb-1">
              الاسم الظاهر للمشرف
            </label>
            <input
              id="staff-name"
              required
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="مثال: مصطفى علي"
              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
            />
          </div>
          <div>
            <label htmlFor="staff-email" className="block text-[11px] font-semibold text-[#7A675C] mb-1">
              البريد الإلكتروني (اختياري للمراجعة)
            </label>
            <input
              id="staff-email"
              dir="ltr"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="moderator@gmail.com"
              className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs text-left"
            />
          </div>
        </div>

        {/* Role Selector */}
        <div className="space-y-1.5">
          <span className="block text-xs font-bold text-[#2A1A14]">2) مستوى الدور</span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setRole('moderator')}
              className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-start transition-colors ${
                role === 'moderator'
                  ? 'bg-[#F6EDE0] border-[#8E1B1B] text-[#2A1A14]'
                  : 'bg-white border-[#E6D8C6] text-[#7A675C]'
              }`}
            >
              <div className="text-xs font-bold">مشرف بصلاحيات محددة</div>
              <div className="text-[11px] text-[#7A675C]">
                يرى ويتحكم فقط بالأقسام التي تختارها له أدناه
              </div>
            </button>
            <button
              type="button"
              onClick={() => {
                setRole('super_admin');
                setPermissions([...ALL_ADMIN_PERMISSIONS]);
              }}
              className={`min-h-[48px] px-3.5 py-2 rounded-xl border text-start transition-colors ${
                role === 'super_admin'
                  ? 'bg-[#FFF5DC] border-[#C49A3F] text-[#2A1A14]'
                  : 'bg-white border-[#E6D8C6] text-[#7A675C]'
              }`}
            >
              <div className="text-xs font-bold">إدارة عليا كاملة (Super Admin)</div>
              <div className="text-[11px] text-[#7A675C]">
                كامل الصلاحيات بما فيها إدارة المشرفين وحذف الأعضاء
              </div>
            </button>
          </div>
        </div>

        {/* Granular Permissions Checkboxes */}
        {role === 'moderator' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-[#2A1A14]">3) حدد الصلاحيات بدقة</span>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setPermissions(['manage_market', 'manage_cafes'])}
                  className="px-2.5 py-1 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[11px] font-semibold text-[#2A1A14]"
                >
                  المستعمل + الكافيهات
                </button>
                <button
                  type="button"
                  onClick={() => setPermissions(['manage_content'])}
                  className="px-2.5 py-1 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[11px] font-semibold text-[#2A1A14]"
                >
                  المحتوى والفعاليات فقط
                </button>
                <button
                  type="button"
                  onClick={() => setPermissions([...ALL_ADMIN_PERMISSIONS])}
                  className="px-2.5 py-1 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[11px] font-semibold text-[#8E1B1B]"
                >
                  تحديد الكل
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {ALL_ADMIN_PERMISSIONS.map((perm) => {
                const checked = permissions.includes(perm);
                const meta = ADMIN_PERMISSION_META[perm];
                return (
                  <label
                    key={perm}
                    className={`flex items-start gap-2.5 p-3 rounded-xl border cursor-pointer transition-colors ${
                      checked
                        ? 'bg-[#F6EDE0]/80 border-[#8E1B1B]/60'
                        : 'bg-white border-[#E6D8C6] hover:bg-[#F6EDE0]/30'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePerm(perm)}
                      className="w-4 h-4 mt-0.5 accent-[#8E1B1B] shrink-0"
                    />
                    <span className="space-y-0.5">
                      <span className="block text-xs font-bold text-[#2A1A14]">{meta.label}</span>
                      <span className="block text-[11px] text-[#7A675C] leading-snug">{meta.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="min-h-[46px] px-5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#6F1414] disabled:opacity-50"
        >
          <Check className="w-4 h-4" />
          <span>{saving ? 'جارٍ الحفظ...' : editingUid ? 'حفظ تحديث الصلاحيات' : 'تفعيل صلاحيات المشرف'}</span>
        </button>
      </form>

      {/* Active Staff List */}
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
        <h4 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[#C49A3F]" />
          <span>المشرفون والإدارة المفعّلون حالياً ({adminStaff.length})</span>
        </h4>

        {adminStaff.length === 0 ? (
          <p className="text-xs text-[#7A675C]">
            لم يتم تعيين مشرفين إضافيين بعد. يمكنك تعيين أول مشرف من النموذج أعلاه.
          </p>
        ) : (
          <div className="space-y-2.5">
            {adminStaff.map((staff) => {
              const isSelf = firebaseUser?.uid === staff.uid;
              return (
                <div
                  key={staff.uid}
                  className="p-3.5 rounded-xl bg-[#F6EDE0]/55 border border-[#E6D8C6] space-y-2"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-[#2A1A14]">{staff.displayName}</span>
                        <span
                          className={`px-2 py-0.5 rounded-lg border text-[11px] font-bold ${
                            staff.role === 'super_admin'
                              ? 'bg-[#FFF5DC] text-[#8E5B00] border-[#C49A3F]/50'
                              : 'bg-white text-[#8E1B1B] border-[#E6D8C6]'
                          }`}
                        >
                          {staff.role === 'super_admin' ? 'إدارة عليا' : 'مشرف بصلاحيات محددة'}
                        </span>
                        {isSelf && (
                          <span className="text-[11px] font-semibold text-[#1E6B3A]">(حسابك الحالي)</span>
                        )}
                      </div>
                      <div className="text-[11px] text-[#7A675C] font-mono" dir="ltr">
                        {staff.email ? `${staff.email} · ` : ''}
                        UID: {staff.uid}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        aria-label={`تعديل صلاحيات ${staff.displayName}`}
                        onClick={() => handleLoadForEdit(staff)}
                        className="min-h-[38px] px-3 rounded-lg bg-white border border-[#E6D8C6] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Edit3 className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        <span>تعديل</span>
                      </button>

                      {!isSelf && (
                        confirmRemoveUid === staff.uid ? (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={async () => {
                                await adminRemoveStaff(staff.uid);
                                setConfirmRemoveUid(null);
                              }}
                              className="min-h-[38px] px-3 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold"
                            >
                              تأكيد السحب
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveUid(null)}
                              className="min-h-[38px] px-2.5 rounded-lg border border-[#E6D8C6] bg-white text-xs text-[#7A675C]"
                            >
                              إلغاء
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            aria-label={`سحب صلاحية ${staff.displayName}`}
                            onClick={() => setConfirmRemoveUid(staff.uid)}
                            className="min-h-[38px] px-3 rounded-lg border border-[#E6D8C6] bg-white text-[#8E1B1B] hover:bg-[#FBEAEA] text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>سحب</span>
                          </button>
                        )
                      )}
                    </div>
                  </div>

                  {/* Permission tags */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {staff.role === 'super_admin' ? (
                      <span className="px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#C49A3F]/50 text-[11px] font-semibold text-[#2A1A14]">
                        كل الصلاحيات الكاملة + إدارة المشرفين
                      </span>
                    ) : staff.permissions.length === 0 ? (
                      <span className="text-[11px] text-[#8E1B1B]">لا توجد صلاحيات محددة</span>
                    ) : (
                      staff.permissions.map((perm) => (
                        <span
                          key={perm}
                          className="px-2.5 py-1 rounded-lg bg-[#FFFDF9] border border-[#E6D8C6] text-[11px] font-semibold text-[#2A1A14]"
                        >
                          {ADMIN_PERMISSION_META[perm]?.label || perm}
                        </span>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
