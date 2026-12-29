import { Cafe, UsedListing } from '../../types';
import { createEntityStore } from '../storage';
import { SEED_CAFES, SEED_MARKET } from '../seed';

const marketStore = createEntityStore<UsedListing>('market', SEED_MARKET);
const cafesStore = createEntityStore<Cafe>('cafes', SEED_CAFES);

export const marketRepo = {
  list: (): UsedListing[] => marketStore.getAll(),
  saveAll: (items: UsedListing[]) => marketStore.saveAll(items),
};

export const cafesRepo = {
  list: (): Cafe[] => cafesStore.getAll(),
  saveAll: (items: Cafe[]) => cafesStore.saveAll(items),
};
