import {
  AppConfig,
  Cafe,
  CommunityPost,
  ConsultationRequest,
  Contest,
  Crop,
  EventItem,
  ExpertQuestion,
  Grinder,
  JobPosting,
  Lesson,
  Member,
  NotificationItem,
  PassportStamp,
  PersonalBean,
  PremiumPaymentRequest,
  Recipe,
  ReportItem,
  Roastery,
  SalaryEntry,
  Supplier,
  TastingJournalEntry,
  UsedListing,
} from '../types';

// Production mode: Zero demo/seed data. Firestore is the single source of truth.
export const SEED_MEMBERS: Member[] = [];
export const SEED_ROASTERIES: Roastery[] = [];
export const SEED_CROPS: Crop[] = [];
export const SEED_GRINDERS: Grinder[] = [];
export const SEED_RECIPES: Recipe[] = [];
export const SEED_POSTS: CommunityPost[] = [];
export const SEED_QUESTIONS: ExpertQuestion[] = [];
export const SEED_JOBS: JobPosting[] = [];
export const SEED_SALARIES: SalaryEntry[] = [];
export const SEED_MARKET: UsedListing[] = [];
export const SEED_CAFES: Cafe[] = [];
export const SEED_SUPPLIERS: Supplier[] = [];
export const SEED_CONSULTATIONS: ConsultationRequest[] = [];
export const SEED_EVENTS: EventItem[] = [];
export const SEED_CONTESTS: Contest[] = [];
export const SEED_LESSONS: Lesson[] = [];
export const SEED_PERSONAL_BEANS: PersonalBean[] = [];
export const SEED_PASSPORT: PassportStamp[] = [];
export const SEED_JOURNAL: TastingJournalEntry[] = [];
export const SEED_NOTIFICATIONS: NotificationItem[] = [];
export const SEED_REPORTS: ReportItem[] = [];
export const SEED_PREMIUM_REQUESTS: PremiumPaymentRequest[] = [];

export const SEED_CONFIG: AppConfig = {
  baristaOfTheWeekId: '',
  baristaOfTheWeekNote: '',
  nextMemberSeq: 1,
  paymentEnabled: false,
  paymentAccountLabel: '',
};
