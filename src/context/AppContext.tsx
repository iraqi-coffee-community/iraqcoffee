import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { ConfirmationResult, onAuthStateChanged, User } from 'firebase/auth';
import {
  AdminAccessProfile,
  AdminPermission,
  AdminRole,
  AdminStaffRecord,
  AppConfig,
  Cafe,
  CafeFeatureCode,
  CafeHours,
  CafeOffer,
  CafeRating,
  CafeSmokingPolicy,
  ClaimApplicantRole,
  CommunityPost,
  ConsultationRequest,
  Contest,
  Crop,
  EventItem,
  ExpertQuestion,
  ExpertRequest,
  ExpertSpecialty,
  Grinder,
  IraqiGovernorate,
  JobPosting,
  Language,
  Lesson,
  MainTab,
  Member,
  MemberCategory,
  NotificationItem,
  OwnershipClaim,
  PassportStamp,
  PersonalBean,
  PersonalBeanRecipe,
  PlaceAuditLog,
  PlaceEntityType,
  PlaceQrCodeRecord,
  PlaceStatus,
  PlaceSubscriptionStatus,
  PremiumPaymentRequest,
  PrivateRecipe,
  Recipe,
  ReportItem,
  Roastery,
  SalaryEntry,
  SavedCafeEntry,
  ScreenRoute,
  Supplier,
  SupplierPost,
  SupplierSubscriptionStatus,
  TastingJournalEntry,
  UsedListing,
  UserRoleMode,
  VisitVerificationRecord,
} from '../types';
import { auth } from '../firebase';
import type { DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import {
  getContestEntryVotesCount,
  getEventAttendeesCount,
  isContestNotStarted,
  isEventFull,
} from '../lib/contentLogic';
import {
  applyCommunityLiveUpdate,
  executeContestVoteToggle,
  executeEventRsvpToggle,
} from '../lib/communitySyncLogic';
import { executeFavoriteCafeToggle } from '../lib/favoritesLogic';
import {
  adminDeleteCafeInCloud,
  adminDeleteMemberInCloud,
  adminDeleteSupplierInCloud,
  adminResolveExpertRequestInCloud,
  adminRevokeVisitStampInCloud,
  adminSetCafeRatingHiddenInCloud,
  adminSetCafeStatusInCloud,
  adminSetConsultationStatusInCloud,
  adminSetMemberExpertInCloud,
  adminSetPremiumRequestStatusInCloud,
  adminSetReportStatusInCloud,
  adminUpdateCafeInCloud,
  adminUpdateGrinderInCloud,
  adminUpdateMemberInCloud,
  adminUpdateSupplierInCloud,
  clearPhoneRecaptcha,
  confirmPhoneOtpFirebase,
  createCafeInCloud,
  createCafeOfferInCloud,
  createConsultationInCloud,
  createContestEntryInCloud,
  createContestInCloud,
  createCropInCloud,
  createEventInCloud,
  createExpertRequestInCloud,
  createGrinderInCloud,
  createJobInCloud,
  createJournalEntryInCloud,
  createLessonInCloud,
  createMarketListingInCloud,
  createMemberInCloud,
  createNotificationInCloud,
  createPersonalBeanInCloud,
  createPostCommentInCloud,
  createPostInCloud,
  createPremiumRequestInCloud,
  createPrivateRecipeInCloud,
  createQuestionAnswerInCloud,
  createQuestionInCloud,
  createRecipeInCloud,
  createReportInCloud,
  createRoasteryInCloud,
  createSalaryInCloud,
  createSupplierInCloud,
  createSupplierPostInCloud,
  deleteCafeOfferInCloud,
  deleteCafeRatingInCloud,
  deleteContestInCloud,
  deleteCropInCloud,
  deleteEventInCloud,
  deleteGrinderInCloud,
  deleteJobInCloud,
  deleteLessonInCloud,
  deleteMarketListingInCloud,
  deletePersonalBeanInCloud,
  deletePostInCloud,
  deletePrivateRecipeInCloud,
  deleteQuestionAnswerInCloud,
  deleteRecipeInCloud,
  deleteRoasteryInCloud,
  deleteSupplierPostInCloud,
  fetchAdminHeavyData,
  fetchAuthenticatedData,
  fetchCachedPublicEndpoint,
  fetchMemberPlaceStampsForAdminInCloud,
  fetchMoreNotificationsPage,
  fetchMorePlaceAuditLogsPage,
  fetchMorePostsPage,
  fetchPublicDirectoryData,
  fetchSavedCafesInCloud,
  type PrefetchedPublicApiPromises,
  getCafeRatingDocId,
  getOrCreatePlaceQrCodeInCloud,
  markBestAnswerInCloud,
  markNotificationsReadInCloud,
  proposeCafeLocationInCloud,
  createVisitStampInCloud,
  proposeSupplierLocationInCloud,
  removeAdminStaffInCloud,
  replyToCafeRatingInCloud,
  removeCafeFavoriteInCloud,
  resolveAdminProfile,
  resolveCafeLocationProposalInCloud,
  resolveSupplierLocationProposalInCloud,
  rotatePlaceQrCodeInCloud,
  saveAppConfigInCloud,
  saveCafeFavoriteInCloud,
  sendPhoneOtpFirebase,
  setContestVoteInCloud,
  setEventRsvpInCloud,
  setPostLikeInCloud,
  signInWithGoogleFirebase,
  signOutFirebase,
  subscribeCommunityLive,
  subscribeNotificationsLive,
  syncMemberProfileToActiveCafeTeamsInCloud,
  updateBaristaOfTheWeekInCloud,
  updateBlockedUsersInCloud,
  updateCafeFeaturesInCloud,
  updateCafeOfferInCloud,
  updateContestInCloud,
  updateCropInCloud,
  updateEventInCloud,
  updateJobInCloud,
  updateLessonInCloud,
  updateMarketListingInCloud,
  updateMemberProfileInCloud,
  updatePersonalBeanInCloud,
  updatePostInCloud,
  updatePrivateRecipeInCloud,
  updateQuestionAnswerInCloud,
  updateRecipeInCloud,
  updateRoasteryInCloud,
  upsertAdminStaffInCloud,
  upsertCafeRatingInCloud,
} from '../data/firebaseSync';
import {
  findDuplicateGrinderByName,
  type GrinderCsvPreviewRow,
} from '../lib/grindersLogic';
import { SEED_CONFIG } from '../data/seed';
import {
  adminApproveOwnershipClaimInTransaction,
  adminPinTonBonRecordsInCloud,
  adminRejectOwnershipClaimInCloud,
  adminRequestInfoOwnershipClaimInCloud,
  adminRevokePlaceOwnershipInCloud,
  adminRunOwnershipMigrationInCloud,
  adminTransferPlaceOwnershipInCloud,
  appendPlaceAuditLogInCloud,
  createOwnershipClaimInCloud,
  replyToOwnershipClaimInCloud,
  updatePlaceManagersInCloud,
} from '../data/ownershipSync';
import {
  ALL_ADMIN_PERMISSIONS,
  CAFE_FREE_MAX_ACTIVE_OFFERS,
  calculateSupplierTrialEndDate,
  EMPTY_ADMIN_PROFILE,
  getActiveCafeOffers,
  getBeanRecipes,
  getPlaceSubscriptionInfo,
  getRoasterySubscriptionInfo,
  getSupplierSubscriptionInfo,
  hasAdminPermission,
  isCafeOfferExpired,
  isContestClosed,
  isSubscriptionExemptPlace,
  resolveSubscriptionReminderRecipients,
  TONBON_ROASTERY_DOC_ID,
} from '../lib/coffeeLogic';
import {
  canManagePlace,
  canManagePlaceManagers,
  canMemberRateCafe,
  getPlaceOwnerUid,
  isPlaceOwnerOrManager,
  mergePublicAndMemberCafes,
  mergePublicAndMemberRoasteries,
  mergePublicAndMemberSuppliers,
} from '../lib/ownershipLogic';
import { isFirestoreReadRejectionError } from '../lib/pwaUpdateLogic';
import {
  buildVisitVerificationDocId,
  computeBaghdadDayKey,
  getVisitErrorArabicMessage,
  hasStampedPlaceToday,
  haversineDistanceMeters,
  MAX_VISIT_ACCURACY_METERS,
  MAX_VISIT_DISTANCE_METERS,
} from '../lib/visitCheckInLogic';
import { checkBlobStorageStatus } from '../lib/imageUpload';
import { getBaghdadDateIso } from '../lib/dateUtils';
import { isRtlLanguage, TRANSLATIONS, Translations } from '../lib/i18n';
import { isValidIraqCoords } from '../config/mapConfig';
import { buildInitialHistoryUrl, getParentRoute, pathToRoute, routeToPath } from '../lib/urlRouting';

export interface ToastState {
  message: string;
  tone: 'success' | 'error';
}

interface ReportDraft {
  targetType: ReportItem['targetType'];
  targetId: string;
  targetLabel: string;
}

export interface PublicListLoadingState {
  roasteries: boolean;
  crops: boolean;
  cafes: boolean;
  suppliers: boolean;
  recipes: boolean;
  grinders: boolean;
  lessons: boolean;
  events: boolean;
  contests: boolean;
  market: boolean;
}

interface AppContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  t: Translations;
  roleMode: UserRoleMode;
  isAdminUser: boolean;
  adminProfile: AdminAccessProfile;
  adminStaff: AdminStaffRecord[];
  hasAdminPerm: (perm: AdminPermission) => boolean;
  needsProfileCompletion: boolean;
  currentMember: Member | null;
  route: ScreenRoute;
  activeTab: MainTab;
  canGoBack: boolean;
  navigate: (next: ScreenRoute) => void;
  goBack: () => void;
  selectMainTab: (tab: MainTab) => void;
  registerNavigationGuard: (guard: ((proceed: () => void) => boolean) | null) => void;
  getScreenFilter: <T>(screen: string, key: string, fallback: T) => T;
  setScreenFilter: (screen: string, key: string, value: unknown) => void;
  toast: ToastState | null;
  showToast: (msg: string, tone?: 'success' | 'error') => void;
  authModalOpen: boolean;
  setAuthModalOpen: (open: boolean) => void;
  memberCardModalOpen: boolean;
  setMemberCardModalOpen: (open: boolean) => void;
  firebaseUser: User | null;
  authReady: boolean;
  dataLoading: boolean;
  publicLoading: PublicListLoadingState;
  hasLoadedData: boolean;
  isRefreshing: boolean;
  dataError: string | null;
  reloadData: () => Promise<void>;
  refreshData: () => Promise<void>;
  signInWithGoogle: () => Promise<User | null>;
  sendPhoneOtp: (phoneE164: string, containerId?: string) => Promise<ConfirmationResult>;
  verifyPhoneOtp: (confirmation: ConfirmationResult, code: string) => Promise<User>;
  signOutCloud: () => Promise<void>;
  reportDraft: ReportDraft | null;
  openReportModal: (draft: ReportDraft) => void;
  closeReportModal: () => void;

  // Data collections (100% Firestore)
  members: Member[];
  roasteries: Roastery[];
  crops: Crop[];
  grinders: Grinder[];
  recipes: Recipe[];
  posts: CommunityPost[];
  questions: ExpertQuestion[];
  expertRequests: ExpertRequest[];
  isCurrentUserExpert: boolean;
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
  privateRecipes: PrivateRecipe[];
  passportStamps: PassportStamp[];
  journalEntries: TastingJournalEntry[];
  savedCafes: SavedCafeEntry[];
  savedCafesLoading: boolean;
  savedCafesError: string | null;
  retryLoadSavedCafes: () => Promise<boolean>;
  isCafeSaved: (cafeId: string) => boolean;
  isCafeFavoriteSaving: (cafeId: string) => boolean;
  toggleFavoriteCafe: (cafeId: string) => Promise<boolean>;
  notifications: NotificationItem[];
  reports: ReportItem[];
  premiumRequests: PremiumPaymentRequest[];
  ownershipClaims: OwnershipClaim[];
  placeAuditLogs: PlaceAuditLog[];
  visitVerifications: VisitVerificationRecord[];
  blobStorageConfigured: boolean;
  blobStorageMessage: string | null;
  blockedUserIds: string[];
  config: AppConfig;
  unreadNotificationsCount: number;
  postsHasMore: boolean;
  loadingMorePosts: boolean;
  loadMorePosts: () => Promise<void>;
  notificationsHasMore: boolean;
  loadingMoreNotifications: boolean;
  loadMoreNotifications: () => Promise<void>;
  auditLogsHasMore: boolean;
  loadingMoreAuditLogs: boolean;
  loadMoreAuditLogs: () => Promise<void>;

  // Auth & Profile actions (Firestore-backed)
  registerMember: (input: {
    fullName: string;
    phone: string;
    category: MemberCategory;
    governorate: IraqiGovernorate;
    workplace: string;
    consentTonBonContact: boolean;
  }) => Promise<Member | null>;
  updateMemberProfile: (memberId: string, patch: Partial<Member>) => Promise<boolean>;
  submitExpertRequest: (input: {
    specialties: ExpertSpecialty[];
    certificates: string;
    experience: string;
  }) => Promise<boolean>;

  // Roasteries & Crops
  applyRoastery: (input: Omit<Roastery, 'id' | 'status' | 'createdAt'>) => Promise<boolean>;
  updateRoastery: (id: string, patch: Partial<Roastery>) => Promise<boolean>;
  addCrop: (crop: Omit<Crop, 'id'>) => Promise<boolean>;
  updateCrop: (id: string, patch: Partial<Crop>) => Promise<boolean>;
  deleteCrop: (id: string) => Promise<boolean>;

  // Recipes, Private Notebook ("دفتري") & Grinders
  addRecipe: (recipe: Omit<Recipe, 'id' | 'createdAt'>) => Promise<boolean>;
  updateRecipe: (id: string, patch: Partial<Recipe>) => Promise<boolean>;
  deleteRecipe: (id: string) => Promise<boolean>;
  addPrivateRecipe: (recipe: Omit<PrivateRecipe, 'id' | 'ownerId' | 'createdAt' | 'updatedAt'>) => Promise<boolean>;
  updatePrivateRecipe: (id: string, patch: Partial<PrivateRecipe>) => Promise<boolean>;
  deletePrivateRecipe: (id: string) => Promise<boolean>;
  addGrinder: (grinder: Omit<Grinder, 'id'>) => Promise<boolean>;
  adminUpdateGrinder: (id: string, patch: Partial<Grinder>) => Promise<boolean>;
  adminDeleteGrinder: (id: string) => Promise<boolean>;
  adminBulkImportGrindersCsv: (
    rows: GrinderCsvPreviewRow[],
    onProgress?: (done: number, total: number) => void
  ) => Promise<{ created: number; updated: number; failed: number }>;

  // Community
  addPost: (content: string, photo?: string) => Promise<boolean>;
  deletePost: (postId: string) => Promise<boolean>;
  toggleLikePost: (postId: string) => Promise<boolean>;
  addComment: (postId: string, content: string) => Promise<boolean>;
  addQuestion: (title: string, details: string) => Promise<boolean>;
  addExpertAnswer: (questionId: string, content: string) => Promise<boolean>;
  updateExpertAnswer: (questionId: string, answerId: string, content: string) => Promise<boolean>;
  deleteExpertAnswer: (questionId: string, answerId: string) => Promise<boolean>;
  markBestAnswer: (questionId: string, answerId: string) => Promise<boolean>;

  // Jobs & Salaries
  addJob: (job: Omit<JobPosting, 'id' | 'createdAt'>) => Promise<boolean>;
  addSalaryEntry: (entry: Omit<SalaryEntry, 'id' | 'createdAt'>) => Promise<boolean>;

  // Used Market
  addMarketListing: (
    listing: Omit<UsedListing, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
    statusOverride?: UsedListing['status']
  ) => Promise<boolean>;
  updateMarketListing: (id: string, patch: Partial<UsedListing>) => Promise<boolean>;
  markListingSold: (id: string) => Promise<boolean>;

  // Cafes, Journal, Passport, Personal Beans
  applyCafe: (input: Omit<Cafe, 'id' | 'ratings' | 'status' | 'offers' | 'createdAt'>) => Promise<boolean>;
  proposeCafeLocation: (cafeId: string, lat: number, lng: number) => Promise<boolean>;
  addCafeOffer: (cafeId: string, offer: Omit<CafeOffer, 'id' | 'createdAt'>) => Promise<boolean>;
  renewCafeOffer: (cafeId: string, offerId: string, validUntil: string) => Promise<boolean>;
  deleteCafeOffer: (cafeId: string, offerId: string) => Promise<boolean>;
  addCafeRating: (cafeId: string, rating: Omit<CafeRating, 'id' | 'createdAt'>) => Promise<boolean>;
  deleteCafeRating: (cafeId: string, ratingId: string) => Promise<boolean>;
  replyToCafeRating: (cafeId: string, ratingId: string, replyText: string) => Promise<boolean>;
  adminToggleHideCafeRating: (ratingId: string, hidden: boolean) => Promise<boolean>;
  addJournalEntry: (entry: Omit<TastingJournalEntry, 'id' | 'createdAt'>) => Promise<boolean>;
  addPersonalBean: (bean: Omit<PersonalBean, 'id' | 'createdAt'>) => Promise<boolean>;
  addRecipeToPersonalBean: (beanId: string, recipe: Omit<PersonalBeanRecipe, 'id' | 'createdAt'>) => Promise<boolean>;
  deleteRecipeFromPersonalBean: (beanId: string, recipeId: string) => Promise<boolean>;
  deletePersonalBean: (id: string) => Promise<boolean>;
  verifyVisitStamp: (payload: {
    targetType: 'cafe' | 'roastery';
    targetId: string;
    lat: number;
    lng: number;
    accuracy: number;
    qrToken?: string;
  }) => Promise<{
    ok: boolean;
    error?: string;
    code?: string;
    qrVerified?: boolean;
    stamp?: PassportStamp;
  }>;
  getOrCreatePlaceQrCode: (
    entityType: 'cafe' | 'roastery',
    entityId: string
  ) => Promise<PlaceQrCodeRecord | null>;
  rotatePlaceQrCode: (
    entityType: 'cafe' | 'roastery',
    entityId: string
  ) => Promise<PlaceQrCodeRecord | null>;
  adminFetchMemberPlaceStamps: (
    memberUid: string,
    targetType: 'cafe' | 'roastery',
    targetId: string
  ) => Promise<PassportStamp[]>;
  adminRevokeVisitStamp: (params: {
    memberUid: string;
    targetType: 'cafe' | 'roastery';
    targetId: string;
    stampId?: string;
  }) => Promise<boolean>;

  // Suppliers, Consultations, Events, Contests
  applySupplier: (input: Omit<Supplier, 'id' | 'status' | 'createdAt' | 'posts'>) => Promise<boolean>;
  proposeSupplierLocation: (supplierId: string, lat: number, lng: number) => Promise<boolean>;
  addSupplierPost: (supplierId: string, post: Omit<SupplierPost, 'id' | 'createdAt'>) => Promise<boolean>;
  deleteSupplierPost: (supplierId: string, postId: string) => Promise<boolean>;
  submitConsultation: (input: Omit<ConsultationRequest, 'id' | 'status' | 'createdAt'>) => Promise<boolean>;
  toggleEventRsvp: (eventId: string) => Promise<boolean>;
  submitContestEntry: (contestId: string, title: string, note: string, photo?: string) => Promise<boolean>;
  toggleContestVote: (contestId: string, entryId: string) => Promise<boolean>;

  // Premium, Notifications, Safety
  submitPremiumRequest: (input: Omit<PremiumPaymentRequest, 'id' | 'status' | 'createdAt'>) => Promise<boolean>;
  markAllNotificationsRead: () => Promise<boolean>;
  submitReport: (reason: string) => Promise<boolean>;
  blockUser: (memberId: string) => Promise<boolean>;
  unblockUser: (memberId: string) => Promise<boolean>;

  // Admin actions (granular RBAC enforced in client + firestore.rules)
  adminSetMarketStatus: (id: string, status: UsedListing['status']) => Promise<boolean>;
  adminUpdateMarketListing: (id: string, patch: Partial<UsedListing>) => Promise<boolean>;
  adminDeleteMarketListing: (id: string) => Promise<boolean>;
  adminSetRoasteryStatus: (id: string, status: Roastery['status']) => Promise<boolean>;
  adminDeleteRoastery: (id: string) => Promise<boolean>;
  adminDeleteCrop: (id: string) => Promise<boolean>;
  adminSetCafeStatus: (id: string, status: NonNullable<Cafe['status']>) => Promise<boolean>;
  adminUpdateCafe: (id: string, patch: Partial<Cafe>) => Promise<boolean>;
  updateCafeFeatures: (
    cafeId: string,
    payload: {
      features: CafeFeatureCode[];
      smoking?: CafeSmokingPolicy | null;
      hours?: CafeHours | null;
    }
  ) => Promise<boolean>;
  adminResolveCafeLocationProposal: (id: string, approve: boolean) => Promise<boolean>;
  adminDeleteCafe: (id: string) => Promise<boolean>;
  adminSetSupplierStatus: (id: string, status: Supplier['status']) => Promise<boolean>;
  adminUpdateSupplier: (id: string, patch: Partial<Supplier>) => Promise<boolean>;
  adminResolveSupplierLocationProposal: (id: string, approve: boolean) => Promise<boolean>;
  adminDeleteSupplier: (id: string) => Promise<boolean>;
  adminUpdatePlaceSubscription: (
    entityType: 'supplier' | 'roastery',
    id: string,
    patch: {
      subscriptionStatus: PlaceSubscriptionStatus;
      monthlyPlanIQD: number;
      subscriptionLabel?: string;
      subscriptionEndsAt?: string;
      trialEndsAt?: string;
    }
  ) => Promise<boolean>;
  adminUpdateSupplierSubscription: (
    id: string,
    patch: {
      subscriptionStatus: SupplierSubscriptionStatus;
      monthlyPlanIQD: number;
      subscriptionLabel?: string;
      subscriptionEndsAt?: string;
      trialEndsAt?: string;
    }
  ) => Promise<boolean>;
  adminSetConsultationStatus: (id: string, status: ConsultationRequest['status']) => Promise<boolean>;
  adminApprovePremiumRequest: (reqId: string, approved: boolean) => Promise<boolean>;
  adminResolveReport: (reportId: string, status: ReportItem['status']) => Promise<boolean>;
  adminToggleVerified: (memberId: string) => Promise<boolean>;
  adminSetMemberExpert: (
    memberId: string,
    isExpert: boolean,
    specialties: ExpertSpecialty[]
  ) => Promise<boolean>;
  adminResolveExpertRequest: (
    requestId: string,
    approve: boolean,
    adminNote?: string
  ) => Promise<boolean>;
  adminSetPremiumExpiry: (memberId: string, expiryIso: string) => Promise<boolean>;
  adminUpdateMemberPoints: (memberId: string, points: number) => Promise<boolean>;
  adminDeleteMember: (memberId: string) => Promise<boolean>;
  adminSetBaristaOfTheWeek: (memberId: string, note: string) => Promise<boolean>;
  adminUpdatePaymentConfig: (paymentEnabled: boolean, paymentAccountLabel: string) => Promise<boolean>;
  adminCreateEvent: (event: Omit<EventItem, 'id' | 'attendeeIds'>) => Promise<boolean>;
  adminUpdateEvent: (id: string, patch: Partial<EventItem>) => Promise<boolean>;
  adminDeleteEvent: (id: string) => Promise<boolean>;
  adminCreateContest: (contest: Omit<Contest, 'id' | 'entries'>) => Promise<boolean>;
  adminUpdateContest: (id: string, patch: Partial<Contest>) => Promise<boolean>;
  adminDeleteContest: (id: string) => Promise<boolean>;
  adminCreateLesson: (lesson: Omit<Lesson, 'id'>) => Promise<boolean>;
  adminUpdateLesson: (id: string, patch: Partial<Lesson>) => Promise<boolean>;
  adminDeleteLesson: (id: string) => Promise<boolean>;
  adminUpdatePost: (postId: string, content: string) => Promise<boolean>;
  adminUpdateJob: (jobId: string, patch: Partial<JobPosting>) => Promise<boolean>;
  adminDeleteJob: (jobId: string) => Promise<boolean>;
  adminUpsertStaff: (input: {
    uid: string;
    email: string;
    displayName: string;
    role: AdminRole;
    permissions: AdminPermission[];
  }) => Promise<boolean>;
  adminRemoveStaff: (targetUid: string) => Promise<boolean>;

  // Phase 2: Unified Place Ownership, Claims, Managers, Audit, Unified Creation & CSV Import
  submitOwnershipClaim: (input: {
    entityType: PlaceEntityType;
    entityId: string;
    entityName: string;
    applicantName: string;
    applicantRole: ClaimApplicantRole;
    phone: string;
    instagram?: string;
    note?: string;
    proofImage?: string;
  }) => Promise<boolean>;
  replyToOwnershipClaim: (claimId: string, replyText: string, proofImage?: string) => Promise<boolean>;
  adminApproveOwnershipClaim: (claimId: string, adminNote?: string) => Promise<boolean>;
  adminRejectOwnershipClaim: (claimId: string, reason: string) => Promise<boolean>;
  adminRequestInfoOwnershipClaim: (claimId: string, message: string) => Promise<boolean>;
  adminTransferPlaceOwnership: (
    entityType: PlaceEntityType,
    entityId: string,
    newOwnerUid: string
  ) => Promise<boolean>;
  adminRevokePlaceOwnership: (entityType: PlaceEntityType, entityId: string) => Promise<boolean>;
  updatePlaceManagers: (
    entityType: PlaceEntityType,
    entityId: string,
    managers: string[]
  ) => Promise<boolean>;
  updateManagedPlace: (
    entityType: PlaceEntityType,
    entityId: string,
    patch: Partial<Cafe & Supplier & Roastery>
  ) => Promise<boolean>;
  adminCreatePlace: (
    entityType: PlaceEntityType,
    payload: Record<string, unknown>,
    publishMode: 'draft' | 'approved'
  ) => Promise<boolean>;
  adminBulkImportPlacesCsv: (
    entityType: PlaceEntityType,
    rows: Record<string, unknown>[],
    publishMode: 'draft' | 'approved'
  ) => Promise<{ created: number; failed: number }>;
  adminRunOwnershipMigration: () => Promise<{
    updatedCafes: number;
    updatedSuppliers: number;
    updatedRoasteries: number;
    preservedCount: number;
  } | null>;
  adminPinTonBonRecords: (supplierDocId?: string | null) => Promise<{
    pinnedRoastery: boolean;
    pinnedSupplier: boolean;
  } | null>;
  submitPlaceRemovalRequest: (
    entityType: PlaceEntityType,
    entityId: string,
    entityName: string,
    reason: string
  ) => Promise<boolean>;
}

const AppContext = createContext<AppContextValue | null>(null);

const LANG_KEY = 'iqc_v1_lang';
const FILTERS_STORAGE_KEY = 'iqc_v1_filters';
const STALE_REFETCH_MS = 60_000;
const uid = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
const todayIso = () => getBaghdadDateIso();
const nowTimestampIso = () => new Date().toISOString();

function formatWriteError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || '');
  if (raw.includes('permission-denied') || raw.includes('Missing or insufficient permissions')) {
    return 'فشل الحفظ: لا تملك الصلاحية المطلوبة أو بعض الحقول غير مطابقة للشروط.';
  }
  if (raw.includes('unavailable') || raw.includes('network')) {
    return 'تعذّر الاتصال بقاعدة البيانات. تحقق من الإنترنت وحاول مجدداً.';
  }
  return 'تعذّر حفظ البيانات في السحابة. يرجى التحقق من الحقول والمحاولة مجدداً.';
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  primary.forEach((item) => map.set(item.id, item));
  secondary.forEach((item) => map.set(item.id, item));
  return Array.from(map.values());
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLangState] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem(LANG_KEY);
      return saved === 'ku' || saved === 'en' ? saved : 'ar';
    } catch {
      return 'ar';
    }
  });

  const [route, setRoute] = useState<ScreenRoute>(() => {
    const initial = pathToRoute(window.location.pathname, window.location.search, window.location.hash);
    const { url: initialUrl, iqcPath: cleanPath } = buildInitialHistoryUrl(
      initial,
      window.location.search
    );
    const existingState =
      window.history.state && typeof window.history.state === 'object' ? window.history.state : {};
    const initialDepth = typeof existingState.iqcDepth === 'number' ? existingState.iqcDepth : 0;
    try {
      window.history.replaceState(
        { ...existingState, iqcDepth: initialDepth, iqcPath: cleanPath },
        '',
        initialUrl
      );
    } catch {
      // ignore restricted history environments
    }
    return initial;
  });

  const navigationGuardRef = useRef<((proceed: () => void) => boolean) | null>(null);
  const registerNavigationGuard = useCallback(
    (guard: ((proceed: () => void) => boolean) | null) => {
      navigationGuardRef.current = guard;
    },
    []
  );

  const navDepthRef = useRef<number>(
    typeof window.history.state?.iqcDepth === 'number' ? window.history.state.iqcDepth : 0
  );
  const scrollPositionsRef = useRef<Map<string, number>>(new Map());
  const currentPathRef = useRef<string>(routeToPath(route));
  currentPathRef.current = routeToPath(route);

  const [screenFilters, setScreenFilters] = useState<Record<string, Record<string, unknown>>>(() => {
    try {
      const raw = sessionStorage.getItem(FILTERS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return {};
  });

  const getScreenFilter = useCallback(
    <T,>(screen: string, key: string, fallback: T): T => {
      const screenBag = screenFilters[screen];
      if (screenBag && key in screenBag && screenBag[key] !== undefined) {
        return screenBag[key] as T;
      }
      return fallback;
    },
    [screenFilters]
  );

  const setScreenFilter = useCallback((screen: string, key: string, value: unknown) => {
    setScreenFilters((prev) => {
      const next = {
        ...prev,
        [screen]: {
          ...(prev[screen] || {}),
          [key]: value,
        },
      };
      try {
        sessionStorage.setItem(FILTERS_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  }, []);

  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminProfile, setAdminProfile] = useState<AdminAccessProfile>(EMPTY_ADMIN_PROFILE);
  const [adminStaff, setAdminStaff] = useState<AdminStaffRecord[]>([]);
  const [ownMemberExists, setOwnMemberExists] = useState(false);
  const isAdminUser = adminProfile.isAdmin;

  const [dataLoading, setDataLoading] = useState(true);
  const [publicLoading, setPublicLoading] = useState<PublicListLoadingState>({
    roasteries: true,
    crops: true,
    cafes: true,
    suppliers: true,
    recipes: true,
    grinders: true,
    lessons: true,
    events: true,
    contests: true,
    market: true,
  });
  const [postsHasMore, setPostsHasMore] = useState(false);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);
  const postsNextCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [notificationsHasMore, setNotificationsHasMore] = useState(false);
  const [loadingMoreNotifications, setLoadingMoreNotifications] = useState(false);
  const notificationsNextCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [auditLogsHasMore, setAuditLogsHasMore] = useState(false);
  const [loadingMoreAuditLogs, setLoadingMoreAuditLogs] = useState(false);
  const auditLogsNextCursorRef = useRef<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasLoadedData, setHasLoadedData] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [memberCardModalOpen, setMemberCardModalOpen] = useState(false);
  const [reportDraft, setReportDraft] = useState<ReportDraft | null>(null);

  const hasLoadedOnceRef = useRef(false);
  const fullHydrationCompletedRef = useRef(false);
  const initialPublicApiPromisesRef = useRef<PrefetchedPublicApiPromises | null>(null);
  const lastFetchedAtRef = useRef<number>(0);
  const refreshInFlightRef = useRef(false);
  const pendingHydrationRef = useRef<{
    user: User | null;
    profile: AdminAccessProfile;
    options?: { silent?: boolean };
  } | null>(null);
  const sentSubRemindersRef = useRef<Set<string>>(new Set());
  const firebaseUserRef = useRef<User | null>(null);
  const adminProfileRef = useRef<AdminAccessProfile>(EMPTY_ADMIN_PROFILE);
  const routeRef = useRef<ScreenRoute>(route);
  const adminHeavyLoadedForUidRef = useRef<string | null>(null);
  firebaseUserRef.current = firebaseUser;
  adminProfileRef.current = adminProfile;
  routeRef.current = route;

  // Keep owner/admin extra records & private contact caches so public onSnapshot updates merge without losing them
  const extraRoasteriesRef = useRef<Roastery[]>([]);
  const extraMarketRef = useRef<UsedListing[]>([]);
  const extraCafesRef = useRef<Cafe[]>([]);
  const extraSuppliersRef = useRef<Supplier[]>([]);
  const cafePrivatePhonesRef = useRef<Record<string, string>>({});
  const supplierPrivatePhonesRef = useRef<Record<string, string>>({});
  const memberPrivateCacheRef = useRef<
    Map<string, { phone: string; email?: string; consentTonBonContact: boolean }>
  >(new Map());

  // 100% Firestore-backed entity states (initially empty — zero demo/seed data)
  const [members, setMembers] = useState<Member[]>([]);
  const [roasteries, setRoasteries] = useState<Roastery[]>([]);
  const [crops, setCrops] = useState<Crop[]>([]);
  const [grinders, setGrinders] = useState<Grinder[]>([]);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [questions, setQuestions] = useState<ExpertQuestion[]>([]);
  const [expertRequests, setExpertRequests] = useState<ExpertRequest[]>([]);
  const [jobs, setJobs] = useState<JobPosting[]>([]);
  const [salaries, setSalaries] = useState<SalaryEntry[]>([]);
  const [marketListings, setMarketListings] = useState<UsedListing[]>([]);
  const [cafes, setCafes] = useState<Cafe[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [consultations, setConsultations] = useState<ConsultationRequest[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [contests, setContests] = useState<Contest[]>([]);
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [personalBeans, setPersonalBeans] = useState<PersonalBean[]>([]);
  const [privateRecipes, setPrivateRecipes] = useState<PrivateRecipe[]>([]);
  const [passportStamps, setPassportStamps] = useState<PassportStamp[]>([]);
  const [journalEntries, setJournalEntries] = useState<TastingJournalEntry[]>([]);
  const [savedCafes, setSavedCafes] = useState<SavedCafeEntry[]>([]);
  const [savedCafesLoading, setSavedCafesLoading] = useState<boolean>(true);
  const [savedCafesError, setSavedCafesError] = useState<string | null>(null);
  const [savingFavoriteIds, setSavingFavoriteIds] = useState<string[]>([]);
  const savedCafesRef = useRef<SavedCafeEntry[]>([]);
  savedCafesRef.current = savedCafes;
  const savedCafesLoadedUidRef = useRef<string | null>(null);
  const savedCafesLoadPromiseRef = useRef<{ uid: string; promise: Promise<SavedCafeEntry[] | null> } | null>(null);
  const activeSavedCafesUidRef = useRef<string | null>(null);
  activeSavedCafesUidRef.current = firebaseUser?.uid || null;
  const savingFavoriteIdsRef = useRef<Set<string>>(new Set());
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [reports, setReports] = useState<ReportItem[]>([]);
  const [premiumRequests, setPremiumRequests] = useState<PremiumPaymentRequest[]>([]);
  const [ownershipClaims, setOwnershipClaims] = useState<OwnershipClaim[]>([]);
  const [placeAuditLogs, setPlaceAuditLogs] = useState<PlaceAuditLog[]>([]);
  const [visitVerifications, setVisitVerifications] = useState<VisitVerificationRecord[]>([]);
  const [blobStorageConfigured, setBlobStorageConfigured] = useState<boolean>(true);
  const [blobStorageMessage, setBlobStorageMessage] = useState<string | null>(null);
  const [blockedUserIds, setBlockedUserIds] = useState<string[]>([]);
  const [config, setConfig] = useState<AppConfig>(SEED_CONFIG);

  const showToast = useCallback((message: string, tone: 'success' | 'error' = 'success') => {
    setToast({ message, tone });
    setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3600);
  }, []);

  // Sync HTML direction & language attribute
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = isRtlLanguage(lang) ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(LANG_KEY, lang);
    } catch {
      // ignore storage quota errors
    }
  }, [lang]);

  // Manual scroll restoration + native browser/swipe/Android popstate listener
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    const onPopState = (e: PopStateEvent) => {
      const parsed = pathToRoute(window.location.pathname, window.location.search, window.location.hash);
      const nextPath = routeToPath(parsed);
      const stateDepth =
        e.state && typeof e.state === 'object' && typeof e.state.iqcDepth === 'number'
          ? e.state.iqcDepth
          : Math.max(0, navDepthRef.current - 1);
      navDepthRef.current = stateDepth;

      // Modal-only back pop keeps the exact same URL; leave scroll & route untouched
      if (nextPath === currentPathRef.current) {
        return;
      }

      currentPathRef.current = nextPath;
      setRoute(parsed);

      const savedY = scrollPositionsRef.current.get(nextPath) ?? 0;
      requestAnimationFrame(() => {
        window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
        if (savedY > 0) {
          setTimeout(() => {
            if (Math.abs(window.scrollY - savedY) > 20) {
              window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
            }
          }, 60);
        }
      });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Hydrate all data exclusively from Firestore (supports silent background refresh without losing scroll/drafts)
  const hydrateFromFirestore = useCallback(
    async (user: User | null, profile: AdminAccessProfile, options?: { silent?: boolean }) => {
      if (refreshInFlightRef.current) {
        // Never drop an auth-state transition (e.g. normal owner/manager signing in while initial boot load is in flight)
        pendingHydrationRef.current = { user, profile, options };
        return;
      }
      refreshInFlightRef.current = true;
      const silent = Boolean(options?.silent && hasLoadedOnceRef.current);
      if (silent) {
        setIsRefreshing(true);
      } else {
        setDataLoading(true);
        setDataError(null);
      }
      try {
        // Rule ج.1–ج.4: Visitors & regular members use cached /api/public/* (with automatic Firestore fallback);
        // Admins bypass CDN cache so their edits appear immediately.
        const prefetchedPublicApi = initialPublicApiPromisesRef.current || undefined;
        initialPublicApiPromisesRef.current = null;
        const pub = await fetchPublicDirectoryData({
          bypassPublicApiCache: Boolean(user && profile.isAdmin),
          prefetchedPublicApi,
        });
        let nextRoasteries = pub.roasteries;
        let nextCrops = pub.crops;
        let nextMarket = pub.marketListings;
        let nextCafes = pub.cafes;
        let nextSuppliers = pub.suppliers;
        let nextEvents = pub.events;
        let nextContests = pub.contests;
        let nextLessons = pub.lessons;

        if (user) {
          const isOnAdminRoute = routeRef.current.name === 'admin';
          const priv = await fetchAuthenticatedData(user.uid, profile, {
            includeAdminHeavyData: isOnAdminRoute && profile.isAdmin,
            includeCommunityDetails: false,
          });

          const nextPrivCache = new Map<string, { phone: string; email?: string; consentTonBonContact: boolean }>();
          priv.members.forEach((m) => {
            if (m.phone || m.email || m.consentTonBonContact) {
              nextPrivCache.set(m.id, {
                phone: m.phone,
                email: m.email,
                consentTonBonContact: m.consentTonBonContact,
              });
            }
          });
          memberPrivateCacheRef.current = nextPrivCache;
          extraRoasteriesRef.current = priv.extraRoasteries;
          extraMarketRef.current = priv.extraMarketListings;
          extraCafesRef.current = priv.extraCafes;
          extraSuppliersRef.current = priv.extraSuppliers;

          const hasExistingHeavyForUser = adminHeavyLoadedForUidRef.current === user.uid;
          if (priv.adminHeavyLoaded) {
            adminHeavyLoadedForUidRef.current = user.uid;
            cafePrivatePhonesRef.current = priv.cafePrivatePhones;
            supplierPrivatePhonesRef.current = priv.supplierPrivatePhones;
          } else if (!hasExistingHeavyForUser) {
            cafePrivatePhonesRef.current = {};
            supplierPrivatePhonesRef.current = {};
          }
          const activeCafePrivatePhones = priv.adminHeavyLoaded
            ? priv.cafePrivatePhones
            : cafePrivatePhonesRef.current;
          const activeSupplierPrivatePhones = priv.adminHeavyLoaded
            ? priv.supplierPrivatePhones
            : supplierPrivatePhonesRef.current;

          setMembers(priv.members);
          setOwnMemberExists(priv.ownMemberExists);
          setBlockedUserIds(priv.blockedUserIds);
          if (priv.communityDetailsLoaded) {
            setPosts(priv.posts);
            setQuestions(priv.questions);
          } else {
            setPosts((prev) => {
              if (prev.length === 0) return priv.posts;
              const prevById = new Map(prev.map((p) => [p.id, p]));
              return priv.posts.map((p) => {
                const existing = prevById.get(p.id);
                return existing
                  ? { ...p, likes: existing.likes, comments: existing.comments }
                  : p;
              });
            });
            setQuestions((prev) => {
              if (prev.length === 0) return priv.questions;
              const prevById = new Map(prev.map((q) => [q.id, q]));
              return priv.questions.map((q) => {
                const existing = prevById.get(q.id);
                return existing ? { ...q, answers: existing.answers } : q;
              });
            });
          }
          setExpertRequests(priv.expertRequests);
          setJobs(priv.jobs);
          setSalaries(priv.salaries);
          setConsultations(priv.consultations);
          setPersonalBeans(priv.personalBeans);
          setPrivateRecipes(priv.privateRecipes);
          setPassportStamps(priv.passportStamps);
          setJournalEntries(priv.journalEntries);
          setNotifications(priv.notifications);
          postsNextCursorRef.current = priv.postsNextCursor;
          setPostsHasMore(priv.postsHasMore);
          notificationsNextCursorRef.current = priv.notificationsNextCursor;
          setNotificationsHasMore(priv.notificationsHasMore);
          setReports(priv.reports);
          setPremiumRequests(priv.premiumRequests);
          setOwnershipClaims(priv.ownershipClaims);
          if (priv.adminHeavyLoaded || !hasExistingHeavyForUser) {
            setPlaceAuditLogs(priv.placeAuditLogs);
            auditLogsNextCursorRef.current = priv.auditLogsNextCursor;
            setAuditLogsHasMore(priv.auditLogsHasMore);
          }
          if (priv.adminHeavyLoaded) {
            setVisitVerifications(priv.visitVerifications);
          } else if (hasExistingHeavyForUser) {
            setVisitVerifications((prev) => mergeById(prev, priv.visitVerifications));
          } else {
            setVisitVerifications(priv.visitVerifications);
          }
          setAdminStaff(priv.adminStaff);

          // Owner/manager & admin Firestore records override CDN-cached public entries so edits & management tools show immediately
          nextRoasteries = mergePublicAndMemberRoasteries(pub.roasteries, priv.extraRoasteries);
          nextCrops = mergeById(pub.crops, priv.draftCrops);
          nextMarket = mergeById(pub.marketListings, priv.extraMarketListings);
          nextCafes = mergePublicAndMemberCafes(pub.cafes, priv.extraCafes, activeCafePrivatePhones);
          nextSuppliers = mergePublicAndMemberSuppliers(
            pub.suppliers,
            priv.extraSuppliers,
            activeSupplierPrivatePhones
          );
          if (priv.adminEvents && priv.adminEvents.length > 0) {
            const pubEventsById = new Map(pub.events.map((ev) => [ev.id, ev]));
            nextEvents = priv.adminEvents.map((ev) => {
              const pubEv = pubEventsById.get(ev.id);
              const attendeeIds = pubEv?.attendeeIds || ev.attendeeIds;
              const count = Math.max(
                typeof ev.attendeesCount === 'number' ? ev.attendeesCount : 0,
                typeof pubEv?.attendeesCount === 'number' ? pubEv.attendeesCount : 0,
                attendeeIds.length
              );
              return {
                ...ev,
                attendeeIds,
                attendeesCount: count,
              };
            });
          }
          if (priv.userEventRsvpIds.length > 0) {
            const rsvpSet = new Set(priv.userEventRsvpIds);
            nextEvents = nextEvents.map((ev) => {
              if (!rsvpSet.has(ev.id)) return ev;
              const attendeeIds = ev.attendeeIds.includes(user.uid)
                ? ev.attendeeIds
                : [...ev.attendeeIds, user.uid];
              return {
                ...ev,
                attendeeIds,
                attendeesCount: Math.max(getEventAttendeesCount(ev), attendeeIds.length),
              };
            });
          }
          if (priv.adminContests && priv.adminContests.length > 0) {
            const entriesById = new Map(pub.contests.map((ct) => [ct.id, ct.entries]));
            nextContests = priv.adminContests.map((ct) => ({
              ...ct,
              entries: entriesById.get(ct.id) || ct.entries,
            }));
          }
          if (priv.userContestVoteEntryIds.length > 0) {
            const votedSet = new Set(priv.userContestVoteEntryIds);
            nextContests = nextContests.map((ct) => ({
              ...ct,
              entries: ct.entries.map((ent) => {
                if (!votedSet.has(ent.id)) return ent;
                const voterIds = ent.voterIds.includes(user.uid)
                  ? ent.voterIds
                  : [...ent.voterIds, user.uid];
                return {
                  ...ent,
                  voterIds,
                  votesCount: Math.max(getContestEntryVotesCount(ent), voterIds.length),
                };
              }),
            }));
          }
          if (priv.adminLessons && priv.adminLessons.length > 0) {
            nextLessons = priv.adminLessons;
          }
        } else {
          adminHeavyLoadedForUidRef.current = null;
          memberPrivateCacheRef.current = new Map();
          extraRoasteriesRef.current = [];
          extraMarketRef.current = [];
          extraCafesRef.current = [];
          extraSuppliersRef.current = [];
          cafePrivatePhonesRef.current = {};
          supplierPrivatePhonesRef.current = {};
          postsNextCursorRef.current = null;
          notificationsNextCursorRef.current = null;
          auditLogsNextCursorRef.current = null;
          setPostsHasMore(false);
          setNotificationsHasMore(false);
          setAuditLogsHasMore(false);

          setMembers([]);
          setOwnMemberExists(false);
          setBlockedUserIds([]);
          setPosts([]);
          setQuestions([]);
          setExpertRequests([]);
          setJobs([]);
          setSalaries([]);
          setConsultations([]);
          setPersonalBeans([]);
          setPrivateRecipes([]);
          setPassportStamps([]);
          setJournalEntries([]);
          setNotifications([]);
          setReports([]);
          setPremiumRequests([]);
          setOwnershipClaims([]);
          setPlaceAuditLogs([]);
          setVisitVerifications([]);
          setAdminStaff([]);
        }

        setRoasteries(nextRoasteries);
        setCrops(nextCrops);
        setGrinders(pub.grinders);
        setRecipes(pub.recipes);
        setMarketListings(nextMarket);
        setCafes(nextCafes);
        setSuppliers(nextSuppliers);
        setEvents(nextEvents);
        setContests(nextContests);
        setLessons(nextLessons);
        setConfig(pub.config);

        fullHydrationCompletedRef.current = true;
        setPublicLoading({
          roasteries: false,
          crops: false,
          cafes: false,
          suppliers: false,
          recipes: false,
          grinders: false,
          lessons: false,
          events: false,
          contests: false,
          market: false,
        });
        hasLoadedOnceRef.current = true;
        setHasLoadedData(true);
        lastFetchedAtRef.current = Date.now();
        setDataError(null);
      } catch (err) {
        console.error('Firestore hydration failed:', err);
        if (!silent || isFirestoreReadRejectionError(err)) {
          setDataError('تعذّر تحميل البيانات، حدّث التطبيق');
        }
      } finally {
        refreshInFlightRef.current = false;
        const queued = pendingHydrationRef.current;
        if (queued) {
          pendingHydrationRef.current = null;
          void hydrateFromFirestore(queued.user, queued.profile, queued.options);
        } else {
          setDataLoading(false);
          setPublicLoading({
            roasteries: false,
            crops: false,
            cafes: false,
            suppliers: false,
            recipes: false,
            grinders: false,
            lessons: false,
            events: false,
            contests: false,
            market: false,
          });
          setIsRefreshing(false);
        }
      }
    },
    []
  );

  // Immediately fetch all 10 /api/public/* lists independently on mount (without waiting for Auth or Firestore)
  useEffect(() => {
    let cancelled = false;
    const roasteriesPromise = fetchCachedPublicEndpoint<Roastery>('/api/public/roasteries');
    const cropsPromise = fetchCachedPublicEndpoint<Crop>('/api/public/crops');
    const cafesPromise = fetchCachedPublicEndpoint<Cafe>('/api/public/cafes');
    const suppliersPromise = fetchCachedPublicEndpoint<Supplier>('/api/public/suppliers');
    const recipesPromise = fetchCachedPublicEndpoint<Recipe>('/api/public/recipes');
    const grindersPromise = fetchCachedPublicEndpoint<Grinder>('/api/public/grinders');
    const lessonsPromise = fetchCachedPublicEndpoint<Lesson>('/api/public/lessons');
    const eventsPromise = fetchCachedPublicEndpoint<EventItem>('/api/public/events');
    const contestsPromise = fetchCachedPublicEndpoint<Contest>('/api/public/contests');
    const marketPromise = fetchCachedPublicEndpoint<UsedListing>('/api/public/market');

    initialPublicApiPromisesRef.current = {
      roasteries: roasteriesPromise,
      crops: cropsPromise,
      cafes: cafesPromise,
      suppliers: suppliersPromise,
      recipes: recipesPromise,
      grinders: grindersPromise,
      lessons: lessonsPromise,
      events: eventsPromise,
      contests: contestsPromise,
      market: marketPromise,
    };

    void roasteriesPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setRoasteries(items);
      setPublicLoading((prev) => (prev.roasteries ? { ...prev, roasteries: false } : prev));
    });
    void cropsPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setCrops(items);
      setPublicLoading((prev) => (prev.crops ? { ...prev, crops: false } : prev));
    });
    void cafesPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setCafes(items);
      setPublicLoading((prev) => (prev.cafes ? { ...prev, cafes: false } : prev));
    });
    void suppliersPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setSuppliers(items);
      setPublicLoading((prev) => (prev.suppliers ? { ...prev, suppliers: false } : prev));
    });
    void recipesPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setRecipes(items);
      setPublicLoading((prev) => (prev.recipes ? { ...prev, recipes: false } : prev));
    });
    void grindersPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setGrinders(items);
      setPublicLoading((prev) => (prev.grinders ? { ...prev, grinders: false } : prev));
    });
    void lessonsPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setLessons(items);
      setPublicLoading((prev) => (prev.lessons ? { ...prev, lessons: false } : prev));
    });
    void eventsPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setEvents(items);
      setPublicLoading((prev) => (prev.events ? { ...prev, events: false } : prev));
    });
    void contestsPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setContests(items);
      setPublicLoading((prev) => (prev.contests ? { ...prev, contests: false } : prev));
    });
    void marketPromise.then((items) => {
      if (cancelled || fullHydrationCompletedRef.current || !items) return;
      setMarketListings(items);
      setPublicLoading((prev) => (prev.market ? { ...prev, market: false } : prev));
    });

    return () => {
      cancelled = true;
    };
  }, []);

  // Subscribe to real Firebase Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setAdminProfile(EMPTY_ADMIN_PROFILE);
        setAuthReady(true);
        await hydrateFromFirestore(null, EMPTY_ADMIN_PROFILE, { silent: hasLoadedOnceRef.current });
        return;
      }
      const resolvedProfile = await resolveAdminProfile(user);
      setAdminProfile(resolvedProfile);
      setAuthReady(true);
      await hydrateFromFirestore(user, resolvedProfile, { silent: hasLoadedOnceRef.current });
    });
    return () => {
      clearPhoneRecaptcha();
      unsub();
    };
  }, [hydrateFromFirestore]);

  const loadSavedCafesForUid = useCallback(async (uid: string, force = false): Promise<SavedCafeEntry[] | null> => {
    if (!force && savedCafesLoadedUidRef.current === uid) {
      return savedCafesRef.current;
    }
    if (!force && savedCafesLoadPromiseRef.current?.uid === uid) {
      return savedCafesLoadPromiseRef.current.promise;
    }

    setSavedCafesLoading(true);
    setSavedCafesError(null);

    const promise = fetchSavedCafesInCloud(uid)
      .then((items) => {
        if (activeSavedCafesUidRef.current !== uid) return null;
        savedCafesLoadedUidRef.current = uid;
        savedCafesRef.current = items;
        setSavedCafes(items);
        setSavedCafesError(null);
        return items;
      })
      .catch((err) => {
        if (activeSavedCafesUidRef.current !== uid) return null;
        console.error('fetchSavedCafesInCloud failed:', err);
        setSavedCafesError('تعذّر تحميل مفضلتك');
        return null;
      })
      .finally(() => {
        if (savedCafesLoadPromiseRef.current?.promise === promise) {
          savedCafesLoadPromiseRef.current = null;
        }
        if (activeSavedCafesUidRef.current === uid) {
          setSavedCafesLoading(false);
        }
      });

    savedCafesLoadPromiseRef.current = { uid, promise };
    return promise;
  }, []);

  const retryLoadSavedCafes = useCallback(async (): Promise<boolean> => {
    const uid = activeSavedCafesUidRef.current;
    if (!uid) return false;
    const loaded = await loadSavedCafesForUid(uid, true);
    return loaded !== null;
  }, [loadSavedCafesForUid]);

  // Private "مفضلتي": load once per signed-in user (orderBy createdAt desc, limit 200) and clear on logout/switch
  useEffect(() => {
    if (!authReady) return;
    const uid = firebaseUser?.uid || null;
    activeSavedCafesUidRef.current = uid;
    if (!uid) {
      savedCafesLoadedUidRef.current = null;
      savedCafesLoadPromiseRef.current = null;
      savingFavoriteIdsRef.current.clear();
      setSavingFavoriteIds([]);
      setSavedCafes([]);
      setSavedCafesError(null);
      setSavedCafesLoading(false);
      return;
    }
    if (savedCafesLoadedUidRef.current === uid) {
      setSavedCafesLoading(false);
      return;
    }

    savingFavoriteIdsRef.current.clear();
    setSavingFavoriteIds([]);
    setSavedCafes([]);
    setSavedCafesError(null);
    void loadSavedCafesForUid(uid, false);
  }, [authReady, firebaseUser?.uid, loadSavedCafesForUid]);

  // Rule ب.10: Probe Vercel Blob store configuration for admins so missing BLOB_STORE_ID shows clear Arabic alert
  useEffect(() => {
    if (!authReady || !firebaseUser || !adminProfile.isAdmin) {
      setBlobStorageConfigured(true);
      setBlobStorageMessage(null);
      return;
    }
    let cancelled = false;
    void checkBlobStorageStatus().then((status) => {
      if (cancelled) return;
      setBlobStorageConfigured(status.configured);
      setBlobStorageMessage(status.configured ? null : status.message || 'مخزن الصور غير مربوط');
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, adminProfile.isAdmin]);

  // Rule ج.5 / Phase 7: Minimal live onSnapshot — newest notifications ONLY (merges on top of loaded older pages)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const unsub = subscribeNotificationsLive(
      firebaseUser.uid,
      adminProfile,
      (liveItems) =>
        setNotifications((prev) =>
          mergeById(prev, liveItems).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        ),
      (err) => {
        if (isFirestoreReadRejectionError(err)) {
          setDataError('تعذّر تحميل البيانات، حدّث التطبيق');
        }
      }
    );
    return () => unsub();
  }, [authReady, firebaseUser, adminProfile]);

  // Rule ج.5 / Phase 7: Community live listener ONLY while viewing Community (preserves older loaded pages & drops truly deleted docs)
  useEffect(() => {
    if (!authReady || !firebaseUser || route.name !== 'community') return;
    const unsub = subscribeCommunityLive({
      onPosts: (liveItems, deletedIds = []) =>
        setPosts((prev) => applyCommunityLiveUpdate(prev, liveItems, deletedIds)),
      onQuestions: (liveItems, deletedIds = []) =>
        setQuestions((prev) => applyCommunityLiveUpdate(prev, liveItems, deletedIds)),
      onError: (err) => {
        if (isFirestoreReadRejectionError(err)) {
          setDataError('تعذّر تحميل البيانات، حدّث التطبيق');
        }
      },
    });
    return () => unsub();
  }, [authReady, firebaseUser, route.name]);

  // Lazy-load heavy admin collections ONLY when an authorized admin opens the Admin panel
  useEffect(() => {
    if (!authReady || !firebaseUser || !adminProfile.isAdmin || route.name !== 'admin') return;
    if (adminHeavyLoadedForUidRef.current === firebaseUser.uid) return;
    let cancelled = false;
    const targetUid = firebaseUser.uid;
    void fetchAdminHeavyData(targetUid, adminProfile)
      .then((heavy) => {
        if (cancelled || firebaseUserRef.current?.uid !== targetUid) return;
        adminHeavyLoadedForUidRef.current = targetUid;
        cafePrivatePhonesRef.current = heavy.cafePrivatePhones;
        supplierPrivatePhonesRef.current = heavy.supplierPrivatePhones;
        setPlaceAuditLogs(heavy.placeAuditLogs);
        auditLogsNextCursorRef.current = heavy.auditLogsNextCursor;
        setAuditLogsHasMore(heavy.auditLogsHasMore);
        setVisitVerifications((prev) => mergeById(prev, heavy.visitVerifications));
        if (Object.keys(heavy.cafePrivatePhones).length > 0) {
          setCafes((prev) =>
            prev.map((c) =>
              heavy.cafePrivatePhones[c.id] ? { ...c, ownerPhone: heavy.cafePrivatePhones[c.id] } : c
            )
          );
        }
        if (Object.keys(heavy.supplierPrivatePhones).length > 0) {
          setSuppliers((prev) =>
            prev.map((s) =>
              heavy.supplierPrivatePhones[s.id]
                ? { ...s, ownerPhone: heavy.supplierPrivatePhones[s.id] }
                : s
            )
          );
        }
      })
      .catch((err) => {
        console.error('Admin heavy data load failed:', err);
      });
    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseUser, adminProfile, route.name]);

  const loadMorePosts = useCallback(async () => {
    if (loadingMorePosts || !postsHasMore || !postsNextCursorRef.current) return;
    setLoadingMorePosts(true);
    try {
      const page = await fetchMorePostsPage(postsNextCursorRef.current, 20);
      postsNextCursorRef.current = page.nextCursor;
      setPostsHasMore(page.hasMore);
      if (page.posts.length > 0) {
        setPosts((prev) =>
          mergeById(prev, page.posts).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
      }
    } catch (err) {
      console.error('loadMorePosts failed:', err);
    } finally {
      setLoadingMorePosts(false);
    }
  }, [loadingMorePosts, postsHasMore]);

  const loadMoreNotifications = useCallback(async () => {
    if (
      !firebaseUser ||
      loadingMoreNotifications ||
      !notificationsHasMore ||
      !notificationsNextCursorRef.current
    ) {
      return;
    }
    setLoadingMoreNotifications(true);
    try {
      const page = await fetchMoreNotificationsPage(
        firebaseUser.uid,
        adminProfile,
        notificationsNextCursorRef.current,
        30
      );
      notificationsNextCursorRef.current = page.nextCursor;
      setNotificationsHasMore(page.hasMore);
      if (page.notifications.length > 0) {
        setNotifications((prev) =>
          mergeById(prev, page.notifications).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
      }
    } catch (err) {
      console.error('loadMoreNotifications failed:', err);
    } finally {
      setLoadingMoreNotifications(false);
    }
  }, [firebaseUser, adminProfile, loadingMoreNotifications, notificationsHasMore]);

  const loadMoreAuditLogs = useCallback(async () => {
    if (loadingMoreAuditLogs || !auditLogsHasMore || !auditLogsNextCursorRef.current) return;
    setLoadingMoreAuditLogs(true);
    try {
      const page = await fetchMorePlaceAuditLogsPage(auditLogsNextCursorRef.current, 40);
      auditLogsNextCursorRef.current = page.nextCursor;
      setAuditLogsHasMore(page.hasMore);
      if (page.logs.length > 0) {
        setPlaceAuditLogs((prev) =>
          mergeById(prev, page.logs).sort((a, b) => b.createdAt.localeCompare(a.createdAt))
        );
      }
    } catch (err) {
      console.error('loadMoreAuditLogs failed:', err);
    } finally {
      setLoadingMoreAuditLogs(false);
    }
  }, [loadingMoreAuditLogs, auditLogsHasMore]);

  // Refetch on visibilitychange, pageshow, focus, and online if > 60s elapsed since last fetch
  useEffect(() => {
    const maybeRefetch = () => {
      if (typeof navigator !== 'undefined' && !navigator.onLine) return;
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      if (!hasLoadedOnceRef.current) return;
      if (Date.now() - lastFetchedAtRef.current < STALE_REFETCH_MS) return;
      void hydrateFromFirestore(firebaseUserRef.current, adminProfileRef.current, { silent: true });
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') maybeRefetch();
    };
    window.addEventListener('focus', maybeRefetch);
    window.addEventListener('pageshow', maybeRefetch);
    window.addEventListener('online', maybeRefetch);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('focus', maybeRefetch);
      window.removeEventListener('pageshow', maybeRefetch);
      window.removeEventListener('online', maybeRefetch);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [hydrateFromFirestore]);

  const reloadData = useCallback(async () => {
    await hydrateFromFirestore(firebaseUser, adminProfile, { silent: false });
  }, [firebaseUser, adminProfile, hydrateFromFirestore]);

  const refreshData = useCallback(async () => {
    await hydrateFromFirestore(firebaseUser, adminProfile, { silent: true });
  }, [firebaseUser, adminProfile, hydrateFromFirestore]);

  const hasAdminPerm = useCallback(
    (perm: AdminPermission) => hasAdminPermission(adminProfile, perm),
    [adminProfile]
  );

  const currentMember = useMemo(() => {
    if (!firebaseUser) return null;
    return members.find((m) => m.id === firebaseUser.uid) || null;
  }, [firebaseUser, members]);

  const isCurrentUserExpert = useMemo(
    () => Boolean(currentMember?.isExpert || adminProfile.isSuperAdmin),
    [currentMember, adminProfile.isSuperAdmin]
  );

  const needsProfileCompletion = Boolean(firebaseUser && authReady && !dataLoading && !ownMemberExists);

  // Role is strictly derived from real Firebase Auth + Custom Claims (Default = 'guest')
  const roleMode: UserRoleMode = useMemo(() => {
    if (!firebaseUser) return 'guest';
    if (isAdminUser) return 'admin';
    if (currentMember) return 'member';
    return 'guest';
  }, [firebaseUser, isAdminUser, currentMember]);

  // Open profile completion modal automatically when a newly authenticated user has no member doc yet
  useEffect(() => {
    if (needsProfileCompletion && !isAdminUser) {
      setAuthModalOpen(true);
    }
  }, [needsProfileCompletion, isAdminUser]);

  const signInWithGoogle = async (): Promise<User | null> => {
    try {
      const user = await signInWithGoogleFirebase();
      showToast(`تم تسجيل الدخول بحساب Google (${user.displayName || user.email})`);
      return user;
    } catch (err) {
      console.error('Google Sign-In failed:', err);
      showToast('تعذّر إكمال تسجيل الدخول عبر Google. حاول مجدداً.', 'error');
      return null;
    }
  };

  const sendPhoneOtp = async (phoneE164: string, containerId?: string): Promise<ConfirmationResult> => {
    return sendPhoneOtpFirebase(phoneE164, containerId);
  };

  const verifyPhoneOtp = async (confirmation: ConfirmationResult, code: string): Promise<User> => {
    const user = await confirmPhoneOtpFirebase(confirmation, code);
    showToast('تم التحقق من رقم هاتفك بنجاح');
    return user;
  };

  const signOutCloud = async (): Promise<void> => {
    try {
      activeSavedCafesUidRef.current = null;
      savedCafesLoadedUidRef.current = null;
      savedCafesLoadPromiseRef.current = null;
      savingFavoriteIdsRef.current.clear();
      setSavingFavoriteIds([]);
      setSavedCafes([]);
      setSavedCafesError(null);
      setSavedCafesLoading(false);
      await signOutFirebase();
      showToast('تم تسجيل الخروج بنجاح');
    } catch {
      showToast('تعذّر تسجيل الخروج', 'error');
    }
  };

  const setLang = (next: Language) => setLangState(next);

  const canGoBack = route.name !== 'home';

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

  const performNavigate = useCallback((next: ScreenRoute) => {
    const prevPath = currentPathRef.current;
    scrollPositionsRef.current.set(prevPath, window.scrollY);

    const nextPath = routeToPath(next);
    if (nextPath === prevPath) {
      setRoute(next);
      return;
    }

    const nextDepth = navDepthRef.current + 1;
    navDepthRef.current = nextDepth;
    currentPathRef.current = nextPath;
    try {
      window.history.pushState({ iqcDepth: nextDepth, iqcPath: nextPath }, '', nextPath);
    } catch {
      // ignore restricted history environments
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  const navigate = useCallback(
    (next: ScreenRoute) => {
      const nextPath = routeToPath(next);
      if (nextPath !== currentPathRef.current && navigationGuardRef.current) {
        const blocked = navigationGuardRef.current(() => {
          navigationGuardRef.current = null;
          performNavigate(next);
        });
        if (blocked) return;
      }
      performNavigate(next);
    },
    [performNavigate]
  );

  const performGoBack = useCallback(() => {
    if (navDepthRef.current > 0) {
      window.history.back();
      return;
    }
    // Direct deep link: go to logical parent route without pushing a new history entry
    const parent = getParentRoute(route) || { name: 'home' as const };
    const parentPath = routeToPath(parent);
    currentPathRef.current = parentPath;
    try {
      window.history.replaceState({ iqcDepth: 0, iqcPath: parentPath }, '', parentPath);
    } catch {
      // ignore
    }
    setRoute(parent);
    const savedY = scrollPositionsRef.current.get(parentPath) ?? 0;
    requestAnimationFrame(() => {
      window.scrollTo({ top: savedY, behavior: 'instant' as ScrollBehavior });
    });
  }, [route]);

  const goBack = useCallback(() => {
    if (navigationGuardRef.current) {
      const blocked = navigationGuardRef.current(() => {
        navigationGuardRef.current = null;
        performGoBack();
      });
      if (blocked) return;
    }
    performGoBack();
  }, [performGoBack]);

  const selectMainTab = useCallback(
    (tab: MainTab) => {
      navigate({ name: tab });
    },
    [navigate]
  );

  const pushNotification = async (n: Omit<NotificationItem, 'id' | 'createdAt' | 'read'>) => {
    if (!firebaseUser) return;
    const item: NotificationItem = { ...n, id: uid('n'), read: false, createdAt: nowTimestampIso() };
    try {
      await createNotificationInCloud(firebaseUser.uid, item);
      setNotifications((prev) => [item, ...prev]);
    } catch (err) {
      console.warn('Notification write skipped:', err);
    }
  };

  const requireSignedIn = (): User | null => {
    if (!firebaseUser) {
      setAuthModalOpen(true);
      showToast('سجّل دخولك أولاً للمتابعة', 'error');
      return null;
    }
    return firebaseUser;
  };

  // ============================================================================
  // Auth & Profile Actions
  // ============================================================================

  const registerMember: AppContextValue['registerMember'] = async (input) => {
    const user = requireSignedIn();
    if (!user) return null;

    const memberDraft: Omit<Member, 'memberNumber'> = {
      id: user.uid,
      fullName: input.fullName.trim(),
      category: input.category,
      governorate: input.governorate,
      workplace: input.workplace.trim(),
      bio: '',
      phone: input.phone.trim(),
      // Respect the user's exact consent choice
      consentTonBonContact: Boolean(input.consentTonBonContact),
      photo: user.photoURL || undefined,
      portfolioPhotos: [],
      lookingForWork: false,
      gearList: [],
      points: 0,
      verified: false,
      isAdmin: isAdminUser,
      createdAt: todayIso(),
    };

    try {
      const assignedNumber = await createMemberInCloud(user.uid, memberDraft, user.email || undefined);
      const newMember: Member = {
        ...memberDraft,
        memberNumber: assignedNumber,
      };
      setMembers((prev) => [newMember, ...prev.filter((m) => m.id !== user.uid)]);
      setOwnMemberExists(true);
      setAuthModalOpen(false);
      await pushNotification({
        recipientId: newMember.id,
        type: 'system',
        title: `أهلاً بك يا ${newMember.fullName}!`,
        body: `صدرت بطاقة عضويتك الرقمية برقم ${newMember.memberNumber}. يمكنك تحميلها من ملفك الشخصي.`,
        targetScreen: { name: 'profile' },
      });
      showToast(`تم حفظ عضويتك! رقمك ${newMember.memberNumber}`);
      return newMember;
    } catch (err) {
      console.error('registerMember failed:', err);
      showToast(formatWriteError(err), 'error');
      return null;
    }
  };

  const updateMemberProfile = async (memberId: string, patch: Partial<Member>): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    if (user.uid !== memberId && !isAdminUser) {
      showToast('لا يمكنك تعديل ملف عضو آخر', 'error');
      return false;
    }
    const existingMember = members.find((m) => m.id === memberId);
    try {
      await updateMemberProfileInCloud(memberId, patch, user.email || undefined);
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, ...patch } : m)));
      if (
        user.uid === memberId &&
        (patch.fullName !== undefined || patch.photo !== undefined)
      ) {
        const nextName =
          patch.fullName !== undefined
            ? patch.fullName.trim().slice(0, 100)
            : (existingMember?.fullName || '').trim();
        const nextPhoto =
          patch.photo !== undefined ? patch.photo || '' : existingMember?.photo || '';
        if (nextName) {
          void syncMemberProfileToActiveCafeTeamsInCloud({
            memberUid: memberId,
            memberName: nextName,
            memberPhoto: nextPhoto,
          }).catch((syncErr) => {
            console.warn('syncMemberProfileToActiveCafeTeamsInCloud failed:', syncErr);
          });
        }
      }
      showToast('تم حفظ التعديلات في السحابة بنجاح');
      return true;
    } catch (err) {
      console.error('updateMemberProfile failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const submitExpertRequest: AppContextValue['submitExpertRequest'] = async (input) => {
    const user = requireSignedIn();
    if (!user || !currentMember) return false;
    if (currentMember.isExpert) {
      showToast('لديك صفة خبير معتمد مسبقاً');
      return false;
    }
    const existingPending = expertRequests.find(
      (r) => r.memberId === user.uid && r.status === 'pending'
    );
    if (existingPending) {
      showToast('لديك طلب قيد المراجعة بالفعل لدى الإدارة', 'error');
      return false;
    }
    if (input.specialties.length === 0) {
      showToast('يرجى اختيار تخصص واحد على الأقل', 'error');
      return false;
    }
    if (input.experience.trim().length < 15) {
      showToast('يرجى كتابة نبذة واضحة عن خبرتك (15 حرفاً على الأقل)', 'error');
      return false;
    }
    const reqId = uid('expreq');
    const draft: ExpertRequest = {
      id: reqId,
      memberId: user.uid,
      memberName: currentMember.fullName,
      memberNumber: currentMember.memberNumber,
      specialties: input.specialties,
      certificates: input.certificates.trim(),
      experience: input.experience.trim(),
      status: 'pending',
      createdAt: nowTimestampIso(),
    };
    try {
      await createExpertRequestInCloud(user.uid, draft);
      setExpertRequests((prev) => [draft, ...prev]);
      showToast('تم إرسال طلب صفة الخبير للإدارة للمراجعة');
      return true;
    } catch (err) {
      console.error('submitExpertRequest failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // ============================================================================
  // Roasteries & Crops
  // ============================================================================

  const applyRoastery: AppContextValue['applyRoastery'] = async (input) => {
    const user = requireSignedIn();
    if (!user) return false;
    const isAdminAdder = hasAdminPerm('manage_roasteries');
    const item: Roastery = {
      ...input,
      id: uid('r'),
      ownerUid: isAdminAdder ? null : user.uid,
      addedByAdminUid: isAdminAdder ? user.uid : undefined,
      ownership: isAdminAdder ? 'unclaimed' : 'claimed',
      managers: [],
      status: isAdminAdder ? 'approved' : 'pending',
      ...(isAdminAdder ? { subscriptionStatus: 'unclaimed' as const } : {}),
      createdAt: todayIso(),
    };
    try {
      await createRoasteryInCloud(user.uid, item, isAdminAdder);
      setRoasteries((prev) => [item, ...prev]);
      if (isAdminAdder) {
        void appendPlaceAuditLogInCloud({
          id: uid('audit'),
          entityType: 'roastery',
          entityId: item.id,
          entityName: item.name,
          actorUid: user.uid,
          actorName: currentMember?.fullName || user.displayName || 'الإدارة',
          action: 'create',
          summary: 'إضافة محمصة جديدة من الإدارة (بلا مالك — تبدأ الـ 3 أشهر المجانية عند الاستلام)',
          changedFields: ['name', 'city', 'status'],
        });
      }
      showToast(
        isAdminAdder
          ? 'تمت إضافة المحمصة ونشرها بنجاح (تبدأ الـ 3 أشهر المجانية عند استلام المالك للصفحة)'
          : 'تم استلام طلب تسجيل المحمصة — تبدأ الـ 3 أشهر المجانية فور موافقة الإدارة'
      );
      return true;
    } catch (err) {
      console.error('applyRoastery failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const updateRoastery = async (id: string, patch: Partial<Roastery>): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const existing = roasteries.find((r) => r.id === id);
    const safePatch: Partial<Roastery> = { ...patch };
    // Rule 10و: Only Super Admin can modify isOfficialSponsor or subscriptionStatus exempt
    if (!adminProfile.isSuperAdmin) {
      if ('isOfficialSponsor' in safePatch) {
        if (Boolean(safePatch.isOfficialSponsor) !== Boolean(existing?.isOfficialSponsor)) {
          showToast('تغيير صفة «الراعي الرسمي» مقتصر على الإدارة العليا فقط', 'error');
          return false;
        }
        delete safePatch.isOfficialSponsor;
      }
      if (
        'subscriptionStatus' in safePatch &&
        (safePatch.subscriptionStatus === 'exempt' || existing?.subscriptionStatus === 'exempt') &&
        safePatch.subscriptionStatus !== existing?.subscriptionStatus
      ) {
        showToast('الإعفاء من الاشتراك مقتصر على الإدارة العليا فقط', 'error');
        return false;
      }
    }
    try {
      await updateRoasteryInCloud(id, safePatch);
      setRoasteries((prev) =>
        prev.map((r) =>
          r.id === id
            ? {
                ...r,
                ...safePatch,
                ...('isOfficialSponsor' in safePatch
                  ? { storedIsOfficialSponsor: Boolean(safePatch.isOfficialSponsor) }
                  : {}),
                ...('subscriptionStatus' in safePatch
                  ? { storedSubscriptionStatus: safePatch.subscriptionStatus }
                  : {}),
              }
            : r
        )
      );
      showToast('تم تحديث بيانات المحمصة بنجاح');
      return true;
    } catch (err) {
      console.error('updateRoastery failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addCrop: AppContextValue['addCrop'] = async (crop) => {
    const user = requireSignedIn();
    if (!user) return false;
    const parentRoastery = roasteries.find((r) => r.id === crop.roasteryId);
    if (
      parentRoastery &&
      !hasAdminPerm('manage_roasteries') &&
      !getRoasterySubscriptionInfo(parentRoastery).canAddContent
    ) {
      showToast(
        'انتهت فترة اشتراك المحمصة — تبقى صفحتك ومحاصيلك الحالية ظاهرة، وتوقفت إضافة محاصيل جديدة فقط حتى تجديد الاشتراك.',
        'error'
      );
      return false;
    }
    const item: Crop = {
      ...crop,
      id: uid('c'),
      authorId: user.uid,
      status: crop.status === 'draft' ? 'draft' : 'published',
      createdAt: new Date().toISOString(),
    };
    try {
      await createCropInCloud(user.uid, item);
      setCrops((prev) => [item, ...prev]);
      showToast(
        item.status === 'draft'
          ? 'تم حفظ المحصول كمسودة — لا يظهر للزوار حتى تنشره'
          : 'تمت إضافة المحصول بنجاح'
      );
      return true;
    } catch (err) {
      console.error('addCrop failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const updateCrop = async (id: string, patch: Partial<Crop>): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const existing = crops.find((c) => c.id === id);
    const fromStatus: 'draft' | 'published' = existing?.status === 'draft' ? 'draft' : 'published';
    const nextStatus: 'draft' | 'published' = patch.status || fromStatus;
    try {
      await updateCropInCloud(id, patch, {
        fromStatus,
        fullCrop: existing,
        actorUid: existing?.authorId || user.uid,
      });
      setCrops((prev) =>
        prev.map((c) => (c.id === id ? { ...c, ...patch, status: nextStatus } : c))
      );
      if (fromStatus === 'draft' && nextStatus === 'published') {
        showToast('تم نشر المحصول بنجاح وأصبح ظاهراً للزوار');
      } else if (nextStatus === 'draft') {
        showToast('تم حفظ المسودة بنجاح');
      } else {
        showToast('تم تحديث المحصول بنجاح');
      }
      return true;
    } catch (err) {
      console.error('updateCrop failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deleteCrop = async (id: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const existing = crops.find((c) => c.id === id);
    try {
      await deleteCropInCloud(id, existing?.status === 'draft');
      setCrops((prev) => prev.filter((c) => c.id !== id));
      showToast(existing?.status === 'draft' ? 'تم حذف المسودة' : 'تم حذف المحصول نهائياً');
      return true;
    } catch (err) {
      console.error('deleteCrop failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // ============================================================================
  // Recipes & Grinders
  // ============================================================================

  const addRecipe: AppContextValue['addRecipe'] = async (recipe) => {
    const user = requireSignedIn();
    if (!user) return false;
    const authorName = currentMember?.fullName || user.displayName || 'عضو';
    const item: Recipe = { ...recipe, authorId: user.uid, authorName, id: uid('rec'), createdAt: todayIso() };
    try {
      await createRecipeInCloud(user.uid, authorName, item);
      setRecipes((prev) => [item, ...prev]);
      showToast('تم نشر وصفتك وحفظها بنجاح');
      return true;
    } catch (err) {
      console.error('addRecipe failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const updateRecipe = async (id: string, patch: Partial<Recipe>): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const existing = recipes.find((r) => r.id === id);
    try {
      await updateRecipeInCloud(id, patch, existing);
      setRecipes((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
      showToast('تم تعديل الوصفة بنجاح');
      return true;
    } catch (err) {
      console.error('updateRecipe failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deleteRecipe = async (id: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await deleteRecipeInCloud(id);
      setRecipes((prev) => prev.filter((r) => r.id !== id));
      showToast('تم حذف الوصفة');
      return true;
    } catch (err) {
      console.error('deleteRecipe failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addPrivateRecipe: AppContextValue['addPrivateRecipe'] = async (recipe) => {
    const user = requireSignedIn();
    if (!user) return false;
    const nowIso = todayIso();
    const item: PrivateRecipe = {
      ...recipe,
      ownerId: user.uid,
      id: uid('prec'),
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await createPrivateRecipeInCloud(user.uid, item);
      setPrivateRecipes((prev) => [item, ...prev]);
      showToast('تم حفظ الوصفة في دفتري الخاص');
      return true;
    } catch (err) {
      console.error('addPrivateRecipe failed:', err);
      const raw = String(err || '');
      if (raw.includes('permission-denied') || raw.includes('PERMISSION_DENIED')) {
        showToast('تعذّر الحفظ في دفتري حالياً. تأكد من نشر قواعد Firestore المحدّثة.', 'error');
      } else {
        showToast(formatWriteError(err), 'error');
      }
      return false;
    }
  };

  const updatePrivateRecipe: AppContextValue['updatePrivateRecipe'] = async (id, patch) => {
    const user = requireSignedIn();
    if (!user) return false;
    const existing = privateRecipes.find((r) => r.id === id);
    try {
      await updatePrivateRecipeInCloud(id, patch, existing);
      const nowIso = todayIso();
      setPrivateRecipes((prev) =>
        prev.map((r) => (r.id === id ? { ...r, ...patch, updatedAt: nowIso } : r))
      );
      showToast('تم تحديث الوصفة في دفتري');
      return true;
    } catch (err) {
      console.error('updatePrivateRecipe failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deletePrivateRecipe = async (id: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await deletePrivateRecipeInCloud(id);
      setPrivateRecipes((prev) => prev.filter((r) => r.id !== id));
      showToast('تم حذف الوصفة من دفتري');
      return true;
    } catch (err) {
      console.error('deletePrivateRecipe failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addGrinder: AppContextValue['addGrinder'] = async (grinder) => {
    const user = requireSignedIn();
    if (!user) return false;
    const dup = findDuplicateGrinderByName(grinders, grinder.name);
    if (dup) {
      showToast(`الطاحونة «${dup.name}» موجودة بالفعل في الدليل.`, 'error');
      return false;
    }
    const isContentAdmin = hasAdminPerm('manage_content');
    const sanitizedGrinder: Grinder = isContentAdmin
      ? { ...grinder, addedByMemberId: user.uid, id: uid('gr') }
      : {
          id: uid('gr'),
          name: grinder.name.trim(),
          brand: grinder.brand.trim(),
          type: grinder.type,
          addedByMemberId: user.uid,
        };
    try {
      await createGrinderInCloud(user.uid, sanitizedGrinder, { isAdmin: isContentAdmin });
      setGrinders((prev) => [...prev, sanitizedGrinder]);
      showToast('تمت إضافة الطاحونة إلى الدليل');
      return true;
    } catch (err) {
      console.error('addGrinder failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateGrinder: AppContextValue['adminUpdateGrinder'] = async (id, patch) => {
    if (!requirePerm('manage_content')) return false;
    const existing = grinders.find((g) => g.id === id);
    if (!existing) return false;
    if (patch.name !== undefined) {
      const dup = findDuplicateGrinderByName(grinders, patch.name, id);
      if (dup) {
        showToast(`يوجد بالفعل موديل بنفس الاسم «${dup.name}».`, 'error');
        return false;
      }
    }
    try {
      await adminUpdateGrinderInCloud(id, patch, existing);
      setGrinders((prev) => prev.map((g) => (g.id === id ? { ...g, ...patch } : g)));
      showToast('تم تحديث بيانات الطاحونة بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateGrinder failed:', err);
      const raw = String(err || '');
      if (raw.includes('permission-denied') || raw.includes('PERMISSION_DENIED')) {
        showToast('تعديل الطواحين يحتاج نشر قواعد Firestore المحدّثة أولاً.', 'error');
      } else {
        showToast(formatWriteError(err), 'error');
      }
      return false;
    }
  };

  const adminDeleteGrinder = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await deleteGrinderInCloud(id);
      setGrinders((prev) => prev.filter((g) => g.id !== id));
      showToast('تم حذف الطاحونة من الدليل');
      return true;
    } catch (err) {
      console.error('adminDeleteGrinder failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminBulkImportGrindersCsv: AppContextValue['adminBulkImportGrindersCsv'] = async (
    rows,
    onProgress
  ) => {
    const user = requireSignedIn();
    if (!user || !requirePerm('manage_content')) {
      return { created: 0, updated: 0, failed: 0 };
    }
    const actionable = rows.filter((r) => (r.status === 'new' || r.status === 'update') && r.mergedGrinder);
    let created = 0;
    let updated = 0;
    let failed = 0;
    const nextGrinders = [...grinders];

    for (let idx = 0; idx < actionable.length; idx++) {
      const row = actionable[idx];
      const data = row.mergedGrinder!;
      try {
        if (row.status === 'new') {
          const item: Grinder = {
            ...data,
            id: uid('gr'),
            addedByMemberId: user.uid,
          };
          await createGrinderInCloud(user.uid, item, { isAdmin: true });
          nextGrinders.push(item);
          created++;
        } else if (row.status === 'update' && row.existingGrinderId) {
          const existing = nextGrinders.find((g) => g.id === row.existingGrinderId);
          await adminUpdateGrinderInCloud(row.existingGrinderId, data, existing);
          const pos = nextGrinders.findIndex((g) => g.id === row.existingGrinderId);
          if (pos >= 0) {
            nextGrinders[pos] = { ...nextGrinders[pos], ...data };
          }
          updated++;
        }
      } catch (err) {
        console.error('CSV grinder row failed:', row.model, err);
        failed++;
      }
      onProgress?.(idx + 1, actionable.length);
    }

    setGrinders(nextGrinders);
    if (created > 0 || updated > 0) {
      showToast(`اكتمل استيراد الطواحين: ${created} جديد، ${updated} تحديث${failed ? `، ${failed} فشل` : ''}.`);
    } else if (failed > 0) {
      showToast('فشل حفظ صفوف CSV. تأكد من نشر قواعد Firestore المحدّثة.', 'error');
    }
    return { created, updated, failed };
  };

  // ============================================================================
  // Community (Posts, Likes, Comments, Questions, Answers)
  // ============================================================================

  const addPost = async (content: string, photo?: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const authorName = currentMember?.fullName || user.displayName || 'عضو';
    const item: CommunityPost = {
      id: uid('p'),
      authorId: user.uid,
      content: content.trim(),
      photo,
      likes: [],
      comments: [],
      createdAt: nowTimestampIso(),
    };
    try {
      await createPostInCloud(user.uid, authorName, item);
      setPosts((prev) => [item, ...prev]);
      showToast('تم نشر مشاركتك بنجاح');
      return true;
    } catch (err) {
      console.error('addPost failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deletePost = async (postId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await deletePostInCloud(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      showToast('تم حذف المنشور');
      return true;
    } catch (err) {
      console.error('deletePost failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const toggleLikePost = async (postId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const target = posts.find((p) => p.id === postId);
    if (!target) return false;
    const currentlyLiked = target.likes.includes(user.uid);
    try {
      await setPostLikeInCloud(postId, user.uid, !currentlyLiked);
      setPosts((prev) =>
        prev.map((p) =>
          p.id !== postId
            ? p
            : {
                ...p,
                likes: currentlyLiked
                  ? p.likes.filter((id) => id !== user.uid)
                  : [...p.likes, user.uid],
              }
        )
      );
      return true;
    } catch (err) {
      console.error('toggleLikePost failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addComment = async (postId: string, content: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const post = posts.find((p) => p.id === postId);
    const commentId = uid('cm');
    try {
      await createPostCommentInCloud(commentId, postId, user.uid, content);
      setPosts((prev) =>
        prev.map((p) =>
          p.id === postId
            ? {
                ...p,
                comments: [
                  ...p.comments,
                  { id: commentId, authorId: user.uid, content: content.trim(), createdAt: nowTimestampIso() },
                ],
              }
            : p
        )
      );
      if (post && post.authorId !== user.uid) {
        await pushNotification({
          recipientId: post.authorId,
          type: 'comment',
          title: `تعليق من ${currentMember?.fullName || user.displayName || 'عضو'}`,
          body: content.trim(),
          targetScreen: { name: 'community', subTab: 'posts' },
        });
      }
      showToast('تمت إضافة تعليقك');
      return true;
    } catch (err) {
      console.error('addComment failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addQuestion = async (title: string, details: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const item: ExpertQuestion = {
      id: uid('q'),
      authorId: user.uid,
      title: title.trim(),
      details: details.trim(),
      answers: [],
      createdAt: nowTimestampIso(),
    };
    try {
      await createQuestionInCloud(user.uid, item);
      setQuestions((prev) => [item, ...prev]);
      showToast('تم نشر سؤالك للخبراء المعتمدين');
      return true;
    } catch (err) {
      console.error('addQuestion failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addExpertAnswer = async (questionId: string, content: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    if (!isCurrentUserExpert) {
      showToast('الإجابة في قسم اسأل خبير مخصّصة للخبراء المعتمدين أو الإدارة فقط', 'error');
      return false;
    }
    const clean = content.trim();
    if (clean.length < 3 || clean.length > 1500) {
      showToast('يجب أن تكون الإجابة بين 3 و 1500 حرف', 'error');
      return false;
    }
    const q = questions.find((x) => x.id === questionId);
    const answerId = uid('ans');
    try {
      await createQuestionAnswerInCloud(answerId, questionId, user.uid, clean);
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === questionId
            ? {
                ...item,
                answers: [
                  ...item.answers,
                  { id: answerId, expertId: user.uid, content: clean, createdAt: nowTimestampIso() },
                ],
              }
            : item
        )
      );
      if (q && q.authorId !== user.uid) {
        await pushNotification({
          recipientId: q.authorId,
          type: 'answer',
          title: 'إجابة خبير معتمد على سؤالك',
          body: `أجاب ${currentMember?.fullName || user.displayName || 'خبير'} على: ${q.title}`,
          targetScreen: { name: 'community', subTab: 'ask' },
        });
      }
      showToast('تم نشر إجابتك بنجاح');
      return true;
    } catch (err) {
      console.error('addExpertAnswer failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const updateExpertAnswer = async (
    questionId: string,
    answerId: string,
    content: string
  ): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const clean = content.trim();
    if (clean.length < 3 || clean.length > 1500) {
      showToast('يجب أن تكون الإجابة بين 3 و 1500 حرف', 'error');
      return false;
    }
    try {
      await updateQuestionAnswerInCloud(answerId, clean);
      const nowIso = nowTimestampIso();
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === questionId
            ? {
                ...item,
                answers: item.answers.map((ans) =>
                  ans.id === answerId ? { ...ans, content: clean, updatedAt: nowIso } : ans
                ),
              }
            : item
        )
      );
      showToast('تم تعديل الإجابة بنجاح');
      return true;
    } catch (err) {
      console.error('updateExpertAnswer failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deleteExpertAnswer = async (questionId: string, answerId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await deleteQuestionAnswerInCloud(answerId);
      setQuestions((prev) =>
        prev.map((item) =>
          item.id === questionId
            ? {
                ...item,
                answers: item.answers.filter((ans) => ans.id !== answerId),
                bestAnswerId: item.bestAnswerId === answerId ? undefined : item.bestAnswerId,
              }
            : item
        )
      );
      showToast('تم حذف الإجابة');
      return true;
    } catch (err) {
      console.error('deleteExpertAnswer failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const markBestAnswer = async (questionId: string, answerId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await markBestAnswerInCloud(questionId, answerId);
      setQuestions((prev) => prev.map((q) => (q.id === questionId ? { ...q, bestAnswerId: answerId } : q)));
      showToast('تم تحديد أفضل إجابة');
      return true;
    } catch (err) {
      console.error('markBestAnswer failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // ============================================================================
  // Jobs & Salaries
  // ============================================================================

  const addJob: AppContextValue['addJob'] = async (job) => {
    const user = requireSignedIn();
    if (!user) return false;
    const item: JobPosting = { ...job, authorId: user.uid, id: uid('j'), createdAt: todayIso() };
    try {
      await createJobInCloud(user.uid, item);
      setJobs((prev) => [item, ...prev]);
      showToast(job.type === 'shift' ? 'تم نشر الشفت اليومي بنجاح' : 'تم نشر فرصة العمل بنجاح');
      return true;
    } catch (err) {
      console.error('addJob failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addSalaryEntry: AppContextValue['addSalaryEntry'] = async (entry) => {
    const user = requireSignedIn();
    if (!user) return false;
    const item: SalaryEntry = { ...entry, id: uid('sal'), createdAt: todayIso() };
    try {
      await createSalaryInCloud(user.uid, item);
      setSalaries((prev) => [item, ...prev]);
      showToast('تمت إضافة مساهمتك المجهولة في دليل الرواتب');
      return true;
    } catch (err) {
      console.error('addSalaryEntry failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // ============================================================================
  // Used Market
  // ============================================================================

  const addMarketListing: AppContextValue['addMarketListing'] = async (listing, statusOverride) => {
    const user = requireSignedIn();
    if (!user) return false;
    const now = todayIso();
    const sellerName = currentMember?.fullName || user.displayName || 'عضو';
    const isMarketAdmin = hasAdminPerm('manage_market');
    const targetStatus: UsedListing['status'] =
      isMarketAdmin && statusOverride ? statusOverride : 'pending';
    const item: UsedListing = {
      ...listing,
      sellerId: user.uid,
      id: uid('u'),
      status: targetStatus,
      createdAt: now,
      updatedAt: now,
    };
    try {
      await createMarketListingInCloud(user.uid, sellerName, item);
      setMarketListings((prev) => [item, ...prev]);
      showToast(
        targetStatus === 'draft'
          ? 'تم حفظ إعلان المستعمل كمسودة'
          : targetStatus === 'approved'
          ? 'تم نشر إعلان المستعمل بنجاح'
          : 'تم إرسال إعلانك للمراجعة، وسيظهر فور موافقة الإدارة'
      );
      return true;
    } catch (err) {
      console.error('addMarketListing failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const updateMarketListing = async (id: string, patch: Partial<UsedListing>): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await updateMarketListingInCloud(id, { ...patch, status: 'pending' });
      setMarketListings((prev) =>
        prev.map((u) => (u.id === id ? { ...u, ...patch, status: 'pending', updatedAt: todayIso() } : u))
      );
      showToast('تم حفظ التعديل وأُعيد الإعلان لمراجعة الإدارة');
      return true;
    } catch (err) {
      console.error('updateMarketListing failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const markListingSold = async (id: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await updateMarketListingInCloud(id, { status: 'sold' });
      setMarketListings((prev) =>
        prev.map((u) => (u.id === id ? { ...u, status: 'sold', updatedAt: todayIso() } : u))
      );
      showToast('تم تحديث حالة الإعلان إلى «مباع»');
      return true;
    } catch (err) {
      console.error('markListingSold failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // ============================================================================
  // Cafes, Journal, Passport, Personal Beans
  // ============================================================================

  const applyCafe: AppContextValue['applyCafe'] = async (input) => {
    const user = requireSignedIn();
    if (!user) return false;
    const isAdminAdder = hasAdminPerm('manage_cafes');
    const item: Cafe = {
      ...input,
      ownerMemberId: isAdminAdder ? null : user.uid,
      addedByAdminUid: isAdminAdder ? user.uid : undefined,
      ownership: isAdminAdder ? 'unclaimed' : 'claimed',
      managers: [],
      id: uid('cf'),
      ratings: [],
      offers: [],
      status: isAdminAdder ? 'approved' : 'pending',
      createdAt: todayIso(),
    };
    try {
      await createCafeInCloud(user.uid, item, isAdminAdder);
      setCafes((prev) => [item, ...prev]);
      if (isAdminAdder) {
        void appendPlaceAuditLogInCloud({
          id: uid('audit'),
          entityType: 'cafe',
          entityId: item.id,
          entityName: item.name,
          actorUid: user.uid,
          actorName: currentMember?.fullName || user.displayName || 'الإدارة',
          action: 'create',
          summary: 'إضافة كافيه جديد من الإدارة (بلا مالك)',
          changedFields: ['name', 'governorate', 'status'],
        });
      }
      showToast(
        isAdminAdder
          ? 'تمت إضافة الكافيه ونشره بنجاح'
          : 'تم إرسال طلب تسجيل الكافيه! سنتواصل وياك للتحقق من الملكية وتفعيله'
      );
      return true;
    } catch (err) {
      console.error('applyCafe failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const proposeCafeLocation = async (cafeId: string, lat: number, lng: number): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const cleanLat = Number(lat);
    const cleanLng = Number(lng);
    if (!isValidIraqCoords(cleanLat, cleanLng)) {
      showToast('الإحداثيات يجب أن تكون داخل حدود العراق.', 'error');
      return false;
    }
    const target = cafes.find((c) => c.id === cafeId);
    if (!target) return false;
    if (!canManagePlace(target, user.uid, hasAdminPerm('manage_cafes'))) {
      showToast('يمكن لصاحب الكافيه أو مديره أو الإدارة فقط تعديل الموقع.', 'error');
      return false;
    }
    try {
      const proposedAt = todayIso();
      await proposeCafeLocationInCloud(cafeId, cleanLat, cleanLng, proposedAt);
      setCafes((prev) =>
        prev.map((c) =>
          c.id === cafeId
            ? { ...c, proposedLat: cleanLat, proposedLng: cleanLng, proposedLocationAt: proposedAt }
            : c
        )
      );
      showToast('تم إرسال اقتراح تعديل الموقع للمراجعة من الإدارة');
      return true;
    } catch (err) {
      console.error('proposeCafeLocation failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addCafeOffer: AppContextValue['addCafeOffer'] = async (cafeId, offer) => {
    const user = requireSignedIn();
    if (!user) return false;
    const targetCafe = cafes.find((c) => c.id === cafeId);
    if (!targetCafe) return false;
    const isCafeAdmin = hasAdminPerm('manage_cafes');
    if (targetCafe.status !== 'approved' && !isCafeAdmin) {
      showToast(TRANSLATIONS[lang].cafeOffers.onlyApprovedNote, 'error');
      return false;
    }
    const validUntil = (offer.validUntil || '').trim();
    const today = todayIso();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(validUntil) || validUntil < today) {
      showToast(TRANSLATIONS[lang].cafeOffers.validUntilRequired, 'error');
      return false;
    }
    const activeCount = getActiveCafeOffers(targetCafe.offers, today).length;
    if (activeCount >= CAFE_FREE_MAX_ACTIVE_OFFERS) {
      showToast(TRANSLATIONS[lang].cafeOffers.maxActiveLimit, 'error');
      return false;
    }
    const newOffer: CafeOffer = {
      ...offer,
      validUntil,
      id: uid('co'),
      createdAt: today,
    };
    try {
      await createCafeOfferInCloud(user.uid, cafeId, newOffer);
      setCafes((prev) =>
        prev.map((c) => (c.id === cafeId ? { ...c, offers: [newOffer, ...(c.offers || [])] } : c))
      );
      showToast('تم نشر العرض الجديد في صفحة الكافيه');
      return true;
    } catch (err) {
      console.error('addCafeOffer failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const renewCafeOffer: AppContextValue['renewCafeOffer'] = async (cafeId, offerId, validUntil) => {
    const user = requireSignedIn();
    if (!user) return false;
    const targetCafe = cafes.find((c) => c.id === cafeId);
    if (!targetCafe) return false;
    const cleanDate = validUntil.trim();
    const today = todayIso();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDate) || cleanDate < today) {
      showToast(TRANSLATIONS[lang].cafeOffers.validUntilRequired, 'error');
      return false;
    }
    const existingOffer = (targetCafe.offers || []).find((o) => o.id === offerId);
    if (!existingOffer) return false;
    const wasExpired = isCafeOfferExpired(existingOffer.validUntil, today);
    const activeCount = getActiveCafeOffers(targetCafe.offers, today).length;
    if (wasExpired && activeCount >= CAFE_FREE_MAX_ACTIVE_OFFERS) {
      showToast(TRANSLATIONS[lang].cafeOffers.maxActiveLimit, 'error');
      return false;
    }
    try {
      await updateCafeOfferInCloud(offerId, { validUntil: cleanDate });
      setCafes((prev) =>
        prev.map((c) =>
          c.id === cafeId
            ? {
                ...c,
                offers: (c.offers || []).map((o) =>
                  o.id === offerId ? { ...o, validUntil: cleanDate } : o
                ),
              }
            : c
        )
      );
      showToast('تم تجديد العرض بنجاح');
      return true;
    } catch (err) {
      console.error('renewCafeOffer failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deleteCafeOffer: AppContextValue['deleteCafeOffer'] = async (cafeId, offerId) => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await deleteCafeOfferInCloud(offerId);
      setCafes((prev) =>
        prev.map((c) =>
          c.id === cafeId ? { ...c, offers: (c.offers || []).filter((o) => o.id !== offerId) } : c
        )
      );
      showToast('تم حذف العرض من صفحة الكافيه');
      return true;
    } catch (err) {
      console.error('deleteCafeOffer failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addCafeRating = async (cafeId: string, rating: Omit<CafeRating, 'id' | 'createdAt'>): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const targetCafe = cafes.find((c) => c.id === cafeId);
    if (!targetCafe) return false;
    const rateCheck = canMemberRateCafe(targetCafe, user.uid);
    if (!rateCheck.allowed) {
      showToast(rateCheck.reason || TRANSLATIONS[lang].cafeRatings.ownerCannotRate, 'error');
      return false;
    }
    // Rule 12.أ & 12.ج: Member must hold a verified visit stamp for this cafe to rate/comment
    const verificationDocId = `cafe_${cafeId}_${user.uid}`;
    const verRecord = visitVerifications.find(
      (v) => v.id === verificationDocId || (v.targetType === 'cafe' && v.targetId === cafeId && v.memberUid === user.uid)
    );
    const hasActiveVisitStamp = Boolean(
      verRecord?.hasVerifiedVisit ||
        passportStamps.some(
          (s) => s.ownerId === user.uid && s.targetType === 'cafe' && s.targetId === cafeId && !s.revoked && Boolean(s.verifiedMethod)
        )
    );
    if (!hasActiveVisitStamp) {
      showToast('اختم زيارتك من داخل الكافيه حتى تكدر تقيّم', 'error');
      return false;
    }
    const isQrVerifiedVisit = Boolean(
      verRecord?.hasQrVerifiedVisit ||
        passportStamps.some(
          (s) => s.ownerId === user.uid && s.targetType === 'cafe' && s.targetId === cafeId && !s.revoked && s.qrVerified
        )
    );
    if (
      !Number.isFinite(rating.coffee) ||
      !Number.isFinite(rating.service) ||
      !Number.isFinite(rating.place) ||
      rating.coffee < 1 ||
      rating.service < 1 ||
      rating.place < 1
    ) {
      showToast(TRANSLATIONS[lang].cafeRatings.selectAllAxesError, 'error');
      return false;
    }
    const deterministicId = getCafeRatingDocId(cafeId, user.uid);
    const existingRating = targetCafe.ratings.find(
      (r) => r.id === deterministicId || r.memberId === user.uid
    );
    const authorName = (rating.authorName || currentMember?.fullName || user.displayName || 'عضو').trim();
    const authorGovernorate = (rating.authorGovernorate || currentMember?.governorate || '').trim();
    const isUpdate = Boolean(existingRating && existingRating.id === deterministicId);
    const matchingStamps = passportStamps.filter(
      (s) => s.ownerId === user.uid && s.targetType === 'cafe' && s.targetId === cafeId && !s.revoked
    );
    const preferredStamp =
      matchingStamps.find((s) => s.qrVerified) || matchingStamps[0];
    const resolvedStampId = verRecord?.latestStampId || preferredStamp?.id;
    try {
      const savedId = await upsertCafeRatingInCloud(
        user.uid,
        cafeId,
        {
          authorName,
          authorGovernorate,
          coffee: rating.coffee,
          service: rating.service,
          place: rating.place,
          note: (rating.note || '').trim().slice(0, 500),
          stampId: resolvedStampId,
          hasVisitStamp: true,
          verifiedVisit: isQrVerifiedVisit,
        },
        isUpdate
      );
      const today = todayIso();
      const updatedItem: CafeRating = {
        ...(existingRating || {}),
        id: savedId,
        cafeId,
        memberId: user.uid,
        authorName,
        authorGovernorate,
        coffee: Math.round(rating.coffee),
        service: Math.round(rating.service),
        place: Math.round(rating.place),
        note: (rating.note || '').trim().slice(0, 500) || undefined,
        hidden: existingRating?.hidden || false,
        stampId: resolvedStampId,
        hasVisitStamp: true,
        verifiedVisit: isQrVerifiedVisit,
        createdAt: existingRating?.createdAt || today,
        updatedAt: today,
      };
      setCafes((prev) =>
        prev.map((c) =>
          c.id === cafeId
            ? {
                ...c,
                ratings: [
                  updatedItem,
                  ...c.ratings.filter((r) => r.id !== savedId && r.memberId !== user.uid),
                ],
              }
            : c
        )
      );
      showToast(isUpdate ? 'تم تحديث تقييمك بنجاح' : 'شكراً لتقييمك! تم حفظه وتحديث الترتيب');
      return true;
    } catch (err) {
      console.error('addCafeRating failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deleteCafeRating = async (cafeId: string, ratingId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await deleteCafeRatingInCloud(ratingId);
      setCafes((prev) =>
        prev.map((c) =>
          c.id === cafeId ? { ...c, ratings: c.ratings.filter((r) => r.id !== ratingId) } : c
        )
      );
      showToast('تم حذف التقييم بنجاح');
      return true;
    } catch (err) {
      console.error('deleteCafeRating failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const replyToCafeRating = async (
    cafeId: string,
    ratingId: string,
    replyText: string
  ): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const clean = replyText.trim();
    if (clean.length < 2) {
      showToast('يرجى كتابة رد واضح لا يقل عن حرفين', 'error');
      return false;
    }
    const replyDate = todayIso();
    try {
      await replyToCafeRatingInCloud(ratingId, clean, replyDate);
      setCafes((prev) =>
        prev.map((c) =>
          c.id === cafeId
            ? {
                ...c,
                ratings: c.ratings.map((r) =>
                  r.id === ratingId
                    ? { ...r, ownerReply: clean.slice(0, 500), ownerReplyAt: replyDate, updatedAt: replyDate }
                    : r
                ),
              }
            : c
        )
      );
      showToast('تم نشر رد صاحب الكافيه بنجاح');
      return true;
    } catch (err) {
      console.error('replyToCafeRating failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminToggleHideCafeRating = async (ratingId: string, hidden: boolean): Promise<boolean> => {
    if (!hasAdminPerm('manage_cafes') && !hasAdminPerm('manage_consultations_reports')) {
      showToast('لا تملك صلاحية إدارة تجارب الكافيهات', 'error');
      return false;
    }
    try {
      await adminSetCafeRatingHiddenInCloud(ratingId, hidden);
      setCafes((prev) =>
        prev.map((c) => ({
          ...c,
          ratings: c.ratings.map((r) => (r.id === ratingId ? { ...r, hidden } : r)),
        }))
      );
      showToast(hidden ? 'تم إخفاء التجربة من الصفحة العامة والترتيب' : 'تمت إعادة إظهار التجربة');
      return true;
    } catch (err) {
      console.error('adminToggleHideCafeRating failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addJournalEntry: AppContextValue['addJournalEntry'] = async (entry) => {
    const user = requireSignedIn();
    if (!user) return false;
    const item: TastingJournalEntry = { ...entry, memberId: user.uid, id: uid('tj'), createdAt: todayIso() };
    try {
      await createJournalEntryInCloud(user.uid, item);
      setJournalEntries((prev) => [item, ...prev]);
      showToast('تم حفظ ملاحظة التذوق في دفترك');
      return true;
    } catch (err) {
      console.error('addJournalEntry failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addPersonalBean: AppContextValue['addPersonalBean'] = async (bean) => {
    const user = requireSignedIn();
    if (!user) return false;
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
      ownerId: user.uid,
      id: uid('pb'),
      recipes: bean.recipes && bean.recipes.length > 0 ? bean.recipes : [initialRecipe],
      createdAt,
    };
    try {
      await createPersonalBeanInCloud(user.uid, item);
      setPersonalBeans((prev) => [item, ...prev]);
      showToast('تمت إضافة المحصول إلى قائمتك الخاصة');
      return true;
    } catch (err) {
      console.error('addPersonalBean failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addRecipeToPersonalBean: AppContextValue['addRecipeToPersonalBean'] = async (beanId, recipe) => {
    const user = requireSignedIn();
    if (!user) return false;
    const existingBean = personalBeans.find((b) => b.id === beanId);
    if (!existingBean) return false;
    const newRec: PersonalBeanRecipe = { ...recipe, id: uid('pbr'), createdAt: todayIso() };
    const updatedItem: PersonalBean = {
      ...existingBean,
      recipes: [...getBeanRecipes(existingBean), newRec],
    };
    try {
      await updatePersonalBeanInCloud(user.uid, updatedItem);
      setPersonalBeans((prev) => prev.map((b) => (b.id === beanId ? updatedItem : b)));
      showToast(`تم حفظ وصفة ${recipe.method} لنفس المحصول`);
      return true;
    } catch (err) {
      console.error('addRecipeToPersonalBean failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deleteRecipeFromPersonalBean: AppContextValue['deleteRecipeFromPersonalBean'] = async (
    beanId,
    recipeId
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    const existingBean = personalBeans.find((b) => b.id === beanId);
    if (!existingBean) return false;
    const remaining = getBeanRecipes(existingBean).filter((r) => r.id !== recipeId);
    if (remaining.length === 0) return false;
    const updatedItem: PersonalBean = {
      ...existingBean,
      method: remaining[0].method,
      grindSetting: remaining[0].grindSetting,
      rating: remaining[0].rating,
      notes: remaining[0].notes,
      recipes: remaining,
    };
    try {
      await updatePersonalBeanInCloud(user.uid, updatedItem);
      setPersonalBeans((prev) => prev.map((b) => (b.id === beanId ? updatedItem : b)));
      showToast('تم حذف الوصفة من المحصول');
      return true;
    } catch (err) {
      console.error('deleteRecipeFromPersonalBean failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deletePersonalBean = async (id: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await deletePersonalBeanInCloud(user.uid, id);
      setPersonalBeans((prev) => prev.filter((b) => b.id !== id));
      showToast('تم حذف المحصول من قائمتك');
      return true;
    } catch (err) {
      console.error('deletePersonalBean failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // Rule أ: 100% serverless visit check-in enforced directly in firestore.rules (no server / no Admin SDK)
  const verifyVisitStamp: AppContextValue['verifyVisitStamp'] = async (payload) => {
    const user = requireSignedIn();
    if (!user) {
      return { ok: false, error: 'يرجى تسجيل الدخول أولاً لختم زيارتك.' };
    }

    const place =
      payload.targetType === 'cafe'
        ? cafes.find((c) => c.id === payload.targetId)
        : roasteries.find((r) => r.id === payload.targetId);

    const placeLabel = payload.targetType === 'cafe' ? 'الكافيه' : 'المحمصة';
    const formatVisitErr = (
      code:
        | 'TOO_FAR'
        | 'ALREADY_STAMPED_TODAY'
        | 'INVALID_QR'
        | 'LOCATION_OFF'
        | 'PLACE_NO_LOCATION'
        | 'LOW_ACCURACY'
        | 'PERMISSION_DENIED',
      opts?: { distanceMeters?: number }
    ) => {
      const m = getVisitErrorArabicMessage(code, { placeLabel, distanceMeters: opts?.distanceMeters });
      return `${m.title}: ${m.body}`;
    };

    if (!place) {
      const msg = 'تعذّر العثور على هذا المكان حالياً.';
      showToast(msg, 'error');
      return { ok: false, error: msg, code: 'PLACE_NOT_FOUND' };
    }

    if (payload.targetType === 'roastery' && (place as Roastery).onlineOnly === true) {
      const msg = 'هذه المحمصة للبيع أونلاين فقط ولا يتوفر لها ختم زيارة ميدانية.';
      showToast(msg, 'error');
      return { ok: false, error: msg, code: 'ONLINE_ONLY_ROASTERY' };
    }

    if (!isValidIraqCoords(place.lat, place.lng)) {
      const msg = formatVisitErr('PLACE_NO_LOCATION');
      showToast(msg, 'error');
      return { ok: false, error: msg, code: 'PLACE_NO_LOCATION' };
    }

    if (
      typeof payload.accuracy === 'number' &&
      Number.isFinite(payload.accuracy) &&
      payload.accuracy > MAX_VISIT_ACCURACY_METERS
    ) {
      const msg = formatVisitErr('LOW_ACCURACY');
      showToast(msg, 'error');
      return { ok: false, error: msg, code: 'LOW_ACCURACY' };
    }

    const distanceMeters = haversineDistanceMeters(
      payload.lat,
      payload.lng,
      Number(place.lat),
      Number(place.lng)
    );
    if (distanceMeters > MAX_VISIT_DISTANCE_METERS) {
      const msg = formatVisitErr('TOO_FAR', { distanceMeters });
      showToast(msg, 'error');
      return { ok: false, error: msg, code: 'TOO_FAR' };
    }

    const myStamps = passportStamps.filter((s) => s.ownerId === user.uid);
    if (hasStampedPlaceToday(myStamps, payload.targetId, Date.now())) {
      const msg = formatVisitErr('ALREADY_STAMPED_TODAY');
      showToast(msg, 'error');
      return { ok: false, error: msg, code: 'ALREADY_STAMPED_TODAY' };
    }

    const placeGov =
      payload.targetType === 'cafe'
        ? (place as Cafe).governorate
        : ((place as Roastery).city as IraqiGovernorate);

    try {
      const created = await createVisitStampInCloud({
        uid: user.uid,
        placeId: payload.targetId,
        targetType: payload.targetType,
        placeName: place.name,
        governorate: placeGov || 'بغداد',
        userLat: payload.lat,
        userLng: payload.lng,
        accuracyMeters: payload.accuracy,
        distanceMeters,
        qrToken: payload.qrToken,
      });

      const newStamp: PassportStamp = {
        id: created.id,
        ownerId: user.uid,
        targetType: payload.targetType,
        targetId: payload.targetId,
        targetName: place.name,
        governorate: placeGov || 'بغداد',
        stampedAt: created.stampedAt,
        verifiedMethod: created.qrVerified ? 'qr_gps' : 'gps',
        qrVerified: created.qrVerified,
        distanceMeters: Math.round(distanceMeters),
        accuracyMeters: payload.accuracy ? Math.round(payload.accuracy) : undefined,
        revoked: false,
        dayKey: created.dayKey,
      };

      const verId = buildVisitVerificationDocId(payload.targetType, payload.targetId, user.uid);
      setPassportStamps((prev) => [newStamp, ...prev.filter((s) => s.id !== newStamp.id)]);
      setVisitVerifications((prev) => {
        const existingVer = prev.find((v) => v.id === verId);
        const nextVer: VisitVerificationRecord = {
          id: verId,
          memberUid: user.uid,
          memberName: currentMember?.fullName || user.displayName || undefined,
          targetType: payload.targetType,
          targetId: payload.targetId,
          targetName: place.name,
          governorate: placeGov || 'بغداد',
          visitCount: (existingVer?.visitCount || 0) + 1,
          hasVerifiedVisit: true,
          hasQrVerifiedVisit: Boolean(existingVer?.hasQrVerifiedVisit || created.qrVerified),
          lastStampedAt: created.stampedAt,
          latestStampId: created.id,
        };
        return [nextVer, ...prev.filter((v) => v.id !== verId)];
      });

      showToast(
        created.qrVerified
          ? 'تم توثيق زيارتك كـ «زيارة مؤكدة»!'
          : 'تم ختم زيارتك وإضافتها إلى جواز القهوة العراقي!'
      );
      return {
        ok: true,
        qrVerified: created.qrVerified,
        stamp: newStamp,
      };
    } catch (err) {
      console.error('verifyVisitStamp failed:', err);
      const rawMsg = err instanceof Error ? err.message.toLowerCase() : '';
      const rawCode =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code || '').toLowerCase()
          : '';
      let errorCode:
        | 'ALREADY_STAMPED_TODAY'
        | 'INVALID_QR'
        | 'TOO_FAR'
        | 'PERMISSION_DENIED' = 'PERMISSION_DENIED';

      if (rawCode.includes('already-exists') || rawMsg.includes('already exists')) {
        errorCode = 'ALREADY_STAMPED_TODAY';
      } else if (rawCode.includes('permission-denied') || rawMsg.includes('permission')) {
        if (payload.qrToken && payload.qrToken.trim()) {
          errorCode = 'INVALID_QR';
        } else if (distanceMeters > MAX_VISIT_DISTANCE_METERS) {
          errorCode = 'TOO_FAR';
        } else {
          // Deterministic doc ID already exists or clock skew on Baghdad dayKey
          errorCode = 'ALREADY_STAMPED_TODAY';
        }
      }

      const msg = formatVisitErr(errorCode, { distanceMeters });
      showToast(msg, 'error');
      return { ok: false, error: msg, code: errorCode };
    }
  };

  const getOrCreatePlaceQrCode: AppContextValue['getOrCreatePlaceQrCode'] = async (
    entityType,
    entityId
  ) => {
    const user = requireSignedIn();
    if (!user) return null;
    try {
      return await getOrCreatePlaceQrCodeInCloud(entityType, entityId, user.uid);
    } catch (err) {
      console.error('getOrCreatePlaceQrCode failed:', err);
      showToast(formatWriteError(err), 'error');
      return null;
    }
  };

  const rotatePlaceQrCode: AppContextValue['rotatePlaceQrCode'] = async (entityType, entityId) => {
    const user = requireSignedIn();
    if (!user) return null;
    try {
      const updated = await rotatePlaceQrCodeInCloud(entityType, entityId, user.uid);
      showToast('تم تجديد رمز QR بنجاح — لم يعد الرمز القديم صالحاً');
      return updated;
    } catch (err) {
      console.error('rotatePlaceQrCode failed:', err);
      showToast(formatWriteError(err), 'error');
      return null;
    }
  };

  const adminFetchMemberPlaceStamps: AppContextValue['adminFetchMemberPlaceStamps'] = async (
    memberUid,
    targetType,
    targetId
  ) => {
    if (!requirePerm(targetType === 'cafe' ? 'manage_cafes' : 'manage_roasteries')) return [];
    try {
      return await fetchMemberPlaceStampsForAdminInCloud(memberUid, targetType, targetId);
    } catch (err) {
      console.error('adminFetchMemberPlaceStamps failed:', err);
      showToast(formatWriteError(err), 'error');
      return [];
    }
  };

  const adminRevokeVisitStamp: AppContextValue['adminRevokeVisitStamp'] = async ({
    memberUid,
    targetType,
    targetId,
    stampId,
  }) => {
    const user = requireSignedIn();
    if (!user) return false;
    if (!requirePerm(targetType === 'cafe' ? 'manage_cafes' : 'manage_roasteries')) return false;
    try {
      const res = await adminRevokeVisitStampInCloud({
        memberUid,
        targetType,
        targetId,
        stampId,
        adminUid: user.uid,
      });
      setVisitVerifications((prev) =>
        prev.map((v) =>
          v.id === res.verificationId
            ? {
                ...v,
                visitCount: res.visitCount,
                hasVerifiedVisit: res.hasVerifiedVisit,
                hasQrVerifiedVisit: res.hasQrVerifiedVisit,
              }
            : v
        )
      );
      if (memberUid === user.uid) {
        setPassportStamps((prev) =>
          prev.map((s) =>
            s.targetType === targetType &&
            s.targetId === targetId &&
            (!stampId || s.id === stampId)
              ? { ...s, revoked: true, revokedAt: new Date().toISOString(), revokedByUid: user.uid }
              : s
          )
        );
      }
      if (targetType === 'cafe') {
        const ratingId = getCafeRatingDocId(targetId, memberUid);
        setCafes((prev) =>
          prev.map((c) =>
            c.id === targetId
              ? {
                  ...c,
                  ratings: c.ratings.map((r) =>
                    r.id === ratingId || r.memberId === memberUid
                      ? {
                          ...r,
                          hasVisitStamp: res.hasVerifiedVisit,
                          verifiedVisit: res.hasQrVerifiedVisit,
                        }
                      : r
                  ),
                }
              : c
          )
        );
      }
      showToast('تم إلغاء الختم وتحديث حالة التحقق بنجاح');
      return true;
    } catch (err) {
      console.error('adminRevokeVisitStamp failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // ============================================================================
  // Suppliers, Consultations, Events, Contests
  // ============================================================================

  const applySupplier: AppContextValue['applySupplier'] = async (input) => {
    const user = requireSignedIn();
    if (!user) return false;
    const isAdminAdder = hasAdminPerm('manage_suppliers');
    const item: Supplier = {
      ...input,
      ownerMemberId: isAdminAdder ? null : user.uid,
      addedByAdminUid: isAdminAdder ? user.uid : undefined,
      ownership: isAdminAdder ? 'unclaimed' : 'claimed',
      managers: [],
      id: uid('sup'),
      status: isAdminAdder ? 'approved' : 'pending',
      subscriptionStatus: isAdminAdder ? 'unclaimed' : undefined,
      posts: [],
      createdAt: todayIso(),
    };
    try {
      await createSupplierInCloud(user.uid, item, isAdminAdder);
      setSuppliers((prev) => [item, ...prev]);
      if (isAdminAdder) {
        void appendPlaceAuditLogInCloud({
          id: uid('audit'),
          entityType: 'supplier',
          entityId: item.id,
          entityName: item.name,
          actorUid: user.uid,
          actorName: currentMember?.fullName || user.displayName || 'الإدارة',
          action: 'create',
          summary: 'إضافة مجهّز جديد من الإدارة (بلا مالك — تبدأ الـ 3 أشهر المجانية عند الاستلام)',
          changedFields: ['name', 'category', 'governorate', 'status'],
        });
      }
      showToast(
        isAdminAdder
          ? 'تمت إضافة المجهّز بنجاح (تبدأ الفترة المجانية عند استلام المالك للصفحة)'
          : 'تم إرسال طلب تسجيل المجهّز! سنتواصل وياك وتُفعّل لك 3 أشهر مجانية فور القبول'
      );
      return true;
    } catch (err) {
      console.error('applySupplier failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const proposeSupplierLocation = async (supplierId: string, lat: number, lng: number): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const cleanLat = Number(lat);
    const cleanLng = Number(lng);
    if (!isValidIraqCoords(cleanLat, cleanLng)) {
      showToast('الإحداثيات يجب أن تكون داخل حدود العراق.', 'error');
      return false;
    }
    const target = suppliers.find((s) => s.id === supplierId);
    if (!target) return false;
    if (!canManagePlace(target, user.uid, hasAdminPerm('manage_suppliers'))) {
      showToast('يمكن لصاحب الحساب أو مديره أو الإدارة فقط تعديل الموقع.', 'error');
      return false;
    }
    try {
      const proposedAt = todayIso();
      await proposeSupplierLocationInCloud(supplierId, cleanLat, cleanLng, proposedAt);
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === supplierId
            ? { ...s, proposedLat: cleanLat, proposedLng: cleanLng, proposedLocationAt: proposedAt }
            : s
        )
      );
      showToast('تم إرسال اقتراح تعديل موقع المجهّز للمراجعة من الإدارة');
      return true;
    } catch (err) {
      console.error('proposeSupplierLocation failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const addSupplierPost: AppContextValue['addSupplierPost'] = async (supplierId, post) => {
    const user = requireSignedIn();
    if (!user) return false;
    const parentSupplier = suppliers.find((s) => s.id === supplierId);
    if (
      parentSupplier &&
      !hasAdminPerm('manage_suppliers') &&
      !getSupplierSubscriptionInfo(parentSupplier).canAddContent
    ) {
      showToast(
        'انتهت فترة اشتراك المجهّز — تبقى صفحتك ومنشوراتك الحالية ظاهرة، وتوقفت إضافة منتجات وعروض جديدة فقط حتى تجديد الاشتراك.',
        'error'
      );
      return false;
    }
    const newPost: SupplierPost = { ...post, id: uid('sp'), createdAt: todayIso() };
    try {
      await createSupplierPostInCloud(user.uid, supplierId, newPost);
      setSuppliers((prev) =>
        prev.map((s) => (s.id === supplierId ? { ...s, posts: [newPost, ...(s.posts || [])] } : s))
      );
      showToast(`تم نشر «${post.type}» في صفحتك للأعضاء`);
      return true;
    } catch (err) {
      console.error('addSupplierPost failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const deleteSupplierPost: AppContextValue['deleteSupplierPost'] = async (supplierId, postId) => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await deleteSupplierPostInCloud(postId);
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === supplierId ? { ...s, posts: (s.posts || []).filter((p) => p.id !== postId) } : s
        )
      );
      showToast('تم حذف المنشور من صفحة المجهّز');
      return true;
    } catch (err) {
      console.error('deleteSupplierPost failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const submitConsultation: AppContextValue['submitConsultation'] = async (input) => {
    const user = requireSignedIn();
    if (!user) return false;
    const item: ConsultationRequest = {
      ...input,
      memberId: user.uid,
      id: uid('con'),
      status: 'pending',
      createdAt: todayIso(),
    };
    try {
      await createConsultationInCloud(user.uid, item);
      setConsultations((prev) => [item, ...prev]);
      showToast('تم إرسال طلب استشارة فتح كافيه، سنتواصل وياك قريباً');
      return true;
    } catch (err) {
      console.error('submitConsultation failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const savedCafeIdsSet = useMemo(
    () => new Set(savedCafes.map((entry) => entry.cafeId)),
    [savedCafes]
  );

  const isCafeSaved = useCallback(
    (cafeId: string) => savedCafeIdsSet.has(cafeId),
    [savedCafeIdsSet]
  );

  const isCafeFavoriteSaving = useCallback(
    (cafeId: string) => savingFavoriteIds.includes(cafeId),
    [savingFavoriteIds]
  );

  const toggleFavoriteCafe = useCallback(
    async (cafeId: string): Promise<boolean> => {
      const uid = firebaseUser?.uid || null;
      return executeFavoriteCafeToggle({
        cafeId,
        user: firebaseUser
          ? {
              uid: firebaseUser.uid,
              emailVerified: firebaseUser.emailVerified,
              phoneNumber: firebaseUser.phoneNumber,
            }
          : null,
        currentEntries: savedCafesRef.current,
        ensureLoaded:
          uid && (savedCafesLoadedUidRef.current !== uid || savedCafesError !== null)
            ? () => loadSavedCafesForUid(uid, savedCafesError !== null)
            : undefined,
        getActiveUid: () => activeSavedCafesUidRef.current,
        inFlightIds: savingFavoriteIdsRef.current,
        nowIso: nowTimestampIso,
        applyEntries: setSavedCafes,
        onInFlightChange: setSavingFavoriteIds,
        saveToCloud: saveCafeFavoriteInCloud,
        removeFromCloud: removeCafeFavoriteInCloud,
        onRequireSignIn: () => setAuthModalOpen(true),
        onErrorMessage: (msg) => showToast(msg, 'error'),
        formatFallbackError: (err) => {
          console.error('toggleFavoriteCafe failed:', err);
          return formatWriteError(err);
        },
      });
    },
    [firebaseUser, savedCafesError, loadSavedCafesForUid]
  );

  const toggleEventRsvp = async (eventId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const target = events.find((ev) => ev.id === eventId);
    if (!target) return false;
    const attending = target.attendeeIds.includes(user.uid);
    if (!attending && isEventFull(target)) {
      showToast('اكتمل العدد', 'error');
      return false;
    }
    return executeEventRsvpToggle({
      eventId,
      uid: user.uid,
      target,
      attending,
      applyState: setEvents,
      commitToCloud: setEventRsvpInCloud,
      onSuccessMessage: (msg) => showToast(msg),
      onErrorMessage: (msg) => showToast(msg, 'error'),
      refreshData,
      formatFallbackError: (err) => {
        console.error('toggleEventRsvp failed:', err);
        return formatWriteError(err);
      },
    });
  };

  const submitContestEntry = async (
    contestId: string,
    title: string,
    note: string,
    photo?: string
  ): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const targetContest = contests.find((c) => c.id === contestId);
    if (!targetContest || targetContest.status === 'draft' || isContestClosed(targetContest)) {
      showToast('أُغلقت هذه المسابقة بانتهاء موعدها المحدد', 'error');
      return false;
    }
    if (isContestNotStarted(targetContest)) {
      showToast('لم تبدأ هذه المسابقة بعد', 'error');
      return false;
    }
    const entryId = uid('ce');
    try {
      await createContestEntryInCloud(contestId, entryId, user.uid, title, note, photo);
      setContests((prev) =>
        prev.map((ct) =>
          ct.id === contestId
            ? {
                ...ct,
                entries: [
                  {
                    id: entryId,
                    memberId: user.uid,
                    title: title.trim(),
                    note: note.trim(),
                    photo,
                    voterIds: [],
                    votesCount: 0,
                  },
                  ...ct.entries,
                ],
              }
            : ct
        )
      );
      showToast('تم تسجيل مشاركتك في المسابقة بنجاح');
      return true;
    } catch (err) {
      console.error('submitContestEntry failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const toggleContestVote = async (contestId: string, entryId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const targetContest = contests.find((c) => c.id === contestId);
    if (!targetContest || isContestClosed(targetContest)) {
      showToast('المسابقة مغلقة', 'error');
      return false;
    }
    const targetEntry = targetContest.entries.find((e) => e.id === entryId);
    if (!targetEntry) return false;
    const voted = targetEntry.voterIds.includes(user.uid);
    return executeContestVoteToggle({
      contestId,
      entryId,
      uid: user.uid,
      targetEntry,
      voted,
      applyState: setContests,
      commitToCloud: setContestVoteInCloud,
      onErrorMessage: (msg) => showToast(msg, 'error'),
      refreshData,
      formatFallbackError: (err) => {
        console.error('toggleContestVote failed:', err);
        return formatWriteError(err);
      },
    });
  };

  // ============================================================================
  // Premium, Notifications, Safety
  // ============================================================================

  const submitPremiumRequest: AppContextValue['submitPremiumRequest'] = async (input) => {
    const user = requireSignedIn();
    if (!user) return false;
    const item: PremiumPaymentRequest = {
      ...input,
      memberId: user.uid,
      id: uid('pr'),
      status: 'pending',
      createdAt: todayIso(),
    };
    try {
      await createPremiumRequestInCloud(user.uid, item);
      setPremiumRequests((prev) => [item, ...prev]);
      showToast('تم إرسال طلب تفعيل العضوية المميزة للإدارة');
      return true;
    } catch (err) {
      console.error('submitPremiumRequest failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const markAllNotificationsRead = async (): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const unreadIds = notifications
      .filter((n) => n.recipientId === user.uid && !n.read)
      .map((n) => n.id);
    if (unreadIds.length === 0) return true;
    try {
      await markNotificationsReadInCloud(unreadIds);
      setNotifications((prev) =>
        prev.map((n) => (n.recipientId === user.uid ? { ...n, read: true } : n))
      );
      return true;
    } catch (err) {
      console.error('markAllNotificationsRead failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const submitReport = async (reason: string): Promise<boolean> => {
    if (!reportDraft) return false;
    const user = requireSignedIn();
    if (!user) return false;
    const item: ReportItem = {
      id: uid('rep'),
      reporterId: user.uid,
      targetType: reportDraft.targetType,
      targetId: reportDraft.targetId,
      targetLabel: reportDraft.targetLabel,
      reason: reason.trim(),
      status: 'pending',
      createdAt: todayIso(),
    };
    try {
      await createReportInCloud(user.uid, item);
      setReports((prev) => [item, ...prev]);
      setReportDraft(null);
      showToast('تم استلام البلاغ وسيتم مراجعته من قبل الإدارة');
      return true;
    } catch (err) {
      console.error('submitReport failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const blockUser = async (memberId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    if (blockedUserIds.includes(memberId)) return true;
    const next = [...blockedUserIds, memberId];
    try {
      await updateBlockedUsersInCloud(user.uid, next);
      setBlockedUserIds(next);
      showToast('تم حظر المستخدم وإخفاء جميع محتوياته');
      return true;
    } catch (err) {
      console.error('blockUser failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const unblockUser = async (memberId: string): Promise<boolean> => {
    const user = requireSignedIn();
    if (!user) return false;
    const next = blockedUserIds.filter((id) => id !== memberId);
    try {
      await updateBlockedUsersInCloud(user.uid, next);
      setBlockedUserIds(next);
      showToast('تم إلغاء حظر المستخدم');
      return true;
    } catch (err) {
      console.error('unblockUser failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // ============================================================================
  // Admin Actions (Granular RBAC enforced in client + firestore.rules)
  // ============================================================================

  const requirePerm = (perm: AdminPermission): boolean => {
    if (!hasAdminPerm(perm)) {
      showToast('لا تملك الصلاحية المطلوبة لهذا القسم', 'error');
      return false;
    }
    return true;
  };

  const requireSuperAdmin = (): boolean => {
    if (!adminProfile.isSuperAdmin) {
      showToast('هذا الإجراء متاح للمالك (الإدارة العليا) فقط', 'error');
      return false;
    }
    return true;
  };

  const adminSetMarketStatus = async (id: string, status: UsedListing['status']): Promise<boolean> => {
    if (!requirePerm('manage_market')) return false;
    const listing = marketListings.find((u) => u.id === id);
    try {
      await updateMarketListingInCloud(id, { status });
      setMarketListings((prev) => prev.map((u) => (u.id === id ? { ...u, status } : u)));
      if (listing && status === 'approved') {
        await pushNotification({
          recipientId: listing.sellerId,
          type: 'approval',
          title: 'تمت الموافقة على إعلانك في المستعمل',
          body: `أصبح إعلان "${listing.title}" ظاهراً الآن لجميع الأعضاء.`,
          targetScreen: { name: 'market' },
        });
      }
      showToast(status === 'approved' ? 'تمت الموافقة على الإعلان' : 'تم تحديث حالة الإعلان');
      return true;
    } catch (err) {
      console.error('adminSetMarketStatus failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateMarketListing = async (id: string, patch: Partial<UsedListing>): Promise<boolean> => {
    if (!requirePerm('manage_market')) return false;
    try {
      await updateMarketListingInCloud(id, patch);
      setMarketListings((prev) =>
        prev.map((u) => (u.id === id ? { ...u, ...patch, updatedAt: todayIso() } : u))
      );
      showToast('تم حفظ تعديلات الإعلان بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateMarketListing failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteMarketListing = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_market')) return false;
    try {
      await deleteMarketListingInCloud(id);
      setMarketListings((prev) => prev.filter((u) => u.id !== id));
      showToast('تم حذف الإعلان نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteMarketListing failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminSetRoasteryStatus = async (id: string, status: Roastery['status']): Promise<boolean> => {
    if (!requirePerm('manage_roasteries')) return false;
    const target = roasteries.find((r) => r.id === id);
    const isExempt = Boolean(target && isSubscriptionExemptPlace('roastery', target));
    const isClaimedOwner = Boolean(target?.ownerUid && target.ownership !== 'unclaimed');
    const trialEnd = calculateSupplierTrialEndDate(todayIso());
    const patch: Partial<Roastery> =
      status === 'approved'
        ? isExempt
          ? { status, subscriptionStatus: 'exempt' }
          : isClaimedOwner
          ? target?.subscriptionStatus === 'active'
            ? { status }
            : {
                status,
                subscriptionStatus: 'trial',
                trialEndsAt: target?.trialEndsAt || trialEnd,
                claimedAt: target?.claimedAt || todayIso(),
              }
          : {
              status,
              subscriptionStatus: target?.subscriptionStatus === 'active' ? 'active' : 'unclaimed',
            }
        : { status };
    try {
      await updateRoasteryInCloud(id, patch);
      setRoasteries((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)));
      if (isClaimedOwner && !isExempt && target?.ownerUid && status === 'approved' && patch.trialEndsAt) {
        await pushNotification({
          recipientId: target.ownerUid,
          type: 'approval',
          title: 'تمت الموافقة على محمصتك (3 أشهر مجاناً)!',
          body: `تم تفعيل صفحة «${target.name}» لفترة مجانية 3 أشهر حتى ${patch.trialEndsAt}.`,
          targetScreen: { name: 'roasteries', roasteryId: target.id },
        });
      }
      showToast(
        status === 'approved'
          ? isExempt
            ? 'تمت الموافقة على المحمصة (معفاة من الاشتراك — الراعي الرسمي)'
            : isClaimedOwner && patch.trialEndsAt
            ? `تمت الموافقة وتفعيل 3 أشهر مجانية حتى ${patch.trialEndsAt}`
            : 'تمت الموافقة على المحمصة (تبدأ الـ 3 أشهر المجانية عند استلام المالك للصفحة)'
          : 'تم تحديث حالة المحمصة'
      );
      return true;
    } catch (err) {
      console.error('adminSetRoasteryStatus failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteRoastery = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_roasteries')) return false;
    try {
      await deleteRoasteryInCloud(id);
      setRoasteries((prev) => prev.filter((r) => r.id !== id));
      showToast('تم حذف المحمصة نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteRoastery failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteCrop = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_roasteries')) return false;
    const existing = crops.find((c) => c.id === id);
    try {
      await deleteCropInCloud(id, existing?.status === 'draft');
      setCrops((prev) => prev.filter((c) => c.id !== id));
      showToast('تم حذف المحصول نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteCrop failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminSetCafeStatus = async (id: string, status: NonNullable<Cafe['status']>): Promise<boolean> => {
    if (!requirePerm('manage_cafes')) return false;
    const target = cafes.find((c) => c.id === id);
    try {
      await adminSetCafeStatusInCloud(id, status);
      setCafes((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
      if (target?.ownerMemberId && status === 'approved') {
        await pushNotification({
          recipientId: target.ownerMemberId,
          type: 'approval',
          title: 'تمت الموافقة وتفعيل صفحة كافيهك!',
          body: `أصبح «${target.name}» ظاهراً الآن على الخريطة ويمكنك نشر العروض للأعضاء.`,
          targetScreen: { name: 'cafes', cafeId: target.id },
        });
      }
      showToast(status === 'approved' ? 'تم التحقق وتفعيل الكافيه' : 'تم تحديث حالة الكافيه');
      return true;
    } catch (err) {
      console.error('adminSetCafeStatus failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateCafe = async (id: string, patch: Partial<Cafe>): Promise<boolean> => {
    if (!requirePerm('manage_cafes')) return false;
    const safePatch: Partial<Cafe> = { ...patch };
    if ('plan' in safePatch && !adminProfile.isSuperAdmin) {
      delete safePatch.plan;
      if (Object.keys(safePatch).length === 0) {
        showToast('فقط السوبر أدمن يمكنه تعديل باقة الكافيه', 'error');
        return false;
      }
    }
    try {
      await adminUpdateCafeInCloud(id, safePatch);
      setCafes((prev) => prev.map((c) => (c.id === id ? { ...c, ...safePatch } : c)));
      showToast('تم تحديث بيانات الكافيه بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateCafe failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const updateCafeFeatures: AppContextValue['updateCafeFeatures'] = async (cafeId, payload) => {
    const user = requireSignedIn();
    if (!user) return false;
    try {
      await updateCafeFeaturesInCloud(cafeId, payload);
      const nextFeatures = payload.features.length > 0 ? [...payload.features] : undefined;
      const nextSmoking = payload.smoking || undefined;
      const nextHours =
        payload.hours && payload.hours.some((d) => d !== '') ? payload.hours : undefined;
      setCafes((prev) =>
        prev.map((c) =>
          c.id === cafeId
            ? {
                ...c,
                features: nextFeatures,
                smoking: nextSmoking,
                hours: nextHours,
              }
            : c
        )
      );
      showToast(TRANSLATIONS[lang].cafeFeatures.savedToast);
      return true;
    } catch (err) {
      console.error('updateCafeFeatures failed:', err);
      showToast(TRANSLATIONS[lang].cafeFeatures.saveError, 'error');
      return false;
    }
  };

  const adminResolveCafeLocationProposal = async (id: string, approve: boolean): Promise<boolean> => {
    if (!requirePerm('manage_cafes')) return false;
    const target = cafes.find((c) => c.id === id);
    if (!target || !isValidIraqCoords(target.proposedLat, target.proposedLng)) return false;
    const nextLat = target.proposedLat as number;
    const nextLng = target.proposedLng as number;
    try {
      await resolveCafeLocationProposalInCloud(id, approve, nextLat, nextLng);
      setCafes((prev) =>
        prev.map((c) =>
          c.id === id
            ? {
                ...c,
                ...(approve ? { lat: nextLat, lng: nextLng } : {}),
                proposedLat: undefined,
                proposedLng: undefined,
                proposedLocationAt: undefined,
              }
            : c
        )
      );
      if (target.ownerMemberId && approve) {
        await pushNotification({
          recipientId: target.ownerMemberId,
          type: 'approval',
          title: 'تم اعتماد الموقع الجديد لكافيهك',
          body: `تم تحديث موقع «${target.name}» على الخريطة بنجاح.`,
          targetScreen: { name: 'cafes', cafeId: target.id },
        });
      }
      showToast(approve ? 'تم اعتماد وتحديث موقع الكافيه على الخريطة' : 'تم رفض اقتراح تعديل الموقع');
      return true;
    } catch (err) {
      console.error('adminResolveCafeLocationProposal failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteCafe = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_cafes')) return false;
    try {
      await adminDeleteCafeInCloud(id);
      setCafes((prev) => prev.filter((c) => c.id !== id));
      showToast('تم حذف الكافيه نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteCafe failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminSetSupplierStatus = async (id: string, status: Supplier['status']): Promise<boolean> => {
    if (!requirePerm('manage_suppliers')) return false;
    const target = suppliers.find((s) => s.id === id);
    const isExempt = Boolean(target && isSubscriptionExemptPlace('supplier', target));
    const isClaimedOwner = Boolean(target?.ownerMemberId && target.ownership !== 'unclaimed');
    const trialEnd = calculateSupplierTrialEndDate(todayIso());
    const patch: Partial<Supplier> =
      status === 'approved'
        ? isExempt
          ? { status, subscriptionStatus: 'exempt' }
          : isClaimedOwner
          ? target?.subscriptionStatus === 'active'
            ? { status }
            : {
                status,
                subscriptionStatus: 'trial',
                trialEndsAt: target?.trialEndsAt || trialEnd,
                claimedAt: target?.claimedAt || todayIso(),
              }
          : {
              status,
              subscriptionStatus: target?.subscriptionStatus === 'active' ? 'active' : 'unclaimed',
            }
        : { status };
    try {
      await adminUpdateSupplierInCloud(id, patch);
      setSuppliers((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
      if (isClaimedOwner && !isExempt && target?.ownerMemberId && status === 'approved' && patch.trialEndsAt) {
        await pushNotification({
          recipientId: target.ownerMemberId,
          type: 'approval',
          title: 'تم تفعيل حسابك كمجهّز (3 أشهر مجاناً)!',
          body: `تمت إضافة «${target.name}» لفترة مجانية 3 أشهر حتى ${patch.trialEndsAt}.`,
          targetScreen: { name: 'suppliers', supplierId: target.id },
        });
      }
      showToast(
        status === 'approved'
          ? isExempt
            ? 'تم اعتماد المجهّز (معفى من الاشتراك — الراعي الرسمي)'
            : isClaimedOwner && patch.trialEndsAt
            ? `تم اعتماد المجهّز حتى ${patch.trialEndsAt}`
            : 'تم نشر المجهّز (تبدأ الـ 3 أشهر المجانية عند استلام المالك للصفحة)'
          : 'تم تحديث حالة المجهّز'
      );
      return true;
    } catch (err) {
      console.error('adminSetSupplierStatus failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateSupplier = async (id: string, patch: Partial<Supplier>): Promise<boolean> => {
    if (!requirePerm('manage_suppliers')) return false;
    try {
      await adminUpdateSupplierInCloud(id, patch);
      setSuppliers((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
      showToast('تم تحديث بيانات المجهّز بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateSupplier failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminResolveSupplierLocationProposal = async (id: string, approve: boolean): Promise<boolean> => {
    if (!requirePerm('manage_suppliers')) return false;
    const target = suppliers.find((s) => s.id === id);
    if (!target || !isValidIraqCoords(target.proposedLat, target.proposedLng)) return false;
    const nextLat = target.proposedLat as number;
    const nextLng = target.proposedLng as number;
    try {
      await resolveSupplierLocationProposalInCloud(id, approve, nextLat, nextLng);
      setSuppliers((prev) =>
        prev.map((s) =>
          s.id === id
            ? {
                ...s,
                ...(approve ? { lat: nextLat, lng: nextLng } : {}),
                proposedLat: undefined,
                proposedLng: undefined,
                proposedLocationAt: undefined,
              }
            : s
        )
      );
      if (target.ownerMemberId && approve) {
        await pushNotification({
          recipientId: target.ownerMemberId,
          type: 'approval',
          title: 'تم اعتماد الموقع الجديد لصفحتك كمجهّز',
          body: `تم تحديث موقع «${target.name}» على الخريطة بنجاح.`,
          targetScreen: { name: 'suppliers' },
        });
      }
      showToast(approve ? 'تم اعتماد وتحديث موقع المجهّز على الخريطة' : 'تم رفض اقتراح تعديل الموقع');
      return true;
    } catch (err) {
      console.error('adminResolveSupplierLocationProposal failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteSupplier = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_suppliers')) return false;
    try {
      await adminDeleteSupplierInCloud(id);
      setSuppliers((prev) => prev.filter((s) => s.id !== id));
      showToast('تم حذف المجهّز نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteSupplier failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdatePlaceSubscription: AppContextValue['adminUpdatePlaceSubscription'] = async (
    entityType,
    id,
    patch
  ) => {
    const neededPerm = entityType === 'supplier' ? 'manage_suppliers' : 'manage_roasteries';
    if (!requirePerm(neededPerm)) return false;
    const currentPlace =
      entityType === 'supplier'
        ? suppliers.find((s) => s.id === id)
        : roasteries.find((r) => r.id === id);
    // Rule 10و: Only Super Admin can grant or revoke subscription exemption
    const touchesExempt =
      (patch.subscriptionStatus === 'exempt' || currentPlace?.subscriptionStatus === 'exempt') &&
      patch.subscriptionStatus !== currentPlace?.subscriptionStatus;
    if (touchesExempt && !adminProfile.isSuperAdmin) {
      showToast('منح أو إلغاء الإعفاء من الاشتراك مقتصر على الإدارة العليا فقط', 'error');
      return false;
    }
    try {
      if (entityType === 'supplier') {
        await adminUpdateSupplierInCloud(id, patch);
        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === id
              ? {
                  ...s,
                  subscriptionStatus: patch.subscriptionStatus,
                  storedSubscriptionStatus: patch.subscriptionStatus,
                  monthlyPlanIQD: patch.monthlyPlanIQD,
                  subscriptionLabel: patch.subscriptionLabel || s.subscriptionLabel || 'شهرياً',
                  subscriptionEndsAt: patch.subscriptionEndsAt || s.subscriptionEndsAt,
                  trialEndsAt: patch.trialEndsAt || s.trialEndsAt,
                }
              : s
          )
        );
      } else {
        await updateRoasteryInCloud(id, patch);
        setRoasteries((prev) =>
          prev.map((r) =>
            r.id === id
              ? {
                  ...r,
                  subscriptionStatus: patch.subscriptionStatus,
                  storedSubscriptionStatus: patch.subscriptionStatus,
                  monthlyPlanIQD: patch.monthlyPlanIQD,
                  subscriptionLabel: patch.subscriptionLabel || r.subscriptionLabel || 'شهرياً',
                  subscriptionEndsAt: patch.subscriptionEndsAt || r.subscriptionEndsAt,
                  trialEndsAt: patch.trialEndsAt || r.trialEndsAt,
                }
              : r
          )
        );
      }
      showToast(
        entityType === 'supplier'
          ? 'تم تحديث تفاصيل اشتراك المجهّز بنجاح'
          : 'تم تحديث تفاصيل اشتراك المحمصة بنجاح'
      );
      return true;
    } catch (err) {
      console.error('adminUpdatePlaceSubscription failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateSupplierSubscription: AppContextValue['adminUpdateSupplierSubscription'] = async (
    id,
    patch
  ) => adminUpdatePlaceSubscription('supplier', id, patch);

  const adminSetConsultationStatus = async (
    id: string,
    status: ConsultationRequest['status']
  ): Promise<boolean> => {
    if (!requirePerm('manage_consultations_reports')) return false;
    try {
      await adminSetConsultationStatusInCloud(id, status);
      setConsultations((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
      showToast('تم تحديث حالة الاستشارة');
      return true;
    } catch (err) {
      console.error('adminSetConsultationStatus failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminApprovePremiumRequest = async (reqId: string, approved: boolean): Promise<boolean> => {
    if (!requirePerm('manage_consultations_reports')) return false;
    const req = premiumRequests.find((r) => r.id === reqId);
    const nextStatus: PremiumPaymentRequest['status'] = approved ? 'approved' : 'rejected';
    try {
      await adminSetPremiumRequestStatusInCloud(reqId, nextStatus);
      setPremiumRequests((prev) => prev.map((r) => (r.id === reqId ? { ...r, status: nextStatus } : r)));

      if (req && approved) {
        const nextYear = new Date();
        nextYear.setFullYear(nextYear.getFullYear() + 1);
        const expiryIso = getBaghdadDateIso(nextYear);
        await adminUpdateMemberInCloud(req.memberId, { premiumUntil: expiryIso });
        setMembers((prev) =>
          prev.map((m) => (m.id === req.memberId ? { ...m, premiumUntil: expiryIso } : m))
        );
        await pushNotification({
          recipientId: req.memberId,
          type: 'approval',
          title: 'تم تفعيل عضويتك المميزة!',
          body: `تهانينا! عضويتك المميزة فعّالة الآن حتى تاريخ ${expiryIso}.`,
          targetScreen: { name: 'profile' },
        });
      }
      showToast(approved ? 'تم تفعيل العضوية المميزة لمدة سنة' : 'تم رفض طلب الدفع');
      return true;
    } catch (err) {
      console.error('adminApprovePremiumRequest failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminResolveReport = async (reportId: string, status: ReportItem['status']): Promise<boolean> => {
    if (!requirePerm('manage_consultations_reports')) return false;
    try {
      await adminSetReportStatusInCloud(reportId, status);
      setReports((prev) => prev.map((r) => (r.id === reportId ? { ...r, status } : r)));
      showToast('تمت معالجة البلاغ');
      return true;
    } catch (err) {
      console.error('adminResolveReport failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminToggleVerified = async (memberId: string): Promise<boolean> => {
    if (!requirePerm('manage_members')) return false;
    const target = members.find((m) => m.id === memberId);
    if (!target) return false;
    const nextVerified = !target.verified;
    try {
      await adminUpdateMemberInCloud(memberId, { verified: nextVerified });
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, verified: nextVerified } : m)));
      showToast('تم تحديث شارة التوثيق');
      return true;
    } catch (err) {
      console.error('adminToggleVerified failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminSetPremiumExpiry = async (memberId: string, expiryIso: string): Promise<boolean> => {
    if (!requirePerm('manage_members')) return false;
    try {
      await adminUpdateMemberInCloud(memberId, { premiumUntil: expiryIso || '' });
      setMembers((prev) =>
        prev.map((m) => (m.id === memberId ? { ...m, premiumUntil: expiryIso || undefined } : m))
      );
      showToast('تم تحديث تاريخ العضوية المميزة');
      return true;
    } catch (err) {
      console.error('adminSetPremiumExpiry failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateMemberPoints = async (memberId: string, points: number): Promise<boolean> => {
    if (!requirePerm('manage_members')) return false;
    const safePts = Math.max(0, Math.min(1000000, Math.round(points)));
    try {
      await adminUpdateMemberInCloud(memberId, { points: safePts });
      setMembers((prev) => prev.map((m) => (m.id === memberId ? { ...m, points: safePts } : m)));
      showToast('تم تحديث نقاط العضو بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateMemberPoints failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteMember = async (memberId: string): Promise<boolean> => {
    if (!requireSuperAdmin()) return false;
    if (firebaseUser && memberId === firebaseUser.uid) {
      showToast('لا يمكنك حذف حسابك الشخصي من هنا', 'error');
      return false;
    }
    try {
      await adminDeleteMemberInCloud(memberId);
      setMembers((prev) => prev.filter((m) => m.id !== memberId));
      showToast('تم حذف العضو نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteMember failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminSetBaristaOfTheWeek = async (memberId: string, note: string): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    const nextCfg: AppConfig = { ...config, baristaOfTheWeekId: memberId, baristaOfTheWeekNote: note };
    try {
      if (adminProfile.isSuperAdmin) {
        await saveAppConfigInCloud(nextCfg);
      } else {
        await updateBaristaOfTheWeekInCloud(memberId, note);
      }
      setConfig(nextCfg);
      showToast('تم تحديث باريستا الأسبوع بنجاح');
      return true;
    } catch (err) {
      console.error('adminSetBaristaOfTheWeek failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdatePaymentConfig = async (
    paymentEnabled: boolean,
    paymentAccountLabel: string
  ): Promise<boolean> => {
    if (!requireSuperAdmin()) return false;
    const nextCfg: AppConfig = {
      ...config,
      paymentEnabled,
      paymentAccountLabel: paymentAccountLabel.trim(),
    };
    try {
      await saveAppConfigInCloud(nextCfg);
      setConfig(nextCfg);
      showToast('تم تحديث إعدادات الدفع بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdatePaymentConfig failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminCreateEvent: AppContextValue['adminCreateEvent'] = async (event) => {
    if (!requirePerm('manage_content')) return false;
    const item: EventItem = { ...event, id: uid('ev'), attendeeIds: [] };
    try {
      await createEventInCloud(item);
      setEvents((prev) => [item, ...prev]);
      showToast('تمت إضافة الفعالية الجديدة');
      return true;
    } catch (err) {
      console.error('adminCreateEvent failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateEvent = async (id: string, patch: Partial<EventItem>): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await updateEventInCloud(id, patch);
      setEvents((prev) => prev.map((ev) => (ev.id === id ? { ...ev, ...patch } : ev)));
      showToast('تم تحديث الفعالية بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateEvent failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteEvent = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await deleteEventInCloud(id);
      setEvents((prev) => prev.filter((ev) => ev.id !== id));
      showToast('تم حذف الفعالية نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteEvent failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminCreateContest: AppContextValue['adminCreateContest'] = async (contest) => {
    if (!requirePerm('manage_content')) return false;
    const item: Contest = { ...contest, id: uid('ct'), entries: [] };
    try {
      await createContestInCloud(item);
      setContests((prev) => [item, ...prev]);
      showToast('تم إطلاق المسابقة الجديدة');
      return true;
    } catch (err) {
      console.error('adminCreateContest failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateContest = async (id: string, patch: Partial<Contest>): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await updateContestInCloud(id, patch);
      setContests((prev) => prev.map((ct) => (ct.id === id ? { ...ct, ...patch } : ct)));
      showToast('تم تحديث المسابقة بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateContest failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteContest = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await deleteContestInCloud(id);
      setContests((prev) => prev.filter((ct) => ct.id !== id));
      showToast('تم حذف المسابقة نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteContest failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminCreateLesson: AppContextValue['adminCreateLesson'] = async (lesson) => {
    if (!requirePerm('manage_content')) return false;
    const item: Lesson = { ...lesson, id: uid('les') };
    try {
      await createLessonInCloud(item);
      setLessons((prev) => [item, ...prev]);
      showToast('تمت إضافة الدرس الجديد');
      return true;
    } catch (err) {
      console.error('adminCreateLesson failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateLesson = async (id: string, patch: Partial<Lesson>): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await updateLessonInCloud(id, patch);
      setLessons((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
      showToast('تم تحديث الدرس بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateLesson failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteLesson = async (id: string): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await deleteLessonInCloud(id);
      setLessons((prev) => prev.filter((l) => l.id !== id));
      showToast('تم حذف الدرس نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteLesson failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdatePost = async (postId: string, content: string): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await updatePostInCloud(postId, content);
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, content: content.trim() } : p)));
      showToast('تم تعديل المنشور بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdatePost failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpdateJob = async (jobId: string, patch: Partial<JobPosting>): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await updateJobInCloud(jobId, patch);
      setJobs((prev) => prev.map((j) => (j.id === jobId ? { ...j, ...patch } : j)));
      showToast('تم تعديل إعلان الوظيفة بنجاح');
      return true;
    } catch (err) {
      console.error('adminUpdateJob failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminDeleteJob = async (jobId: string): Promise<boolean> => {
    if (!requirePerm('manage_content')) return false;
    try {
      await deleteJobInCloud(jobId);
      setJobs((prev) => prev.filter((j) => j.id !== jobId));
      showToast('تم حذف إعلان الوظيفة نهائياً');
      return true;
    } catch (err) {
      console.error('adminDeleteJob failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminUpsertStaff: AppContextValue['adminUpsertStaff'] = async (input) => {
    if (!requireSuperAdmin() || !firebaseUser) return false;
    const targetUid = input.uid.trim();
    if (!/^[a-zA-Z0-9_-]{3,128}$/.test(targetUid)) {
      showToast('معرّف المستخدم (UID) غير صالح', 'error');
      return false;
    }
    if (input.role === 'moderator' && input.permissions.length === 0) {
      showToast('اختر صلاحية واحدة على الأقل للمشرف', 'error');
      return false;
    }
    const cleanPerms =
      input.role === 'super_admin'
        ? [...ALL_ADMIN_PERMISSIONS]
        : input.permissions.filter((p) => ALL_ADMIN_PERMISSIONS.includes(p));
    try {
      await upsertAdminStaffInCloud({
        uid: targetUid,
        email: input.email.trim(),
        displayName: input.displayName.trim(),
        role: input.role,
        permissions: cleanPerms,
        grantedByUid: firebaseUser.uid,
      });
      const updatedRecord: AdminStaffRecord = {
        uid: targetUid,
        email: input.email.trim(),
        displayName: input.displayName.trim(),
        role: input.role,
        permissions: cleanPerms,
        grantedAt: adminStaff.find((s) => s.uid === targetUid)?.grantedAt || todayIso(),
        grantedByUid: firebaseUser.uid,
      };
      setAdminStaff((prev) => [updatedRecord, ...prev.filter((s) => s.uid !== targetUid)]);
      showToast(`تم حفظ صلاحيات المشرف «${updatedRecord.displayName}» بنجاح`);
      return true;
    } catch (err) {
      console.error('adminUpsertStaff failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminRemoveStaff = async (targetUid: string): Promise<boolean> => {
    if (!requireSuperAdmin()) return false;
    if (firebaseUser && targetUid === firebaseUser.uid) {
      showToast('لا يمكنك إزالة صلاحيتك الشخصية من هنا', 'error');
      return false;
    }
    try {
      await removeAdminStaffInCloud(targetUid);
      setAdminStaff((prev) => prev.filter((s) => s.uid !== targetUid));
      showToast('تم سحب صلاحيات المشرف بنجاح');
      return true;
    } catch (err) {
      console.error('adminRemoveStaff failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminSetMemberExpert: AppContextValue['adminSetMemberExpert'] = async (
    memberId,
    isExpert,
    specialties
  ) => {
    if (!requireSuperAdmin()) return false;
    try {
      await adminSetMemberExpertInCloud(memberId, isExpert, specialties);
      setMembers((prev) =>
        prev.map((m) =>
          m.id === memberId
            ? {
                ...m,
                isExpert,
                expertSpecialties: isExpert && specialties.length > 0 ? specialties : undefined,
              }
            : m
        )
      );
      await pushNotification({
        recipientId: memberId,
        type: 'approval',
        title: isExpert ? 'تم اعتمادك كخبير في مجتمع القهوة العراقي' : 'تحديث صفة الخبير',
        body: isExpert
          ? `أصبح بإمكانك الآن الإجابة في قسم «اسأل خبير» بشارة خبير معتمد${
              specialties.length > 0 ? ` (${specialties.join(' · ')})` : ''
            }.`
          : 'تم إلغاء صفة الخبير عن حسابك، مع بقاء إجاباتك السابقة محفوظة.',
        targetScreen: { name: 'community', subTab: 'ask' },
      });
      showToast(isExpert ? 'تم تعيين العضو كخبير معتمد' : 'تم إلغاء صفة الخبير عن العضو');
      return true;
    } catch (err) {
      console.error('adminSetMemberExpert failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminResolveExpertRequest: AppContextValue['adminResolveExpertRequest'] = async (
    requestId,
    approve,
    adminNote
  ) => {
    if (!requireSuperAdmin()) return false;
    const req = expertRequests.find((r) => r.id === requestId);
    if (!req) return false;
    const nextStatus = approve ? 'approved' : 'rejected';
    try {
      await adminResolveExpertRequestInCloud(
        requestId,
        req.memberId,
        nextStatus,
        req.specialties,
        adminNote
      );
      setExpertRequests((prev) =>
        prev.map((r) =>
          r.id === requestId
            ? { ...r, status: nextStatus, adminNote: adminNote?.trim() || undefined, updatedAt: nowTimestampIso() }
            : r
        )
      );
      if (approve) {
        setMembers((prev) =>
          prev.map((m) =>
            m.id === req.memberId
              ? { ...m, isExpert: true, expertSpecialties: req.specialties }
              : m
          )
        );
      }
      await pushNotification({
        recipientId: req.memberId,
        type: 'approval',
        title: approve ? 'تمت الموافقة على طلب صفة الخبير' : 'بخصوص طلب صفة الخبير',
        body: approve
          ? `مبارك! أصبحت خبيراً معتمداً في التخصصات: ${req.specialties.join(' · ')}.`
          : `لم يتم قبول الطلب حالياً${adminNote?.trim() ? `: ${adminNote.trim()}` : '.'}`,
        targetScreen: { name: 'profile' },
      });
      showToast(approve ? 'تمت الموافقة ومنح العضو صفة الخبير المعتمد' : 'تم رفض طلب صفة الخبير');
      return true;
    } catch (err) {
      console.error('adminResolveExpertRequest failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // ============================================================================
  // Phase 2: Unified Place Ownership, Claims, Managers, Audit, Unified Create & CSV
  // ============================================================================

  const getPlaceAdminPerm = (entityType: PlaceEntityType): AdminPermission => {
    if (entityType === 'cafe') return 'manage_cafes';
    if (entityType === 'supplier') return 'manage_suppliers';
    return 'manage_roasteries';
  };

  const getPlaceTargetRoute = (entityType: PlaceEntityType, entityId: string): ScreenRoute => {
    if (entityType === 'cafe') return { name: 'cafes', cafeId: entityId };
    if (entityType === 'supplier') return { name: 'suppliers', supplierId: entityId };
    return { name: 'roasteries', roasteryId: entityId };
  };

  const notifyAdmins = async (title: string, body: string, targetScreen?: ScreenRoute) => {
    try {
      const adminRecipientIds = new Set<string>();
      adminStaff.forEach((s) => {
        if (s.uid) adminRecipientIds.add(s.uid);
      });
      members.forEach((m) => {
        if (m.isAdmin) adminRecipientIds.add(m.id);
      });
      if (firebaseUser) {
        adminRecipientIds.delete(firebaseUser.uid);
      }
      await Promise.allSettled(
        Array.from(adminRecipientIds).map((recipientId) =>
          pushNotification({
            recipientId,
            type: 'system',
            title,
            body,
            targetScreen,
          })
        )
      );
    } catch {
      // Never propagate notification failures to callers
    }
  };

  const submitOwnershipClaim: AppContextValue['submitOwnershipClaim'] = async (input) => {
    const user = requireSignedIn();
    if (!user) return false;
    const duplicate = ownershipClaims.find(
      (c) =>
        c.entityType === input.entityType &&
        c.entityId === input.entityId &&
        c.applicantUid === user.uid &&
        (c.status === 'pending' || c.status === 'info_requested')
    );
    if (duplicate) {
      showToast('لديك طلب ملكية قيد المراجعة بالفعل لهذا المكان', 'error');
      return false;
    }
    if (input.applicantName.trim().length < 2) {
      showToast('يرجى إدخال اسمك الكامل', 'error');
      return false;
    }
    if (input.phone.trim().length < 7) {
      showToast('يرجى إدخال رقم هاتف صحيح للتواصل والتحقق', 'error');
      return false;
    }
    const claimId = uid('claim');
    const draft: OwnershipClaim = {
      id: claimId,
      entityType: input.entityType,
      entityId: input.entityId,
      entityName: input.entityName,
      applicantUid: user.uid,
      applicantName: input.applicantName.trim(),
      applicantMemberNumber: currentMember?.memberNumber || '',
      applicantRole: input.applicantRole,
      phone: input.phone.trim(),
      instagram: input.instagram?.trim() || undefined,
      note: input.note?.trim() || undefined,
      proofImage: input.proofImage?.trim() || undefined,
      status: 'pending',
      createdAt: nowTimestampIso(),
    };
    try {
      await createOwnershipClaimInCloud(user.uid, draft);
      setOwnershipClaims((prev) => [draft, ...prev]);
      showToast('تم إرسال طلب استلام الإدارة! ستراجعه الإدارة وتتواصل معك قريباً');
      return true;
    } catch (err) {
      console.error('submitOwnershipClaim failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const replyToOwnershipClaim: AppContextValue['replyToOwnershipClaim'] = async (
    claimId,
    replyText,
    proofImage
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    if (replyText.trim().length < 2) {
      showToast('يرجى كتابة رد واضح للإدارة', 'error');
      return false;
    }
    try {
      await replyToOwnershipClaimInCloud(claimId, replyText, proofImage);
      setOwnershipClaims((prev) =>
        prev.map((c) =>
          c.id === claimId
            ? {
                ...c,
                applicantReply: replyText.trim(),
                ...(proofImage ? { proofImage } : {}),
                status: 'pending',
                updatedAt: nowTimestampIso(),
              }
            : c
        )
      );
      showToast('تم إرسال المعلومات الإضافية للإدارة بنجاح');
      return true;
    } catch (err) {
      console.error('replyToOwnershipClaim failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminApproveOwnershipClaim: AppContextValue['adminApproveOwnershipClaim'] = async (
    claimId,
    adminNote
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    const claim = ownershipClaims.find((c) => c.id === claimId);
    if (!claim) return false;
    if (!requirePerm(getPlaceAdminPerm(claim.entityType))) return false;
    const adminName = currentMember?.fullName || user.displayName || user.email || 'الإدارة';
    try {
      const result = await adminApproveOwnershipClaimInTransaction({
        claimId,
        entityType: claim.entityType,
        entityId: claim.entityId,
        adminUid: user.uid,
        adminName,
        adminNote,
      });

      const nowIso = nowTimestampIso();
      setOwnershipClaims((prev) =>
        prev.map((c) => {
          if (c.id === claimId) {
            return {
              ...c,
              status: 'approved',
              adminNote: (adminNote || 'تمت الموافقة وتسليم إدارة الصفحة').trim(),
              reviewedByUid: user.uid,
              updatedAt: nowIso,
            };
          }
          if (
            c.entityType === claim.entityType &&
            c.entityId === claim.entityId &&
            (c.status === 'pending' || c.status === 'info_requested')
          ) {
            return {
              ...c,
              status: 'rejected',
              adminNote: 'تم قبول طلب ملكية آخر لهذا المكان.',
              reviewedByUid: user.uid,
              updatedAt: nowIso,
            };
          }
          return c;
        })
      );

      if (claim.entityType === 'cafe') {
        setCafes((prev) =>
          prev.map((c) =>
            c.id === claim.entityId
              ? { ...c, ownerMemberId: result.approvedApplicantUid, ownership: 'claimed', managers: [] }
              : c
          )
        );
      } else if (claim.entityType === 'supplier') {
        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === claim.entityId
              ? {
                  ...s,
                  ownerMemberId: result.approvedApplicantUid,
                  ownership: 'claimed',
                  managers: [],
                  claimedAt: todayIso(),
                  ...(result.trialEndsAt
                    ? { subscriptionStatus: 'trial' as const, trialEndsAt: result.trialEndsAt }
                    : {}),
                }
              : s
          )
        );
      } else {
        setRoasteries((prev) =>
          prev.map((r) =>
            r.id === claim.entityId
              ? {
                  ...r,
                  ownerUid: result.approvedApplicantUid,
                  ownership: 'claimed',
                  managers: [],
                  claimedAt: todayIso(),
                  ...(result.trialEndsAt
                    ? { subscriptionStatus: 'trial' as const, trialEndsAt: result.trialEndsAt }
                    : isSubscriptionExemptPlace('roastery', r)
                    ? { subscriptionStatus: 'exempt' as const }
                    : {}),
                }
              : r
          )
        );
      }

      // Notify approved owner
      await pushNotification({
        recipientId: result.approvedApplicantUid,
        type: 'approval',
        title: `تم تسليمك إدارة «${result.entityName}»`,
        body:
          (claim.entityType === 'supplier' || claim.entityType === 'roastery') && result.trialEndsAt
            ? `أصبحت المالك الرسمي للصفحة وبدأت فترتك المجانية (3 أشهر) حتى ${result.trialEndsAt}.`
            : 'أصبحت الآن المالك الرسمي للصفحة ويمكنك تعديل بياناتها وإضافة حتى 3 مديرين.',
        targetScreen: getPlaceTargetRoute(claim.entityType, claim.entityId),
      });

      // Notify every rejected sibling claimant
      await Promise.all(
        result.rejectedApplicantUids.map((uidToNotify) =>
          pushNotification({
            recipientId: uidToNotify,
            type: 'system',
            title: `تحديث بخصوص طلب ملكية «${result.entityName}»`,
            body: 'تمت الموافقة على طلب ملكية آخر لهذا المكان وإغلاق الطلبات الأخرى.',
            targetScreen: getPlaceTargetRoute(claim.entityType, claim.entityId),
          })
        )
      );

      showToast('تمت الموافقة وتسليم الملكية وإشعار جميع المتقدمين بنجاح');
      return true;
    } catch (err) {
      console.error('adminApproveOwnershipClaim failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminRejectOwnershipClaim: AppContextValue['adminRejectOwnershipClaim'] = async (
    claimId,
    reason
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    const claim = ownershipClaims.find((c) => c.id === claimId);
    if (!claim) return false;
    if (!requirePerm(getPlaceAdminPerm(claim.entityType))) return false;
    if (reason.trim().length < 3) {
      showToast('يرجى كتابة سبب الرفض', 'error');
      return false;
    }
    const otherActiveClaims = ownershipClaims.some(
      (c) =>
        c.id !== claimId &&
        c.entityType === claim.entityType &&
        c.entityId === claim.entityId &&
        (c.status === 'pending' || c.status === 'info_requested')
    );
    const placeObj =
      claim.entityType === 'cafe'
        ? cafes.find((c) => c.id === claim.entityId)
        : claim.entityType === 'supplier'
        ? suppliers.find((s) => s.id === claim.entityId)
        : roasteries.find((r) => r.id === claim.entityId);
    const shouldReset = !otherActiveClaims && placeObj?.ownership === 'claim_pending';
    try {
      await adminRejectOwnershipClaimInCloud({
        claimId,
        adminUid: user.uid,
        reason,
        entityType: claim.entityType,
        entityId: claim.entityId,
        resetPlaceToUnclaimed: shouldReset,
      });
      setOwnershipClaims((prev) =>
        prev.map((c) =>
          c.id === claimId
            ? { ...c, status: 'rejected', adminNote: reason.trim(), reviewedByUid: user.uid, updatedAt: nowTimestampIso() }
            : c
        )
      );
      if (shouldReset) {
        if (claim.entityType === 'cafe') {
          setCafes((prev) => prev.map((c) => (c.id === claim.entityId ? { ...c, ownership: 'unclaimed' } : c)));
        } else if (claim.entityType === 'supplier') {
          setSuppliers((prev) => prev.map((s) => (s.id === claim.entityId ? { ...s, ownership: 'unclaimed' } : s)));
        } else {
          setRoasteries((prev) => prev.map((r) => (r.id === claim.entityId ? { ...r, ownership: 'unclaimed' } : r)));
        }
      }
      await pushNotification({
        recipientId: claim.applicantUid,
        type: 'system',
        title: `بخصوص طلب ملكية «${claim.entityName}»`,
        body: `تعذّر قبول الطلب: ${reason.trim()}`,
        targetScreen: getPlaceTargetRoute(claim.entityType, claim.entityId),
      });
      showToast('تم رفض طلب الملكية وإشعار المتقدم');
      return true;
    } catch (err) {
      console.error('adminRejectOwnershipClaim failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminRequestInfoOwnershipClaim: AppContextValue['adminRequestInfoOwnershipClaim'] = async (
    claimId,
    message
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    const claim = ownershipClaims.find((c) => c.id === claimId);
    if (!claim) return false;
    if (!requirePerm(getPlaceAdminPerm(claim.entityType))) return false;
    if (message.trim().length < 3) {
      showToast('يرجى كتابة المعلومات المطلوبة من المتقدم', 'error');
      return false;
    }
    const placeObj =
      claim.entityType === 'cafe'
        ? cafes.find((c) => c.id === claim.entityId)
        : claim.entityType === 'supplier'
        ? suppliers.find((s) => s.id === claim.entityId)
        : roasteries.find((r) => r.id === claim.entityId);
    const shouldMarkPending = !getPlaceOwnerUid(placeObj);
    try {
      await adminRequestInfoOwnershipClaimInCloud({
        claimId,
        adminUid: user.uid,
        message,
        entityType: claim.entityType,
        entityId: claim.entityId,
        markClaimPending: shouldMarkPending,
      });
      setOwnershipClaims((prev) =>
        prev.map((c) =>
          c.id === claimId
            ? { ...c, status: 'info_requested', adminNote: message.trim(), reviewedByUid: user.uid, updatedAt: nowTimestampIso() }
            : c
        )
      );
      if (shouldMarkPending) {
        if (claim.entityType === 'cafe') {
          setCafes((prev) => prev.map((c) => (c.id === claim.entityId ? { ...c, ownership: 'claim_pending' } : c)));
        } else if (claim.entityType === 'supplier') {
          setSuppliers((prev) => prev.map((s) => (s.id === claim.entityId ? { ...s, ownership: 'claim_pending' } : s)));
        } else {
          setRoasteries((prev) => prev.map((r) => (r.id === claim.entityId ? { ...r, ownership: 'claim_pending' } : r)));
        }
      }
      await pushNotification({
        recipientId: claim.applicantUid,
        type: 'system',
        title: `مطلوب معلومات إضافية لطلب ملكية «${claim.entityName}»`,
        body: message.trim(),
        targetScreen: getPlaceTargetRoute(claim.entityType, claim.entityId),
      });
      showToast('تم إرسال طلب المعلومات الإضافية للعضو');
      return true;
    } catch (err) {
      console.error('adminRequestInfoOwnershipClaim failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminTransferPlaceOwnership: AppContextValue['adminTransferPlaceOwnership'] = async (
    entityType,
    entityId,
    newOwnerUid
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    if (!requirePerm(getPlaceAdminPerm(entityType))) return false;
    const targetMember = members.find((m) => m.id === newOwnerUid);
    if (!targetMember) {
      showToast('العضو المختار غير موجود', 'error');
      return false;
    }
    const adminName = currentMember?.fullName || user.displayName || user.email || 'الإدارة';
    const placeObj =
      entityType === 'cafe'
        ? cafes.find((c) => c.id === entityId)
        : entityType === 'supplier'
        ? suppliers.find((s) => s.id === entityId)
        : roasteries.find((r) => r.id === entityId);
    if (!placeObj) return false;
    const prevOwnerUid = getPlaceOwnerUid(placeObj);
    const isExemptPlace =
      (entityType === 'supplier' || entityType === 'roastery') &&
      isSubscriptionExemptPlace(entityType, placeObj as Supplier | Roastery);
    const startSupplierTrial =
      (entityType === 'supplier' || entityType === 'roastery') &&
      !isExemptPlace &&
      (placeObj as Supplier | Roastery).subscriptionStatus !== 'active' &&
      !(placeObj as Supplier | Roastery).claimedAt;
    try {
      const { trialEndsAt, claimedAt } = await adminTransferPlaceOwnershipInCloud({
        entityType,
        entityId,
        entityName: placeObj.name,
        newOwnerUid,
        newOwnerLabel: `${targetMember.fullName} (${targetMember.memberNumber})`,
        adminUid: user.uid,
        adminName,
        startSupplierTrial,
        isExemptPlace,
      });
      if (entityType === 'cafe') {
        setCafes((prev) =>
          prev.map((c) =>
            c.id === entityId ? { ...c, ownerMemberId: newOwnerUid, ownership: 'claimed', managers: [] } : c
          )
        );
      } else if (entityType === 'supplier') {
        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === entityId
              ? {
                  ...s,
                  ownerMemberId: newOwnerUid,
                  ownership: 'claimed',
                  managers: [],
                  ...(trialEndsAt ? { subscriptionStatus: 'trial' as const, trialEndsAt, claimedAt } : {}),
                  ...(isExemptPlace ? { subscriptionStatus: 'exempt' as const } : {}),
                }
              : s
          )
        );
      } else {
        setRoasteries((prev) =>
          prev.map((r) =>
            r.id === entityId
              ? {
                  ...r,
                  ownerUid: newOwnerUid,
                  ownership: 'claimed',
                  managers: [],
                  ...(trialEndsAt ? { subscriptionStatus: 'trial' as const, trialEndsAt, claimedAt } : {}),
                  ...(isExemptPlace ? { subscriptionStatus: 'exempt' as const } : {}),
                }
              : r
          )
        );
      }
      await pushNotification({
        recipientId: newOwnerUid,
        type: 'approval',
        title: `تم نقل ملكية «${placeObj.name}» لحسابك`,
        body: trialEndsAt
          ? `أصبحت المالك الرسمي للصفحة وبدأت فترتك المجانية (3 أشهر) حتى ${trialEndsAt}.`
          : 'أصبحت الآن المالك الرسمي للصفحة مع كامل سجل التقييمات والعروض والمحاصيل.',
        targetScreen: getPlaceTargetRoute(entityType, entityId),
      });
      if (prevOwnerUid && prevOwnerUid !== newOwnerUid) {
        await pushNotification({
          recipientId: prevOwnerUid,
          type: 'system',
          title: `تم نقل ملكية «${placeObj.name}»`,
          body: 'قامت الإدارة بنقل ملكية الصفحة إلى مالك آخر.',
          targetScreen: getPlaceTargetRoute(entityType, entityId),
        });
      }
      showToast(`تم نقل ملكية «${placeObj.name}» إلى ${targetMember.fullName} بنجاح`);
      return true;
    } catch (err) {
      console.error('adminTransferPlaceOwnership failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminRevokePlaceOwnership: AppContextValue['adminRevokePlaceOwnership'] = async (
    entityType,
    entityId
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    if (!requirePerm(getPlaceAdminPerm(entityType))) return false;
    const adminName = currentMember?.fullName || user.displayName || user.email || 'الإدارة';
    const placeObj =
      entityType === 'cafe'
        ? cafes.find((c) => c.id === entityId)
        : entityType === 'supplier'
        ? suppliers.find((s) => s.id === entityId)
        : roasteries.find((r) => r.id === entityId);
    if (!placeObj) return false;
    const prevOwnerUid = getPlaceOwnerUid(placeObj);
    const isExemptPlace =
      (entityType === 'supplier' || entityType === 'roastery') &&
      isSubscriptionExemptPlace(entityType, placeObj as Supplier | Roastery);
    try {
      await adminRevokePlaceOwnershipInCloud({
        entityType,
        entityId,
        entityName: placeObj.name,
        adminUid: user.uid,
        adminName,
        isExemptPlace,
      });
      if (entityType === 'cafe') {
        setCafes((prev) =>
          prev.map((c) =>
            c.id === entityId ? { ...c, ownerMemberId: null, ownership: 'unclaimed', managers: [] } : c
          )
        );
      } else if (entityType === 'supplier') {
        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === entityId
              ? {
                  ...s,
                  ownerMemberId: null,
                  ownership: 'unclaimed',
                  managers: [],
                  ...(isSubscriptionExemptPlace('supplier', s)
                    ? { subscriptionStatus: 'exempt' as const }
                    : {
                        subscriptionStatus: 'unclaimed' as const,
                        trialEndsAt: undefined,
                        claimedAt: undefined,
                      }),
                }
              : s
          )
        );
      } else {
        setRoasteries((prev) =>
          prev.map((r) =>
            r.id === entityId
              ? {
                  ...r,
                  ownerUid: null,
                  ownership: 'unclaimed',
                  managers: [],
                  ...(isSubscriptionExemptPlace('roastery', r)
                    ? { subscriptionStatus: 'exempt' as const }
                    : {
                        subscriptionStatus: 'unclaimed' as const,
                        trialEndsAt: undefined,
                        claimedAt: undefined,
                      }),
                }
              : r
          )
        );
      }
      if (prevOwnerUid) {
        await pushNotification({
          recipientId: prevOwnerUid,
          type: 'system',
          title: `تم سحب إدارة «${placeObj.name}»`,
          body: 'قامت الإدارة بإعادة الصفحة إلى حالة بلا مالك.',
          targetScreen: getPlaceTargetRoute(entityType, entityId),
        });
      }
      showToast('تم سحب الملكية وإعادة المكان إلى حالة بلا مالك');
      return true;
    } catch (err) {
      console.error('adminRevokePlaceOwnership failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const updatePlaceManagers: AppContextValue['updatePlaceManagers'] = async (
    entityType,
    entityId,
    managers
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    const placeObj =
      entityType === 'cafe'
        ? cafes.find((c) => c.id === entityId)
        : entityType === 'supplier'
        ? suppliers.find((s) => s.id === entityId)
        : roasteries.find((r) => r.id === entityId);
    if (!placeObj) return false;
    const isAdminForPlace = hasAdminPerm(getPlaceAdminPerm(entityType));
    if (!canManagePlaceManagers(placeObj, user.uid, isAdminForPlace)) {
      showToast('فقط مالك المكان أو الإدارة يمكنه تعديل قائمة المديرين', 'error');
      return false;
    }
    const ownerUid = getPlaceOwnerUid(placeObj);
    const clean = Array.from(new Set(managers.filter((id) => id && id !== ownerUid))).slice(0, 3);
    const actorName = currentMember?.fullName || user.displayName || 'عضو';
    try {
      await updatePlaceManagersInCloud({
        entityType,
        entityId,
        entityName: placeObj.name,
        managers: clean,
        actorUid: user.uid,
        actorName,
      });
      if (entityType === 'cafe') {
        setCafes((prev) => prev.map((c) => (c.id === entityId ? { ...c, managers: clean } : c)));
      } else if (entityType === 'supplier') {
        setSuppliers((prev) => prev.map((s) => (s.id === entityId ? { ...s, managers: clean } : s)));
      } else {
        setRoasteries((prev) => prev.map((r) => (r.id === entityId ? { ...r, managers: clean } : r)));
      }
      showToast(`تم تحديث قائمة المديرين بنجاح (${clean.length}/3)`);
      return true;
    } catch (err) {
      console.error('updatePlaceManagers failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const updateManagedPlace: AppContextValue['updateManagedPlace'] = async (
    entityType,
    entityId,
    rawPatch
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    const isAdminForPlace = hasAdminPerm(getPlaceAdminPerm(entityType));
    const placeObj =
      entityType === 'cafe'
        ? cafes.find((c) => c.id === entityId)
        : entityType === 'supplier'
        ? suppliers.find((s) => s.id === entityId)
        : roasteries.find((r) => r.id === entityId);
    if (!placeObj) return false;
    if (!canManagePlace(placeObj, user.uid, isAdminForPlace)) {
      showToast('لا تملك صلاحية تعديل بيانات هذا المكان', 'error');
      return false;
    }

    // Rule 7.ز, 7.م & 10ج.د: Non-admins can NEVER modify status, ownership, ownerUid, managers, plan, subscription, or isOfficialSponsor
    const safePatch: Record<string, unknown> = { ...rawPatch };
    if (!isAdminForPlace) {
      delete safePatch.status;
      delete safePatch.ownership;
      delete safePatch.ownerUid;
      delete safePatch.ownerMemberId;
      delete safePatch.addedByAdminUid;
      delete safePatch.managers;
      delete safePatch.isOfficialSponsor;
      delete safePatch.plan;
      delete safePatch.subscriptionStatus;
      delete safePatch.trialEndsAt;
      delete safePatch.subscriptionEndsAt;
      delete safePatch.claimedAt;
      delete safePatch.monthlyPlanIQD;
      delete safePatch.subscriptionLabel;
      delete safePatch.reminder14SentFor;
      delete safePatch.reminder3SentFor;
    } else if (!adminProfile.isSuperAdmin) {
      delete safePatch.isOfficialSponsor;
      delete safePatch.plan;
    }

    const actorName = currentMember?.fullName || user.displayName || 'عضو';
    const changedFields = Object.keys(safePatch).filter((k) => safePatch[k] !== undefined);
    const prevName = placeObj.name;
    const nameChanged =
      typeof safePatch.name === 'string' && safePatch.name.trim() !== prevName.trim();
    const locationChanged =
      (safePatch.lat !== undefined && safePatch.lat !== (placeObj as Cafe).lat) ||
      (safePatch.lng !== undefined && safePatch.lng !== (placeObj as Cafe).lng) ||
      (safePatch.neighborhood !== undefined &&
        safePatch.neighborhood !== (placeObj as Cafe).neighborhood) ||
      (safePatch.address !== undefined && safePatch.address !== (placeObj as Supplier).address) ||
      (safePatch.governorate !== undefined &&
        safePatch.governorate !== (placeObj as Cafe).governorate) ||
      (safePatch.city !== undefined && safePatch.city !== (placeObj as Roastery).city);

    try {
      if (entityType === 'cafe') {
        await adminUpdateCafeInCloud(entityId, safePatch as Partial<Cafe>);
        setCafes((prev) =>
          prev.map((c) => (c.id === entityId ? { ...c, ...(safePatch as Partial<Cafe>) } : c))
        );
      } else if (entityType === 'supplier') {
        await adminUpdateSupplierInCloud(entityId, safePatch as Partial<Supplier>);
        setSuppliers((prev) =>
          prev.map((s) => (s.id === entityId ? { ...s, ...(safePatch as Partial<Supplier>) } : s))
        );
      } else {
        await updateRoasteryInCloud(entityId, safePatch as Partial<Roastery>);
        setRoasteries((prev) =>
          prev.map((r) => (r.id === entityId ? { ...r, ...(safePatch as Partial<Roastery>) } : r))
        );
      }

      void appendPlaceAuditLogInCloud({
        id: uid('audit'),
        entityType,
        entityId,
        entityName: String(safePatch.name || prevName),
        actorUid: user.uid,
        actorName,
        action: 'update',
        summary: `تعديل البيانات (${changedFields.join(', ')})`,
        changedFields,
      });

      // Rule 7.ز: Notify admins when Owner/Manager changes place name or location
      if (!isAdminForPlace && isPlaceOwnerOrManager(placeObj, user.uid) && (nameChanged || locationChanged)) {
        const whatChanged =
          nameChanged && locationChanged
            ? 'الاسم والموقع'
            : nameChanged
            ? 'الاسم'
            : 'الموقع';
        void notifyAdmins(
          `تغيير ${whatChanged} لمكان مُدار`,
          `قام ${actorName} بتحديث ${whatChanged} لـ «${String(safePatch.name || prevName)}».`,
          getPlaceTargetRoute(entityType, entityId)
        ).catch(() => {
          // Notification failure must never block place updates or show an error to the member
        });
      }

      showToast('تم حفظ تعديلات المكان بنجاح');
      return true;
    } catch (err) {
      console.error('updateManagedPlace failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminCreatePlace: AppContextValue['adminCreatePlace'] = async (
    entityType,
    payload,
    publishMode
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    if (!requirePerm(getPlaceAdminPerm(entityType))) return false;
    const status: PlaceStatus = publishMode === 'draft' ? 'draft' : 'approved';
    const actorName = currentMember?.fullName || user.displayName || 'الإدارة';
    try {
      if (entityType === 'cafe') {
        const item: Cafe = {
          id: uid('cf'),
          name: String(payload.name || '').trim(),
          governorate: (payload.governorate || 'بغداد') as IraqiGovernorate,
          neighborhood: String(payload.neighborhood || '').trim(),
          about: String(payload.about || '').trim(),
          specialty: String(payload.specialty || '').trim(),
          cafeType: (payload.cafeType as Cafe['cafeType']) || undefined,
          publicPhone: String(payload.publicPhone || '').trim() || undefined,
          ownerPhone: String(payload.ownerPhone || '').trim() || undefined,
          instagram: String(payload.instagram || '').trim() || undefined,
          parentCafeId: String(payload.parentCafeId || '').trim() || undefined,
          photo: String(payload.photo || '').trim() || undefined,
          lat: typeof payload.lat === 'number' ? payload.lat : undefined,
          lng: typeof payload.lng === 'number' ? payload.lng : undefined,
          ownerMemberId: null,
          addedByAdminUid: user.uid,
          ownership: 'unclaimed',
          managers: [],
          ratings: [],
          offers: [],
          status,
          createdAt: todayIso(),
        };
        await createCafeInCloud(user.uid, item, true);
        setCafes((prev) => [item, ...prev]);
        void appendPlaceAuditLogInCloud({
          id: uid('audit'),
          entityType: 'cafe',
          entityId: item.id,
          entityName: item.name,
          actorUid: user.uid,
          actorName,
          action: 'create',
          summary: status === 'draft' ? 'إضافة كافيه كمسودة من الإدارة' : 'إضافة ونشر كافيه من الإدارة',
          changedFields: ['name', 'governorate', 'status'],
        });
      } else if (entityType === 'supplier') {
        const item: Supplier = {
          id: uid('sup'),
          name: String(payload.name || '').trim(),
          category: (payload.category || 'بن ومحاصيل') as Supplier['category'],
          governorate: (payload.governorate || 'بغداد') as IraqiGovernorate,
          address: String(payload.address || '').trim() || undefined,
          about: String(payload.about || '').trim(),
          contact: String(payload.contact || '').trim(),
          ownerPhone: String(payload.ownerPhone || '').trim() || undefined,
          lat: typeof payload.lat === 'number' ? payload.lat : undefined,
          lng: typeof payload.lng === 'number' ? payload.lng : undefined,
          ownerMemberId: null,
          addedByAdminUid: user.uid,
          ownership: 'unclaimed',
          managers: [],
          monthlyPlanIQD: Number(payload.monthlyPlanIQD) > 0 ? Number(payload.monthlyPlanIQD) : 50000,
          subscriptionStatus: 'unclaimed',
          posts: [],
          status,
          createdAt: todayIso(),
        };
        await createSupplierInCloud(user.uid, item, true);
        setSuppliers((prev) => [item, ...prev]);
        void appendPlaceAuditLogInCloud({
          id: uid('audit'),
          entityType: 'supplier',
          entityId: item.id,
          entityName: item.name,
          actorUid: user.uid,
          actorName,
          action: 'create',
          summary: status === 'draft' ? 'إضافة مجهّز كمسودة من الإدارة' : 'إضافة ونشر مجهّز من الإدارة',
          changedFields: ['name', 'category', 'governorate', 'status'],
        });
      } else {
        const item: Roastery = {
          id: uid('r'),
          name: String(payload.name || '').trim(),
          city: (payload.city || payload.governorate || 'بغداد') as IraqiGovernorate,
          about: String(payload.about || '').trim(),
          phone: String(payload.phone || '').trim(),
          instagram: String(payload.instagram || '').trim(),
          address: String(payload.address || '').trim(),
          lat: typeof payload.lat === 'number' ? payload.lat : undefined,
          lng: typeof payload.lng === 'number' ? payload.lng : undefined,
          onlineOnly: Boolean(payload.onlineOnly),
          logoText: String(payload.logoText || payload.name || '').trim().slice(0, 8),
          logoImage: String(payload.logoImage || '').trim() || undefined,
          coverImage: String(payload.coverImage || '').trim() || undefined,
          ownerUid: null,
          addedByAdminUid: user.uid,
          ownership: 'unclaimed',
          managers: [],
          subscriptionStatus: 'unclaimed',
          status,
          createdAt: todayIso(),
        };
        await createRoasteryInCloud(user.uid, item, true);
        setRoasteries((prev) => [item, ...prev]);
        void appendPlaceAuditLogInCloud({
          id: uid('audit'),
          entityType: 'roastery',
          entityId: item.id,
          entityName: item.name,
          actorUid: user.uid,
          actorName,
          action: 'create',
          summary: status === 'draft' ? 'إضافة محمصة كمسودة من الإدارة' : 'إضافة ونشر محمصة من الإدارة',
          changedFields: ['name', 'city', 'status'],
        });
      }
      showToast(status === 'draft' ? 'تم حفظ السجل كمسودة بنجاح' : 'تمت إضافة السجل ونشره بنجاح');
      return true;
    } catch (err) {
      console.error('adminCreatePlace failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  const adminBulkImportPlacesCsv: AppContextValue['adminBulkImportPlacesCsv'] = async (
    entityType,
    rows,
    publishMode
  ) => {
    const user = requireSignedIn();
    if (!user || !requirePerm(getPlaceAdminPerm(entityType))) {
      return { created: 0, failed: rows.length };
    }
    let created = 0;
    let failed = 0;
    for (const row of rows) {
      const ok = await adminCreatePlace(entityType, row, publishMode);
      if (ok) created++;
      else failed++;
    }
    showToast(
      failed === 0
        ? `تم استيراد ${created} سجل بنجاح (${publishMode === 'draft' ? 'مسودات' : 'منشورة'})`
        : `تم استيراد ${created} سجل وفشل ${failed}`
    );
    return { created, failed };
  };

  const adminRunOwnershipMigration: AppContextValue['adminRunOwnershipMigration'] = async () => {
    const user = requireSignedIn();
    if (!user || !requireSuperAdmin()) return null;
    const adminUids = new Set<string>([user.uid]);
    adminStaff.forEach((s) => {
      if (s.uid) adminUids.add(s.uid);
    });
    members.forEach((m) => {
      if (m.isAdmin) adminUids.add(m.id);
    });
    const adminName = currentMember?.fullName || user.displayName || user.email || 'الإدارة';
    try {
      const summary = await adminRunOwnershipMigrationInCloud({
        adminUid: user.uid,
        adminName,
        adminUids,
        cafes,
        suppliers,
        roasteries,
      });
      await hydrateFromFirestore(user, adminProfile, { silent: true });
      showToast(
        `اكتمل الترحيل: ${summary.updatedCafes} كافيه، ${summary.updatedSuppliers} مجهّز، ${summary.updatedRoasteries} محمصة (وحُفظت ملكية طن بن: ${summary.preservedCount})`
      );
      return summary;
    } catch (err) {
      console.error('adminRunOwnershipMigration failed:', err);
      showToast(formatWriteError(err), 'error');
      return null;
    }
  };

  const adminPinTonBonRecords: AppContextValue['adminPinTonBonRecords'] = async (supplierDocId) => {
    const user = requireSignedIn();
    if (!user || !requireSuperAdmin()) return null;
    const adminName = currentMember?.fullName || user.displayName || user.email || 'الإدارة العليا';
    const targetRoastery = roasteries.find((r) => r.id === TONBON_ROASTERY_DOC_ID) || null;
    const cleanSupId = (supplierDocId || '').trim() || null;
    const targetSupplier = cleanSupId ? suppliers.find((s) => s.id === cleanSupId) || null : null;

    const pinRoastery = Boolean(
      targetRoastery &&
        (targetRoastery.storedOwnership !== 'claimed' ||
          targetRoastery.storedSubscriptionStatus !== 'exempt' ||
          targetRoastery.storedIsOfficialSponsor !== true)
    );
    const pinSupplier = Boolean(
      targetSupplier &&
        (targetSupplier.storedOwnership !== 'claimed' ||
          targetSupplier.storedSubscriptionStatus !== 'exempt')
    );

    if (!pinRoastery && !pinSupplier) {
      showToast('سجلا طن بن مثبّتان بالفعل بالقيم المطلوبة');
      return { pinnedRoastery: false, pinnedSupplier: false };
    }

    try {
      const result = await adminPinTonBonRecordsInCloud({
        roasteryDocId: TONBON_ROASTERY_DOC_ID,
        supplierDocId: targetSupplier?.id || null,
        adminUid: user.uid,
        adminName,
        pinRoastery,
        pinSupplier,
      });

      if (result.pinnedRoastery) {
        setRoasteries((prev) =>
          prev.map((r) =>
            r.id === TONBON_ROASTERY_DOC_ID
              ? {
                  ...r,
                  ownership: 'claimed',
                  storedOwnership: 'claimed',
                  subscriptionStatus: 'exempt',
                  storedSubscriptionStatus: 'exempt',
                  isOfficialSponsor: true,
                  storedIsOfficialSponsor: true,
                }
              : r
          )
        );
      }
      if (result.pinnedSupplier && targetSupplier) {
        setSuppliers((prev) =>
          prev.map((s) =>
            s.id === targetSupplier.id
              ? {
                  ...s,
                  ownership: 'claimed',
                  storedOwnership: 'claimed',
                  subscriptionStatus: 'exempt',
                  storedSubscriptionStatus: 'exempt',
                }
              : s
          )
        );
      }

      showToast(
        result.pinnedRoastery && result.pinnedSupplier
          ? 'تم تثبيت سجلي محمصة طن بن والمجهّز بنجاح دون المساس بـ ownerUid'
          : result.pinnedRoastery
          ? 'تم تثبيت سجل محمصة طن بن بنجاح دون المساس بـ ownerUid'
          : 'تم تثبيت سجل مجهّز طن بن بنجاح دون المساس بـ ownerUid'
      );
      return result;
    } catch (err) {
      console.error('adminPinTonBonRecords failed:', err);
      showToast(formatWriteError(err), 'error');
      return null;
    }
  };

  const submitPlaceRemovalRequest: AppContextValue['submitPlaceRemovalRequest'] = async (
    entityType,
    entityId,
    entityName,
    reason
  ) => {
    const user = requireSignedIn();
    if (!user) return false;
    if (reason.trim().length < 5) {
      showToast('يرجى توضيح سبب طلب إزالة المكان', 'error');
      return false;
    }
    const typeLabel = entityType === 'cafe' ? 'كافيه' : entityType === 'supplier' ? 'مجهّز' : 'محمصة';
    const item: ReportItem = {
      id: uid('rep'),
      reporterId: user.uid,
      targetType: 'place_removal',
      targetId: `${entityType}:${entityId}`,
      targetLabel: `طلب إزالة ${typeLabel}: ${entityName}`,
      reason: reason.trim(),
      status: 'pending',
      createdAt: todayIso(),
    };
    try {
      await createReportInCloud(user.uid, item);
      setReports((prev) => [item, ...prev]);
      showToast('تم إرسال طلب إزالة المكان للإدارة للمراجعة');
      return true;
    } catch (err) {
      console.error('submitPlaceRemovalRequest failed:', err);
      showToast(formatWriteError(err), 'error');
      return false;
    }
  };

  // 10ج.ط: Automatic idempotent expiry reminders (14 days and 3 days before expiry) to place owner & admins
  useEffect(() => {
    if (!authReady || !firebaseUser || !hasLoadedData) return;
    const today = todayIso();
    const existingNotifIds = new Set(notifications.map((n) => n.id));
    const adminRecipientIds = new Set<string>();
    adminStaff.forEach((s) => {
      if (s.uid) adminRecipientIds.add(s.uid);
    });
    members.forEach((m) => {
      if (m.isAdmin) adminRecipientIds.add(m.id);
    });

    const checkList: Array<{
      entityType: 'supplier' | 'roastery';
      place: Supplier | Roastery;
      ownerUid: string | null;
      isAdminForType: boolean;
    }> = [
      ...suppliers.map((s) => ({
        entityType: 'supplier' as const,
        place: s,
        ownerUid: s.ownerMemberId || null,
        isAdminForType: hasAdminPermission(adminProfile, 'manage_suppliers'),
      })),
      ...roasteries.map((r) => ({
        entityType: 'roastery' as const,
        place: r,
        ownerUid: r.ownerUid || null,
        isAdminForType: hasAdminPermission(adminProfile, 'manage_roasteries'),
      })),
    ];

    checkList.forEach(({ entityType, place, ownerUid, isAdminForType }) => {
      if (place.status !== 'approved') return;
      const isViewerRelevant =
        isAdminForType || isPlaceOwnerOrManager(place, firebaseUser.uid);
      if (!isViewerRelevant) return;

      const info = getPlaceSubscriptionInfo(entityType, place, today);
      if (!info.reminderMilestone || !info.expiryDate) return;

      const milestone = info.reminderMilestone;
      const dedupeKey = `${entityType}:${place.id}:${info.expiryDate}:${milestone}`;
      if (sentSubRemindersRef.current.has(dedupeKey)) return;

      const placeLabel = entityType === 'supplier' ? 'المجهّز' : 'المحمصة';
      const remainingLabel = milestone === '14d' ? '14 يوماً أو أقل' : '3 أيام أو أقل';
      const daysExact = Number.isFinite(info.daysRemaining) ? ` (${info.daysRemaining} يوم)` : '';
      const targetScreen: ScreenRoute =
        entityType === 'supplier'
          ? { name: 'suppliers', supplierId: place.id }
          : { name: 'roasteries', roasteryId: place.id };

      const resolvedRecipients = resolveSubscriptionReminderRecipients({
        viewerUid: firebaseUser.uid,
        ownerUid,
        isAdminForType,
        isOwnerOrManager: isPlaceOwnerOrManager(place, firebaseUser.uid),
        adminRecipientIds,
      });

      const toSend = resolvedRecipients.filter(({ recipientId }) => {
        const docId = `sub_rem_${entityType}_${place.id}_${info.expiryDate}_${milestone}_${recipientId}`;
        return !existingNotifIds.has(docId);
      });

      if (toSend.length === 0) {
        sentSubRemindersRef.current.add(dedupeKey);
        return;
      }

      sentSubRemindersRef.current.add(dedupeKey);

      toSend.forEach(({ recipientId, isPlaceSide }) => {
        const docId = `sub_rem_${entityType}_${place.id}_${info.expiryDate}_${milestone}_${recipientId}`;
        const notif: NotificationItem = {
          id: docId,
          recipientId,
          type: 'system',
          title: isPlaceSide
            ? `تذكير: اشتراك «${place.name}» ينتهي خلال ${remainingLabel}`
            : `تذكير إدارة: اشتراك ${placeLabel} «${place.name}» ينتهي قريباً`,
          body: isPlaceSide
            ? `تنتهي فترتك الحالية بتاريخ ${info.expiryDate}${daysExact}. تبقى صفحتك ومنشوراتك ظاهرة دائماً، ولتجنّب توقّف إضافة محتوى جديد تواصل مع الإدارة للتجديد.`
            : `ينتهي اشتراك ${placeLabel} «${place.name}» بتاريخ ${info.expiryDate}${daysExact}.`,
          read: false,
          createdAt: nowTimestampIso(),
          targetScreen: isPlaceSide ? targetScreen : { name: 'admin' },
        };
        void createNotificationInCloud(firebaseUser.uid, notif).catch(() => {
          // ignore duplicate/offline/permission errors
        });
      });

      if (isAdminForType) {
        const flagPatch =
          milestone === '14d'
            ? { reminder14SentFor: info.expiryDate }
            : { reminder3SentFor: info.expiryDate };
        if (entityType === 'supplier') {
          void adminUpdateSupplierInCloud(place.id, flagPatch).catch(() => {
            // Safe if updated Firestore Rules have not been deployed yet
          });
        } else {
          void updateRoasteryInCloud(place.id, flagPatch).catch(() => {
            // Safe if updated Firestore Rules have not been deployed yet
          });
        }
      }
    });
  }, [authReady, firebaseUser, hasLoadedData, suppliers, roasteries, adminProfile, adminStaff, members, notifications]);

  const unreadNotificationsCount = useMemo(() => {
    if (!firebaseUser) return 0;
    return notifications.filter((n) => n.recipientId === firebaseUser.uid && !n.read).length;
  }, [notifications, firebaseUser]);

  const value: AppContextValue = {
    lang,
    setLang,
    t: TRANSLATIONS[lang],
    roleMode,
    isAdminUser,
    adminProfile,
    adminStaff,
    hasAdminPerm,
    needsProfileCompletion,
    currentMember,
    route,
    activeTab,
    canGoBack,
    navigate,
    goBack,
    selectMainTab,
    registerNavigationGuard,
    getScreenFilter,
    setScreenFilter,
    toast,
    showToast,
    authModalOpen,
    setAuthModalOpen,
    memberCardModalOpen,
    setMemberCardModalOpen,
    firebaseUser,
    authReady,
    dataLoading,
    publicLoading,
    hasLoadedData,
    isRefreshing,
    dataError,
    reloadData,
    refreshData,
    signInWithGoogle,
    sendPhoneOtp,
    verifyPhoneOtp,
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
    expertRequests,
    isCurrentUserExpert,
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
    privateRecipes,
    passportStamps,
    journalEntries,
    savedCafes,
    savedCafesLoading,
    savedCafesError,
    retryLoadSavedCafes,
    isCafeSaved,
    isCafeFavoriteSaving,
    toggleFavoriteCafe,
    notifications,
    reports,
    premiumRequests,
    ownershipClaims,
    placeAuditLogs,
    visitVerifications,
    blobStorageConfigured,
    blobStorageMessage,
    blockedUserIds,
    config,
    unreadNotificationsCount,
    postsHasMore,
    loadingMorePosts,
    loadMorePosts,
    notificationsHasMore,
    loadingMoreNotifications,
    loadMoreNotifications,
    auditLogsHasMore,
    loadingMoreAuditLogs,
    loadMoreAuditLogs,
    registerMember,
    updateMemberProfile,
    submitExpertRequest,
    applyRoastery,
    updateRoastery,
    addCrop,
    updateCrop,
    deleteCrop,
    addRecipe,
    updateRecipe,
    deleteRecipe,
    addPrivateRecipe,
    updatePrivateRecipe,
    deletePrivateRecipe,
    addGrinder,
    adminUpdateGrinder,
    adminDeleteGrinder,
    adminBulkImportGrindersCsv,
    addPost,
    deletePost,
    toggleLikePost,
    addComment,
    addQuestion,
    addExpertAnswer,
    updateExpertAnswer,
    deleteExpertAnswer,
    markBestAnswer,
    addJob,
    addSalaryEntry,
    addMarketListing,
    updateMarketListing,
    markListingSold,
    applyCafe,
    proposeCafeLocation,
    addCafeOffer,
    renewCafeOffer,
    deleteCafeOffer,
    addCafeRating,
    deleteCafeRating,
    replyToCafeRating,
    adminToggleHideCafeRating,
    addJournalEntry,
    addPersonalBean,
    addRecipeToPersonalBean,
    deleteRecipeFromPersonalBean,
    deletePersonalBean,
    verifyVisitStamp,
    getOrCreatePlaceQrCode,
    rotatePlaceQrCode,
    adminFetchMemberPlaceStamps,
    adminRevokeVisitStamp,
    applySupplier,
    proposeSupplierLocation,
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
    adminUpdateMarketListing,
    adminDeleteMarketListing,
    adminSetRoasteryStatus,
    adminDeleteRoastery,
    adminDeleteCrop,
    adminSetCafeStatus,
    adminUpdateCafe,
    updateCafeFeatures,
    adminResolveCafeLocationProposal,
    adminDeleteCafe,
    adminSetSupplierStatus,
    adminUpdateSupplier,
    adminResolveSupplierLocationProposal,
    adminDeleteSupplier,
    adminUpdatePlaceSubscription,
    adminUpdateSupplierSubscription,
    adminSetConsultationStatus,
    adminApprovePremiumRequest,
    adminResolveReport,
    adminToggleVerified,
    adminSetMemberExpert,
    adminResolveExpertRequest,
    adminSetPremiumExpiry,
    adminUpdateMemberPoints,
    adminDeleteMember,
    adminSetBaristaOfTheWeek,
    adminUpdatePaymentConfig,
    adminCreateEvent,
    adminUpdateEvent,
    adminDeleteEvent,
    adminCreateContest,
    adminUpdateContest,
    adminDeleteContest,
    adminCreateLesson,
    adminUpdateLesson,
    adminDeleteLesson,
    adminUpdatePost,
    adminUpdateJob,
    adminDeleteJob,
    adminUpsertStaff,
    adminRemoveStaff,
    submitOwnershipClaim,
    replyToOwnershipClaim,
    adminApproveOwnershipClaim,
    adminRejectOwnershipClaim,
    adminRequestInfoOwnershipClaim,
    adminTransferPlaceOwnership,
    adminRevokePlaceOwnership,
    updatePlaceManagers,
    updateManagedPlace,
    adminCreatePlace,
    adminBulkImportPlacesCsv,
    adminRunOwnershipMigration,
    adminPinTonBonRecords,
    submitPlaceRemovalRequest,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
