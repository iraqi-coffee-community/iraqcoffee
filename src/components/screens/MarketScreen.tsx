import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Edit3,
  Flag,
  ImagePlus,
  MapPin,
  Phone,
  Plus,
  Tag,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ASSETS, IRAQI_GOVERNORATES } from '../../lib/constants';
import { filterVisibleMarketListings, formatIQD, validateIraqiPhone } from '../../lib/coffeeLogic';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { IraqiGovernorate, UsedListing } from '../../types';
import { AppImage } from '../ui/AppImage';
import { PublicListSkeleton } from '../ui/PublicListSkeleton';
import { EmptyState } from '../ui/StateViews';

export const MarketScreen: React.FC = () => {
  const {
    roleMode,
    currentMember,
    members,
    marketListings,
    publicLoading,
    blockedUserIds,
    addMarketListing,
    updateMarketListing,
    markListingSold,
    openReportModal,
    setAuthModalOpen,
    getScreenFilter,
    setScreenFilter,
    t,
  } = useApp();

  const [govFilter, setGovFilterState] = useState<string>(() =>
    getScreenFilter<string>('market', 'govFilter', 'الكل')
  );
  const setGovFilter = (val: string) => {
    setGovFilterState(val);
    setScreenFilter('market', 'govFilter', val);
  };
  const [showForm, setShowForm] = useState(false);
  const [editingItem, setEditingItem] = useState<UsedListing | null>(null);

  // Listing form
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [governorate, setGovernorate] = useState<IraqiGovernorate>('بغداد');
  const [contact, setContact] = useState('');
  const [photos, setPhotos] = useState<string[]>([ASSETS.usedGear]);
  const [formError, setFormError] = useState('');

  const visibleListings = useMemo(
    () =>
      filterVisibleMarketListings(
        marketListings,
        roleMode,
        currentMember?.id || null,
        blockedUserIds
      ).filter((item) => govFilter === 'الكل' || item.governorate === govFilter),
    [marketListings, roleMode, currentMember, blockedUserIds, govFilter]
  );

  const openNewForm = () => {
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    setEditingItem(null);
    setTitle('');
    setDescription('');
    setPrice('');
    setGovernorate(currentMember.governorate);
    setContact(currentMember.phone);
    setPhotos([ASSETS.usedGear]);
    setFormError('');
    setShowForm(true);
  };

  const openEditForm = (item: UsedListing) => {
    setEditingItem(item);
    setTitle(item.title);
    setDescription(item.description);
    setPrice(String(item.priceIQD));
    setGovernorate(item.governorate);
    setContact(item.contact);
    setPhotos(item.photos.length > 0 ? item.photos : [ASSETS.usedGear]);
    setFormError('');
    setShowForm(true);
  };

  const handlePhotoAdd = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const remaining = 6 - photos.length;
    const selected = Array.from(files).slice(0, remaining);
    for (const file of selected) {
      try {
        const uploaded = await uploadImageToBlob(file, {
          entityType: 'market',
          entityId: editingItem?.id || 'new',
        });
        setPhotos((prev) => [...prev.slice(0, 5), uploaded.url]);
      } catch (err) {
        setFormError(err instanceof Error ? err.message : 'تعذّر رفع صورة الإعلان.');
      }
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentMember) return;
    if (title.trim().length < 4 || description.trim().length < 8) {
      setFormError('يرجى كتابة عنوان واضح ووصف مفصّل لحالة المعدة.');
      return;
    }
    const priceNum = Number(price);
    if (!priceNum || priceNum < 5000) {
      setFormError('يرجى إدخال سعر صحيح بالدينار العراقي.');
      return;
    }
    const phoneCheck = validateIraqiPhone(contact);
    if (!phoneCheck.valid) {
      setFormError(phoneCheck.error || 'رقم التواصل غير صالح.');
      return;
    }

    if (editingItem) {
      updateMarketListing(editingItem.id, {
        title: title.trim(),
        description: description.trim(),
        priceIQD: priceNum,
        governorate,
        photos,
        contact: phoneCheck.normalized,
      });
    } else {
      addMarketListing({
        sellerId: currentMember.id,
        title: title.trim(),
        description: description.trim(),
        priceIQD: priceNum,
        governorate,
        photos,
        contact: phoneCheck.normalized,
      });
    }
    setShowForm(false);
    setEditingItem(null);
  };

  const statusLabel = (st: UsedListing['status']) => {
    if (st === 'pending') return { text: t.market.statusPending, tone: 'text-[#C49A3F]' };
    if (st === 'sold') return { text: t.market.statusSold, tone: 'text-[#7A675C]' };
    if (st === 'rejected') return { text: t.market.statusRejected, tone: 'text-[#8E1B1B]' };
    return { text: t.market.statusAvailable, tone: 'text-[#8E1B1B]' };
  };

  return (
    <div className="space-y-4">
      <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-heading text-base font-bold text-[#2A1A14]">{t.market.title}</h2>
            <p className="text-xs text-[#7A675C]">{t.market.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={openNewForm}
            className="min-h-[48px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-semibold flex items-center gap-1.5 shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{t.market.addListing}</span>
          </button>
        </div>

        <select
          aria-label={t.market.allGovernorates}
          value={govFilter}
          onChange={(e) => setGovFilter(e.target.value)}
          className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
        >
          <option value="الكل">{t.market.allGovernorates}</option>
          {IRAQI_GOVERNORATES.map((g) => (
            <option key={g} value={g}>{g}</option>
          ))}
        </select>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold">
              {editingItem ? t.market.formTitleEdit : t.market.formTitleNew}
            </h3>
            <button type="button" onClick={() => setShowForm(false)} className="text-xs text-[#7A675C]">
              {t.common.cancel}
            </button>
          </div>

          <div>
            <label htmlFor="mk-title" className="block text-xs font-medium mb-1">اسم المعدة *</label>
            <input
              id="mk-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثال: طاحونة Niche Zero استخدام نظيف"
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="mk-price" className="block text-xs font-medium mb-1">السعر (د.ع) *</label>
              <input
                id="mk-price"
                type="number"
                step="5000"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="350000"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="mk-gov" className="block text-xs font-medium mb-1">المحافظة</label>
              <select
                id="mk-gov"
                value={governorate}
                onChange={(e) => setGovernorate(e.target.value as IraqiGovernorate)}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                {IRAQI_GOVERNORATES.map((g) => (
                  <option key={g} value={g}>{g}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="mk-contact" className="block text-xs font-medium mb-1">رقم التواصل للبيع (07XXXXXXXXX) *</label>
            <input
              id="mk-contact"
              dir="ltr"
              value={contact}
              onChange={(e) => setContact(e.target.value)}
              className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
            />
            <p className="text-[11px] text-[#7A675C] mt-1">{t.notices.publicPhoneNotice}</p>
          </div>

          <div>
            <label htmlFor="mk-desc" className="block text-xs font-medium mb-1">الوصف وحالة الاستخدام *</label>
            <textarea
              id="mk-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium">الصور ({photos.length} / 6 كحد أقصى)</span>
              {photos.length < 6 && (
                <label className="text-[#8E1B1B] font-semibold inline-flex items-center gap-1 cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  <span>إضافة صور</span>
                  <input type="file" accept="image/*" multiple onChange={handlePhotoAdd} className="hidden" />
                </label>
              )}
            </div>
            <div className="flex gap-2 overflow-x-auto no-scrollbar">
              {photos.map((src, idx) => (
                <div key={idx} className="relative w-16 h-16 shrink-0">
                  <img
                    src={src}
                    alt={`صورة ${idx + 1}`}
                    loading="lazy"
                    decoding="async"
                    className="w-16 h-16 rounded-xl object-cover border border-[#E6D8C6]"
                  />
                  {photos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPhotos((prev) => prev.filter((_, i) => i !== idx))}
                      className="absolute -top-1 -end-1 w-5 h-5 rounded-full bg-[#2A1A14] text-white text-[10px]"
                    >
                      ×
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {formError && <p className="text-xs text-[#8E1B1B]">{formError}</p>}

          <button type="submit" className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold">
            {editingItem ? t.market.submitEdit : t.market.submitNew}
          </button>
        </form>
      )}

      {publicLoading.market && visibleListings.length === 0 ? (
        <PublicListSkeleton variant="market" loadingLabel={t.common.loading} />
      ) : visibleListings.length === 0 ? (
        <EmptyState title={t.market.emptyTitle} description={t.market.emptyDesc} />
      ) : (
        <div className="space-y-3">
          {visibleListings.map((item) => {
            const seller = members.find((m) => m.id === item.sellerId);
            const isOwner = currentMember?.id === item.sellerId;
            const st = statusLabel(item.status);
            return (
              <article key={item.id} className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
                <AppImage src={item.photos[0]} alt={item.title} className="w-full h-44 object-cover" />
                <div className="p-4 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className={`text-xs font-bold flex items-center gap-1 ${st.tone}`}>
                        {item.status === 'pending' ? (
                          <Clock className="w-3.5 h-3.5" />
                        ) : item.status === 'sold' ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : (
                          <Tag className="w-3.5 h-3.5" />
                        )}
                        <span>{st.text}</span>
                      </div>
                      <h3 className="font-heading text-base font-bold text-[#2A1A14] mt-0.5 break-words">{item.title}</h3>
                    </div>
                    <span className="font-heading text-base font-bold text-[#8E1B1B] tabular-nums shrink-0">
                      {formatIQD(item.priceIQD)}
                    </span>
                  </div>

                  <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{item.description}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A675C] pt-1 border-t border-[#E6D8C6]/70">
                    <span className="inline-flex items-center gap-1 min-w-0">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{item.governorate} · {seller?.fullName || t.common.memberFallback}</span>
                    </span>
                    {roleMode === 'guest' ? (
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className="min-h-[36px] px-2.5 rounded-lg bg-[#F6EDE0] border border-[#C49A3F] text-[#8E1B1B] font-semibold inline-flex items-center gap-1 shrink-0"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{t.market.signInForPhone}</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 shrink-0" dir="ltr">
                        <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" />
                        {item.contact}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    {isOwner ? (
                      <>
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          className="flex-1 min-h-[44px] rounded-xl bg-[#F6EDE0] text-[#2A1A14] text-xs font-semibold flex items-center justify-center gap-1"
                        >
                          <Edit3 className="w-4 h-4" />
                          <span>{t.common.edit}</span>
                        </button>
                        {item.status !== 'sold' && (
                          <button
                            type="button"
                            onClick={() => markListingSold(item.id)}
                            className="flex-1 min-h-[44px] rounded-xl bg-[#2A1A14] text-white text-xs font-semibold"
                          >
                            {t.market.markSold}
                          </button>
                        )}
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() =>
                          openReportModal({
                            targetType: 'listing',
                            targetId: item.id,
                            targetLabel: item.title,
                          })
                        }
                        className="min-h-[40px] px-3 rounded-xl border border-[#E6D8C6] text-xs text-[#7A675C] hover:text-[#8E1B1B] inline-flex items-center gap-1"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{t.market.reportListing}</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
