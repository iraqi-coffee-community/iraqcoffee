import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import {
  AppConfig,
  Cafe,
  CafeOffer,
  CafeRating,
  CommunityPost,
  ConsultationRequest,
  Contest,
  Crop,
  EventItem,
  ExpertQuestion,
  Grinder,
  IraqiGovernorate,
  JobPosting,
  Language,
  Lesson,
  MainTab,
  Member,
  MemberCategory,
  NotificationItem,
  PassportStamp,
  PersonalBean,
  PersonalBeanRecipe,
  PremiumPaymentRequest,
  Recipe,
  ReportItem,
  Roastery,
  SalaryEntry,
  ScreenRoute,
  Supplier,
  SupplierPost,
  SupplierSubscriptionStatus,
  TastingJournalEntry,
  UsedListing,
  UserRoleMode,
} from '../types';
import {
  blockedUsersRepo,
  cafesRepo,
  configRepo,
  consultationsRepo,
  contestsRepo,
  cropsRepo,
  eventsRepo,
  grindersRepo,
  jobsRepo,
  journalRepo,
  lessonsRepo,
  marketRepo,
  membersRepo,
  notificationsRepo,
  passportRepo,
  personalBeansRepo,
  postsRepo,
  premiumRequestsRepo,
  questionsRepo,
  recipesRepo,
  reportsRepo,
  roasteriesRepo,
  salariesRepo,
  suppliersRepo,
} from '../data/entities';
import { onAuthStateChanged, User } from 'firebase/auth';
import { auth } from '../firebase';
import {
  fetchCloudRecipes,
  fetchMemberFromCloud,
  signInWithGoogleFirebase,
  signOutFirebase,
  syncMarketListingToCloud,
  syncPersonalBeanToCloud,
  syncPostToCloud,
  syncPremiumRequestToCloud,
  syncRecipeToCloud,
  syncReportToCloud,
  upsertMemberToCloud,
} from '../data/firebaseSync';
import {
  calculateSupplierTrialEndDate,
  formatMemberNumber,
  getBeanRecipes,
} from '../lib/coffeeLogic';
import { SEED_CAFES, SEED_SUPPLIERS } from '../data/seed';
import { isRtlLanguage, TRANSLATIONS, Translations } from '../lib/i18n';
import { hashToRoute, routeToHash } from '../lib/urlRouting';

interface ReportDraft {
  targetType: ReportItem['targetType'];
  targetId: string;
  targetLabel: string;
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: Translations;
  roleMode: UserRoleMode;
  setRoleMode: (mode: UserRoleMode) => void;
  currentMember: Member | null;
  route: ScreenRoute;
  activeTab: MainTab;
  canGoBack: boolean;
  navigate: (next: ScreenRoute) => void;
  goBack: () => void;
  selectMainTab: (tab: MainTab) => void;
  toast: string | null;
  showToast: (msg: string) => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  firebaseUser: User | null;
  authReady: boolean;
  signInWithGoogle: () => Promise<User | null>;
  signOutCloud: () => Promise<void>;
  reportDraft: ReportDraft | null;
  openReportModal: (draft: ReportDraft) => void;
  closeReportModal: () => void;

  // Data collections
  members: Member[];
  roasteries: Roastery[];
  crops: Crop[];
  grinders: Grinder[];
  recipes: Recipe[];
  posts: CommunityPost[];
  questions: ExpertQuestion[];
  jobs: JobPosting[];
  salaries: SalaryEntry[];
  marketListings: UsedListing[];
  cafes: Cafe[];
  suppliers: Supplier[];
  consultations: ConsultationRequest[];
  events: EventItem[];
  contests: Contest[];
  lessons: Lesson[];
  personalBeans: PersonalBean[];
  passportStamps: PassportStamp[];
  journalEntries: TastingJournalEntry[];
  notifications: NotificationItem[];
  reports: ReportItem[];
  premiumRequests: PremiumPaymentRequest[];
  blockedUserIds: string[];
  config: AppConfig;
  unreadNotificationsCount: number;

  // Auth & Profile actions
  registerMember: (input: {
    fullName: string;
    phone: string;
    category: MemberCategory;
    governorate: IraqiGovernorate;
    workplace: string;
    consentTonBonContact: boolean;
  }) => Member;
  updateMemberProfile: (memberId: string, patch: Partial<Member>) => void;
  addPoints: (memberId: string, pts: number) => void;

  // Roasteries & Crops
  applyRoastery: (input: Omit<Roastery, 'id' | 'status' | 'createdAt'>) => void;
  updateRoastery: (id: string, patch: Partial<Roastery>) => void;
  addCrop: (crop: Omit<Crop, 'id'>) => void;
  updateCrop: (id: string, patch: Partial<Crop>) => void;

  // Recipes & Grinders
  addRecipe: (recipe: Omit<Recipe, 'id' | 'createdAt'>) => void;
  updateRecipe: (id: string, patch: Partial<Recipe>) => void;
  deleteRecipe: (id: string) => void;
  addGrinder: (grinder: Omit<Grinder, 'id'>) => void;

  // Community
  addPost: (content: string, photo?: string) => void;
  deletePost: (postId: string) => void;
  toggleLikePost: (postId: string) => void;
  addComment: (postId: string, content: string) => void;
  addQuestion: (title: string, details: string) => void;
  addExpertAnswer: (questionId: string, content: string) => void;
  markBestAnswer: (questionId: string, answerId: string) => void;

  // Jobs & Salaries
  addJob: (job: Omit<JobPosting, 'id' | 'createdAt'>) => void;
  addSalaryEntry: (entry: Omit<SalaryEntry, 'id' | 'createdAt'>) => void;

  // Used Market
  addMarketListing: (listing: Omit<UsedListing, 'id' | 'status' | 'createdAt' | 'updatedAt'>) => void;
  updateMarketListing: (id: string, patch: Partial<UsedListing>) => void;
  markListingSold: (id: string) => void;

  // Cafes, Journal, Passport, Personal Beans
  applyCafe: (input: Omit<Cafe, 'id' | 'ratings' | 'status' | 'offers' | 'createdAt'>) => void;
  addCafeOffer: (cafeId: string, offer: Omit<CafeOffer, 'id' | 'createdAt'>) => void;
  deleteCafeOffer: (cafeId: string, offerId: string) => void;
  addCafeRating: (cafeId: string, rating: Omit<CafeRating, 'id' | 'createdAt'>) => void;
  addJournalEntry: (entry: Omit<TastingJournalEntry, 'id' | 'createdAt'>) => void;
  addPersonalBean: (bean: Omit<PersonalBean, 'id' | 'createdAt'>) => void;
  addRecipeToPersonalBean: (beanId: string, recipe: Omit<PersonalBeanRecipe, 'id' | 'createdAt'>) => void;
  deleteRecipeFromPersonalBean: (beanId: string, recipeId: string) => void;
  deletePersonalBean: (id: string) => void;
  togglePassportStamp: (targetType: 'cafe' | 'roastery', targetId: string, targetName: string, governorate: IraqiGovernorate) => void;

  // Suppliers, Consultations, Events, Contests, Lessons
  applySupplier: (input: Omit<Supplier, 'id' | 'status' | 'createdAt' | 'posts'>) => void;
  addSupplierPost: (supplierId: string, post: Omit<SupplierPost, 'id' | 'createdAt'>) => void;
  deleteSupplierPost: (supplierId: string, postId: string) => void;
  submitConsultation: (input: Omit<ConsultationRequest, 'id' | 'status' | 'createdAt'>) => void;
  toggleEventRsvp: (eventId: string) => void;
  submitContestEntry: (contestId: string, title: string, note: string, photo?: string) => void;
  toggleContestVote: (contestId: string, entryId: string) => void;

  // Premium, Notifications, Safety
  submitPremiumRequest: (input: Omit<PremiumPaymentRequest, 'id' | 'status' | 'createdAt'>) => void;
  markAllNotificationsRead: () => void;
  submitReport: (reason: string) => void;
  blockUser: (memberId: string) => void;
  unblockUser: (memberId: string) => void;

  // Admin actions
  adminSetMarketStatus: (id: string, status: UsedListing['status']) => void;
  adminSetRoasteryStatus: (id: string, status: Roastery['status']) => void;
  adminSetCafeStatus: (id: string, status: NonNullable<Cafe['status']>) => void;
  adminSetSupplierStatus: (id: string, status: Supplier['status']) => void;
  adminUpdateSupplierSubscription: (
    id: string,
    patch: {
      subscriptionStatus: SupplierSubscriptionStatus;
      monthlyPlanIQD: number;
      subscriptionLabel?: string;
      subscriptionEndsAt?: string;
      trialEndsAt?: string;
    }
  ) => void;
  adminSetConsultationStatus: (id: string, status: ConsultationRequest['status']) => void;
  adminApprovePremiumRequest: (reqId: string, approved: boolean) => void;
  adminResolveReport: (reportId: string, status: ReportItem['status']) => void;
  adminToggleVerified: (memberId: string) => void;
  adminSetPremiumExpiry: (memberId: string, expiryIso: string) => void;
  adminSetBaristaOfTheWeek: (memberId: string, note: string) => void;
  adminCreateEvent: (event: Omit<EventItem, 'id' | 'attendeeIds'>) => void;
  adminCreateContest: (contest: Omit<Contest, 'id' | 'entries'>) => void;
  adminCreateLesson: (lesson: Omit<Lesson, 'id'>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

const ROLE_KEY = 'iqc_v1_role_mode';
const ACTIVE_MEMBER_KEY = 'iqc_v1_active_member_id';
const LANG_KEY = 'iqc_v1_lang';

const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
const todayIso = () => new Date().toISOString().slice(0, 10);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === 'ku' || saved === 'en' ? saved : 'ar';
  });
  const [roleMode, setRoleModeState] = useState<UserRoleMode>(() => {
    const saved = localStorage.getItem(ROLE_KEY);
    return saved === 'guest' || saved === 'admin' ? saved : 'member';
  });
  const [activeMemberId, setActiveMemberId] = useState<string>(() => {
    return localStorage.getItem(ACTIVE_MEMBER_KEY) || 'm1';
  });

  const [history, setHistory] = useState<ScreenRoute[]>(() => {
    const initial = hashToRoute(window.location.hash);
    return initial.name === 'home' ? [{ name: 'home' }] : [{ name: 'home' }, initial];
  });
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [reportDraft, setReportDraft] = useState<ReportDraft | null>(null);

  // Entity states hydrated from clean entity repositories
  const [members, setMembers] = useState<Member[]>(() => membersRepo.list());
  const [roasteries, setRoasteries] = useState<Roastery[]>(() => roasteriesRepo.list());
  const [crops, setCrops] = useState<Crop[]>(() => cropsRepo.list());
  const [grinders, setGrinders] = useState<Grinder[]>(() => grindersRepo.list());
  const [recipes, setRecipes] = useState<Recipe[]>(() => recipesRepo.list());
  const [posts, setPosts] = useState<CommunityPost[]>(() => postsRepo.list());
  const [questions, setQuestions] = useState<ExpertQuestion[]>(() => questionsRepo.list());
  const [jobs, setJobs] = useState<JobPosting[]>(() => jobsRepo.list());
  const [salaries, setSalaries] = useState<SalaryEntry[]>(() => salariesRepo.list());
  const [marketListings, setMarketListings] = useState<UsedListing[]>(() => marketRepo.list());
  const [cafes, setCafes] = useState<Cafe[]>(() => {
    const stored = cafesRepo.list();
    return stored.map((c) => {
      const seedMatch = SEED_CAFES.find((sc) => sc.id === c.id);
      if (!seedMatch) return { ...c, status: c.status || 'approved', offers: c.offers || [] };
      return {
        ...seedMatch,
        ...c,
        status: c.status || seedMatch.status || 'approved',
        lat: typeof c.lat === 'number' ? c.lat : seedMatch.lat,
        lng: typeof c.lng === 'number' ? c.lng : seedMatch.lng,
        ownerMemberId: c.ownerMemberId || seedMatch.ownerMemberId,
        ownerPhone: c.ownerPhone || seedMatch.ownerPhone,
        offers: c.offers !== undefined ? c.offers : seedMatch.offers || [],
      };
    });
  });
  const [suppliers, setSuppliers] = useState<Supplier[]>(() => {
    const stored = suppliersRepo.list();
    return stored.map((s) => {
      const seedMatch = SEED_SUPPLIERS.find((ss) => ss.id === s.id);
      if (!seedMatch) return { ...s, posts: s.posts || [] };
      return {
        ...seedMatch,
        ...s,
        address: s.address || seedMatch.address,
        lat: typeof s.lat === 'number' ? s.lat : seedMatch.lat,
        lng: typeof s.lng === 'number' ? s.lng : seedMatch.lng,
        ownerMemberId: s.ownerMemberId || seedMatch.ownerMemberId,
        ownerPhone: s.ownerPhone || seedMatch.ownerPhone,
        subscriptionStatus: s.subscriptionStatus || seedMatch.subscriptionStatus || 'trial',
        trialEndsAt: s.trialEndsAt || seedMatch.trialEndsAt,
        subscriptionEndsAt: s.subscriptionEndsAt || seedMatch.subscriptionEndsAt,
        posts: s.posts !== undefined ? s.posts : seedMatch.posts || [],
      };
    });
  });
  const [consultations, setConsultations] = useState<ConsultationRequest[]>(() => consultationsRepo.list());
  const [events, setEvents] = useState<EventItem[]>(() => eventsRepo.list());
  const [contests, setContests] = useState<Contest[]>(() => contestsRepo.list());
  const [lessons, setLessons] = useState<Lesson[]>(() => lessonsRepo.list());
  const [personalBeans, setPersonalBeans] = useState<PersonalBean[]>(() => personalBeansRepo.list());
  const [passportStamps, setPassportStamps] = useState<PassportStamp[]>(() => passportRepo.list());
  const [journalEntries, setJournalEntries] = useState<TastingJournalEntry[]>(() => journalRepo.list());
  const [notifications, setNotifications] = useState<NotificationItem[]>(() => notificationsRepo.list());
  const [reports, setReports] = useState<ReportItem[]>(() => reportsRepo.list());
  const [premiumRequests, setPremiumRequests] = useState<PremiumPaymentRequest[]>(() => premiumRequestsRepo.list());
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>(() => blockedUsersRepo.list());
  const [config, setConfig] = useState<AppConfig>(() => configRepo.get());

  // Sync HTML direction and language attribute
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtlLanguage(lang) ? 'rtl' : 'ltr';
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  // Listen to browser hashchange for native Back/Forward & deep links
  useEffect(() => {
    const onHashChange = () => {
      const parsed = hashToRoute(window.location.hash);
      setHistory((prev) => {
        const top = prev[prev.length - 1];
        if (routeToHash(top) === routeToHash(parsed)) return prev;
        if (prev.length > 1 && routeToHash(prev[prev.length - 2]) === routeToHash(parsed)) {
          return prev.slice(0, -1);
        }
        return parsed.name === 'home' ? [{ name: 'home' }] : [...prev, parsed];
      });
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Subscribe to Firebase Auth state and hydrate cloud data safely
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) return;
      try {
        const cloud = await fetchMemberFromCloud(user.uid);
        if (cloud.publicDoc) {
          const pub = cloud.publicDoc;
          const priv = cloud.privateDoc;
          const cloudMember: Member = {
            id: user.uid,
            memberNumber: String(pub.memberNumber || formatMemberNumber(900)),
            fullName: String(pub.fullName || user.displayName || 'عضو القهوة'),
            category: (pub.category || 'باريستا') as MemberCategory,
            governorate: (pub.governorate || 'بغداد') as IraqiGovernorate,
            workplace: String(pub.workplace || ''),
            bio: String(pub.bio || ''),
            phone: String(priv?.phone || ''),
            consentTonBonContact: Boolean(priv?.consentTonBonContact ?? true),
            photo: user.photoURL || undefined,
            portfolioPhotos: [],
            lookingForWork: Boolean(pub.lookingForWork),
            gearList: [],
            points: Number(pub.points || 0),
            verified: Boolean(pub.verified),
            premiumUntil: pub.premiumUntil ? String(pub.premiumUntil) : undefined,
            isAdmin: user.email === 'coffeano.iq@gmail.com',
            createdAt: todayIso(),
          };
          setMembers((prev) => {
            const exists = prev.some((m) => m.id === cloudMember.id);
            const next = exists
              ? prev.map((m) => (m.id === cloudMember.id ? { ...m, ...cloudMember } : m))
              : [cloudMember, ...prev];
            membersRepo.saveAll(next);
            return next;
          });
          setActiveMemberId(cloudMember.id);
          localStorage.setItem(ACTIVE_MEMBER_KEY, cloudMember.id);
          const nextRole: UserRoleMode = cloudMember.isAdmin ? 'admin' : 'member';
          setRoleModeState(nextRole);
          localStorage.setItem(ROLE_KEY, nextRole);
        }
        const cloudRecipes = await fetchCloudRecipes();
        if (cloudRecipes.length > 0) {
          setRecipes((prev) => {
            const existingIds = new Set(prev.map((r) => r.id));
            const merged = [...cloudRecipes.filter((r) => !existingIds.has(r.id)), ...prev];
            recipesRepo.saveAll(merged);
            return merged;
          });
        }
      } catch (err) {
        console.warn('Cloud hydration notice:', err);
      }
    });
    return () => unsub();
  }, []);

  const signInWithGoogle = async (): Promise<User | null> => {
    try {
      const user = await signInWithGoogleFirebase();
      showToast(`تم تسجيل الدخول بحساب Google (${user.displayName || user.email})`);
      return user;
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      showToast('تعذّر إكمال تسجيل الدخول عبر Google. يمكنك المحاولة مجدداً.');
      return null;
    }
  };

  const signOutCloud = async (): Promise<void> => {
    try {
      await signOutFirebase();
      setRoleModeState('guest');
      localStorage.setItem(ROLE_KEY, 'guest');
      showToast('تم تسجيل الخروج بنجاح');
    } catch {
      showToast('تعذّر تسجيل الخروج');
    }
  };

  const setLang = (next: Language) => setLangState(next);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const setRoleMode = (mode: UserRoleMode) => {
    setRoleModeState(mode);
    localStorage.setItem(ROLE_KEY, mode);
    if (mode === 'admin') {
      setActiveMemberId('m2');
      localStorage.setItem(ACTIVE_MEMBER_KEY, 'm2');
      showToast('تم التبديل إلى وضع الإدارة (محمصة طن بن)');
    } else if (mode === 'member') {
      const targetId = activeMemberId === 'm2' ? 'm1' : activeMemberId || 'm1';
      setActiveMemberId(targetId);
      localStorage.setItem(ACTIVE_MEMBER_KEY, targetId);
      showToast('تم التبديل إلى وضع العضو');
    } else {
      showToast('أنت تتصفح الآن كزائر (بعض الأقسام تتطلب تسجيل عضوية)');
    }
  };

  const currentMember = useMemo(() => {
    if (roleMode === 'guest') return null;
    if (roleMode === 'admin') {
      return members.find((m) => m.isAdmin) || members[1] || members[0] || null;
    }
    return members.find((m) => m.id === activeMemberId) || members[0] || null;
  }, [roleMode, members, activeMemberId]);

  const route = history[history.length - 1];
  const canGoBack = history.length > 1;

  const activeTab: MainTab = useMemo(() => {
    if (
      route.name === 'home' ||
      route.name === 'recipes' ||
      route.name === 'community' ||
      route.name === 'jobs' ||
      route.name === 'tools'
    ) {
      return route.name;
    }
    return 'home';
  }, [route]);

  const navigate = (next: ScreenRoute) => {
    setHistory((prev) => [...prev, next]);
    const targetHash = routeToHash(next);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const goBack = () => {
    setHistory((prev) => {
      const nextStack = prev.length > 1 ? prev.slice(0, -1) : [{ name: 'home' as const }];
      const targetHash = routeToHash(nextStack[nextStack.length - 1]);
      if (window.location.hash !== targetHash) {
        window.location.hash = targetHash;
      }
      return nextStack;
    });
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const selectMainTab = (tab: MainTab) => {
    const nextRoute: ScreenRoute = { name: tab };
    setHistory([nextRoute]);
    const targetHash = routeToHash(nextRoute);
    if (window.location.hash !== targetHash) {
      window.location.hash = targetHash;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // Persistence helpers
  const persistMembers = (next: Member[]) => {
    setMembers(next);
    membersRepo.saveAll(next);
  };
  const pushNotification = (n: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>) => {
    const item: NotificationItem = { ...n, id: uid('n'), read: false, createdAt: 'الآن' };
    const next = [item, ...notifications];
    setNotifications(next);
    notificationsRepo.saveAll(next);
  };

  const addPoints = (memberId: string, pts: number) => {
    const next = members.map((m) => (m.id === memberId ? { ...m, points: m.points + pts } : m));
    persistMembers(next);
  };

  const registerMember: AppContextValue['registerMember'] = (input) => {
    const seq = config.nextMemberSeq;
    const memberId = firebaseUser?.uid || uid('m');
    const newMember: Member = {
      id: memberId,
      memberNumber: formatMemberNumber(seq),
      fullName: input.fullName.trim(),
      category: input.category,
      governorate: input.governorate,
      workplace: input.workplace.trim(),
      bio: '',
      phone: input.phone,
      consentTonBonContact: input.consentTonBonContact,
      photo: firebaseUser?.photoURL || undefined,
      portfolioPhotos: [],
      lookingForWork: false,
      gearList: [],
      points: 20,
      verified: false,
      isAdmin: firebaseUser?.email === 'coffeano.iq@gmail.com',
      createdAt: todayIso(),
    };
    const nextMembers = [newMember, ...members.filter((m) => m.id !== memberId)];
    persistMembers(nextMembers);
    const nextCfg = { ...config, nextMemberSeq: seq + 1 };
    setConfig(nextCfg);
    configRepo.set(nextCfg);
    setActiveMemberId(newMember.id);
    localStorage.setItem(ACTIVE_MEMBER_KEY, newMember.id);
    const nextRole: UserRoleMode = newMember.isAdmin ? 'admin' : 'member';
    setRoleModeState(nextRole);
    localStorage.setItem(ROLE_KEY, nextRole);
    setAuthModalOpen(false);
    if (firebaseUser) {
      void upsertMemberToCloud(firebaseUser.uid, newMember, firebaseUser.email || undefined).catch(() => {});
    }
    pushNotification({
      recipientId: newMember.id,
      type: 'system',
      title: `أهلاً بك يا ${newMember.fullName}!`,
      body: `صدرت بطاقة عضويتك الرقمية برقم ${newMember.memberNumber}. يمكنك تحميلها من ملفك الشخصي.`,
      targetScreen: { name: 'profile' },
    });
    showToast(`مرحباً بك! رقم عضويتك ${newMember.memberNumber}`);
    return newMember;
  };

  const updateMemberProfile = (memberId: string, patch: Partial<Member>) => {
    const next = members.map((m) => (m.id === memberId ? { ...m, ...patch } : m));
    persistMembers(next);
    const updated = next.find((m) => m.id === memberId);
    if (firebaseUser && updated && firebaseUser.uid === memberId) {
      void upsertMemberToCloud(firebaseUser.uid, updated, firebaseUser.email || undefined).catch(() => {});
    }
    showToast('تم حفظ التعديلات بنجاح');
  };

  // Roasteries & Crops
  const applyRoastery: AppContextValue['applyRoastery'] = (input) => {
    const item: Roastery = { ...input, id: uid('r'), status: 'pending', createdAt: todayIso() };
    const next = [...roasteries, item];
    setRoasteries(next);
    roasteriesRepo.saveAll(next);
    showToast('تم استلام طلب تسجيل المحمصة وهو بانتظار موافقة الإدارة');
  };

  const updateRoastery = (id: string, patch: Partial<Roastery>) => {
    const next = roasteries.map((r) => (r.id === id ? { ...r, ...patch } : r));
    setRoasteries(next);
    roasteriesRepo.saveAll(next);
    showToast('تم تحديث بيانات المحمصة');
  };

  const addCrop: AppContextValue['addCrop'] = (crop) => {
    const item: Crop = { ...crop, id: uid('c') };
    const next = [item, ...crops];
    setCrops(next);
    cropsRepo.saveAll(next);
    showToast('تمت إضافة المحصول بنجاح');
  };

  const updateCrop = (id: string, patch: Partial<Crop>) => {
    const next = crops.map((c) => (c.id === id ? { ...c, ...patch } : c));
    setCrops(next);
    cropsRepo.saveAll(next);
    showToast('تم تحديث المحصول');
  };

  // Recipes & Grinders
  const addRecipe: AppContextValue['addRecipe'] = (recipe) => {
    const item: Recipe = { ...recipe, id: uid('rec'), createdAt: todayIso() };
    const next = [item, ...recipes];
    setRecipes(next);
    recipesRepo.saveAll(next);
    if (firebaseUser && currentMember) {
      void syncRecipeToCloud(firebaseUser.uid, currentMember.fullName, item).catch(() => {});
    }
    if (currentMember) addPoints(currentMember.id, 25);
    showToast('تم نشر وصفتك وإضافة +25 نقطة لحسابك');
  };

  const updateRecipe = (id: string, patch: Partial<Recipe>) => {
    const next = recipes.map((r) => (r.id === id ? { ...r, ...patch } : r));
    setRecipes(next);
    recipesRepo.saveAll(next);
    showToast('تم تعديل الوصفة');
  };

  const deleteRecipe = (id: string) => {
    const next = recipes.filter((r) => r.id !== id);
    setRecipes(next);
    recipesRepo.saveAll(next);
    showToast('تم حذف الوصفة');
  };

  const addGrinder: AppContextValue['addGrinder'] = (grinder) => {
    const item: Grinder = { ...grinder, id: uid('gr') };
    const next = [...grinders, item];
    setGrinders(next);
    grindersRepo.saveAll(next);
    showToast('تمت إضافة الطاحونة إلى الدليل');
  };

  // Community
  const addPost = (content: string, photo?: string) => {
    if (!currentMember) return;
    const item: CommunityPost = {
      id: uid('p'),
      authorId: currentMember.id,
      content: content.trim(),
      photo,
      likes: [],
      comments: [],
      createdAt: todayIso(),
    };
    const next = [item, ...posts];
    setPosts(next);
    postsRepo.saveAll(next);
    if (firebaseUser) {
      void syncPostToCloud(firebaseUser.uid, currentMember.fullName, item).catch(() => {});
    }
    addPoints(currentMember.id, 15);
    showToast('تم نشر مشاركتك (+15 نقطة)');
  };

  const deletePost = (postId: string) => {
    const next = posts.filter((p) => p.id !== postId);
    setPosts(next);
    postsRepo.saveAll(next);
    showToast('تم حذف المنشور');
  };

  const toggleLikePost = (postId: string) => {
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    const next = posts.map((p) => {
      if (p.id !== postId) return p;
      const liked = p.likes.includes(currentMember.id);
      return {
        ...p,
        likes: liked ? p.likes.filter((id) => id !== currentMember.id) : [...p.likes, currentMember.id],
      };
    });
    setPosts(next);
    postsRepo.saveAll(next);
  };

  const addComment = (postId: string, content: string) => {
    if (!currentMember) return;
    const post = posts.find((p) => p.id === postId);
    const next = posts.map((p) =>
      p.id === postId
        ? {
            ...p,
            comments: [
              ...p.comments,
              { id: uid('cm'), authorId: currentMember.id, content: content.trim(), createdAt: 'الآن' },
            ],
          }
        : p
    );
    setPosts(next);
    postsRepo.saveAll(next);
    if (post && post.authorId !== currentMember.id) {
      pushNotification({
        recipientId: post.authorId,
        type: 'comment',
        title: `تعليق من ${currentMember.fullName}`,
        body: content.trim(),
        targetScreen: { name: 'community', subTab: 'posts' },
      });
    }
    showToast('تمت إضافة تعليقك');
  };

  const addQuestion = (title: string, details: string) => {
    if (!currentMember) return;
    const item: ExpertQuestion = {
      id: uid('q'),
      authorId: currentMember.id,
      title: title.trim(),
      details: details.trim(),
      answers: [],
      createdAt: todayIso(),
    };
    const next = [item, ...questions];
    setQuestions(next);
    questionsRepo.saveAll(next);
    showToast('تم نشر سؤالك للخبراء والمستشارين');
  };

  const addExpertAnswer = (questionId: string, content: string) => {
    if (!currentMember) return;
    const q = questions.find((x) => x.id === questionId);
    const next = questions.map((item) =>
      item.id === questionId
        ? {
            ...item,
            answers: [
              ...item.answers,
              { id: uid('ans'), expertId: currentMember.id, content: content.trim(), createdAt: todayIso() },
            ],
          }
        : item
    );
    setQuestions(next);
    questionsRepo.saveAll(next);
    addPoints(currentMember.id, 30);
    if (q && q.authorId !== currentMember.id) {
      pushNotification({
        recipientId: q.authorId,
        type: 'answer',
        title: `إجابة خبير على سؤالك`,
        body: `أجاب ${currentMember.fullName} على: ${q.title}`,
        targetScreen: { name: 'community', subTab: 'ask' },
      });
    }
    showToast('تم نشر إجابتك كخبير (+30 نقطة)');
  };

  const markBestAnswer = (questionId: string, answerId: string) => {
    const next = questions.map((q) => (q.id === questionId ? { ...q, bestAnswerId: answerId } : q));
    setQuestions(next);
    questionsRepo.saveAll(next);
    showToast('تم تحديد أفضل إجابة');
  };

  // Jobs & Salaries
  const addJob: AppContextValue['addJob'] = (job) => {
    const item: JobPosting = { ...job, id: uid('j'), createdAt: todayIso() };
    const next = [item, ...jobs];
    setJobs(next);
    jobsRepo.saveAll(next);
    showToast(job.type === 'shift' ? 'تم نشر الشفت اليومي بنجاح' : 'تم نشر فرصة العمل بنجاح');
  };

  const addSalaryEntry: AppContextValue['addSalaryEntry'] = (entry) => {
    const item: SalaryEntry = { ...entry, id: uid('sal'), createdAt: todayIso() };
    const next = [item, ...salaries];
    setSalaries(next);
    salariesRepo.saveAll(next);
    showToast('تمت إضافة مساهمتك المجهولة في دليل الرواتب');
  };

  // Used Market
  const addMarketListing: AppContextValue['addMarketListing'] = (listing) => {
    const now = todayIso();
    const item: UsedListing = {
      ...listing,
      id: uid('u'),
      status: 'pending',
      createdAt: now,
      updatedAt: now,
    };
    const next = [item, ...marketListings];
    setMarketListings(next);
    marketRepo.saveAll(next);
    if (firebaseUser && currentMember) {
      void syncMarketListingToCloud(firebaseUser.uid, currentMember.fullName, item).catch(() => {});
    }
    showToast('تم إرسال إعلانك للمراجعة، وسيظهر فور موافقة الإدارة');
  };

  const updateMarketListing = (id: string, patch: Partial<UsedListing>) => {
    // Editing sends listing back to admin review per requirements
    const next = marketListings.map((u) =>
      u.id === id ? { ...u, ...patch, status: 'pending' as const, updatedAt: todayIso() } : u
    );
    setMarketListings(next);
    marketRepo.saveAll(next);
    showToast('تم حفظ التعديل وأُعيد الإعلان لمراجعة الإدارة');
  };

  const markListingSold = (id: string) => {
    const next = marketListings.map((u) =>
      u.id === id ? { ...u, status: 'sold' as const, updatedAt: todayIso() } : u
    );
    setMarketListings(next);
    marketRepo.saveAll(next);
    showToast('تم تحديث حالة الإعلان إلى «مباع»');
  };

  // Cafes, Journal, Passport, Personal Beans
  const applyCafe: AppContextValue['applyCafe'] = (input) => {
    const item: Cafe = {
      ...input,
      id: uid('cf'),
      ratings: [],
      offers: [],
      status: 'pending',
      createdAt: todayIso(),
    };
    const next = [item, ...cafes];
    setCafes(next);
    cafesRepo.saveAll(next);
    showToast('تم إرسال طلب تسجيل الكافيه! سنتواصل وياك على رقمك للتحقق من الملكية وتفعيله');
  };

  const addCafeOffer: AppContextValue['addCafeOffer'] = (cafeId, offer) => {
    const newOffer: CafeOffer = { ...offer, id: uid('co'), createdAt: todayIso() };
    const next = cafes.map((c) =>
      c.id === cafeId ? { ...c, offers: [newOffer, ...(c.offers || [])] } : c
    );
    setCafes(next);
    cafesRepo.saveAll(next);
    showToast('تم نشر العرض الجديد في صفحة الكافيه للأعضاء');
  };

  const deleteCafeOffer: AppContextValue['deleteCafeOffer'] = (cafeId, offerId) => {
    const next = cafes.map((c) =>
      c.id === cafeId ? { ...c, offers: (c.offers || []).filter((o) => o.id !== offerId) } : c
    );
    setCafes(next);
    cafesRepo.saveAll(next);
    showToast('تم حذف العرض من صفحة الكافيه');
  };

  const addCafeRating = (cafeId: string, rating: Omit<CafeRating, 'id' | 'createdAt'>) => {
    const item: CafeRating = { ...rating, id: uid('cr'), createdAt: todayIso() };
    const next = cafes.map((c) => (c.id === cafeId ? { ...c, ratings: [item, ...c.ratings] } : c));
    setCafes(next);
    cafesRepo.saveAll(next);
    if (currentMember) addPoints(currentMember.id, 10);
    showToast('شكراً لتقييمك! تم تحديث ترتيب الكافيهات');
  };

  const addJournalEntry: AppContextValue['addJournalEntry'] = (entry) => {
    const item: TastingJournalEntry = { ...entry, id: uid('tj'), createdAt: todayIso() };
    const next = [item, ...journalEntries];
    setJournalEntries(next);
    journalRepo.saveAll(next);
    showToast('تم حفظ ملاحظة التذوق في دفترك');
  };

  const addPersonalBean: AppContextValue['addPersonalBean'] = (bean) => {
    const createdAt = todayIso();
    const initialRecipe: PersonalBeanRecipe = {
      id: uid('pbr'),
      method: bean.method,
      grindSetting: bean.grindSetting,
      rating: bean.rating,
      notes: bean.notes,
      createdAt,
    };
    const item: PersonalBean = {
      ...bean,
      id: uid('pb'),
      recipes: bean.recipes && bean.recipes.length > 0 ? bean.recipes : [initialRecipe],
      createdAt,
    };
    const next = [item, ...personalBeans];
    setPersonalBeans(next);
    personalBeansRepo.saveAll(next);
    if (firebaseUser) {
      void syncPersonalBeanToCloud(firebaseUser.uid, item).catch(() => {});
    }
    showToast('تمت إضافة المحصول إلى قائمتك الخاصة');
  };

  const addRecipeToPersonalBean: AppContextValue['addRecipeToPersonalBean'] = (beanId, recipe) => {
    const newRec: PersonalBeanRecipe = { ...recipe, id: uid('pbr'), createdAt: todayIso() };
    let updatedItem: PersonalBean | null = null;
    const next = personalBeans.map((b) => {
      if (b.id !== beanId) return b;
      const existing = getBeanRecipes(b);
      updatedItem = {
        ...b,
        recipes: [...existing, newRec],
      };
      return updatedItem;
    });
    setPersonalBeans(next);
    personalBeansRepo.saveAll(next);
    if (firebaseUser && updatedItem) {
      void syncPersonalBeanToCloud(firebaseUser.uid, updatedItem).catch(() => {});
    }
    showToast(`تم حفظ وصفة ${recipe.method} لنفس المحصول`);
  };

  const deleteRecipeFromPersonalBean: AppContextValue['deleteRecipeFromPersonalBean'] = (beanId, recipeId) => {
    let updatedItem: PersonalBean | null = null;
    const next = personalBeans.map((b) => {
      if (b.id !== beanId) return b;
      const remaining = getBeanRecipes(b).filter((r) => r.id !== recipeId);
      if (remaining.length === 0) return b;
      updatedItem = {
        ...b,
        method: remaining[0].method,
        grindSetting: remaining[0].grindSetting,
        rating: remaining[0].rating,
        notes: remaining[0].notes,
        recipes: remaining,
      };
      return updatedItem;
    });
    setPersonalBeans(next);
    personalBeansRepo.saveAll(next);
    if (firebaseUser && updatedItem) {
      void syncPersonalBeanToCloud(firebaseUser.uid, updatedItem).catch(() => {});
    }
    showToast('تم حذف الوصفة من المحصول');
  };

  const deletePersonalBean = (id: string) => {
    const next = personalBeans.filter((b) => b.id !== id);
    setPersonalBeans(next);
    personalBeansRepo.saveAll(next);
    showToast('تم حذف المحصول من قائمتك');
  };

  const togglePassportStamp = (
    targetType: 'cafe' | 'roastery',
    targetId: string,
    targetName: string,
    governorate: IraqiGovernorate
  ) => {
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    const existing = passportStamps.find(
      (s) => s.ownerId === currentMember.id && s.targetType === targetType && s.targetId === targetId
    );
    if (existing) {
      const next = passportStamps.filter((s) => s.id !== existing.id);
      setPassportStamps(next);
      passportRepo.saveAll(next);
      showToast(`تمت إزالة ختم ${targetName}`);
    } else {
      const stamp: PassportStamp = {
        id: uid('st'),
        ownerId: currentMember.id,
        targetType,
        targetId,
        targetName,
        governorate,
        stampedAt: todayIso(),
      };
      const next = [stamp, ...passportStamps];
      setPassportStamps(next);
      passportRepo.saveAll(next);
      addPoints(currentMember.id, 10);
      showToast(`تم ختم جواز القهوة لزيارة ${targetName} (+10 نقاط)`);
    }
  };

  // Suppliers, Consultations, Events, Contests
  const applySupplier: AppContextValue['applySupplier'] = (input) => {
    const item: Supplier = {
      ...input,
      id: uid('sup'),
      status: 'pending',
      subscriptionStatus: 'trial',
      posts: [],
      createdAt: todayIso(),
    };
    const next = [item, ...suppliers];
    setSuppliers(next);
    suppliersRepo.saveAll(next);
    showToast('تم إرسال طلب تسجيل المجهّز! سنتواصل وياك وتُفعّل لك 3 أشهر مجانية فور القبول');
  };

  const addSupplierPost: AppContextValue['addSupplierPost'] = (supplierId, post) => {
    const newPost: SupplierPost = { ...post, id: uid('sp'), createdAt: todayIso() };
    const next = suppliers.map((s) =>
      s.id === supplierId ? { ...s, posts: [newPost, ...(s.posts || [])] } : s
    );
    setSuppliers(next);
    suppliersRepo.saveAll(next);
    showToast(`تم نشر «${post.type}» في صفحتك للأعضاء`);
  };

  const deleteSupplierPost: AppContextValue['deleteSupplierPost'] = (supplierId, postId) => {
    const next = suppliers.map((s) =>
      s.id === supplierId ? { ...s, posts: (s.posts || []).filter((p) => p.id !== postId) } : s
    );
    setSuppliers(next);
    suppliersRepo.saveAll(next);
    showToast('تم حذف المنشور من صفحة المجهّز');
  };

  const submitConsultation: AppContextValue['submitConsultation'] = (input) => {
    const item: ConsultationRequest = { ...input, id: uid('con'), status: 'pending', createdAt: todayIso() };
    const next = [item, ...consultations];
    setConsultations(next);
    consultationsRepo.saveAll(next);
    showToast('تم إرسال طلب استشارة فتح كافيه، سنتواصل وياك قريباً');
  };

  const toggleEventRsvp = (eventId: string) => {
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    const next = events.map((ev) => {
      if (ev.id !== eventId) return ev;
      const attending = ev.attendeeIds.includes(currentMember.id);
      return {
        ...ev,
        attendeeIds: attending
          ? ev.attendeeIds.filter((id) => id !== currentMember.id)
          : [...ev.attendeeIds, currentMember.id],
      };
    });
    setEvents(next);
    eventsRepo.saveAll(next);
    showToast('تم تحديث تسجيلك في الفعالية');
  };

  const submitContestEntry = (contestId: string, title: string, note: string, photo?: string) => {
    if (!currentMember) return;
    const next = contests.map((ct) =>
      ct.id === contestId
        ? {
            ...ct,
            entries: [
              { id: uid('ce'), memberId: currentMember.id, title: title.trim(), note: note.trim(), photo, voterIds: [currentMember.id] },
              ...ct.entries,
            ],
          }
        : ct
    );
    setContests(next);
    contestsRepo.saveAll(next);
    addPoints(currentMember.id, 40);
    showToast('تم تسجيل مشاركتك في المسابقة (+40 نقطة)');
  };

  const toggleContestVote = (contestId: string, entryId: string) => {
    if (!currentMember) {
      setAuthModalOpen(true);
      return;
    }
    const next = contests.map((ct) => {
      if (ct.id !== contestId) return ct;
      return {
        ...ct,
        entries: ct.entries.map((ent) => {
          if (ent.id !== entryId) return ent;
          const voted = ent.voterIds.includes(currentMember.id);
          return {
            ...ent,
            voterIds: voted
              ? ent.voterIds.filter((id) => id !== currentMember.id)
              : [...ent.voterIds, currentMember.id],
          };
        }),
      };
    });
    setContests(next);
    contestsRepo.saveAll(next);
  };

  // Premium, Notifications, Safety
  const submitPremiumRequest: AppContextValue['submitPremiumRequest'] = (input) => {
    const item: PremiumPaymentRequest = {
      ...input,
      id: uid('pr'),
      status: 'pending',
      createdAt: todayIso(),
    };
    const next = [item, ...premiumRequests];
    setPremiumRequests(next);
    premiumRequestsRepo.saveAll(next);
    if (firebaseUser) {
      void syncPremiumRequestToCloud(firebaseUser.uid, item).catch(() => {});
    }
    showToast('تم إرسال طلب تفعيل العضوية المميزة للإدارة');
  };

  const markAllNotificationsRead = () => {
    if (!currentMember) return;
    const next = notifications.map((n) => (n.recipientId === currentMember.id ? { ...n, read: true } : n));
    setNotifications(next);
    notificationsRepo.saveAll(next);
  };

  const submitReport = (reason: string) => {
    if (!reportDraft) return;
    const item: ReportItem = {
      id: uid('rep'),
      reporterId: currentMember?.id || 'guest',
      targetType: reportDraft.targetType,
      targetId: reportDraft.targetId,
      targetLabel: reportDraft.targetLabel,
      reason: reason.trim(),
      status: 'pending',
      createdAt: todayIso(),
    };
    const next = [item, ...reports];
    setReports(next);
    reportsRepo.saveAll(next);
    if (firebaseUser) {
      void syncReportToCloud(firebaseUser.uid, item).catch(() => {});
    }
    setReportDraft(null);
    showToast('تم استلام البلاغ وسيتم مراجعته من قبل الإدارة');
  };

  const blockUser = (memberId: string) => {
    if (blockedUserIds.includes(memberId)) return;
    const next = [...blockedUserIds, memberId];
    setBlockedUserIds(next);
    blockedUsersRepo.saveAll(next);
    showToast('تم حظر المستخدم وإخفاء جميع محتوياته');
  };

  const unblockUser = (memberId: string) => {
    const next = blockedUserIds.filter((id) => id !== memberId);
    setBlockedUserIds(next);
    blockedUsersRepo.saveAll(next);
    showToast('تم إلغاء حظر المستخدم');
  };

  // Admin moderation actions
  const adminSetMarketStatus = (id: string, status: UsedListing['status']) => {
    const listing = marketListings.find((u) => u.id === id);
    const next = marketListings.map((u) => (u.id === id ? { ...u, status } : u));
    setMarketListings(next);
    marketRepo.saveAll(next);
    if (listing && status === 'approved') {
      pushNotification({
        recipientId: listing.sellerId,
        type: 'approval',
        title: 'تمت الموافقة على إعلانك في المستعمل',
        body: `أصبح إعلان "${listing.title}" ظاهراً الآن لجميع الأعضاء.`,
        targetScreen: { name: 'market' },
      });
    }
    showToast(status === 'approved' ? 'تمت الموافقة على الإعلان' : 'تم رفض الإعلان');
  };

  const adminSetRoasteryStatus = (id: string, status: Roastery['status']) => {
    const next = roasteries.map((r) => (r.id === id ? { ...r, status } : r));
    setRoasteries(next);
    roasteriesRepo.saveAll(next);
    showToast(status === 'approved' ? 'تمت الموافقة على المحمصة' : 'تم رفض الطلب');
  };

  const adminSetCafeStatus = (id: string, status: NonNullable<Cafe['status']>) => {
    const target = cafes.find((c) => c.id === id);
    const next = cafes.map((c) => (c.id === id ? { ...c, status } : c));
    setCafes(next);
    cafesRepo.saveAll(next);
    if (target && target.ownerMemberId && status === 'approved') {
      pushNotification({
        recipientId: target.ownerMemberId,
        type: 'approval',
        title: 'تمت الموافقة وتفعيل صفحة كافيهك!',
        body: `أصبح «${target.name}» ظاهراً الآن على الخريطة ويمكنك نشر العروض للأعضاء وفرص العمل.`,
        targetScreen: { name: 'cafes', cafeId: target.id },
      });
    }
    showToast(status === 'approved' ? 'تم التحقق وتفعيل الكافيه على الخريطة والدليل' : 'تم رفض طلب الكافيه');
  };

  const adminSetSupplierStatus = (id: string, status: Supplier['status']) => {
    const target = suppliers.find((s) => s.id === id);
    const trialEnd = calculateSupplierTrialEndDate(todayIso());
    const next = suppliers.map((s) =>
      s.id === id
        ? {
            ...s,
            status,
            ...(status === 'approved'
              ? {
                  subscriptionStatus: 'trial' as const,
                  trialEndsAt: s.trialEndsAt || trialEnd,
                }
              : {}),
          }
        : s
    );
    setSuppliers(next);
    suppliersRepo.saveAll(next);
    if (target && target.ownerMemberId && status === 'approved') {
      pushNotification({
        recipientId: target.ownerMemberId,
        type: 'approval',
        title: 'تم تفعيل حسابك كمجهّز (3 أشهر مجاناً)!',
        body: `تمت إضافة «${target.name}» على الخريطة لفترة مجانية 3 أشهر حتى ${trialEnd}. يمكنك الآن نشر عروضك ومنتجاتك.`,
        targetScreen: { name: 'suppliers' },
      });
    }
    showToast(status === 'approved' ? `تم اعتماد المجهّز وتفعيل 3 أشهر مجانية حتى ${trialEnd}` : 'تم رفض طلب المجهّز');
  };

  const adminUpdateSupplierSubscription: AppContextValue['adminUpdateSupplierSubscription'] = (id, patch) => {
    const next = suppliers.map((s) =>
      s.id === id
        ? {
            ...s,
            subscriptionStatus: patch.subscriptionStatus,
            monthlyPlanIQD: patch.monthlyPlanIQD,
            subscriptionLabel: patch.subscriptionLabel || s.subscriptionLabel || 'شهرياً',
            subscriptionEndsAt: patch.subscriptionEndsAt || s.subscriptionEndsAt,
            trialEndsAt: patch.trialEndsAt || s.trialEndsAt,
          }
        : s
    );
    setSuppliers(next);
    suppliersRepo.saveAll(next);
    showToast('تم تحديث تفاصيل اشتراك المجهّز بنجاح');
  };

  const adminSetConsultationStatus = (id: string, status: ConsultationRequest['status']) => {
    const next = consultations.map((c) => (c.id === id ? { ...c, status } : c));
    setConsultations(next);
    consultationsRepo.saveAll(next);
    showToast('تم تحديث حالة الاستشارة');
  };

  const adminApprovePremiumRequest = (reqId: string, approved: boolean) => {
    const req = premiumRequests.find((r) => r.id === reqId);
    const nextReqs = premiumRequests.map((r) =>
      r.id === reqId ? { ...r, status: (approved ? 'approved' : 'rejected') as PremiumPaymentRequest['status'] } : r
    );
    setPremiumRequests(nextReqs);
    premiumRequestsRepo.saveAll(nextReqs);

    if (req && approved) {
      const nextYear = new Date();
      nextYear.setFullYear(nextYear.getFullYear() + 1);
      const expiryIso = nextYear.toISOString().slice(0, 10);
      const nextMembers = members.map((m) => (m.id === req.memberId ? { ...m, premiumUntil: expiryIso } : m));
      persistMembers(nextMembers);
      pushNotification({
        recipientId: req.memberId,
        type: 'approval',
        title: 'تم تفعيل عضويتك المميزة!',
        body: `تهانينا! عضويتك المميزة فعّالة الآن حتى تاريخ ${expiryIso}.`,
        targetScreen: { name: 'profile' },
      });
    }
    showToast(approved ? 'تم تفعيل العضوية المميزة لمدة سنة' : 'تم رفض طلب الدفع');
  };

  const adminResolveReport = (reportId: string, status: ReportItem['status']) => {
    const next = reports.map((r) => (r.id === reportId ? { ...r, status } : r));
    setReports(next);
    reportsRepo.saveAll(next);
    showToast('تمت معالجة البلاغ');
  };

  const adminToggleVerified = (memberId: string) => {
    const next = members.map((m) => (m.id === memberId ? { ...m, verified: !m.verified } : m));
    persistMembers(next);
    showToast('تم تحديث شارة التوثيق');
  };

  const adminSetPremiumExpiry = (memberId: string, expiryIso: string) => {
    const next = members.map((m) => (m.id === memberId ? { ...m, premiumUntil: expiryIso || undefined } : m));
    persistMembers(next);
    showToast('تم تحديث تاريخ العضوية المميزة');
  };

  const adminSetBaristaOfTheWeek = (memberId: string, note: string) => {
    const nextCfg = { ...config, baristaOfTheWeekId: memberId, baristaOfTheWeekNote: note };
    setConfig(nextCfg);
    configRepo.set(nextCfg);
    showToast('تم تحديث باريستا الأسبوع بنجاح');
  };

  const adminCreateEvent: AppContextValue['adminCreateEvent'] = (event) => {
    const item: EventItem = { ...event, id: uid('ev'), attendeeIds: [] };
    const next = [item, ...events];
    setEvents(next);
    eventsRepo.saveAll(next);
    showToast('تمت إضافة الفعالية الجديدة');
  };

  const adminCreateContest: AppContextValue['adminCreateContest'] = (contest) => {
    const item: Contest = { ...contest, id: uid('ct'), entries: [] };
    const next = [item, ...contests];
    setContests(next);
    contestsRepo.saveAll(next);
    showToast('تم إطلاق المسابقة الجديدة');
  };

  const adminCreateLesson: AppContextValue['adminCreateLesson'] = (lesson) => {
    const item: Lesson = { ...lesson, id: uid('les') };
    const next = [item, ...lessons];
    setLessons(next);
    lessonsRepo.saveAll(next);
    showToast('تمت إضافة الدرس الجديد');
  };

  const unreadNotificationsCount = useMemo(() => {
    if (!currentMember) return 0;
    return notifications.filter((n) => n.recipientId === currentMember.id && !n.read).length;
  }, [notifications, currentMember]);

  const value: AppContextValue = {
    lang,
    setLang,
    t: TRANSLATIONS[lang],
    roleMode,
    setRoleMode,
    currentMember,
    route,
    activeTab,
    canGoBack,
    navigate,
    goBack,
    selectMainTab,
    toast,
    showToast,
    authModalOpen,
    setAuthModalOpen,
    firebaseUser,
    authReady,
    signInWithGoogle,
    signOutCloud,
    reportDraft,
    openReportModal: setReportDraft,
    closeReportModal: () => setReportDraft(null),
    members,
    roasteries,
    crops,
    grinders,
    recipes,
    posts,
    questions,
    jobs,
    salaries,
    marketListings,
    cafes,
    suppliers,
    consultations,
    events,
    contests,
    lessons,
    personalBeans,
    passportStamps,
    journalEntries,
    notifications,
    reports,
    premiumRequests,
    blockedUserIds,
    config,
    unreadNotificationsCount,
    registerMember,
    updateMemberProfile,
    addPoints,
    applyRoastery,
    updateRoastery,
    addCrop,
    updateCrop,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    addGrinder,
    addPost,
    deletePost,
    toggleLikePost,
    addComment,
    addQuestion,
    addExpertAnswer,
    markBestAnswer,
    addJob,
    addSalaryEntry,
    addMarketListing,
    updateMarketListing,
    markListingSold,
    applyCafe,
    addCafeOffer,
    deleteCafeOffer,
    addCafeRating,
    addJournalEntry,
    addPersonalBean,
    addRecipeToPersonalBean,
    deleteRecipeFromPersonalBean,
    deletePersonalBean,
    togglePassportStamp,
    applySupplier,
    addSupplierPost,
    deleteSupplierPost,
    submitConsultation,
    toggleEventRsvp,
    submitContestEntry,
    toggleContestVote,
    submitPremiumRequest,
    markAllNotificationsRead,
    submitReport,
    blockUser,
    unblockUser,
    adminSetMarketStatus,
    adminSetRoasteryStatus,
    adminSetCafeStatus,
    adminSetSupplierStatus,
    adminUpdateSupplierSubscription,
    adminSetConsultationStatus,
    adminApprovePremiumRequest,
    adminResolveReport,
    adminToggleVerified,
    adminSetPremiumExpiry,
    adminSetBaristaOfTheWeek,
    adminCreateEvent,
    adminCreateContest,
    adminCreateLesson,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
