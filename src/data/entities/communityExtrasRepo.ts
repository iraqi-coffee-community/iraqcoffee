import {
  AppConfig,
  ConsultationRequest,
  Contest,
  EventItem,
  Lesson,
  NotificationItem,
  PassportStamp,
  PersonalBean,
  PremiumPaymentRequest,
  ReportItem,
  Supplier,
  TastingJournalEntry,
} from '../../types';
import { createEntityStore, createSingletonStore } from '../storage';
import {
  SEED_CONFIG,
  SEED_CONSULTATIONS,
  SEED_CONTESTS,
  SEED_EVENTS,
  SEED_JOURNAL,
  SEED_LESSONS,
  SEED_NOTIFICATIONS,
  SEED_PASSPORT_STAMPS,
  SEED_PERSONAL_BEANS,
  SEED_PREMIUM_REQUESTS,
  SEED_REPORTS,
  SEED_SUPPLIERS,
} from '../seed';

export const suppliersRepo = {
  ...(() => {
    const s = createEntityStore<Supplier>('suppliers', SEED_SUPPLIERS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const consultationsRepo = {
  ...(() => {
    const s = createEntityStore<ConsultationRequest>('consultations', SEED_CONSULTATIONS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const eventsRepo = {
  ...(() => {
    const s = createEntityStore<EventItem>('events', SEED_EVENTS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const contestsRepo = {
  ...(() => {
    const s = createEntityStore<Contest>('contests', SEED_CONTESTS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const lessonsRepo = {
  ...(() => {
    const s = createEntityStore<Lesson>('lessons', SEED_LESSONS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const personalBeansRepo = {
  ...(() => {
    const s = createEntityStore<PersonalBean>('personal_beans', SEED_PERSONAL_BEANS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const passportRepo = {
  ...(() => {
    const s = createEntityStore<PassportStamp>('passport_stamps', SEED_PASSPORT_STAMPS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const journalRepo = {
  ...(() => {
    const s = createEntityStore<TastingJournalEntry>('tasting_journal', SEED_JOURNAL);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const notificationsRepo = {
  ...(() => {
    const s = createEntityStore<NotificationItem>('notifications', SEED_NOTIFICATIONS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const reportsRepo = {
  ...(() => {
    const s = createEntityStore<ReportItem>('reports', SEED_REPORTS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const premiumRequestsRepo = {
  ...(() => {
    const s = createEntityStore<PremiumPaymentRequest>('premium_requests', SEED_PREMIUM_REQUESTS);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const blockedUsersRepo = {
  ...(() => {
    const s = createEntityStore<string>('blocked_users', []);
    return { list: s.getAll, saveAll: s.saveAll };
  })(),
};

export const configRepo = createSingletonStore<AppConfig>('app_config', SEED_CONFIG);
