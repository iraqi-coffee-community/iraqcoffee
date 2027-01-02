import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  ClipboardCheck,
  Clock,
  CreditCard,
  Eye,
  EyeOff,
  Flag,
  Gift,
  Heart,
  ImagePlus,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  MessageSquare,
  Navigation,
  NotebookPen,
  Phone,
  Plus,
  QrCode,
  RefreshCw,
  Stamp,
  Star,
  Store,
  Tag,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  buildGoogleDirectionsUrl,
  filterAndSortByProximity,
  GeoCoords,
  isValidIraqCoords,
  PROXIMITY_RADIUS_OPTIONS,
} from '../../config/mapConfig';
import { ASSETS, BREW_METHODS, CAFE_TYPES, IRAQI_GOVERNORATES, IRAQ_TILE_MAP } from '../../lib/constants';
import {
  computeCafeRatingBreakdown,
  computeCafeTriedMembersCount,
  computeCafeWeightedScore,
  getActiveCafeOffers,
  getRatingAverage,
  getVisibleCafeRatings,
  isCafeOfferExpired,
  validateIraqiPhone,
} from '../../lib/coffeeLogic';
import {
  canManagePlace,
  canMemberRateCafe,
  getEffectivePlaceOwnership,
  getRelatedCafeBranches,
  isPlaceOwnerOrManager,
} from '../../lib/ownershipLogic';
import {
  formatBaghdadDateTime,
  formatRelativeBaghdadTime,
  getBaghdadDateIso,
} from '../../lib/dateUtils';
import { uploadImageToBlob } from '../../lib/imageUpload';
import { BrewMethod, Cafe, CafeType, IraqiGovernorate } from '../../types';
import { AppImage } from '../ui/AppImage';
import {
  MapLocationPicker,
  RegisteredMapPlace,
  RegisteredPlacesMap,
} from '../ui/IraqiCafesMap';
import { EmptyState } from '../ui/StateViews';
import { PublicListSkeleton } from '../ui/PublicListSkeleton';
import { CafeCard, hasRealCafePhoto } from '../cafes/CafeCard';
import { CafeFeaturesSection } from '../cafes/CafeFeaturesSection';
import { CafeMenuQrModal } from '../cafes/CafeMenuQrModal';
import { CafeMenuView } from '../cafes/CafeMenuView';
import { CafeOpsView } from '../cafes/CafeOpsView';
import { CafesFilterBar } from '../cafes/CafesFilterBar';
import { CafeTeamSection } from '../cafes/CafeTeamSection';
import { MemberOffersSection } from '../cafes/MemberOffersSection';
import { Top10CafesSection } from '../cafes/Top10CafesSection';
import { PlaceOwnershipBar } from '../ownership/PlaceOwnershipBar';
import { VisitCheckInModal } from '../visits/VisitCheckInModal';
import { PlaceQrCodeManager } from '../visits/PlaceQrCodeManager';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { buildVisitVerificationDocId } from '../../lib/visitCheckInLogic';
import { isCafeTeamLeaderForCafe } from '../../lib/cafeTeamLogic';
import { fetchOwnCafeTeamEntryInCloud } from '../../data/firebaseSync';
import {
  buildCafeFiltersSearch,
  EMPTY_CAFE_FILTER_CRITERIA,
  filterCafesByCriteria,
  hasActiveCafeFilters,
  parseCafeFiltersFromSearch,
  type CafeFilterCriteria,
} from '../../lib/cafeFeaturesLogic';

export const CafesScreen: React.FC<{ initialCafeId?: string; initialSubView?: 'menu' | 'ops' }> = ({
  initialCafeId,
  initialSubView,
}) => {
  const {
    cafes,
    publicLoading,
    jobs,
    members,
    journalEntries,
    passportStamps,
    visitVerifications,
    firebaseUser,
    currentMember,
    savedCafes,
    isCafeSaved,
    isCafeFavoriteSaving,
    toggleFavoriteCafe,
    roleMode,
    hasAdminPerm,
    applyCafe,
    updateManagedPlace,
    addCafeOffer,
    renewCafeOffer,
    deleteCafeOffer,
    addCafeRating,
    deleteCafeRating,
    replyToCafeRating,
    adminToggleHideCafeRating,
    addJournalEntry,
    addJob,
    verifyVisitStamp,
    getOrCreatePlaceQrCode,
    rotatePlaceQrCode,
    openReportModal,
    setAuthModalOpen,
    setMemberCardModalOpen,
    navigate,
    goBack,
    getScreenFilter,
    setScreenFilter,
    lang,
    t,
  } = useApp();

  const [selectedGov, setSelectedGovState] = useState<IraqiGovernorate | 'الكل'>(() =>
    getScreenFilter<IraqiGovernorate | 'الكل'>('cafes', 'selectedGov', 'الكل')
  );
  const selectedCafeId = initialCafeId || null;
  const [viewMode, setViewModeState] = useState<'map' | 'list'>(() =>
    getScreenFilter<'map' | 'list'>('cafes', 'viewMode', 'map')
  );
  const [userCoords, setUserCoords] = useState<GeoCoords | null>(null);
  const [locatingUser, setLocatingUser] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [radiusKm, setRadiusKmState] = useState<number | 'all'>(() =>
    getScreenFilter<number | 'all'>('cafes', 'radiusKm', 'all')
  );
  const [filterCriteria, setFilterCriteriaState] = useState<CafeFilterCriteria>(() => {
    if (typeof window !== 'undefined' && !initialCafeId && window.location.search) {
      const parsed = parseCafeFiltersFromSearch(window.location.search);
      if (hasActiveCafeFilters(parsed)) return parsed;
    }
    return getScreenFilter<CafeFilterCriteria>('cafes', 'criteria', EMPTY_CAFE_FILTER_CRITERIA);
  });
  const [menuQrModalOpen, setMenuQrModalOpen] = useState(false);
  const [clockNow, setClockNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const id = window.setInterval(() => setClockNow(new Date()), 60_000);
    return () => window.clearInterval(id);
  }, []);

  const syncFiltersToUrl = (next: CafeFilterCriteria) => {
    if (typeof window === 'undefined' || selectedCafeId) return;
    const qs = buildCafeFiltersSearch(next);
    const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ''}`;
    window.history.replaceState(window.history.state, '', nextUrl);
  };

  const handleFilterCriteriaChange = (next: CafeFilterCriteria, _mode: 'search' | 'filter') => {
    setFilterCriteriaState(next);
    setScreenFilter('cafes', 'criteria', next);
    syncFiltersToUrl(next);
  };

  useEffect(() => {
    if (selectedCafeId || typeof window === 'undefined') return;
    if (window.location.search) {
      const parsed = parseCafeFiltersFromSearch(window.location.search);
      if (hasActiveCafeFilters(parsed)) {
        setFilterCriteriaState(parsed);
        setScreenFilter('cafes', 'criteria', parsed);
        return;
      }
    }
    if (hasActiveCafeFilters(filterCriteria)) {
      syncFiltersToUrl(filterCriteria);
    }
  }, [selectedCafeId]);

  const setSelectedGov = (val: IraqiGovernorate | 'الكل') => {
    setSelectedGovState(val);
    setScreenFilter('cafes', 'selectedGov', val);
  };
  const setViewMode = (val: 'map' | 'list') => {
    setViewModeState(val);
    setScreenFilter('cafes', 'viewMode', val);
  };
  const setRadiusKm = (val: number | 'all') => {
    setRadiusKmState(val);
    setScreenFilter('cafes', 'radiusKm', val);
  };
  const openCafe = (id: string) => navigate({ name: 'cafes', cafeId: id });
  const openCafeMenu = (id: string) => navigate({ name: 'cafes', cafeId: id, subView: 'menu' });
  const openCafeOps = (id: string) => navigate({ name: 'cafes', cafeId: id, subView: 'ops' });

  // Register Cafe form state (zero fake defaults — 9.ج & 9.د)
  const [showRegisterForm, setShowRegisterForm] = useState(false);
  const [regName, setRegName] = useState('');
  const [regGov, setRegGov] = useState<IraqiGovernorate>(currentMember?.governorate || 'بغداد');
  const [regNeighborhood, setRegNeighborhood] = useState('');
  const [regCafeType, setRegCafeType] = useState<CafeType | ''>('');
  const [regSpecialty, setRegSpecialty] = useState('');
  const [regAbout, setRegAbout] = useState('');
  const [regOwnerPhone, setRegOwnerPhone] = useState(currentMember?.phone || '');
  const [regPublicPhone, setRegPublicPhone] = useState('');
  const [regInstagram, setRegInstagram] = useState('');
  const [regPhoto, setRegPhoto] = useState<string>('');
  const [regCoords, setRegCoords] = useState<GeoCoords | null>(null);
  const [regErr, setRegErr] = useState('');

  // Owner/Manager/Admin full cafe edit modal state (9.أ–9.هـ)
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editName, setEditName] = useState('');
  const [editGov, setEditGov] = useState<IraqiGovernorate>('بغداد');
  const [editNeighborhood, setEditNeighborhood] = useState('');
  const [editCafeType, setEditCafeType] = useState<CafeType | ''>('');
  const [editSpecialty, setEditSpecialty] = useState('');
  const [editAbout, setEditAbout] = useState('');
  const [editPublicPhone, setEditPublicPhone] = useState('');
  const [editInstagram, setEditInstagram] = useState('');
  const [editParentCafeId, setEditParentCafeId] = useState('');
  const [editPhoto, setEditPhoto] = useState('');
  const [editCoords, setEditCoords] = useState<GeoCoords | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const openEditCafeModal = (cafe: Cafe) => {
    setEditName(cafe.name);
    setEditGov(cafe.governorate);
    setEditNeighborhood(cafe.neighborhood || '');
    setEditCafeType(cafe.cafeType || '');
    setEditSpecialty(cafe.specialty || '');
    setEditAbout(cafe.about || '');
    setEditPublicPhone(cafe.publicPhone || '');
    setEditInstagram(cafe.instagram || '');
    setEditParentCafeId(cafe.parentCafeId || '');
    setEditPhoto(hasRealCafePhoto(cafe.photo) ? cafe.photo || '' : '');
    setEditCoords(
      isValidIraqCoords(cafe.lat, cafe.lng)
        ? { lat: cafe.lat as number, lng: cafe.lng as number }
        : null
    );
    setEditModalOpen(true);
  };

  // Rating form (unselected by default — never submit default values without user selection)
  const [coffeeScore, setCoffeeScore] = useState<number | null>(null);
  const [serviceScore, setServiceScore] = useState<number | null>(null);
  const [placeScore, setPlaceScore] = useState<number | null>(null);
  const [ratingNote, setRatingNote] = useState('');
  const [ratingError, setRatingError] = useState('');
  const [savingRating, setSavingRating] = useState(false);

  // Verified Visit Check-In & Post-Stamp Rating Prompt ("شلون كانت تجربتك؟") (11.أ–11.هـ, 12.ب)
  const [checkInModalOpen, setCheckInModalOpen] = useState(false);
  const [initialQrToken, setInitialQrToken] = useState<string | null>(null);
  const [postStampPromptOpen, setPostStampPromptOpen] = useState(false);

  useModalBackHandler(checkInModalOpen, () => setCheckInModalOpen(false), 'cafe-visit-checkin');
  useModalBackHandler(postStampPromptOpen, () => setPostStampPromptOpen(false), 'cafe-post-stamp-rate');

  // Detect QR check-in deep-link (?checkin_qr=TOKEN) on cafe page and strip from URL immediately
  useEffect(() => {
    if (!selectedCafeId || typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const token = params.get('checkin_qr');
    if (token && token.trim().length >= 8) {
      setInitialQrToken(token.trim());
      params.delete('checkin_qr');
      const nextSearch = params.toString();
      const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`;
      window.history.replaceState(window.history.state, '', cleanUrl);
      setCheckInModalOpen(true);
    }
  }, [selectedCafeId]);

  // Member experiences list state (sort + pagination + owner 1-time reply)
  const [ratingsSort, setRatingsSort] = useState<'newest' | 'highest' | 'lowest'>('newest');
  const [ratingsVisibleCount, setRatingsVisibleCount] = useState(5);
  const [openReplyForId, setOpenReplyForId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingReplyId, setSavingReplyId] = useState<string | null>(null);

  // Cafe journal form
  const [jCoffee, setJCoffee] = useState('');
  const [jMethod, setJMethod] = useState<BrewMethod>('V60');
  const [jNotes, setJNotes] = useState('');

  // Owner Offer Form + Renew state
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [offerTitle, setOfferTitle] = useState('');
  const [offerDiscount, setOfferDiscount] = useState('خصم 15%');
  const [offerDetails, setOfferDetails] = useState('');
  const [offerValidUntil, setOfferValidUntil] = useState('');
  const [offerCardOnly, setOfferCardOnly] = useState(true);
  const [offerFormError, setOfferFormError] = useState('');
  const [renewingOfferId, setRenewingOfferId] = useState<string | null>(null);
  const [renewDateInput, setRenewDateInput] = useState('');

  // Owner Job Form
  const [showJobForm, setShowJobForm] = useState(false);
  const [jobType, setJobType] = useState<'opening' | 'shift'>('opening');
  const [jobTitle, setJobTitle] = useState('');
  const [jobSalary, setJobSalary] = useState('');
  const [jobContact, setJobContact] = useState('');
  const [jobDesc, setJobDesc] = useState('');

  // Owner Location Proposal Form
  const [showLocationProposal, setShowLocationProposal] = useState(false);
  const [proposedCoords, setProposedCoords] = useState<GeoCoords | null>(null);
  const [submittingProposal, setSubmittingProposal] = useState(false);

  // Request user geolocation ONLY when clicking "الأقرب لي" (never stored or sent anywhere)
  const handleLocateNearest = () => {
    if (!navigator.geolocation) {
      setGeoError('متصفحك لا يدعم تحديد الموقع. يمكنك اختيار المحافظة يدوياً من الأسفل.');
      return;
    }
    setLocatingUser(true);
    setGeoError(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocatingUser(false);
        setUserCoords({
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      (err) => {
        setLocatingUser(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError('تم رفض إذن تحديد الموقع. يمكنك اختيار المحافظة يدوياً من القائمة أدناه.');
        } else {
          setGeoError('تعذّر تحديد موقعك الحالي. يمكنك اختيار المحافظة يدوياً من القائمة أدناه.');
        }
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Approved cafes only for public directory and map
  const approvedCafes = useMemo(
    () => cafes.filter((c) => !c.status || c.status === 'approved'),
    [cafes]
  );

  // Pending cafes submitted by the current member
  const myPendingCafes = useMemo(
    () =>
      currentMember
        ? cafes.filter((c) => c.status === 'pending' && c.ownerMemberId === currentMember.id)
        : [],
    [cafes, currentMember]
  );

  // Governorate-filtered approved cafes (used as pool for live filter option counts)
  const govFilteredCafes = useMemo(
    () =>
      approvedCafes.filter((c) => selectedGov === 'الكل' || c.governorate === selectedGov),
    [approvedCafes, selectedGov]
  );

  // Apply search + features + smoking + open-now filters client-side (zero Firestore reads),
  // then compute weighted score & proximity sorting/radius
  const proximityData = useMemo(() => {
    const featureFiltered = filterCafesByCriteria(govFilteredCafes, filterCriteria, clockNow);
    const enriched = featureFiltered
      .map((c) => ({
        cafe: c,
        lat: c.lat,
        lng: c.lng,
        stats: computeCafeWeightedScore(c.ratings),
        tried: computeCafeTriedMembersCount(c, passportStamps, journalEntries),
      }))
      .sort((a, b) => b.stats.weightedScore - a.stats.weightedScore);

    return filterAndSortByProximity(enriched, userCoords, radiusKm);
  }, [govFilteredCafes, filterCriteria, clockNow, passportStamps, journalEntries, userCoords, radiusKm]);

  const mapPlaces: RegisteredMapPlace[] = useMemo(() => {
    return proximityData.items.map(({ item: { cafe, stats, tried }, distanceLabel }) => {
      const offersCount = getActiveCafeOffers(cafe.offers).length;
      return {
        id: cafe.id,
        name: cafe.name,
        subtitle: `${cafe.governorate}${cafe.neighborhood ? ` · ${cafe.neighborhood}` : ''}`,
        governorate: cafe.governorate,
        lat: cafe.lat,
        lng: cafe.lng,
        rating: stats.weightedScore,
        categoryLabel: cafe.cafeType,
        distanceLabel: distanceLabel || undefined,
        badgeText: offersCount > 0 ? `${offersCount} عرض للأعضاء` : undefined,
        secondaryMeta: `${tried.uniqueMembersCount} عضو جرّب الكافيه`,
      };
    });
  }, [proximityData.items]);

  const selectedCafe = useMemo(
    () => cafes.find((c) => c.id === selectedCafeId),
    [cafes, selectedCafeId]
  );

  const existingMyRating = useMemo(() => {
    if (!selectedCafe || !currentMember) return undefined;
    return selectedCafe.ratings.find((r) => r.memberId === currentMember.id);
  }, [selectedCafe, currentMember]);

  useEffect(() => {
    setRatingError('');
    setRatingsVisibleCount(5);
    setOpenReplyForId(null);
    if (existingMyRating) {
      setCoffeeScore(existingMyRating.coffee);
      setServiceScore(existingMyRating.service);
      setPlaceScore(existingMyRating.place);
      setRatingNote(existingMyRating.note || '');
    } else {
      setCoffeeScore(null);
      setServiceScore(null);
      setPlaceScore(null);
      setRatingNote('');
    }
  }, [selectedCafeId, existingMyRating?.id, existingMyRating?.coffee, existingMyRating?.service, existingMyRating?.place, existingMyRating?.note]);

  const [visibleCafesCount, setVisibleCafesCount] = useState(20);

  const handleCafePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const uploaded = await uploadImageToBlob(file, {
        entityType: 'cafe',
        entityId: selectedCafeId || 'new-cafe',
      });
      setRegPhoto(uploaded.url);
    } catch (err) {
      console.error('Cafe photo upload failed:', err);
    }
  };

  const [isActiveTeamMemberForSelectedCafe, setIsActiveTeamMemberForSelectedCafe] = useState(false);

  useEffect(() => {
    let active = true;
    const uid = firebaseUser?.uid || null;
    if (!selectedCafe || selectedCafe.status !== 'approved' || !uid) {
      setIsActiveTeamMemberForSelectedCafe(false);
      return;
    }
    if (isCafeTeamLeaderForCafe(selectedCafe, uid)) {
      setIsActiveTeamMemberForSelectedCafe(false);
      return;
    }
    void fetchOwnCafeTeamEntryInCloud(selectedCafe.id, uid)
      .then((entry) => {
        if (!active) return;
        setIsActiveTeamMemberForSelectedCafe(Boolean(entry && entry.status === 'active'));
      })
      .catch(() => {
        if (!active) return;
        setIsActiveTeamMemberForSelectedCafe(false);
      });
    return () => {
      active = false;
    };
  }, [selectedCafe?.id, selectedCafe?.status, selectedCafe?.ownerMemberId, selectedCafe?.managers, firebaseUser?.uid]);

  if (selectedCafeId && !selectedCafe && publicLoading.cafes) {
    return (
      <div className="space-y-4">
        <PublicListSkeleton variant="cafes" count={3} />
      </div>
    );
  }

  // ================= CAFE OPS PAGE (/cafes/:id/ops) =================
  if (selectedCafe && initialSubView === 'ops') {
    return (
      <CafeOpsView
        cafe={selectedCafe}
        onBackToCafe={() => openCafe(selectedCafe.id)}
      />
    );
  }

  // ================= CAFE MENU PAGE (/cafes/:id/menu) =================
  if (selectedCafe && initialSubView === 'menu') {
    return (
      <CafeMenuView
        cafe={selectedCafe}
        onBackToCafe={() => openCafe(selectedCafe.id)}
      />
    );
  }

  // ================= CAFE DETAIL PAGE =================
  if (selectedCafe) {
    const todayIso = getBaghdadDateIso();
    const stats = computeCafeWeightedScore(selectedCafe.ratings);
    const breakdown = computeCafeRatingBreakdown(selectedCafe.ratings);
    const triedStats = computeCafeTriedMembersCount(selectedCafe, passportStamps, journalEntries);
    const cafeJournal = journalEntries.filter((e) => e.cafeId === selectedCafe.id);
    const allCafeOffers = selectedCafe.offers || [];
    const activeCafeOffers = getActiveCafeOffers(allCafeOffers, todayIso);
    const cafeJobs = jobs.filter(
      (j) =>
        j.cafeId === selectedCafe.id ||
        j.placeName.trim().toLowerCase().includes(selectedCafe.name.trim().toLowerCase())
    );
    const uid = firebaseUser?.uid || null;
    const myCafeVerification = uid
      ? visitVerifications.find(
          (v) => v.id === buildVisitVerificationDocId('cafe', selectedCafe.id, uid)
        )
      : undefined;
    const activeCafeStamps = uid
      ? passportStamps.filter(
          (s) =>
            s.ownerId === uid &&
            s.targetType === 'cafe' &&
            s.targetId === selectedCafe.id &&
            !s.revoked
        )
      : [];
    const hasCafeVisitStamp = Boolean(
      myCafeVerification?.hasVerifiedVisit || activeCafeStamps.some((s) => Boolean(s.verifiedMethod))
    );
    const hasCafeQrVerifiedVisit = Boolean(
      myCafeVerification?.hasQrVerifiedVisit || activeCafeStamps.some((s) => s.qrVerified)
    );
    const cafeVisitCount = myCafeVerification?.visitCount ?? activeCafeStamps.length;
    const isCafeOwnerOrManager = isPlaceOwnerOrManager(selectedCafe, uid);
    const isCafeAdmin = hasAdminPerm('manage_cafes');
    const isCafeOwnerOrAdmin = canManagePlace(selectedCafe, uid, isCafeAdmin);
    const isClaimedCafe = getEffectivePlaceOwnership(selectedCafe) === 'claimed';
    const rateEligibility = canMemberRateCafe(selectedCafe, uid);
    const { parentCafe, siblingBranches } = getRelatedCafeBranches(selectedCafe, cafes);
    const canModerateRatings =
      hasAdminPerm('manage_cafes') || hasAdminPerm('manage_consultations_reports');
    const displayedOffers = isCafeOwnerOrAdmin ? allCafeOffers : activeCafeOffers;
    const isApprovedCafe = !selectedCafe.status || selectedCafe.status === 'approved';
    const canPublishOffer = isCafeOwnerOrAdmin && isApprovedCafe && activeCafeOffers.length < 5;

    const visibleExperiences = canModerateRatings
      ? selectedCafe.ratings
      : getVisibleCafeRatings(selectedCafe.ratings);
    const sortedExperiences = [...visibleExperiences].sort((a, b) => {
      if (ratingsSort === 'highest') {
        const diff = getRatingAverage(b) - getRatingAverage(a);
        if (diff !== 0) return diff;
      } else if (ratingsSort === 'lowest') {
        const diff = getRatingAverage(a) - getRatingAverage(b);
        if (diff !== 0) return diff;
      }
      return (b.updatedAt || b.createdAt || '').localeCompare(a.updatedAt || a.createdAt || '');
    });
    const paginatedExperiences = sortedExperiences.slice(0, ratingsVisibleCount);

    const focusedMapPlace: RegisteredMapPlace = {
      id: selectedCafe.id,
      name: selectedCafe.name,
      subtitle: `${selectedCafe.governorate}${selectedCafe.neighborhood ? ` – ${selectedCafe.neighborhood}` : ''}`,
      governorate: selectedCafe.governorate,
      lat: selectedCafe.lat,
      lng: selectedCafe.lng,
      rating: stats.weightedScore,
      categoryLabel: selectedCafe.cafeType,
      badgeText: activeCafeOffers.length > 0 ? `${activeCafeOffers.length} عرض للأعضاء` : undefined,
      secondaryMeta: `${triedStats.uniqueMembersCount} عضو جرّب الكافيه`,
    };

    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={goBack}
          className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] text-xs font-semibold hover:border-[#C49A3F]"
        >
          العودة لدليل الكافيهات
        </button>

        {/* Hero Cafe Profile Card */}
        <article className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl overflow-hidden">
          {hasRealCafePhoto(selectedCafe.photo) ? (
            <AppImage src={selectedCafe.photo} alt={selectedCafe.name} className="w-full h-48 object-cover" />
          ) : (
            <div className="w-full h-44 bg-gradient-to-br from-[#2A1A14] via-[#541818] to-[#8E1B1B] flex flex-col items-center justify-center gap-1.5 text-[#F6EDE0]">
              <Store className="w-7 h-7 text-[#E8CFA0]/80" aria-hidden="true" />
              <span className="text-xs font-semibold text-[#F6EDE0]/90">لا توجد صورة بعد</span>
            </div>
          )}
          <div className="p-5 space-y-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="font-heading text-xl font-bold text-[#2A1A14] leading-snug break-words">
                    <bdi dir="auto">{selectedCafe.name}</bdi>
                  </h2>
                  {isClaimedCafe && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[#8E1B1B]/10 text-[#8E1B1B] text-[11px] font-bold">
                      <BadgeCheck className="w-3.5 h-3.5" />
                      معتمد
                    </span>
                  )}
                  {selectedCafe.cafeType && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#F6EDE0] border border-[#E6D8C6] text-[#5A463B] text-[11px] font-semibold">
                      {selectedCafe.cafeType}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#7A675C] flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  {selectedCafe.governorate}
                  {selectedCafe.neighborhood ? ` – ${selectedCafe.neighborhood}` : ''}
                </p>
                {(selectedCafe.publicPhone || selectedCafe.instagram) && (
                  <div className="flex flex-wrap items-center gap-3 mt-1.5 text-xs">
                    {selectedCafe.publicPhone && (
                      <a
                        href={`tel:${selectedCafe.publicPhone}`}
                        dir="ltr"
                        className="inline-flex items-center gap-1 font-semibold text-[#8E1B1B] hover:underline"
                      >
                        <Phone className="w-3.5 h-3.5" />
                        <span>{selectedCafe.publicPhone}</span>
                      </a>
                    )}
                    {selectedCafe.instagram && (
                      <span dir="ltr" className="text-[#7A675C]">
                        {selectedCafe.instagram}
                      </span>
                    )}
                  </div>
                )}
              </div>
              <div className="text-end shrink-0">
                <div className="font-heading text-lg font-bold text-[#8E1B1B] flex items-center justify-end gap-1 tabular-nums">
                  <Star className="w-4 h-4 fill-[#C49A3F] text-[#C49A3F]" />
                  {breakdown.count > 0 ? breakdown.overallAvg.toFixed(2) : 'جديد'}
                </div>
                <span className="text-[11px] text-[#7A675C] tabular-nums">
                  {breakdown.count} {t.cafeRatings.ratersCount}
                </span>
              </div>
            </div>

            {/* Per-Axis Rating Breakdown Summary (Top of Cafe Page) */}
            <div
              data-testid="cafe-rating-breakdown"
              className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/45 text-center"
            >
              <div>
                <div className="text-[11px] text-[#7A675C]">{t.cafeRatings.coffeeAxis}</div>
                <div className="font-heading text-base font-bold text-[#8E1B1B] tabular-nums">
                  {breakdown.count > 0 ? `${breakdown.coffeeAvg.toFixed(1)} / 5` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#7A675C]">{t.cafeRatings.serviceAxis}</div>
                <div className="font-heading text-base font-bold text-[#8E1B1B] tabular-nums">
                  {breakdown.count > 0 ? `${breakdown.serviceAvg.toFixed(1)} / 5` : '—'}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-[#7A675C]">{t.cafeRatings.placeAxis}</div>
                <div className="font-heading text-base font-bold text-[#8E1B1B] tabular-nums">
                  {breakdown.count > 0 ? `${breakdown.placeAvg.toFixed(1)} / 5` : '—'}
                </div>
              </div>
            </div>

            <p className="text-sm text-[#2A1A14]/90 leading-relaxed">{selectedCafe.about}</p>

            {/* Live Member Engagement Strip (How many members tried this cafe) */}
            <div
              data-testid="cafe-tried-stats"
              className="grid grid-cols-3 gap-2 p-3 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6] text-center"
            >
              <div>
                <div className="font-heading text-lg font-bold text-[#8E1B1B] tabular-nums">
                  {triedStats.uniqueMembersCount}
                </div>
                <div className="text-[11px] text-[#7A675C]">عضو جرّب الكافيه</div>
              </div>
              <div>
                <div className="font-heading text-lg font-bold text-[#2A1A14] tabular-nums">
                  {activeCafeOffers.length}
                </div>
                <div className="text-[11px] text-[#7A675C]">عروض للأعضاء</div>
              </div>
              <div>
                <div className="font-heading text-lg font-bold text-[#2A1A14] tabular-nums">
                  {cafeJobs.length}
                </div>
                <div className="text-[11px] text-[#7A675C]">فرص عمل مفتوحة</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E6D8C6]">
              <div className="flex flex-wrap items-center gap-2">
                {selectedCafe.specialty && (
                  <span className="text-xs text-[#7A675C]">التخصص: {selectedCafe.specialty}</span>
                )}
                {hasCafeVisitStamp && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDF6E7] border border-[#C49A3F] text-[11px] font-bold text-[#6F4F0F]">
                    {hasCafeQrVerifiedVisit && <BadgeCheck className="w-3.5 h-3.5 text-[#1E6B3A]" />}
                    <span>
                      {hasCafeQrVerifiedVisit ? 'زيارة مؤكدة' : 'مختوم بجوازك'}
                      {cafeVisitCount > 1 ? ` (${cafeVisitCount} زيارات)` : ''}
                    </span>
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {selectedCafe.status === 'approved' && (() => {
                  const saved = isCafeSaved(selectedCafe.id);
                  const saving = isCafeFavoriteSaving(selectedCafe.id);
                  return (
                    <button
                      type="button"
                      data-testid="cafe-detail-favorite-btn"
                      disabled={saving}
                      aria-pressed={saved}
                      aria-busy={saving}
                      aria-label={
                        saved
                          ? `إزالة ${selectedCafe.name} من المفضلة`
                          : `إضافة ${selectedCafe.name} إلى المفضلة`
                      }
                      onClick={(e) => {
                        e.stopPropagation();
                        void toggleFavoriteCafe(selectedCafe.id);
                      }}
                      className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                        saved
                          ? 'bg-[#8E1B1B]/10 border-[#8E1B1B] text-[#8E1B1B] hover:bg-[#8E1B1B]/15'
                          : 'bg-[#FFFDF9] border-[#E6D8C6] text-[#2A1A14] hover:border-[#8E1B1B]/50 hover:text-[#8E1B1B]'
                      }`}
                    >
                      <Heart
                        className={`w-4 h-4 shrink-0 ${
                          saved ? 'fill-[#8E1B1B] text-[#8E1B1B]' : 'text-[#7A675C]'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{saved ? 'بالمفضلة' : 'المفضلة'}</span>
                    </button>
                  );
                })()}
                <button
                  type="button"
                  data-testid="cafe-detail-menu-btn"
                  onClick={() => openCafeMenu(selectedCafe.id)}
                  className="min-h-[44px] px-4 rounded-xl text-xs font-bold border border-[#C49A3F] bg-[#FDF6E7] text-[#2A1A14] hover:bg-[#F6EDE0] inline-flex items-center gap-1.5 transition-colors"
                >
                  <BookOpen className="w-4 h-4 text-[#8E1B1B]" />
                  <span>{t.cafeMenu.menuButton}</span>
                </button>
                {isCafeOwnerOrAdmin && (
                  <button
                    type="button"
                    data-testid="cafe-detail-menu-qr-btn"
                    onClick={() => setMenuQrModalOpen(true)}
                    className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold border border-[#E6D8C6] bg-[#FFFDF9] text-[#2A1A14] hover:border-[#C49A3F] inline-flex items-center gap-1.5 transition-colors"
                  >
                    <QrCode className="w-4 h-4 text-[#8E1B1B]" />
                    <span>{t.cafeMenu.qrButton}</span>
                  </button>
                )}
                {isApprovedCafe && (isCafeOwnerOrManager || isActiveTeamMemberForSelectedCafe) && (
                  <button
                    type="button"
                    data-testid="cafe-detail-ops-btn"
                    onClick={() => openCafeOps(selectedCafe.id)}
                    className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold border border-[#8E1B1B]/40 bg-[#FFFDF9] text-[#8E1B1B] hover:bg-[#8E1B1B]/10 inline-flex items-center gap-1.5 transition-colors"
                  >
                    <ClipboardCheck className="w-4 h-4 shrink-0" />
                    <span>{t.cafeOps.openOpsButton}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (!currentMember || !firebaseUser) {
                      setAuthModalOpen(true);
                      return;
                    }
                    setInitialQrToken(null);
                    setCheckInModalOpen(true);
                  }}
                  className="min-h-[44px] px-4 rounded-xl text-xs font-bold border flex items-center gap-1.5 transition-colors bg-[#8E1B1B] text-white border-[#8E1B1B] hover:bg-[#6F1414]"
                >
                  <Stamp className="w-4 h-4" />
                  <span>اختم زيارتي</span>
                </button>
              </div>
            </div>
          </div>
        </article>

        {/* Printable Menu QR Modal (Separate from Visit Check-In QR) */}
        <CafeMenuQrModal
          cafe={selectedCafe}
          open={menuQrModalOpen}
          onClose={() => setMenuQrModalOpen(false)}
        />

        {/* Unified Ownership, Claim, Managers & Removal Bar (7.ب – 7.ط) */}
        <PlaceOwnershipBar
          entityType="cafe"
          place={selectedCafe}
          onOpenEdit={() => openEditCafeModal(selectedCafe)}
          editLabel="تعديل بيانات الكافيه"
        />

        {/* Cafe Features, Smoking & Opening Hours (Free, Separate updateDoc) */}
        <CafeFeaturesSection cafe={selectedCafe} />

        {/* Bar Team & Owner Team Management (Free, Approved Cafes) */}
        {selectedCafe.status === 'approved' && <CafeTeamSection cafe={selectedCafe} />}

        {/* Printable & Rotatable Place QR Code for Owners / Managers / Admins (11.ب) */}
        {isCafeOwnerOrAdmin && (
          <PlaceQrCodeManager
            entityType="cafe"
            entityId={selectedCafe.id}
            placeName={selectedCafe.name}
            governorate={`${selectedCafe.governorate}${selectedCafe.neighborhood ? ` · ${selectedCafe.neighborhood}` : ''}`}
            onLoadQr={getOrCreatePlaceQrCode}
            onRotateQr={rotatePlaceQrCode}
          />
        )}

        {/* Linked Branches Section ("الفروع الأخرى" — 9.هـ) */}
        {(parentCafe || siblingBranches.length > 0) && (
          <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-2.5">
            <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
              <Store className="w-4 h-4 text-[#8E1B1B]" />
              <span>الفروع الأخرى</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {siblingBranches.map((br) => (
                <button
                  key={br.id}
                  type="button"
                  onClick={() => openCafe(br.id)}
                  className="text-start p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] hover:border-[#C49A3F] transition-colors flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-heading text-xs font-bold text-[#2A1A14] truncate">{br.name}</div>
                    <div className="text-[11px] text-[#7A675C]">
                      {br.governorate}
                      {br.neighborhood ? ` · ${br.neighborhood}` : ''}
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-[#8E1B1B] shrink-0">
                    {br.id === parentCafe?.id ? 'الفرع الرئيسي' : 'فتح الفرع'}
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Owner / Manager / Admin Full Cafe Edit Modal (9.أ–9.هـ) */}
        {editModalOpen && (
          <div
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center safe-modal-backdrop"
            role="dialog"
            aria-modal="true"
            onClick={(e) => {
              if (e.target === e.currentTarget) setEditModalOpen(false);
            }}
          >
            <div className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl w-full max-w-lg p-5 space-y-3.5 safe-modal-panel">
              <div className="flex items-center justify-between">
                <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                  تعديل بيانات {selectedCafe.name}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditModalOpen(false)}
                  aria-label="إغلاق"
                  className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-[#7A675C]"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setSavingEdit(true);
                  const ok = await updateManagedPlace('cafe', selectedCafe.id, {
                    name: editName.trim(),
                    governorate: editGov,
                    neighborhood: editNeighborhood.trim(),
                    cafeType: editCafeType || undefined,
                    specialty: editSpecialty.trim(),
                    about: editAbout.trim(),
                    publicPhone: editPublicPhone.trim() || undefined,
                    instagram: editInstagram.trim() || undefined,
                    parentCafeId: editParentCafeId || undefined,
                    photo: editPhoto || undefined,
                    ...(editCoords && isValidIraqCoords(editCoords.lat, editCoords.lng)
                      ? { lat: editCoords.lat, lng: editCoords.lng }
                      : {}),
                  });
                  setSavingEdit(false);
                  if (ok) setEditModalOpen(false);
                }}
                className="space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium mb-1">اسم الكافيه *</label>
                    <input
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">المحافظة *</label>
                    <select
                      value={editGov}
                      onChange={(e) => setEditGov(e.target.value as IraqiGovernorate)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                    >
                      {IRAQI_GOVERNORATES.map((g) => (
                        <option key={g} value={g}>{g}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">المنطقة / الشارع</label>
                    <input
                      value={editNeighborhood}
                      onChange={(e) => setEditNeighborhood(e.target.value)}
                      className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">نوع المكان</label>
                    <select
                      value={editCafeType}
                      onChange={(e) => setEditCafeType(e.target.value as CafeType | '')}
                      className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                    >
                      <option value="">غير محدد</option>
                      {CAFE_TYPES.map((ct) => (
                        <option key={ct} value={ct}>{ct}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">هاتف الزبائن / التوصيل (عام)</label>
                    <input
                      type="tel"
                      dir="ltr"
                      value={editPublicPhone}
                      onChange={(e) => setEditPublicPhone(e.target.value)}
                      placeholder="0770xxxxxxx"
                      className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium mb-1">إنستغرام</label>
                    <input
                      dir="ltr"
                      value={editInstagram}
                      onChange={(e) => setEditInstagram(e.target.value)}
                      placeholder="@cafe"
                      className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">التخصص</label>
                  <input
                    value={editSpecialty}
                    onChange={(e) => setEditSpecialty(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">ربط بفرع رئيسي (اختياري)</label>
                  <select
                    value={editParentCafeId}
                    onChange={(e) => setEditParentCafeId(e.target.value)}
                    className="w-full min-h-[42px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
                  >
                    <option value="">ليس فرعاً لكافيه آخر</option>
                    {cafes
                      .filter((c) => c.id !== selectedCafe.id)
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.governorate})
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">نبذة عن الكافيه</label>
                  <textarea
                    rows={3}
                    value={editAbout}
                    onChange={(e) => setEditAbout(e.target.value)}
                    className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div className="flex items-center gap-3">
                  {editPhoto ? (
                    <img src={editPhoto} alt="صورة الكافيه" className="w-14 h-14 rounded-xl object-cover border border-[#E6D8C6]" />
                  ) : (
                    <div className="w-14 h-14 rounded-xl bg-[#8E1B1B]/10 border border-[#E6D8C6] flex items-center justify-center text-[10px] text-[#8E1B1B] text-center px-1">
                      بلا صورة
                    </div>
                  )}
                  <label className="min-h-[40px] px-3 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0] text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1.5 cursor-pointer">
                    <ImagePlus className="w-4 h-4" />
                    <span>تغيير صورة الكافيه</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (ev) => {
                        const f = ev.target.files?.[0];
                        if (!f) return;
                        try {
                          const uploaded = await uploadImageToBlob(f, {
                            entityType: 'cafe',
                            entityId: selectedCafe.id,
                          });
                          setEditPhoto(uploaded.url);
                        } catch (err) {
                          console.error('Cafe edit photo upload failed:', err);
                        } finally {
                          ev.target.value = '';
                        }
                      }}
                    />
                  </label>
                  {editPhoto && (
                    <button
                      type="button"
                      onClick={() => setEditPhoto('')}
                      className="text-xs text-[#7A675C] hover:text-[#8E1B1B]"
                    >
                      إزالة الصورة
                    </button>
                  )}
                </div>
                <MapLocationPicker
                  entityType="cafe"
                  governorate={editGov}
                  value={editCoords}
                  onChange={setEditCoords}
                  label="موقع الكافيه على الخريطة"
                />
                <div className="flex gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="flex-1 min-h-[46px] rounded-xl bg-[#8E1B1B] text-white text-sm font-bold disabled:opacity-60"
                  >
                    {savingEdit ? 'جارٍ الحفظ...' : 'حفظ التعديلات'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditModalOpen(false)}
                    className="min-h-[46px] px-4 rounded-xl border border-[#E6D8C6] text-sm text-[#7A675C]"
                  >
                    إلغاء
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* VERIFIED CAFE OWNER DASHBOARD (Publish Offers, Jobs & View Member Try Stats) */}
        {isCafeOwnerOrAdmin && (
          <section
            data-testid="cafe-owner-panel"
            className="bg-gradient-to-br from-[#FFFDF9] to-[#FDF6E7] border-2 border-[#C49A3F] rounded-2xl p-4 space-y-3.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-heading text-sm font-bold text-[#8E1B1B] flex items-center gap-1.5">
                  <Store className="w-4 h-4 text-[#C49A3F]" />
                  <span>لوحة صاحب الكافيه الموثّق</span>
                </h3>
                <p className="text-xs text-[#7A675C]">
                  تفاعل مع زبائنك مجاناً: انشر حتى 5 عروض فعّالة لأعضاء المجتمع، أعلن عن فرص العمل، وتابع كم عضو جرّب كافيهك
                </p>
              </div>
              {isCafeOwnerOrManager && (
                <div
                  data-testid="cafe-optional-premium-soon"
                  className="px-2.5 py-1.5 rounded-xl bg-[#FFFDF9] border border-[#E6D8C6] text-[11px] text-[#7A675C] font-medium shrink-0"
                >
                  باقة مميزة اختيارية – قريباً
                </div>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2 text-center bg-white/80 rounded-xl p-2.5 border border-[#E6D8C6] text-xs tabular-nums">
              <div>
                <span className="block font-bold text-[#8E1B1B] text-base">{triedStats.uniqueMembersCount}</span>
                <span className="text-[11px] text-[#7A675C]">إجمالي الأعضاء</span>
              </div>
              <div>
                <span className="block font-bold text-[#2A1A14] text-base">{triedStats.stampsCount}</span>
                <span className="text-[11px] text-[#7A675C]">ختم زيارة</span>
              </div>
              <div>
                <span className="block font-bold text-[#2A1A14] text-base">{triedStats.journalCount}</span>
                <span className="text-[11px] text-[#7A675C]">تدوينة تذوق</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowOfferForm((v) => !v);
                  setShowJobForm(false);
                  setShowLocationProposal(false);
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#6F1414]"
              >
                <Gift className="w-4 h-4" />
                <span>+ نشر عرض للأعضاء</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowJobForm((v) => !v);
                  setShowOfferForm(false);
                  setShowLocationProposal(false);
                  if (!jobContact) setJobContact(selectedCafe.ownerPhone || currentMember?.phone || '');
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#2A1A14] text-[#FFFDF9] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#3f2920]"
              >
                <Briefcase className="w-4 h-4 text-[#C49A3F]" />
                <span>+ نشر فرصة عمل</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const nextOpen = !showLocationProposal;
                  setShowLocationProposal(nextOpen);
                  setShowOfferForm(false);
                  setShowJobForm(false);
                  if (nextOpen) {
                    setProposedCoords(
                      isValidIraqCoords(selectedCafe.proposedLat, selectedCafe.proposedLng)
                        ? { lat: selectedCafe.proposedLat as number, lng: selectedCafe.proposedLng as number }
                        : isValidIraqCoords(selectedCafe.lat, selectedCafe.lng)
                        ? { lat: selectedCafe.lat as number, lng: selectedCafe.lng as number }
                        : null
                    );
                  }
                }}
                className="min-h-[44px] px-3.5 rounded-xl bg-[#FFFDF9] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-[#F6EDE0]"
              >
                <MapPin className="w-4 h-4 text-[#8E1B1B]" />
                <span>تعديل الموقع على الخريطة</span>
              </button>
            </div>

            {showLocationProposal && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!proposedCoords || !isValidIraqCoords(proposedCoords.lat, proposedCoords.lng)) return;
                  setSubmittingProposal(true);
                  const ok = await updateManagedPlace('cafe', selectedCafe.id, {
                    lat: proposedCoords.lat,
                    lng: proposedCoords.lng,
                  });
                  setSubmittingProposal(false);
                  if (ok) setShowLocationProposal(false);
                }}
                className="bg-white border border-[#E6D8C6] rounded-xl p-3.5 space-y-3"
              >
                <div className="text-xs font-bold text-[#8E1B1B]">
                  تعديل موقع الكافيه على الخريطة (يُحفظ مباشرة)
                </div>
                <MapLocationPicker
                  entityType="cafe"
                  governorate={selectedCafe.governorate}
                  value={proposedCoords}
                  onChange={setProposedCoords}
                  label="حدد الموقع الدقيق للكافيه"
                />
                <button
                  type="submit"
                  disabled={!proposedCoords || submittingProposal}
                  className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                >
                  {submittingProposal ? 'جارٍ الحفظ...' : 'حفظ الموقع'}
                </button>
              </form>
            )}

            {/* Publish Member Offer Form */}
            {showOfferForm && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setOfferFormError('');
                  if (!isApprovedCafe) {
                    setOfferFormError(t.cafeOffers.onlyApprovedNote);
                    return;
                  }
                  if (activeCafeOffers.length >= 5) {
                    setOfferFormError(t.cafeOffers.maxActiveLimit);
                    return;
                  }
                  if (!offerTitle.trim() || !offerDetails.trim()) {
                    setOfferFormError('يرجى إدخال عنوان العرض وتفاصيله.');
                    return;
                  }
                  if (!offerValidUntil || isCafeOfferExpired(offerValidUntil, todayIso)) {
                    setOfferFormError(t.cafeOffers.validUntilRequired);
                    return;
                  }
                  const ok = await addCafeOffer(selectedCafe.id, {
                    title: offerTitle.trim(),
                    discountLabel: offerDiscount.trim() || 'عرض للأعضاء',
                    details: offerDetails.trim(),
                    validUntil: offerValidUntil,
                    memberCardRequired: offerCardOnly,
                  });
                  if (ok) {
                    setOfferTitle('');
                    setOfferDetails('');
                    setOfferValidUntil('');
                    setOfferFormError('');
                    setShowOfferForm(false);
                  }
                }}
                className="bg-white border border-[#E6D8C6] rounded-xl p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-bold text-[#8E1B1B]">تفاصيل العرض للأعضاء</div>
                  <span className="text-[11px] font-semibold text-[#7A675C] tabular-nums">
                    {activeCafeOffers.length} / 5 عروض فعّالة مجاناً
                  </span>
                </div>
                {!isApprovedCafe && (
                  <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 rounded-lg px-2.5 py-1.5">
                    {t.cafeOffers.onlyApprovedNote}
                  </p>
                )}
                {isApprovedCafe && activeCafeOffers.length >= 5 && (
                  <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 rounded-lg px-2.5 py-1.5">
                    {t.cafeOffers.maxActiveLimit}
                  </p>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    aria-label="عنوان العرض"
                    value={offerTitle}
                    onChange={(e) => setOfferTitle(e.target.value)}
                    placeholder="عنوان العرض (مثال: خصم 20% على التقطير) *"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                  <input
                    aria-label="شارة الخصم"
                    value={offerDiscount}
                    onChange={(e) => setOfferDiscount(e.target.value)}
                    placeholder="الشارة (مثال: خصم 20% أو هدية)"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                </div>
                <textarea
                  aria-label="شرح العرض"
                  rows={2}
                  value={offerDetails}
                  onChange={(e) => setOfferDetails(e.target.value)}
                  placeholder="تفاصيل الاستفادة من العرض والشروط *"
                  className="w-full rounded-xl border border-[#E6D8C6] px-3 py-2 text-xs"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#2A1A14]">
                    <input
                      type="checkbox"
                      checked={offerCardOnly}
                      onChange={(e) => setOfferCardOnly(e.target.checked)}
                      className="accent-[#8E1B1B]"
                    />
                    <span>يتطلب إبراز بطاقة العضوية (IQC)</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <label htmlFor="offer-valid-until" className="text-[11px] font-semibold text-[#5A463B]">
                      {t.cafeOffers.validUntilLabel} *
                    </label>
                    <input
                      id="offer-valid-until"
                      type="date"
                      required
                      min={todayIso}
                      aria-label="تاريخ انتهاء العرض"
                      value={offerValidUntil}
                      onChange={(e) => setOfferValidUntil(e.target.value)}
                      className="min-h-[40px] rounded-lg border border-[#E6D8C6] px-2 text-xs tabular-nums"
                    />
                  </div>
                </div>
                {offerFormError && (
                  <p role="alert" className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 rounded-lg px-2.5 py-1.5">
                    {offerFormError}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={!canPublishOffer}
                  className="min-h-[44px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                >
                  نشر العرض الآن في صفحة الكافيه
                </button>
              </form>
            )}

            {/* Publish Job Opportunity from Cafe Form */}
            {showJobForm && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!currentMember || !jobTitle.trim() || !jobDesc.trim()) return;
                  addJob({
                    authorId: currentMember.id,
                    cafeId: selectedCafe.id,
                    type: jobType,
                    title: jobTitle.trim(),
                    placeName: selectedCafe.name,
                    governorate: selectedCafe.governorate,
                    salaryText: jobSalary.trim() || 'يحدد عند المقابلة',
                    description: jobDesc.trim(),
                    contact: jobContact.trim() || selectedCafe.ownerPhone || currentMember.phone,
                  });
                  setJobTitle('');
                  setJobSalary('');
                  setJobDesc('');
                  setShowJobForm(false);
                }}
                className="bg-white border border-[#E6D8C6] rounded-xl p-3.5 space-y-2.5"
              >
                <div className="text-xs font-bold text-[#2A1A14]">
                  نشر فرصة عمل باسم {selectedCafe.name} (تظهر في صفحة الكافيه وقسم الوظائف)
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setJobType('opening')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border ${
                      jobType === 'opening'
                        ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                        : 'bg-[#F6EDE0] text-[#2A1A14] border-[#E6D8C6]'
                    }`}
                  >
                    وظيفة دائمة
                  </button>
                  <button
                    type="button"
                    onClick={() => setJobType('shift')}
                    className={`min-h-[40px] rounded-xl text-xs font-semibold border ${
                      jobType === 'shift'
                        ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                        : 'bg-[#F6EDE0] text-[#2A1A14] border-[#E6D8C6]'
                    }`}
                  >
                    شفت مؤقت / فعالية
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    aria-label="المسمى الوظيفي"
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                    placeholder="مثال: مطلوب باريستا شفت مسائي *"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                  <input
                    aria-label="الراتب أو الأجر"
                    value={jobSalary}
                    onChange={(e) => setJobSalary(e.target.value)}
                    placeholder="الراتب (مثال: 750,000 د.ع شهرياً)"
                    className="min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs"
                  />
                </div>
                <div>
                  <input
                    aria-label="رقم التواصل للتقديم"
                    dir="ltr"
                    value={jobContact}
                    onChange={(e) => setJobContact(e.target.value)}
                    placeholder="رقم التقديم 0770XXXXXXX"
                    className="w-full min-h-[44px] rounded-xl border border-[#E6D8C6] px-3 text-xs text-left tabular-nums"
                  />
                  <p className="text-[11px] text-[#7A675C] mt-1">{t.notices.publicPhoneNotice}</p>
                </div>
                <textarea
                  aria-label="وصف الوظيفة"
                  rows={2}
                  value={jobDesc}
                  onChange={(e) => setJobDesc(e.target.value)}
                  placeholder="تفاصيل ساعات العمل والخبرة المطلوبة *"
                  className="w-full rounded-xl border border-[#E6D8C6] px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#2A1A14] text-white text-xs font-bold"
                >
                  نشر فرصة العمل الآن
                </button>
              </form>
            )}
          </section>
        )}

        {/* MEMBER OFFERS SECTION */}
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
              <Gift className="w-4 h-4 text-[#C49A3F]" />
              <span>
                عروض {selectedCafe.name} لأعضاء المجتمع ({activeCafeOffers.length})
              </span>
            </h3>
          </div>
          {displayedOffers.length === 0 ? (
            <p className="text-xs text-[#7A675C]">لا توجد عروض نشطة حالياً من هذا الكافيه.</p>
          ) : (
            <div className="space-y-2.5">
              {displayedOffers.map((offer) => {
                const expired = isCafeOfferExpired(offer.validUntil, todayIso);
                return (
                  <div
                    key={offer.id}
                    data-testid={`cafe-offer-${offer.id}`}
                    className={`p-3.5 rounded-xl border space-y-2 ${
                      expired
                        ? 'bg-[#F6EDE0]/60 border-[#E6D8C6] opacity-85'
                        : 'bg-[#FDF6E7] border-[#C49A3F]/70'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {offer.discountLabel && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#8E1B1B] text-white text-[11px] font-bold">
                            {offer.discountLabel}
                          </span>
                        )}
                        {expired && (
                          <span className="px-2 py-0.5 rounded-lg bg-[#7A675C] text-white text-[11px] font-bold">
                            {t.cafeOffers.expiredBadge}
                          </span>
                        )}
                        <h4 className="font-heading text-sm font-bold text-[#2A1A14]">{offer.title}</h4>
                      </div>
                      {isCafeOwnerOrAdmin && (
                        <div className="flex items-center gap-1 shrink-0">
                          {expired && (
                            <button
                              type="button"
                              onClick={() => {
                                setRenewingOfferId(renewingOfferId === offer.id ? null : offer.id);
                                setRenewDateInput(
                                  getBaghdadDateIso(new Date(Date.now() + 30 * 86400000))
                                );
                              }}
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#2A1A14] text-white text-[11px] font-bold inline-flex items-center gap-1 hover:bg-[#3f2920]"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>{t.cafeOffers.renewButton}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteCafeOffer(selectedCafe.id, offer.id)}
                            aria-label={`حذف العرض ${offer.title}`}
                            className="min-w-[36px] min-h-[36px] flex items-center justify-center text-[#7A675C] hover:text-[#8E1B1B]"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )}
                    </div>
                    <p className="text-xs text-[#2A1A14]/90 leading-relaxed">{offer.details}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#7A675C]">
                        {offer.memberCardRequired && (
                          <span className="inline-flex items-center gap-1 text-[#8E1B1B] font-semibold">
                            <Tag className="w-3 h-3" />
                            لحاملي بطاقة العضوية الرقمية IQC
                          </span>
                        )}
                        {offer.validUntil && (
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3 h-3" />
                            {t.cafeOffers.validUntilLabel}: {offer.validUntil}
                          </span>
                        )}
                      </div>

                      {!expired && (
                        roleMode === 'guest' || !currentMember ? (
                          <button
                            type="button"
                            onClick={() => setAuthModalOpen(true)}
                            className="min-h-[36px] px-3 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#6F1414]"
                          >
                            <UserPlus className="w-3.5 h-3.5" />
                            <span>{t.cafeOffers.guestCta}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setMemberCardModalOpen(true)}
                            className="min-h-[36px] px-3 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold inline-flex items-center gap-1.5 hover:bg-[#6F1414]"
                          >
                            <CreditCard className="w-3.5 h-3.5" />
                            <span>{t.cafeOffers.showMyCard}</span>
                          </button>
                        )
                      )}
                    </div>

                    {isCafeOwnerOrAdmin && renewingOfferId === offer.id && (
                      <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-[#E6D8C6]">
                        <label
                          htmlFor={`renew-offer-${offer.id}`}
                          className="text-xs font-semibold text-[#5A463B]"
                        >
                          {t.cafeOffers.renewDateLabel}:
                        </label>
                        <input
                          id={`renew-offer-${offer.id}`}
                          type="date"
                          min={todayIso}
                          value={renewDateInput}
                          onChange={(e) => setRenewDateInput(e.target.value)}
                          className="min-h-[38px] rounded-lg border border-[#E6D8C6] bg-white px-2.5 text-xs tabular-nums"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await renewCafeOffer(selectedCafe.id, offer.id, renewDateInput);
                            if (ok) setRenewingOfferId(null);
                          }}
                          className="min-h-[38px] px-3.5 rounded-lg bg-[#8E1B1B] text-white text-xs font-bold"
                        >
                          {t.cafeOffers.saveRenew}
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* CAFE JOB POSTINGS SECTION */}
        {cafeJobs.length > 0 && (
          <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
                <Briefcase className="w-4 h-4 text-[#8E1B1B]" />
                <span>فرص العمل في {selectedCafe.name} ({cafeJobs.length})</span>
              </h3>
              <button
                type="button"
                onClick={() => navigate({ name: 'jobs', subTab: 'openings' })}
                className="text-xs font-semibold text-[#8E1B1B] hover:underline"
              >
                كل الوظائف
              </button>
            </div>
            <div className="space-y-2">
              {cafeJobs.map((job) => (
                <div
                  key={job.id}
                  className="p-3 rounded-xl bg-[#F6EDE0]/60 border border-[#E6D8C6] space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-[#8E1B1B] text-white">
                        {job.type === 'shift' ? 'شفت مؤقت' : 'وظيفة'}
                      </span>
                      <h4 className="font-heading text-sm font-bold text-[#2A1A14] mt-1">{job.title}</h4>
                    </div>
                    <span className="text-xs font-bold text-[#8E1B1B] shrink-0">{job.salaryText}</span>
                  </div>
                  <p className="text-xs text-[#2A1A14]/85">{job.description}</p>
                  <div className="text-xs text-[#7A675C] flex items-center gap-1.5" dir="ltr">
                    <Phone className="w-3.5 h-3.5 text-[#8E1B1B]" />
                    <span>{job.contact}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* REGISTERED CAFE LOCATION ON OPENSTREETMAP */}
        <RegisteredPlacesMap
          entityType="cafe"
          title={`موقع ${selectedCafe.name} المسجّل`}
          subtitle="موقع الكافيه على الخريطة — اضغط زر «الاتجاهات» للتوجيه المباشر"
          governorate={selectedCafe.governorate}
          places={[focusedMapPlace]}
          focusedPlaceId={selectedCafe.id}
        />

        {/* Rate Cafe Form (Only visit-stamp holders can rate; claimed owner & managers cannot rate — 12.أ, 12.ج, 12.هـ) */}
        {uid && !rateEligibility.allowed ? (
          <div className="bg-[#FDF6E7] border border-[#C49A3F]/60 rounded-2xl p-4 text-xs text-[#5A463B]">
            {rateEligibility.reason || t.cafeRatings.ownerCannotRate}
          </div>
        ) : !hasCafeVisitStamp ? (
          <div
            data-testid="cafe-rating-stamp-gate"
            className="bg-[#FFFDF9] border border-[#C49A3F]/60 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="space-y-1">
              <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
                {t.cafeRatings.rateThisCafe}
              </h3>
              <p className="text-xs font-semibold text-[#6F4F0F]">
                اختم زيارتك من داخل الكافيه حتى تكدر تقيّم
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                if (!currentMember || !firebaseUser) {
                  setAuthModalOpen(true);
                  return;
                }
                setInitialQrToken(null);
                setCheckInModalOpen(true);
              }}
              className="min-h-[42px] px-4 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 bg-[#8E1B1B] text-white hover:bg-[#6F1414]"
            >
              <Stamp className="w-4 h-4" />
              <span>اختم زيارتي</span>
            </button>
          </div>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setRatingError('');
              if (!currentMember) {
                setAuthModalOpen(true);
                return;
              }
              if (coffeeScore === null || serviceScore === null || placeScore === null) {
                setRatingError(t.cafeRatings.selectAllAxesError);
                return;
              }
              setSavingRating(true);
              const ok = await addCafeRating(selectedCafe.id, {
                memberId: currentMember.id,
                coffee: coffeeScore,
                service: serviceScore,
                place: placeScore,
                note: ratingNote.trim().slice(0, 500) || undefined,
              });
              setSavingRating(false);
              if (ok && !existingMyRating) {
                setRatingError('');
              }
            }}
            className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3.5"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-heading text-sm font-bold text-[#2A1A14]">
                  {existingMyRating ? t.cafeRatings.updateMyRating : t.cafeRatings.rateThisCafe}
                </h3>
                {hasCafeQrVerifiedVisit && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#E6F4EA] text-[#1E6B3A] text-[10px] font-bold">
                    <BadgeCheck className="w-3 h-3" />
                    <span>زيارة مؤكدة</span>
                  </span>
                )}
              </div>
              {existingMyRating && (
                <button
                  type="button"
                  onClick={async () => {
                    await deleteCafeRating(selectedCafe.id, existingMyRating.id);
                  }}
                  className="min-h-[36px] px-3 rounded-xl border border-[#8E1B1B]/30 text-[#8E1B1B] text-xs font-semibold hover:bg-[#8E1B1B]/5 inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>{t.cafeRatings.deleteMyRating}</span>
                </button>
              )}
            </div>

            <div className="space-y-2.5">
              {[
                { key: 'coffee', label: t.cafeRatings.coffeeAxis, val: coffeeScore, set: setCoffeeScore },
                { key: 'service', label: t.cafeRatings.serviceAxis, val: serviceScore, set: setServiceScore },
                { key: 'place', label: t.cafeRatings.placeAxis, val: placeScore, set: setPlaceScore },
              ].map((axis) => (
                <div
                  key={axis.key}
                  className="p-3 rounded-xl bg-[#F6EDE0]/80 border border-[#E6D8C6] flex flex-wrap items-center justify-between gap-2"
                >
                  <span className="text-xs font-bold text-[#2A1A14]">
                    {axis.label}{' '}
                    <span className="text-[#8E1B1B] tabular-nums">
                      {axis.val !== null ? `(${axis.val}/5)` : ''}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5" role="radiogroup" aria-label={axis.label}>
                    {[1, 2, 3, 4, 5].map((score) => {
                      const active = axis.val === score;
                      const filled = axis.val !== null && score <= axis.val;
                      return (
                        <button
                          key={score}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          aria-label={`${axis.label} ${score}`}
                          onClick={() => {
                            axis.set(score);
                            setRatingError('');
                          }}
                          className={`min-w-[38px] min-h-[38px] rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-0.5 transition-colors tabular-nums ${
                            active
                              ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                              : filled
                              ? 'bg-[#FDF6E7] text-[#8E1B1B] border-[#C49A3F]'
                              : 'bg-white text-[#5A463B] border-[#E6D8C6] hover:border-[#C49A3F]'
                          }`}
                        >
                          <Star
                            className={`w-3 h-3 ${
                              active
                                ? 'fill-[#E8CFA0] text-[#E8CFA0]'
                                : filled
                                ? 'fill-[#C49A3F] text-[#C49A3F]'
                                : 'text-[#C49A3F]/60'
                            }`}
                          />
                          <span>{score}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="cafe-rating-experience" className="font-semibold text-[#2A1A14]">
                  {t.cafeRatings.experienceLabel}
                </label>
                <span className="text-[11px] text-[#7A675C] tabular-nums">
                  {ratingNote.length} / 500
                </span>
              </div>
              <textarea
                id="cafe-rating-experience"
                rows={3}
                maxLength={500}
                value={ratingNote}
                onChange={(e) => setRatingNote(e.target.value.slice(0, 500))}
                placeholder={t.cafeRatings.experiencePlaceholder}
                className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2.5 text-sm leading-relaxed"
              />
            </div>

            {ratingError && (
              <p role="alert" className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 rounded-xl px-3 py-2">
                {ratingError}
              </p>
            )}

            <button
              type="submit"
              disabled={savingRating}
              className="min-h-[48px] px-5 rounded-xl bg-[#8E1B1B] text-white text-sm font-semibold hover:bg-[#6F1414] disabled:opacity-60"
            >
              {savingRating
                ? t.common.loading
                : existingMyRating
                ? t.cafeRatings.updateMyRating
                : t.cafeRatings.saveRatingButton}
            </button>
          </form>
        )}

        {/* MEMBER EXPERIENCES SECTION ("تجارب الأعضاء") */}
        <section
          aria-label={t.cafeRatings.sectionTitle}
          className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
              <MessageSquare className="w-4 h-4 text-[#8E1B1B]" />
              <span>
                {t.cafeRatings.sectionTitle} ({sortedExperiences.length})
              </span>
            </h3>

            <div className="inline-flex rounded-xl bg-[#F6EDE0] p-1 border border-[#E6D8C6]">
              {(
                [
                  { id: 'newest', label: t.cafeRatings.sortNewest },
                  { id: 'highest', label: t.cafeRatings.sortHighest },
                  { id: 'lowest', label: t.cafeRatings.sortLowest },
                ] as const
              ).map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => {
                    setRatingsSort(s.id);
                    setRatingsVisibleCount(5);
                  }}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold transition-colors ${
                    ratingsSort === s.id
                      ? 'bg-[#8E1B1B] text-white'
                      : 'text-[#5A463B] hover:text-[#2A1A14]'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {sortedExperiences.length === 0 ? (
            <p className="text-xs text-[#7A675C] text-center py-4">{t.cafeRatings.noExperiencesYet}</p>
          ) : (
            <div className="space-y-3">
              {paginatedExperiences.map((rating) => {
                const authorDisplay =
                  rating.authorName ||
                  members.find((m) => m.id === rating.memberId)?.fullName ||
                  t.cafeRatings.memberFallback;
                const avg = getRatingAverage(rating);
                const draftText = replyDrafts[rating.id] || '';
                return (
                  <article
                    key={rating.id}
                    className={`rounded-xl border p-3.5 space-y-2.5 ${
                      rating.hidden
                        ? 'bg-[#F6EDE0]/50 border-[#8E1B1B]/30 opacity-75'
                        : 'bg-white border-[#E6D8C6]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-heading text-sm font-bold text-[#2A1A14]">
                            {authorDisplay}
                          </span>
                          {rating.authorGovernorate && (
                            <span className="text-[11px] text-[#7A675C]">
                              · {rating.authorGovernorate}
                            </span>
                          )}
                          {rating.verifiedVisit && (
                            <span className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#E6F4EA] border border-[#1E6B3A]/20 text-[#1E6B3A] text-[10px] font-bold">
                              <BadgeCheck className="w-3 h-3" />
                              <span>زيارة مؤكدة</span>
                            </span>
                          )}
                          {rating.hidden && (
                            <span className="px-2 py-0.5 rounded-md bg-[#8E1B1B]/10 text-[#8E1B1B] text-[10px] font-bold">
                              {t.cafeRatings.hiddenBadge}
                            </span>
                          )}
                        </div>
                        <div
                          className="text-[11px] text-[#7A675C] tabular-nums"
                          title={formatBaghdadDateTime(rating.updatedAt || rating.createdAt, lang)}
                        >
                          {formatRelativeBaghdadTime(rating.updatedAt || rating.createdAt, lang)}
                        </div>
                      </div>
                      <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FDF6E7] border border-[#C49A3F]/40 text-xs font-extrabold text-[#2A1A14] tabular-nums shrink-0">
                        <Star className="w-3.5 h-3.5 fill-[#C49A3F] text-[#C49A3F]" />
                        <span>{avg.toFixed(1)}</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#5A463B] tabular-nums">
                      <span className="px-2 py-0.5 rounded-md bg-[#F6EDE0]">
                        {t.cafeRatings.coffeeAxis}: <strong>{rating.coffee}/5</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#F6EDE0]">
                        {t.cafeRatings.serviceAxis}: <strong>{rating.service}/5</strong>
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#F6EDE0]">
                        {t.cafeRatings.placeAxis}: <strong>{rating.place}/5</strong>
                      </span>
                    </div>

                    {rating.note && (
                      <p className="text-sm text-[#2A1A14]/90 leading-relaxed whitespace-pre-line break-words">
                        {rating.note}
                      </p>
                    )}

                    {/* Official Cafe Owner One-Time Reply */}
                    {rating.ownerReply && (
                      <div className="rounded-xl bg-[#FDF6E7] border border-[#C49A3F]/50 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-[#8E1B1B]">
                          <span>{t.cafeRatings.ownerReplyLabel}</span>
                          {rating.ownerReplyAt && (
                            <span
                              className="text-[#7A675C] font-normal tabular-nums"
                              title={formatBaghdadDateTime(rating.ownerReplyAt, lang)}
                            >
                              {formatRelativeBaghdadTime(rating.ownerReplyAt, lang)}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#2A1A14] leading-relaxed whitespace-pre-line break-words">
                          {rating.ownerReply}
                        </p>
                      </div>
                    )}

                    {/* Owner / Manager One-Time Reply Composer */}
                    {isCafeOwnerOrManager && !rating.ownerReply && !rating.hidden && openReplyForId === rating.id && (
                      <div className="space-y-2 pt-2 border-t border-[#E6D8C6]">
                        <textarea
                          rows={2}
                          maxLength={500}
                          aria-label={t.cafeRatings.ownerReplyLabel}
                          value={draftText}
                          onChange={(e) =>
                            setReplyDrafts((prev) => ({
                              ...prev,
                              [rating.id]: e.target.value.slice(0, 500),
                            }))
                          }
                          placeholder={t.cafeRatings.ownerReplyPlaceholder}
                          className="w-full rounded-xl border border-[#E6D8C6] bg-[#FFFDF9] px-3 py-2 text-xs"
                        />
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={savingReplyId === rating.id || draftText.trim().length < 2}
                            onClick={async () => {
                              setSavingReplyId(rating.id);
                              const ok = await replyToCafeRating(selectedCafe.id, rating.id, draftText);
                              setSavingReplyId(null);
                              if (ok) {
                                setOpenReplyForId(null);
                                setReplyDrafts((prev) => {
                                  const next = { ...prev };
                                  delete next[rating.id];
                                  return next;
                                });
                              }
                            }}
                            className="min-h-[38px] px-4 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold disabled:opacity-50"
                          >
                            {t.cafeRatings.ownerReplyButton}
                          </button>
                          <button
                            type="button"
                            onClick={() => setOpenReplyForId(null)}
                            className="min-h-[38px] px-3 rounded-xl border border-[#E6D8C6] text-xs text-[#7A675C]"
                          >
                            {t.common.cancel}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Action Row: Owner/Manager Reply (once), Report, Admin Hide/Unhide */}
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-1.5 border-t border-[#F0E4D3]">
                      {isCafeOwnerOrManager && !rating.ownerReply && !rating.hidden && openReplyForId !== rating.id && (
                        <button
                          type="button"
                          onClick={() => setOpenReplyForId(rating.id)}
                          className="min-h-[34px] px-3 rounded-lg border border-[#C49A3F] bg-[#FDF6E7] text-[11px] font-bold text-[#2A1A14] hover:bg-[#f7ebd1]"
                        >
                          {t.cafeRatings.ownerReplyLabel} ({t.cafeRatings.ownerReplyOnceNote})
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          if (!currentMember) {
                            setAuthModalOpen(true);
                            return;
                          }
                          openReportModal({
                            targetType: 'cafe_rating',
                            targetId: rating.id,
                            targetLabel: `${selectedCafe.name} — ${authorDisplay}`,
                          });
                        }}
                        className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold text-[#7A675C] hover:text-[#8E1B1B] inline-flex items-center gap-1"
                      >
                        <Flag className="w-3.5 h-3.5" />
                        <span>{t.cafeRatings.reportExperience}</span>
                      </button>

                      {canModerateRatings && (
                        <button
                          type="button"
                          onClick={() => adminToggleHideCafeRating(rating.id, !rating.hidden)}
                          className="min-h-[34px] px-2.5 rounded-lg border border-[#8E1B1B]/30 text-[11px] font-semibold text-[#8E1B1B] hover:bg-[#8E1B1B]/5 inline-flex items-center gap-1"
                        >
                          {rating.hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                          <span>
                            {rating.hidden
                              ? t.cafeRatings.unhideExperience
                              : t.cafeRatings.hideExperience}
                          </span>
                        </button>
                      )}
                    </div>
                  </article>
                );
              })}

              {sortedExperiences.length > ratingsVisibleCount && (
                <button
                  type="button"
                  onClick={() => setRatingsVisibleCount((c) => c + 5)}
                  className="w-full min-h-[44px] rounded-xl border border-[#C49A3F] bg-[#FDF6E7] text-xs font-bold text-[#2A1A14] hover:bg-[#f6e8cb]"
                >
                  {t.cafeRatings.showMore} ({sortedExperiences.length - ratingsVisibleCount})
                </button>
              )}
            </div>
          )}
        </section>

        {/* Members Tasting Journal inside Cafe */}
        <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
          <h3 className="font-heading text-sm font-bold text-[#2A1A14] flex items-center gap-1.5">
            <NotebookPen className="w-4 h-4 text-[#8E1B1B]" />
            دفتر تذوق الأعضاء في {selectedCafe.name}
          </h3>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!currentMember) {
                setAuthModalOpen(true);
                return;
              }
              if (!jCoffee.trim()) return;
              addJournalEntry({
                memberId: currentMember.id,
                cafeId: selectedCafe.id,
                cafeName: selectedCafe.name,
                coffeeName: jCoffee.trim(),
                roasterName: selectedCafe.name,
                method: jMethod,
                acidity: 4,
                sweetness: 4,
                body: 4,
                overall: 5,
                notes: jNotes.trim(),
              });
              setJCoffee('');
              setJNotes('');
            }}
            className="space-y-2 pb-3 border-b border-[#E6D8C6]"
          >
            <div className="grid grid-cols-2 gap-2">
              <input
                aria-label="اسم الكوب أو المحصول"
                value={jCoffee}
                onChange={(e) => setJCoffee(e.target.value)}
                placeholder="شنو شربت اليوم؟ (مثال: فلات وايت)"
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <select
                aria-label="طريقة التحضير"
                value={jMethod}
                onChange={(e) => setJMethod(e.target.value as BrewMethod)}
                className="min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-2.5 text-xs"
              >
                {BREW_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                aria-label="ملاحظات التذوق"
                value={jNotes}
                onChange={(e) => setJNotes(e.target.value)}
                placeholder="إيحاءات الطعم والقوام..."
                className="flex-1 min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-xs"
              />
              <button type="submit" className="min-h-[44px] px-4 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold">
                تدوين
              </button>
            </div>
          </form>

          {cafeJournal.length === 0 ? (
            <p className="text-xs text-[#7A675C]">لا توجد تدوينات تذوق لهذا الكافيه بعد.</p>
          ) : (
            <div className="space-y-2.5">
              {cafeJournal.map((entry) => {
                const m = members.find((x) => x.id === entry.memberId);
                return (
                  <div key={entry.id} className="p-3 rounded-xl bg-[#F6EDE0]/60 space-y-1 text-xs">
                    <div className="flex items-center justify-between font-semibold">
                      <span className="text-[#2A1A14]">
                        {entry.coffeeName} ({entry.method})
                      </span>
                      <span className="text-[#7A675C]">{m?.fullName || 'عضو'}</span>
                    </div>
                    {entry.notes && <p className="text-[#2A1A14]/85">{entry.notes}</p>}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* GPS + QR Visit Check-In Modal (11.أ–11.هـ) */}
        {checkInModalOpen && (
          <VisitCheckInModal
            open={checkInModalOpen}
            targetType="cafe"
            targetId={selectedCafe.id}
            targetName={selectedCafe.name}
            placeLat={selectedCafe.lat}
            placeLng={selectedCafe.lng}
            initialQrToken={initialQrToken}
            onClose={() => {
              setCheckInModalOpen(false);
              setInitialQrToken(null);
            }}
            onVerify={verifyVisitStamp}
            onStampedSuccess={() => {
              // 12.ب: Immediately prompt "شلون كانت تجربتك؟" after stamping a cafe
              if (rateEligibility.allowed) {
                setPostStampPromptOpen(true);
              }
            }}
          />
        )}

        {/* Post-Stamp Prompt Modal: "شلون كانت تجربتك؟" (12.ب) */}
        {postStampPromptOpen && rateEligibility.allowed && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="شلون كانت تجربتك؟"
            className="fixed inset-0 z-[1060] bg-black/55 backdrop-blur-[1px] flex items-center justify-center safe-modal-backdrop"
            onClick={() => setPostStampPromptOpen(false)}
          >
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setRatingError('');
                if (!currentMember) {
                  setAuthModalOpen(true);
                  return;
                }
                if (coffeeScore === null || serviceScore === null || placeScore === null) {
                  setRatingError(t.cafeRatings.selectAllAxesError);
                  return;
                }
                setSavingRating(true);
                const ok = await addCafeRating(selectedCafe.id, {
                  memberId: currentMember.id,
                  coffee: coffeeScore,
                  service: serviceScore,
                  place: placeScore,
                  note: ratingNote.trim().slice(0, 500) || undefined,
                });
                setSavingRating(false);
                if (ok) {
                  setPostStampPromptOpen(false);
                }
              }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md safe-modal-panel bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-5 space-y-3.5 shadow-xl"
            >
              <div className="flex items-start justify-between gap-2 pb-2 border-b border-[#E6D8C6]">
                <div>
                  <h3 className="font-heading text-base font-bold text-[#2A1A14]">
                    شلون كانت تجربتك؟
                  </h3>
                  <p className="text-xs text-[#7A675C] mt-0.5">
                    تم ختم زيارتك في {selectedCafe.name} — شارك الأعضاء تقييمك الآن
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="إغلاق"
                  onClick={() => setPostStampPromptOpen(false)}
                  className="min-w-[36px] min-h-[36px] rounded-xl text-[#7A675C] hover:bg-[#F6EDE0] flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="space-y-2">
                {[
                  { key: 'coffee', label: t.cafeRatings.coffeeAxis, val: coffeeScore, set: setCoffeeScore },
                  { key: 'service', label: t.cafeRatings.serviceAxis, val: serviceScore, set: setServiceScore },
                  { key: 'place', label: t.cafeRatings.placeAxis, val: placeScore, set: setPlaceScore },
                ].map((axis) => (
                  <div
                    key={axis.key}
                    className="p-2.5 rounded-xl bg-[#F6EDE0]/80 border border-[#E6D8C6] flex flex-wrap items-center justify-between gap-2"
                  >
                    <span className="text-xs font-bold text-[#2A1A14]">{axis.label}</span>
                    <div className="flex items-center gap-1" role="radiogroup" aria-label={axis.label}>
                      {[1, 2, 3, 4, 5].map((score) => {
                        const active = axis.val === score;
                        const filled = axis.val !== null && score <= axis.val;
                        return (
                          <button
                            key={score}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => {
                              axis.set(score);
                              setRatingError('');
                            }}
                            className={`min-w-[36px] min-h-[36px] rounded-lg border text-xs font-bold inline-flex items-center justify-center gap-0.5 tabular-nums ${
                              active
                                ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                                : filled
                                ? 'bg-[#FDF6E7] text-[#8E1B1B] border-[#C49A3F]'
                                : 'bg-white text-[#5A463B] border-[#E6D8C6]'
                            }`}
                          >
                            <Star
                              className={`w-3 h-3 ${
                                active
                                  ? 'fill-[#E8CFA0] text-[#E8CFA0]'
                                  : filled
                                  ? 'fill-[#C49A3F] text-[#C49A3F]'
                                  : 'text-[#C49A3F]/60'
                              }`}
                            />
                            <span>{score}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="post-stamp-note" className="font-semibold text-[#2A1A14]">
                    {t.cafeRatings.experienceLabel}
                  </label>
                  <span className="text-[11px] text-[#7A675C] tabular-nums">
                    {ratingNote.length} / 500
                  </span>
                </div>
                <textarea
                  id="post-stamp-note"
                  rows={3}
                  maxLength={500}
                  value={ratingNote}
                  onChange={(e) => setRatingNote(e.target.value.slice(0, 500))}
                  placeholder={t.cafeRatings.experiencePlaceholder}
                  className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
                />
              </div>

              {ratingError && (
                <p role="alert" className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 rounded-xl px-3 py-2">
                  {ratingError}
                </p>
              )}

              <div className="flex gap-2">
                <button
                  type="submit"
                  disabled={savingRating}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#8E1B1B] text-white text-xs font-bold hover:bg-[#6F1414] disabled:opacity-60"
                >
                  {savingRating ? t.common.loading : t.cafeRatings.saveRatingButton}
                </button>
                <button
                  type="button"
                  onClick={() => setPostStampPromptOpen(false)}
                  className="min-h-[44px] px-4 rounded-xl border border-[#E6D8C6] bg-white text-xs font-semibold text-[#7A675C]"
                >
                  لاحقاً
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  // ================= CAFES DIRECTORY + REGISTERED APP CAFES MAP =================
  return (
    <div className="space-y-4">
      {/* Top Action Banner: Register Your Cafe */}
      <div className="bg-gradient-to-br from-[#8E1B1B] to-[#6F1414] text-[#FFFDF9] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="font-heading text-base font-bold flex items-center gap-1.5">
            <Store className="w-5 h-5 text-[#E8CFA0]" />
            <span>هل أنت صاحب كافيه مختص في العراق؟</span>
          </h2>
          <p className="text-xs text-[#F6EDE0]/90">
            سجّل كافيهك ليظهر على خريطة التطبيق، وبعد التحقق من الملكية انشر عروضك للأعضاء وفرص العمل وتابع الزوار.
          </p>
          <p className="text-xs font-bold text-[#E8CFA0] pt-0.5">
            تسجيل الكافيه مجاني، وبدون اشتراك شهري
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (!currentMember) {
              setAuthModalOpen(true);
              return;
            }
            setShowRegisterForm((v) => !v);
          }}
          className="min-h-[44px] px-4 rounded-xl bg-[#C49A3F] text-[#2A1A14] text-xs font-bold hover:bg-[#b58b32] inline-flex items-center gap-1.5 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showRegisterForm ? 'إغلاق الاستمارة' : 'سجّل كافيهك معنا'}</span>
        </button>
      </div>

      {/* Pending Cafes Notice for Current Member */}
      {myPendingCafes.length > 0 && (
        <div className="bg-[#FDF6E7] border border-[#C49A3F] rounded-2xl p-3.5 space-y-1.5">
          <div className="text-xs font-bold text-[#8E1B1B]">طلباتك قيد المراجعة والتحقق ({myPendingCafes.length}):</div>
          {myPendingCafes.map((pc) => (
            <div key={pc.id} className="text-xs text-[#2A1A14] flex items-center justify-between gap-2">
              <span>
                <strong>{pc.name}</strong> ({pc.governorate} · {pc.neighborhood})
              </span>
              <span className="px-2 py-0.5 rounded-lg bg-[#C49A3F]/25 text-[#6F4F0F] font-semibold shrink-0">
                بانتظار التواصل والقبول
              </span>
            </div>
          ))}
        </div>
      )}

      {/* Cafe Owner Registration Form */}
      {showRegisterForm && currentMember && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!regName.trim() || !regNeighborhood.trim() || !regAbout.trim()) {
              setRegErr('يرجى إدخال اسم الكافيه، المنطقة، ونبذة قصيرة.');
              return;
            }
            const phoneCheck = validateIraqiPhone(regOwnerPhone);
            if (!phoneCheck.valid) {
              setRegErr(phoneCheck.error || 'يرجى إدخال رقم هاتف عراقي صحيح للتواصل والتحقق من الملكية.');
              return;
            }
            if (!regCoords || !isValidIraqCoords(regCoords.lat, regCoords.lng)) {
              setRegErr('الموقع إلزامي: يرجى وضع الدبوس داخل العراق أو استخدام موقعك الحالي أو لصق الإحداثيات.');
              return;
            }
            applyCafe({
              name: regName.trim(),
              governorate: regGov,
              neighborhood: regNeighborhood.trim(),
              cafeType: regCafeType || undefined,
              specialty: regSpecialty.trim(),
              about: regAbout.trim(),
              photo: regPhoto || undefined,
              ownerMemberId: currentMember.id,
              ownerPhone: phoneCheck.normalized,
              publicPhone: regPublicPhone.trim() || undefined,
              instagram: regInstagram.trim() || undefined,
              lat: Number(regCoords.lat),
              lng: Number(regCoords.lng),
            });
            setRegName('');
            setRegNeighborhood('');
            setRegCafeType('');
            setRegSpecialty('');
            setRegAbout('');
            setRegPublicPhone('');
            setRegInstagram('');
            setRegPhoto('');
            setRegCoords(null);
            setRegErr('');
            setShowRegisterForm(false);
          }}
          className="bg-[#FFFDF9] border border-[#C49A3F] rounded-2xl p-4 space-y-3.5"
        >
          <div className="space-y-1">
            <h3 className="font-heading text-sm font-bold text-[#8E1B1B]">تقديم طلب تسجيل كافيه جديد</h3>
            <p className="text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 inline-block">
              تسجيل الكافيه مجاني، وبدون اشتراك شهري
            </p>
            <p className="text-xs text-[#7A675C]">
              سنتواصل وياك على رقمك الخاص للتأكد من أنك صاحب الكافيه ثم نفعّل صفحتك بالكامل.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-cafe-name" className="block text-xs font-medium mb-1">
                اسم الكافيه *
              </label>
              <input
                id="reg-cafe-name"
                value={regName}
                onChange={(e) => setRegName(e.target.value)}
                placeholder="مثال: كافيه دجلة المختص"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-gov" className="block text-xs font-medium mb-1">
                المحافظة *
              </label>
              <select
                id="reg-cafe-gov"
                value={regGov}
                onChange={(e) => setRegGov(e.target.value as IraqiGovernorate)}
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
              <label htmlFor="reg-cafe-area" className="block text-xs font-medium mb-1">
                المنطقة والشارع *
              </label>
              <input
                id="reg-cafe-area"
                value={regNeighborhood}
                onChange={(e) => setRegNeighborhood(e.target.value)}
                placeholder="مثال: المنصور – شارع الأميرات"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-type" className="block text-xs font-medium mb-1">
                نوع المكان (اختياري)
              </label>
              <select
                id="reg-cafe-type"
                value={regCafeType}
                onChange={(e) => setRegCafeType(e.target.value as CafeType | '')}
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              >
                <option value="">اختر نوع المكان</option>
                {CAFE_TYPES.map((ct) => (
                  <option key={ct} value={ct}>{ct}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="reg-cafe-phone" className="block text-xs font-medium mb-1">
                رقم هاتف صاحب الكافيه للتحقق (سري للإدارة) *
              </label>
              <input
                id="reg-cafe-phone"
                dir="ltr"
                value={regOwnerPhone}
                onChange={(e) => setRegOwnerPhone(e.target.value)}
                placeholder="0770XXXXXXX"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-public-phone" className="block text-xs font-medium mb-1">
                هاتف الزبائن / التوصيل (يظهر للزوار — اختياري)
              </label>
              <input
                id="reg-cafe-public-phone"
                dir="ltr"
                value={regPublicPhone}
                onChange={(e) => setRegPublicPhone(e.target.value)}
                placeholder="0770XXXXXXX"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left tabular-nums"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-spec" className="block text-xs font-medium mb-1">
                التخصص
              </label>
              <input
                id="reg-cafe-spec"
                value={regSpecialty}
                onChange={(e) => setRegSpecialty(e.target.value)}
                placeholder="V60، إسبريسو، محاصيل مختصة"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="reg-cafe-ig" className="block text-xs font-medium mb-1">
                حساب الإنستغرام (اختياري)
              </label>
              <input
                id="reg-cafe-ig"
                dir="ltr"
                value={regInstagram}
                onChange={(e) => setRegInstagram(e.target.value)}
                placeholder="@your.cafe"
                className="w-full min-h-[48px] rounded-xl border border-[#E6D8C6] bg-white px-3 text-sm text-left"
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-cafe-about" className="block text-xs font-medium mb-1">
              نبذة عن الكافيه *
            </label>
            <textarea
              id="reg-cafe-about"
              rows={2}
              value={regAbout}
              onChange={(e) => setRegAbout(e.target.value)}
              placeholder="اكتب نبذة مختصرة عن الكافيه وأجوائه والمحاصيل التي يقدمها..."
              className="w-full rounded-xl border border-[#E6D8C6] bg-white px-3 py-2 text-sm"
            />
          </div>

          <div className="flex items-center gap-3">
            {regPhoto ? (
              <img
                src={regPhoto}
                alt="معاينة صورة الكافيه"
                loading="lazy"
                decoding="async"
                className="w-16 h-16 rounded-xl object-cover border border-[#E6D8C6]"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-gradient-to-br from-[#2A1A14] to-[#8E1B1B] text-[#F6EDE0] flex items-center justify-center text-[10px] font-semibold text-center px-1 shrink-0">
                بلا صورة
              </div>
            )}
            <label className="min-h-[44px] px-3.5 rounded-xl border border-[#E6D8C6] bg-[#F6EDE0]/70 text-xs font-semibold text-[#8E1B1B] inline-flex items-center gap-1.5 cursor-pointer hover:border-[#C49A3F]">
              <ImagePlus className="w-4 h-4" />
              <span>رفع صورة للكافيه (اختياري)</span>
              <input type="file" accept="image/*" onChange={handleCafePhotoUpload} className="hidden" />
            </label>
          </div>

          {/* Interactive Leaflet Location Pin Picker */}
          <MapLocationPicker
            entityType="cafe"
            governorate={regGov}
            value={regCoords}
            onChange={setRegCoords}
            label="حدد موقع الكافيه على الخريطة (اسحب الدبوس أو اضغط على المكان)"
          />

          {regErr && (
            <p className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 p-2.5 rounded-xl" role="alert">
              {regErr}
            </p>
          )}

          <button
            type="submit"
            className="w-full min-h-[48px] rounded-xl bg-[#8E1B1B] text-white text-sm font-bold hover:bg-[#6F1414]"
          >
            إرسال طلب تسجيل الكافيه للتحقق
          </button>
        </form>
      )}

      {/* SEARCH + QUICK FILTERS + ALL FILTERS BOTTOM SHEET (Client-Side) */}
      <CafesFilterBar
        cafesPool={govFilteredCafes}
        filteredCount={proximityData.items.length}
        criteria={filterCriteria}
        onChangeCriteria={handleFilterCriteriaChange}
        clockNow={clockNow}
      />

      {/* VIEW TOGGLE (MAP / LIST) + NEAREST TO ME + RADIUS FILTER */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Segmented Map / List Toggle */}
          <div
            role="tablist"
            aria-label="طريقة عرض الكافيهات"
            className="inline-flex items-center p-1 rounded-xl bg-[#F6EDE0] border border-[#E6D8C6]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'map'}
              onClick={() => setViewMode('map')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'map'
                  ? 'bg-[#8E1B1B] text-white'
                  : 'text-[#2A1A14] hover:text-[#8E1B1B]'
              }`}
            >
              <MapIcon className="w-4 h-4" />
              <span>خريطة</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              onClick={() => setViewMode('list')}
              className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#8E1B1B] text-white'
                  : 'text-[#2A1A14] hover:text-[#8E1B1B]'
              }`}
            >
              <List className="w-4 h-4" />
              <span>قائمة ({proximityData.items.length})</span>
            </button>
          </div>

          {/* My Favorites & Nearest To Me Buttons */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="cafes-favorites-btn"
              onClick={() => navigate({ name: 'favorites' })}
              aria-label="مفضلتي"
              className="min-h-[44px] px-3.5 rounded-xl text-xs font-bold border border-[#8E1B1B]/30 bg-[#FFFDF9] text-[#8E1B1B] hover:bg-[#8E1B1B]/5 inline-flex items-center gap-1.5 transition-colors"
            >
              <Heart
                className={`w-4 h-4 shrink-0 ${
                  firebaseUser && savedCafes.length > 0
                    ? 'fill-[#8E1B1B] text-[#8E1B1B]'
                    : 'text-[#8E1B1B]'
                }`}
                aria-hidden="true"
              />
              <span>مفضلتي</span>
              {firebaseUser && savedCafes.length > 0 && (
                <span className="px-1.5 py-0.5 rounded-md bg-[#8E1B1B]/10 text-[#8E1B1B] text-[11px] font-bold tabular-nums">
                  {savedCafes.length}
                </span>
              )}
            </button>
            <button
              type="button"
              data-testid="cafes-nearest-btn"
              onClick={handleLocateNearest}
              disabled={locatingUser}
              className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 ${
                userCoords
                  ? 'bg-[#2563EB] text-white border-[#2563EB]'
                  : 'bg-[#F6EDE0] text-[#2A1A14] border-[#C49A3F] hover:bg-[#efe1cc]'
              }`}
            >
              {locatingUser ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <LocateFixed className="w-4 h-4" />
              )}
              <span>{userCoords ? 'تم تحديد الأقرب لك' : 'الأقرب لي'}</span>
            </button>
            {userCoords && (
              <button
                type="button"
                aria-label="إلغاء تحديد الموقع"
                onClick={() => {
                  setUserCoords(null);
                  setRadiusKm('all');
                }}
                className="min-w-[44px] min-h-[44px] rounded-xl border border-[#E6D8C6] bg-white text-[#7A675C] hover:text-[#8E1B1B] inline-flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Radius filter pills (shown when user activated "الأقرب لي") */}
        {userCoords && (
          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-[#E6D8C6]/70">
            <span className="text-[11px] font-semibold text-[#7A675C] me-1">نطاق المسافة:</span>
            {PROXIMITY_RADIUS_OPTIONS.map((opt) => (
              <button
                key={String(opt.value)}
                type="button"
                onClick={() => setRadiusKm(opt.value)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold border transition-colors ${
                  radiusKm === opt.value
                    ? 'bg-[#8E1B1B] text-white border-[#8E1B1B]'
                    : 'bg-[#FFFDF9] text-[#2A1A14] border-[#E6D8C6] hover:border-[#C49A3F]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        )}

        {geoError && (
          <p
            role="alert"
            className="text-xs text-[#8E1B1B] bg-[#8E1B1B]/5 border border-[#8E1B1B]/20 rounded-xl px-3 py-2"
          >
            {geoError}
          </p>
        )}
      </section>

      {/* Nearest Available Fallback Banner when radius yields zero matches */}
      {proximityData.items.length === 0 && proximityData.nearestFallback && (
        <div
          data-testid="cafes-nearest-fallback"
          className="bg-[#FDF6E7] border border-[#C49A3F] rounded-2xl p-4 space-y-2.5"
        >
          <div className="text-xs font-bold text-[#8E1B1B]">
            لا توجد كافيهات ضمن نطاق {radiusKm} كم — أقرب كافيه متاح:
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-heading text-sm font-bold text-[#2A1A14]">
                {proximityData.nearestFallback.item.cafe.name}
              </div>
              <div className="text-xs text-[#7A675C]">
                {proximityData.nearestFallback.item.cafe.governorate} ·{' '}
                {proximityData.nearestFallback.item.cafe.neighborhood} ·{' '}
                <strong className="text-[#8E1B1B]">
                  يبعد {proximityData.nearestFallback.distanceLabel}
                </strong>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => openCafe(proximityData.nearestFallback!.item.cafe.id)}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#8E1B1B] text-white text-xs font-bold"
              >
                فتح الصفحة
              </button>
              {proximityData.nearestFallback.hasValidLocation && (
                <a
                  href={buildGoogleDirectionsUrl({
                    lat: proximityData.nearestFallback.item.cafe.lat as number,
                    lng: proximityData.nearestFallback.item.cafe.lng as number,
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#F6EDE0] border border-[#C49A3F] text-[#2A1A14] text-xs font-bold inline-flex items-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5 text-[#8E1B1B]" />
                  <span>الاتجاهات</span>
                </a>
              )}
            </div>
          </div>
        </div>
      )}

      {/* INTERACTIVE OPENSTREETMAP (MAP VIEW) */}
      {viewMode === 'map' && (
        <div className="space-y-3">
          {!publicLoading.cafes &&
            proximityData.items.length === 0 &&
            hasActiveCafeFilters(filterCriteria) && (
              <EmptyState
                title={t.cafeFeatures.noFilterMatches}
                description=""
                actionLabel={t.cafeFeatures.clearFiltersButton}
                onAction={() => handleFilterCriteriaChange({ ...EMPTY_CAFE_FILTER_CRITERIA }, 'filter')}
              />
            )}
          <RegisteredPlacesMap
            entityType="cafe"
            title="خريطة الكافيهات في العراق"
            subtitle="اضغط على أي دبوس لعرض التقييم، المسافة، فتح الصفحة، أو الاتجاهات"
            governorate={selectedGov}
            places={mapPlaces}
            userCoords={userCoords}
            onOpenPlace={(id) => openCafe(id)}
            testId="osm-cafes-map"
          />
        </div>
      )}

      {/* 19-Governorate Filter Tile Map (applies to both Map and List views) */}
      <section className="bg-[#FFFDF9] border border-[#E6D8C6] rounded-2xl p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="font-heading text-base font-bold text-[#2A1A14]">تصفية حسب المحافظة (19 محافظة)</h2>
            <p className="text-xs text-[#7A675C]">اضغط على أي محافظة لتصفية الخريطة والقائمة معاً</p>
          </div>
          {selectedGov !== 'الكل' && (
            <button
              type="button"
              onClick={() => setSelectedGov('الكل')}
              className="text-xs font-semibold text-[#8E1B1B] hover:underline"
            >
              عرض كل العراق
            </button>
          )}
        </div>

        <div className="grid grid-cols-5 gap-1.5 bg-[#F6EDE0]/70 p-2.5 rounded-xl border border-[#E6D8C6]">
          {Array.from({ length: 6 }, (_, rIdx) =>
            Array.from({ length: 5 }, (_, cIdx) => {
              const tile = IRAQ_TILE_MAP.find((t) => t.row === rIdx + 1 && t.col === cIdx + 1);
              if (!tile) return <div key={`${rIdx}-${cIdx}`} className="h-11" aria-hidden="true" />;
              const count = approvedCafes.filter((c) => c.governorate === tile.gov).length;
              const active = selectedGov === tile.gov;
              return (
                <button
                  key={tile.gov}
                  type="button"
                  onClick={() => setSelectedGov(active ? 'الكل' : tile.gov)}
                  className={`h-11 rounded-lg px-1 flex flex-col items-center justify-center text-center border transition-colors ${
                    active
                      ? 'bg-[#8E1B1B] text-white border-[#6F1414]'
                      : count > 0
                      ? 'bg-[#FFFDF9] text-[#2A1A14] border-[#C49A3F]/60 hover:bg-[#FDF6E7]'
                      : 'bg-[#FFFDF9]/60 text-[#7A675C] border-[#E6D8C6]'
                  }`}
                >
                  <span className="text-[10px] font-bold leading-tight truncate max-w-full">{tile.gov}</span>
                  <span className={`text-[9px] tabular-nums ${active ? 'text-[#E8CFA0]' : 'text-[#8E1B1B]'}`}>
                    {count}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Registered Cafes List (shown in List View) */}
      {viewMode === 'list' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-heading text-base font-bold text-[#2A1A14] flex items-center gap-1.5">
              <Award className="w-5 h-5 text-[#C49A3F]" />
              {selectedGov === 'الكل'
                ? `الكافيهات في العراق (${proximityData.items.length})`
                : `كافيهات ${selectedGov} (${proximityData.items.length})`}
            </h3>
            <span className="text-xs text-[#7A675C]">
              {userCoords ? 'مرتّبة من الأقرب لك' : 'ترتيب موزون عادل'}
            </span>
          </div>

          {publicLoading.cafes && proximityData.items.length === 0 ? (
            <PublicListSkeleton variant="cafes" />
          ) : proximityData.items.length === 0 && hasActiveCafeFilters(filterCriteria) ? (
            <EmptyState
              title={t.cafeFeatures.noFilterMatches}
              description=""
              actionLabel={t.cafeFeatures.clearFiltersButton}
              onAction={() => handleFilterCriteriaChange({ ...EMPTY_CAFE_FILTER_CRITERIA }, 'filter')}
            />
          ) : proximityData.items.length === 0 ? (
            <EmptyState
              title={
                proximityData.radiusApplied
                  ? `لا توجد كافيهات ضمن نطاق ${radiusKm} كم`
                  : `لا توجد كافيهات مسجلة في ${selectedGov} بعد`
              }
              description={
                proximityData.radiusApplied
                  ? 'يمكنك توسيع النطاق إلى 25 كم أو كل العراق.'
                  : 'هل لديك كافيه مختص في هذه المحافظة؟ سجّله الآن ليظهر لأعضاء المجتمع.'
              }
              actionLabel={proximityData.radiusApplied ? 'عرض كل العراق' : 'سجّل كافيهك الآن'}
              onAction={() => {
                if (proximityData.radiusApplied) {
                  setRadiusKm('all');
                  return;
                }
                if (!currentMember) {
                  setAuthModalOpen(true);
                  return;
                }
                if (selectedGov !== 'الكل') {
                  setRegGov(selectedGov);
                }
                setShowRegisterForm(true);
              }}
            />
          ) : (
            <div className="space-y-3">
              {proximityData.items
                .slice(0, visibleCafesCount)
                .map(({ item: { cafe, stats, tried }, hasValidLocation, distanceLabel }, idx) => (
                  <CafeCard
                    key={cafe.id}
                    cafe={cafe}
                    stats={stats}
                    triedCount={tried.uniqueMembersCount}
                    rankNumber={idx + 1}
                    hasValidLocation={hasValidLocation}
                    distanceLabel={distanceLabel}
                    isSaved={isCafeSaved(cafe.id)}
                    isSavingFavorite={isCafeFavoriteSaving(cafe.id)}
                    onOpen={openCafe}
                    onToggleFavorite={(id) => {
                      void toggleFavoriteCafe(id);
                    }}
                  />
                ))}
              {proximityData.items.length > visibleCafesCount && (
                <button
                  type="button"
                  onClick={() => setVisibleCafesCount((c) => c + 20)}
                  className="w-full min-h-[44px] rounded-xl border border-[#C49A3F] bg-[#FFFDF9] text-[#2A1A14] text-xs font-bold hover:bg-[#F6EDE0]"
                >
                  عرض المزيد ({proximityData.items.length - visibleCafesCount} كافيه متبقي)
                </button>
              )}
            </div>
          )}
        </section>
      )}

      {/* Member Offers Section */}
      <MemberOffersSection
        onOpenCafe={(id) => openCafe(id)}
        defaultGovernorate={selectedGov}
      />

      {/* Top 10 Cafes Section */}
      <Top10CafesSection onOpenCafe={(id) => openCafe(id)} />
    </div>
  );
};
