import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Briefcase,
  CalendarClock,
  Crown,
  Download,
  MapPin,
  Phone,
  Plus,
  Wallet,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { IRAQI_GOVERNORATES } from '../../lib/constants';
import { formatIQD, isMemberPremium } from '../../lib/coffeeLogic';
import { downloadBaristaCvPng } from '../../lib/canvasExport';
import { IraqiGovernorate } from '../../types';
import { EmptyState, GuestGate } from '../ui/StateViews';

type JobsTab = 'openings' | 'shifts' | 'seekers' | 'baristas' | 'salaries';

export const JobsScreen: React.FC<{ initialSubTab?: JobsTab }> = ({ initialSubTab }) => {
  const {
    roleMode,
    currentMember,
    members,
    jobs,
    salaries,
    blockedUserIds,
    addJob,
    addSalaryEntry,
    navigate,
    showToast,
    t,
  } = useApp();

  const [tab, setTab] = useState<JobsTab>(initialSubTab || 'openings');
  const [govFilter, setGovFilter] = useState<string>('الكل');
  const [showJobForm, setShowJobForm] = useState(false);

  // Job form
  const [jTitle, setJTitle] = useState('');
  const [jPlace, setJPlace] = useState('');
  const [jGov, setJGov] = useState<IraqiGovernorate>('بغداد');
  const [jSalary, setJSalary] = useState('');
  const [jShiftDate, setJShiftDate] = useState('');
  const [jDesc, setJDesc] = useState('');
  const [jContact, setJContact] = useState('');
  const [jError, setJError] = useState('');

  // Salary form
  const [showSalaryForm, setShowSalaryForm] = useState(false);
  const [salGov, setSalGov] = useState<IraqiGovernorate>('بغداد');
  const [salRole, setSalRole] = useState('باريستا');
  const [salAmount, setSalAmount] = useState('750000');
  const [salYears, setSalYears] = useState('2');

  const filteredJobs = useMemo(
    () =>
      jobs.filter(
        (j) =>
          j.status !== 'draft' &&
          !blockedUserIds.includes(j.authorId) &&
          j.type === (tab === 'shifts' ? 'shift' : 'opening') &&
          (govFilter === 'الكل' || j.governorate === govFilter)
      ),
    [jobs, blockedUserIds, tab, govFilter]
  );

  const baristasSorted = useMemo(() => {
    const list = members.filter(
      (m) =>
        !blockedUserIds.includes(m.id) &&
        (m.category === 'باريستا' || m.category === 'هوم باريستا' || m.category === 'حمّاص') &&
        (govFilter === 'الكل' || m.governorate === govFilter)
    );
    // Premium first, then verified, then points
    return [...list].sort((a, b) => {
      const premDiff = Number(isMemberPremium(b)) - Number(isMemberPremium(a));
      if (premDiff !== 0) return premDiff;
      const verDiff = Number(b.verified) - Number(a.verified);
      if (verDiff !== 0) return verDiff;
      return b.points - a.points;
    });
  }, [members, blockedUserIds, govFilter]);

  const jobSeekers = useMemo(
    () => baristasSorted.filter((m) => m.lookingForWork),
    [baristasSorted]
  );

  const salaryGroups = useMemo(() => {
    const filtered = salaries.filter((s) => govFilter === 'الكل' || s.governorate === govFilter);
    const map = new Map<string, { gov: IraqiGovernorate; role: string; sum: number; count: number; min: number; max: number }>();
    for (const entry of filtered) {
      const key = `${entry.governorate}::${entry.role}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, {
          gov: entry.governorate,
          role: entry.role,
          sum: entry.monthlyIQD,
          count: 1,
          min: entry.monthlyIQD,
          max: entry.monthlyIQD,
        });
      } else {
        existing.sum += entry.monthlyIQD;
        existing.count += 1;
        existing.min = Math.min(existing.min, entry.monthlyIQD);
        existing.max = Math.max(existing.max, entry.monthlyIQD);
      }
    }
    return Array.from(map.values());
  }, [salaries, govFilter]);

  if (roleMode === 'guest') {
    return <GuestGate sectionTitle="الوظائف ودليل الباريستات" />;
  }

  const handleCreateJob = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember) return;
    if (!jTitle.trim() || !jPlace.trim() || !jContact.trim()) {
      setJError('يرجى تعبئة المسمى الوظيفي واسم الكافيه ووسيلة التواصل.');
      return;
    }
    addJob({
      authorId: currentMember.id,
      type: tab === 'shifts' ? 'shift' : 'opening',
      title: jTitle.trim(),
      placeName: jPlace.trim(),
      governorate: jGov,
      salaryText: jSalary.trim() || 'يحدد عند المقابلة',
      shiftDate: tab === 'shifts' ? jShiftDate.trim() : undefined,
      description: jDesc.trim(),
      contact: jContact.trim(),
    });
    setJTitle('');
    setJPlace('');
    setJSalary('');
    setJShiftDate('');
    setJDesc('');
    setJContact('');
    setJError('');
    setShowJobForm(false);
  };

  const handleAddSalary = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(salAmount);
    if (!amount || amount < 100000) return;
    addSalaryEntry({
      governorate: salGov,
      role: salRole,
      monthlyIQD: amount,
      experienceYears: Number(salYears) || 1,
    });
    setShowSalaryForm(false);
  };

  const chips: { id: JobsTab; label: string }[] = [
    { id: 'openings', label: 'فرص عمل' },
    { id: 'shifts', label: 'شفتات يومية' },
    { id: 'seekers', label: 'يدوّرون شغل' },
    { id: 'baristas', label: 'الباريستات' },
    { id: 'salaries', label: 'الرواتب' },
  ];

  return (
    <div className="space-y-4">
      {/* Top 5 Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1" role="tablist">
        {chips.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            aria-selected={tab === c.id}
            onClick={() => {
              setTab(c.id);
              setShowJobForm(false);
            }}
            className={`min-h-[44px] px-4 rounded-xl text-sm font-semibold whitespace-nowrap shrink-0 border transition-colors ${
              tab === c.id
                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      {/* Governorate Filter + Context Action */}
      <div className="flex items-center justify-between gap-2">
        <select
          aria-label="تصفية حسب المحافظة"
          value={govFilter}
          onChange={(e) => setGovFilter(e.target.value)}
          className="flex-1 min-h-[48px] rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] px-3 text-sm"
        >
          <option value="الكل">كل المحافظات (19 محافظة)</option>
          {IRAQI_GOVERNORATES.map((g) => (
            <option key={g} value={g}>
              {g}
            </option>
          ))}
        </select>

        {(tab === 'openings' || tab === 'shifts') && (
          <button
            type="button"
            onClick={() => setShowJobForm((v) => !v)}
            className="min-h-[48px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{tab === 'shifts' ? 'أضف شفت' : 'أضف وظيفة'}</span>
          </button>
        )}

        {tab === 'salaries' && (
          <button
            type="button"
            onClick={() => setShowSalaryForm((v) => !v)}
            className="min-h-[48px] px-4 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>شارك راتبك بسرية</span>
          </button>
        )}
      </div>

      {/* Create Job / Shift Form */}
      {showJobForm && (tab === 'openings' || tab === 'shifts') && (
        <form onSubmit={handleCreateJob} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <h3 className="font-heading text-sm font-bold">
            {tab === 'shifts' ? 'نشر شفت يومي جديد' : 'نشر فرصة عمل جديدة'}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="job-title" className="block text-xs font-medium mb-1">
                العنوان / الدور الوظيفي *
              </label>
              <input
                id="job-title"
                value={jTitle}
                onChange={(e) => setJTitle(e.target.value)}
                placeholder="مثال: باريستا تقطير وإسبريسو"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="job-place" className="block text-xs font-medium mb-1">
                اسم الكافيه أو المحمصة *
              </label>
              <input
                id="job-place"
                value={jPlace}
                onChange={(e) => setJPlace(e.target.value)}
                placeholder="مثال: كافيه شناشيل"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="job-gov" className="block text-xs font-medium mb-1">
                المحافظة
              </label>
              <select
                id="job-gov"
                value={jGov}
                onChange={(e) => setJGov(e.target.value as IraqiGovernorate)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>
                    {g}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="job-salary" className="block text-xs font-medium mb-1">
                الراتب أو الأجر (بالدينار العراقي)
              </label>
              <input
                id="job-salary"
                value={jSalary}
                onChange={(e) => setJSalary(e.target.value)}
                placeholder={tab === 'shifts' ? '45,000 د.ع للشفت' : '750,000 د.ع شهرياً'}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
          </div>

          {tab === 'shifts' && (
            <div>
              <label htmlFor="job-shift-date" className="block text-xs font-medium mb-1">
                تاريخ ووقت الشفت
              </label>
              <input
                id="job-shift-date"
                value={jShiftDate}
                onChange={(e) => setJShiftDate(e.target.value)}
                placeholder="مثال: الجمعة 4 عصراً – 10 مساءً"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
          )}

          <div>
            <label htmlFor="job-desc" className="block text-xs font-medium mb-1">
              التفاصيل والمتطلبات
            </label>
            <textarea
              id="job-desc"
              rows={2}
              value={jDesc}
              onChange={(e) => setJDesc(e.target.value)}
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="job-contact" className="block text-xs font-medium mb-1">
              رقم التواصل أو حساب التقديم *
            </label>
            <input
              id="job-contact"
              value={jContact}
              onChange={(e) => setJContact(e.target.value)}
              placeholder="0770XXXXXXX أو حساب إنستغرام الكافيه"
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
            <p className="text-[11px] text-[#7A675C] mt-1">{t.notices.publicPhoneNotice}</p>
          </div>

          {jError && <p className="text-xs text-[#8E1B1B]">{jError}</p>}

          <button type="submit" className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
            نشر الإعلان
          </button>
        </form>
      )}

      {/* Openings & Shifts List */}
      {(tab === 'openings' || tab === 'shifts') && (
        <div className="space-y-3">
          {filteredJobs.length === 0 ? (
            <EmptyState
              title={tab === 'shifts' ? 'لا توجد شفتات يومية حالياً' : 'لا توجد فرص عمل في هذه المحافظة'}
              description="جرب اختيار محافظة أخرى أو انشر إعلان توظيف جديد."
            />
          ) : (
            filteredJobs.map((j) => (
              <article key={j.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="font-heading text-base font-bold text-[#2A1A14]">{j.title}</h3>
                    <p className="text-xs text-[#7A675C] flex items-center gap-2 mt-0.5 flex-wrap">
                      <span className="inline-flex items-center gap-1">
                        <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                        {j.placeName}
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                        {j.governorate}
                      </span>
                    </p>
                  </div>
                  <span className="text-xs font-bold text-[#8E1B1B] tabular-nums shrink-0">{j.salaryText}</span>
                </div>

                {j.shiftDate && (
                  <p className="text-xs text-[#C49A3F] font-semibold flex items-center gap-1.5">
                    <CalendarClock className="w-4 h-4" aria-hidden="true" />
                    {j.shiftDate}
                  </p>
                )}

                {j.description && (
                  <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{j.description}</p>
                )}

                <div className="flex items-center justify-between pt-2 border-t border-[#E6D8C6]/70 text-xs">
                  {j.contact ? (
                    <span className="text-[#7A675C] inline-flex items-center gap-1" dir="ltr">
                      <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" aria-hidden="true" />
                      {j.contact}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="text-[#7A675C]">{j.createdAt}</span>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Job Seekers & Baristas Directory */}
      {(tab === 'seekers' || tab === 'baristas') && (
        <div className="space-y-3">
          {(tab === 'seekers' ? jobSeekers : baristasSorted).length === 0 ? (
            <EmptyState title="لا يوجد باريستات مطابقون للتصفية" description="جرب اختيار جميع المحافظات." />
          ) : (
            (tab === 'seekers' ? jobSeekers : baristasSorted).map((m) => {
              const prem = isMemberPremium(m);
              return (
                <div
                  key={m.id}
                  className={`bg-[#FFFDF9] rounded-2xl p-4 space-y-3 border ${
                    prem ? 'border-[#C49A3F]' : 'border-[#E6D8C6]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'profile', memberId: m.id })}
                      className="flex items-center gap-3 text-start flex-1 min-w-0"
                    >
                      <div className="w-12 h-12 rounded-2xl bg-[#8E1B1B] text-white font-heading font-bold text-lg flex items-center justify-center shrink-0">
                        {m.fullName.charAt(0)}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-heading font-bold text-sm text-[#2A1A14]">{m.fullName}</span>
                          {m.verified && <BadgeCheck className="w-4 h-4 text-[#8E1B1B]" aria-label="موثّق" />}
                          {prem && <Crown className="w-4 h-4 text-[#C49A3F]" aria-label="عضو مميز" />}
                        </div>
                        <p className="text-xs text-[#7A675C]">
                          {m.category} · {m.governorate}
                          {m.workplace ? ` · ${m.workplace}` : ''}
                        </p>
                      </div>
                    </button>

                    {m.lookingForWork && (
                      <span className="text-xs font-bold text-[#8E1B1B] shrink-0">متاح للعمل</span>
                    )}
                  </div>

                  {m.bio && <p className="text-xs text-[#2A1A14]/85 line-clamp-2 leading-relaxed">{m.bio}</p>}

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => navigate({ name: 'profile', memberId: m.id })}
                      className="flex-1 min-h-[44px] rounded-xl bg-[#F6EDE0] text-[#2A1A14] text-xs font-semibold hover:bg-[#E6D8C6]"
                    >
                      عرض الملف الشخصي
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        downloadBaristaCvPng(m);
                        showToast(`تم تحميل السيرة الذاتية لـ ${m.fullName} بصيغة PNG`);
                      }}
                      className="min-h-[44px] px-3.5 rounded-xl border border-[#8E1B1B]/30 text-[#8E1B1B] text-xs font-semibold flex items-center gap-1.5 hover:bg-[#8E1B1B]/5"
                    >
                      <Download className="w-4 h-4" />
                      <span>تحميل CV (PNG)</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Anonymous Salary Guide */}
      {tab === 'salaries' && (
        <div className="space-y-4">
          {showSalaryForm && (
            <form onSubmit={handleAddSalary} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
              <h3 className="font-heading text-sm font-bold">مشاركة راتب مجهولة الهوية</h3>
              <p className="text-xs text-[#7A675C]">لا يتم حفظ اسمك أو رقمك — هدفنا شفافية السوق للباريستات وأصحاب الكافيهات.</p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sal-gov" className="block text-xs font-medium mb-1">المحافظة</label>
                  <select
                    id="sal-gov"
                    value={salGov}
                    onChange={(e) => setSalGov(e.target.value as IraqiGovernorate)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    {IRAQI_GOVERNORATES.map((g) => (
                      <option key={g} value={g}>{g}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sal-role" className="block text-xs font-medium mb-1">الدور الوظيفي</label>
                  <select
                    id="sal-role"
                    value={salRole}
                    onChange={(e) => setSalRole(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    <option value="باريستا متدرب">باريستا متدرب</option>
                    <option value="باريستا">باريستا</option>
                    <option value="رئيس باريستا">رئيس باريستا</option>
                    <option value="حمّاص">حمّاص</option>
                    <option value="مدير كافيه">مدير كافيه</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sal-amt" className="block text-xs font-medium mb-1">الراتب الشهري (د.ع)</label>
                  <input
                    id="sal-amt"
                    type="number"
                    step="25000"
                    value={salAmount}
                    onChange={(e) => setSalAmount(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label htmlFor="sal-yrs" className="block text-xs font-medium mb-1">سنوات الخبرة</label>
                  <input
                    id="sal-yrs"
                    type="number"
                    min="0"
                    max="20"
                    value={salYears}
                    onChange={(e) => setSalYears(e.target.value)}
                    className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
                  />
                </div>
              </div>
              <button type="submit" className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
                إضافة مساهمة مجهولة
              </button>
            </form>
          )}

          {salaryGroups.length === 0 ? (
            <EmptyState title="لا توجد بيانات رواتب لهذه المحافظة بعد" description="كن أول من يشارك راتبه بسرية لمساعدة المجتمع." />
          ) : (
            <div className="space-y-2.5">
              {salaryGroups.map((g) => (
                <div
                  key={`${g.gov}-${g.role}`}
                  className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-heading text-sm font-bold text-[#2A1A14]">
                      {g.role} · {g.gov}
                    </div>
                    <div className="text-xs text-[#7A675C] tabular-nums">
                      النطاق: {formatIQD(g.min)} – {formatIQD(g.max)} ({g.count} مشاركة)
                    </div>
                  </div>
                  <div className="text-end">
                    <div className="text-[11px] text-[#7A675C] flex items-center justify-end gap-1">
                      <Wallet className="w-3.5 h-3.5 text-[#C49A3F]" aria-hidden="true" />
                      المتوسط
                    </div>
                    <div className="font-heading text-base font-bold text-[#8E1B1B] tabular-nums">
                      {formatIQD(Math.round(g.sum / g.count))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
