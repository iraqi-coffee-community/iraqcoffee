export type Language = 'ar' | 'ku' | 'en';

export type UserRoleMode = 'guest' | 'member' | 'admin';

export type MemberCategory =
  | 'محب للقهوة'
  | 'هوم باريستا'
  | 'باريستا'
  | 'حمّاص'
  | 'صاحب كافيه أو مطعم'
  | 'خبير أو مستشار';

export type ExpertSpecialty = 'تحميص' | 'إسبريسو' | 'تحضير' | 'ماء' | 'مكائن';

export type MemberLevel = 'مبتدئ' | 'متمرس' | 'محترف' | 'خبير';

export type IraqiGovernorate =
  | 'بغداد'
  | 'البصرة'
  | 'نينوى'
  | 'أربيل'
  | 'السليمانية'
  | 'دهوك'
  | 'كركوك'
  | 'النجف'
  | 'كربلاء'
  | 'بابل'
  | 'الأنبار'
  | 'ديالى'
  | 'ذي قار'
  | 'ميسان'
  | 'المثنى'
  | 'القادسية'
  | 'واسط'
  | 'صلاح الدين'
  | 'حلبجة';

export interface Member {
  id: string;
  memberNumber: string; // IQC-000001
  fullName: string;
  category: MemberCategory;
  governorate: IraqiGovernorate;
  workplace: string;
  bio: string;
  phone: string; // PRIVATE: visible only to owner & admins
  email?: string; // PRIVATE: visible only to owner & admins
  consentTonBonContact: boolean;
  photo?: string;
  portfolioPhotos: string[];
  lookingForWork: boolean;
  gearList: string[];
  points: number;
  verified: boolean;
  premiumUntil?: string; // ISO date string YYYY-MM-DD
  isAdmin?: boolean;
  isExpert?: boolean;
  expertSpecialties?: ExpertSpecialty[];
  createdAt: string;
}

export type PlaceEntityType = 'cafe' | 'supplier' | 'roastery';
export type PlaceStatus = 'draft' | 'pending' | 'approved' | 'rejected';
export type PlaceOwnershipStatus = 'unclaimed' | 'claim_pending' | 'claimed';
export type CafeType = 'كافيه مختص' | 'كافيه وحلويات' | 'محمصة وبار';
export type ClaimApplicantRole = 'مالك' | 'مدير';
export type OwnershipClaimStatus = 'pending' | 'info_requested' | 'approved' | 'rejected';

export interface OwnershipClaim {
  id: string;
  entityType: PlaceEntityType;
  entityId: string;
  entityName: string;
  applicantUid: string;
  applicantName: string;
  applicantMemberNumber: string;
  applicantRole: ClaimApplicantRole;
  phone: string; // PRIVATE: Admin & applicant only
  instagram?: string;
  note?: string;
  proofImage?: string; // PRIVATE: Admin & applicant only
  status: OwnershipClaimStatus;
  adminNote?: string;
  applicantReply?: string;
  reviewedByUid?: string;
  createdAt: string;
  updatedAt?: string;
}

export type PlaceAuditAction =
  | 'create'
  | 'update'
  | 'claim_approved'
  | 'ownership_transferred'
  | 'ownership_revoked'
  | 'managers_updated'
  | 'status_changed'
  | 'migration_unclaimed';

export interface PlaceAuditLog {
  id: string;
  entityType: PlaceEntityType;
  entityId: string;
  entityName: string;
  actorUid: string;
  actorName: string;
  action: PlaceAuditAction;
  summary: string;
  changedFields: string[];
  createdAt: string;
}

export type PlaceSubscriptionStatus = 'unclaimed' | 'trial' | 'active' | 'expired' | 'exempt';

export interface Roastery {
  id: string;
  name: string;
  city: IraqiGovernorate;
  about: string;
  phone: string;
  instagram: string;
  address: string;
  lat?: number;
  lng?: number;
  proposedLat?: number;
  proposedLng?: number;
  proposedLocationAt?: string;
  logoText: string;
  logoImage?: string;
  coverImage?: string;
  onlineOnly?: boolean;
  isOfficialSponsor?: boolean;
  ownerUid?: string | null;
  addedByAdminUid?: string;
  ownership?: PlaceOwnershipStatus;
  managers?: string[];
  claimedAt?: string;
  monthlyPlanIQD?: number;
  subscriptionStatus?: PlaceSubscriptionStatus;
  trialEndsAt?: string;
  subscriptionEndsAt?: string;
  subscriptionLabel?: string;
  reminder14SentFor?: string;
  reminder3SentFor?: string;
  storedOwnership?: PlaceOwnershipStatus;
  storedSubscriptionStatus?: PlaceSubscriptionStatus;
  storedIsOfficialSponsor?: boolean;
  status: PlaceStatus;
  createdAt: string;
}

export type CropRoastLevel = 'فاتح' | 'متوسط فاتح' | 'متوسط' | 'متوسط غامق' | 'غامق';
export type CropSuitableFor = 'فلتر' | 'إسبريسو' | 'أومني';

export interface Crop {
  id: string;
  roasteryId: string;
  name: string;
  origin?: string;
  region?: string;
  producer?: string;
  process?: string;
  variety?: string;
  altitude?: string;
  roastLevel?: CropRoastLevel;
  suitableFor?: CropSuitableFor;
  tastingNotes?: string[];
  cupScore?: number;
  priceIQD?: number;
  weightGrams?: number;
  description?: string;
  photo?: string;
  photoThumb?: string;
  photos?: string[];
  authorId?: string;
  purchaseUrl?: string;
  status?: 'draft' | 'published';
  available: boolean;
  createdAt?: string;
}

export type GrinderType = 'يدوية' | 'كهربائية' | 'تجارية';

export type GrinderRangeMethodKey =
  | 'espresso'
  | 'moka'
  | 'aeropress'
  | 'pour_over'
  | 'chemex'
  | 'french_press'
  | 'cold_brew';

export interface GrinderMethodRange {
  min?: string;
  max?: string;
}

export type GrinderRanges = Partial<Record<GrinderRangeMethodKey, GrinderMethodRange>>;

export interface Grinder {
  id: string;
  name: string;
  brand: string;
  type: GrinderType;
  photo?: string;
  photoThumb?: string;
  addedByMemberId: string;
  unit?: string;
  clicksPerRotation?: string;
  ranges?: GrinderRanges;
  note?: string;
  sourceType?: string;
  sourceUrl?: string;
}

export type BrewMethod =
  | 'V60'
  | 'Chemex'
  | 'AeroPress'
  | 'Espresso'
  | 'French Press'
  | 'Kalita'
  | 'Moka'
  | 'Cold Brew'
  | 'قهوة عربية / تركية';

export interface Recipe {
  id: string;
  authorId: string;
  authorName?: string;
  title: string;
  cropId?: string;
  customCoffeeName?: string;
  method: BrewMethod;
  doseGrams: number;
  yieldGrams?: number;
  yieldGramsMax?: number;
  waterMl: number;
  tempC: number;
  timeDisplay: string;
  grinderId: string;
  customGrinderName?: string;
  grindSetting: string;
  steps: string[];
  photo?: string;
  photoThumb?: string;
  createdAt: string;
}

export interface PrivateRecipe {
  id: string;
  ownerId: string;
  title: string;
  cropId?: string;
  customCoffeeName?: string;
  method: BrewMethod;
  doseGrams: number;
  yieldGrams?: number;
  yieldGramsMax?: number;
  waterMl: number;
  tempC: number;
  timeDisplay: string;
  grinderId?: string;
  customGrinderName?: string;
  grindSetting: string;
  steps: string[];
  notes?: string;
  rating?: number;
  createdAt: string;
  updatedAt?: string;
}

export interface PostComment {
  id: string;
  authorId: string;
  content: string;
  createdAt: string;
}

export interface CommunityPost {
  id: string;
  authorId: string;
  content: string;
  photo?: string;
  likes: string[];
  comments: PostComment[];
  createdAt: string;
}

export interface ExpertAnswer {
  id: string;
  expertId: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ExpertQuestion {
  id: string;
  authorId: string;
  title: string;
  details: string;
  answers: ExpertAnswer[];
  bestAnswerId?: string;
  createdAt: string;
}

export interface ExpertRequest {
  id: string;
  memberId: string;
  memberName: string;
  memberNumber: string;
  specialties: ExpertSpecialty[];
  certificates: string;
  experience: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface JobPosting {
  id: string;
  authorId: string;
  cafeId?: string;
  type: 'opening' | 'shift';
  title: string;
  placeName: string;
  governorate: IraqiGovernorate;
  salaryText: string;
  shiftDate?: string;
  description: string;
  contact: string;
  status?: 'draft' | 'published';
  createdAt: string;
}

export interface SalaryEntry {
  id: string;
  governorate: IraqiGovernorate;
  role: string;
  monthlyIQD: number;
  experienceYears: number;
  createdAt: string;
}

export type ListingStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'sold';

export interface UsedListing {
  id: string;
  sellerId: string;
  title: string;
  description: string;
  priceIQD: number;
  governorate: IraqiGovernorate;
  photos: string[];
  contact: string;
  status: ListingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface CafeRating {
  id: string;
  cafeId?: string;
  memberId: string;
  authorName?: string;
  authorGovernorate?: string;
  coffee: number; // 1-5
  service: number; // 1-5
  place: number; // 1-5
  note?: string;
  ownerReply?: string;
  ownerReplyAt?: string;
  hidden?: boolean;
  stampId?: string;
  hasVisitStamp?: boolean; // True when backed by a verified visit stamp (12.أ / 12.د)
  verifiedVisit?: boolean; // True when backed by a QR+GPS verified visit ("زيارة مؤكدة" — 12.أ)
  createdAt: string;
  updatedAt?: string;
}

export interface CafeOffer {
  id: string;
  title: string;
  details: string;
  discountLabel?: string;
  memberCardRequired?: boolean;
  validUntil?: string;
  createdAt: string;
}

export type CafePlan = 'free' | 'premium';

export type CafeFeatureCode =
  | 'garden'
  | 'outdoor_seating'
  | 'parking'
  | 'family_section'
  | 'kids_area'
  | 'private_rooms'
  | 'prayer_room'
  | 'wheelchair'
  | 'wifi'
  | 'power_outlets'
  | 'quiet_study'
  | 'meeting_room'
  | 'specialty_coffee'
  | 'v60'
  | 'espresso'
  | 'cold_brew'
  | 'decaf'
  | 'plant_milk'
  | 'beans_retail'
  | 'food'
  | 'desserts'
  | 'delivery'
  | 'drive_thru'
  | 'card_payment'
  | 'reservation'
  | 'board_games'
  | 'sports_screens'
  | 'shisha';

export type CafeSmokingPolicy = 'none' | 'outdoor' | 'separate' | 'allowed';

/** 7 entries ordered Saturday (0) through Friday (6). Each entry: '', 'closed', '24h', or 'HH:MM-HH:MM'. */
export type CafeHours = [string, string, string, string, string, string, string];

export interface CafeMenuSection {
  id: string;
  name: string;
}

export interface CafeMenuItem {
  id: string;
  sectionId: string;
  name: string;
  description: string;
  priceIQD: number;
  photo: string;
  available: boolean;
}

export interface CafeMenu {
  cafeId: string;
  sections: CafeMenuSection[];
  items: CafeMenuItem[];
  updatedByUid: string;
  updatedAt: string;
  updatedAtMs: number;
}

export type CafeOpsLogType =
  | 'opening'
  | 'closing'
  | 'dialin'
  | 'temps_water'
  | 'cleaning_weekly'
  | 'cleaning_monthly'
  | 'waste';

export interface CafeOpsConfig {
  cafeId: string;
  startedByUid: string;
  startedAt: string;
  startedAtMs: number;
  trialEndsAt: string;
  trialEndsAtMs: number;
  subscriptionEndsAt?: string;
  subscriptionEndsAtMs?: number;
  updatedAt: string;
  updatedAtMs: number;
}

export interface CafeOpsLog {
  id: string;
  type: CafeOpsLogType;
  dayNumber: number;
  byUid: string;
  byName: string;
  data: Record<string, unknown>;
  note?: string;
  createdAt: string;
  createdAtMs: number;
}

export interface CafeOpsShift {
  id: string;
  memberUid: string;
  dayNumber: number;
  start: string;
  end: string;
  note?: string;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
}

export interface CafeOpsAttendance {
  id: string;
  memberUid: string;
  dayNumber: number;
  inAt: string;
  inAtMs: number;
  outAt?: string;
  outAtMs?: number;
  correctedByUid?: string;
  correctedAt?: string;
}

export interface CafeOpsStaffNote {
  id: string;
  memberUid: string;
  text: string;
  byUid: string;
  createdAt: string;
  createdAtMs: number;
}

export interface Cafe {
  id: string;
  name: string;
  governorate: IraqiGovernorate;
  neighborhood: string;
  about: string;
  specialty: string;
  cafeType?: CafeType;
  plan?: CafePlan; // free by default; changeable ONLY by Super Admin (10ج.د)
  publicPhone?: string; // Public phone for customers & delivery
  parentCafeId?: string; // Links branch cafes to a main cafe
  photo?: string;
  photoThumb?: string;
  ratings: CafeRating[];
  status?: PlaceStatus;
  ownerMemberId?: string | null;
  addedByAdminUid?: string;
  ownership?: PlaceOwnershipStatus;
  managers?: string[];
  ownerPhone?: string; // PRIVATE: visible only to owner & admins for ownership verification
  instagram?: string;
  lat?: number;
  lng?: number;
  proposedLat?: number;
  proposedLng?: number;
  proposedLocationAt?: string;
  features?: CafeFeatureCode[];
  smoking?: CafeSmokingPolicy;
  hours?: CafeHours;
  offers?: CafeOffer[];
  createdAt?: string;
}

export interface SavedCafeEntry {
  cafeId: string;
  ownerUid: string;
  createdAt: string;
}

export type CafeTeamRole = 'barista' | 'head_barista' | 'trainee';

export type CafeTeamStatus = 'pending' | 'active' | 'declined';

export interface CafeTeamMember {
  id: string;
  cafeId: string;
  cafeName: string;
  memberUid: string;
  memberName?: string;
  memberPhoto?: string;
  role: CafeTeamRole;
  status: CafeTeamStatus;
  invitedByUid: string;
  createdAt: string;
  updatedAt: string;
}

export type SupplierCategory = 'بن ومحاصيل' | 'تغليف وأكواب' | 'أثاث وديكور' | 'مكائن ومعدات';

export type SupplierPostType = 'عرض خاص' | 'وصل حديثاً' | 'خدمة';

export interface SupplierPost {
  id: string;
  type: SupplierPostType;
  title: string;
  details: string;
  priceIQD?: number;
  createdAt: string;
}

export type SupplierSubscriptionStatus = PlaceSubscriptionStatus;

export interface Supplier {
  id: string;
  name: string;
  category: SupplierCategory;
  governorate: IraqiGovernorate;
  address?: string;
  about: string;
  contact: string;
  ownerMemberId?: string | null;
  addedByAdminUid?: string;
  ownership?: PlaceOwnershipStatus;
  managers?: string[];
  claimedAt?: string; // ISO YYYY-MM-DD when owner claimed the page
  ownerPhone?: string; // PRIVATE: visible only to owner & admins for verification
  lat?: number;
  lng?: number;
  proposedLat?: number;
  proposedLng?: number;
  proposedLocationAt?: string;
  monthlyPlanIQD: number;
  subscriptionStatus?: PlaceSubscriptionStatus;
  trialEndsAt?: string; // ISO YYYY-MM-DD (3 months free starting from ownership claim or approval)
  subscriptionEndsAt?: string; // ISO YYYY-MM-DD (admin-configured paid plan)
  subscriptionLabel?: string; // e.g. 'شهرياً' / 'ربع سنوي' / 'سنوياً'
  reminder14SentFor?: string;
  reminder3SentFor?: string;
  storedOwnership?: PlaceOwnershipStatus;
  storedSubscriptionStatus?: PlaceSubscriptionStatus;
  posts?: SupplierPost[];
  status: PlaceStatus;
  createdAt: string;
}

export interface ConsultationRequest {
  id: string;
  memberId: string;
  applicantName: string;
  governorate: IraqiGovernorate;
  budgetRange: string;
  concept: string;
  phone: string;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface EventItem {
  id: string;
  title: string;
  date: string;
  time: string;
  startTime?: string;
  endTime?: string;
  governorate: IraqiGovernorate;
  location: string;
  lat?: number;
  lng?: number;
  priceIQD?: number;
  capacity?: number;
  registrationUrl?: string;
  photo?: string;
  photoThumb?: string;
  description: string;
  status?: 'draft' | 'published';
  attendeeIds: string[];
  attendeesCount?: number;
}

export interface ContestEntry {
  id: string;
  memberId: string;
  title: string;
  note: string;
  photo?: string;
  voterIds: string[];
  votesCount?: number;
}

export interface Contest {
  id: string;
  title: string;
  category: 'لاتيه آرت' | 'وصفات تقطير' | 'إسبريسو';
  prize: string;
  startDate?: string;
  deadline: string;
  description: string;
  rules?: string;
  bannerImage?: string;
  bannerThumb?: string;
  active: boolean;
  status?: 'draft' | 'published';
  entries: ContestEntry[];
}

export interface Lesson {
  id: string;
  title: string;
  level: MemberLevel;
  durationMin: number;
  instructor: string;
  summary: string;
  body: string[];
  photo?: string;
  photoThumb?: string;
  videoUrl?: string;
  status?: 'draft' | 'published';
}

export interface PersonalBeanRecipe {
  id: string;
  method: BrewMethod;
  grindSetting: string;
  doseGrams?: number;
  waterMl?: number;
  tempC?: number;
  timeDisplay?: string;
  rating: number;
  notes: string;
  createdAt: string;
}

export interface PersonalBean {
  id: string;
  ownerId: string;
  beanName: string;
  roasteryName: string;
  grindSetting: string;
  method: BrewMethod;
  rating: number;
  notes: string;
  recipes?: PersonalBeanRecipe[];
  createdAt: string;
}

export type VisitVerificationMethod = 'gps' | 'qr_gps';

export interface PassportStamp {
  id: string;
  ownerId: string;
  targetType: 'cafe' | 'roastery';
  targetId: string;
  targetName: string;
  governorate: IraqiGovernorate;
  stampedAt: string;
  verifiedMethod?: VisitVerificationMethod;
  qrVerified?: boolean;
  distanceMeters?: number;
  accuracyMeters?: number;
  revoked?: boolean;
  revokedAt?: string;
  revokedByUid?: string;
  dayKey?: number;
}

export interface VisitVerificationRecord {
  id: string; // `${targetType}_${targetId}_${memberUid}`
  memberUid: string;
  memberName?: string;
  targetType: 'cafe' | 'roastery';
  targetId: string;
  targetName: string;
  governorate: IraqiGovernorate;
  visitCount: number;
  hasVerifiedVisit: boolean;
  hasQrVerifiedVisit: boolean;
  lastStampedAt: string;
  latestStampId?: string;
}

export interface PlaceQrCodeRecord {
  id: string; // `${entityType}_${entityId}`
  entityType: 'cafe' | 'roastery';
  entityId: string;
  token: string;
  rotatedAt: string;
  rotatedByUid: string;
}

export interface TastingJournalEntry {
  id: string;
  memberId: string;
  cafeId?: string;
  cafeName?: string;
  coffeeName: string;
  roasterName: string;
  method: BrewMethod;
  acidity: number; // 1-5
  sweetness: number; // 1-5
  body: number; // 1-5
  overall: number; // 1-5
  notes: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  recipientId: string;
  type: 'comment' | 'answer' | 'job' | 'approval' | 'system';
  title: string;
  body: string;
  read: boolean;
  targetScreen?: ScreenRoute;
  createdAt: string;
}

export interface ReportItem {
  id: string;
  reporterId: string;
  targetType:
    | 'member'
    | 'post'
    | 'comment'
    | 'listing'
    | 'cafe_rating'
    | 'cafe'
    | 'supplier'
    | 'roastery'
    | 'place_removal';
  targetId: string;
  targetLabel: string;
  reason: string;
  status: 'pending' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface PremiumPaymentRequest {
  id: string;
  memberId: string;
  paymentMethod: 'تحويل ماستركارد' | 'نقدي في نقطة استلام';
  referenceCode: string;
  governorate: IraqiGovernorate;
  amountIQD: number;
  status: 'pending' | 'approved' | 'rejected';
  createdAt: string;
}

export interface AppConfig {
  baristaOfTheWeekId: string;
  baristaOfTheWeekNote: string;
  nextMemberSeq: number;
  paymentEnabled?: boolean;
  paymentAccountLabel?: string;
}

export type MainTab = 'home' | 'recipes' | 'community' | 'jobs' | 'tools';

export type AdminPermission =
  | 'manage_cafes'
  | 'manage_market'
  | 'manage_suppliers'
  | 'manage_roasteries'
  | 'manage_content'
  | 'manage_members'
  | 'manage_consultations_reports';

export type AdminRole = 'super_admin' | 'moderator';

export interface AdminStaffRecord {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  permissions: AdminPermission[];
  grantedAt: string;
  grantedByUid?: string;
}

export interface AdminAccessProfile {
  isSuperAdmin: boolean;
  isAdmin: boolean;
  role: AdminRole | 'none';
  permissions: AdminPermission[];
}

export type AdminPanelTab = 'requests' | 'claims' | 'manage' | 'members' | 'tonbon' | 'staff';

export type ScreenRoute =
  | { name: 'home' }
  | { name: 'recipes'; cropId?: string; recipeId?: string; grinderId?: string; subTab?: 'recipes' | 'notebook' | 'grinders' }
  | { name: 'community'; subTab?: 'posts' | 'ask' }
  | { name: 'jobs'; subTab?: 'openings' | 'shifts' | 'seekers' | 'baristas' | 'salaries' }
  | { name: 'tools'; subTab?: 'ratio' | 'cost' | 'timer' | 'dialin' | 'water' | 'mybeans'; recipeId?: string }
  | { name: 'roasteries'; roasteryId?: string; cropId?: string }
  | { name: 'market' }
  | { name: 'cafes'; cafeId?: string; subView?: 'menu' | 'ops' }
  | { name: 'favorites' }
  | { name: 'suppliers'; supplierId?: string }
  | { name: 'consultations' }
  | { name: 'events' }
  | { name: 'contests' }
  | { name: 'lessons' }
  | { name: 'leaderboard' }
  | { name: 'premium' }
  | { name: 'passport' }
  | { name: 'journal' }
  | { name: 'glossary' }
  | { name: 'templates' }
  | { name: 'invite' }
  | { name: 'notifications' }
  | { name: 'profile'; memberId?: string }
  | { name: 'privacy' }
  | { name: 'blocked' }
  | { name: 'admin' }
  | { name: 'not_found'; path?: string };
