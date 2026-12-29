import { JobPosting, SalaryEntry } from '../../types';
import { createEntityStore } from '../storage';
import { SEED_JOBS, SEED_SALARIES } from '../seed';

const jobsStore = createEntityStore<JobPosting>('jobs', SEED_JOBS);
const salariesStore = createEntityStore<SalaryEntry>('salaries', SEED_SALARIES);

export const jobsRepo = {
  list: (): JobPosting[] => jobsStore.getAll(),
  saveAll: (items: JobPosting[]) => jobsStore.saveAll(items),
};

export const salariesRepo = {
  list: (): SalaryEntry[] => salariesStore.getAll(),
  saveAll: (items: SalaryEntry[]) => salariesStore.saveAll(items),
};
