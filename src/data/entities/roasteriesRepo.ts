import { Crop, Roastery } from '../../types';
import { createEntityStore } from '../storage';
import { SEED_CROPS, SEED_ROASTERIES } from '../seed';

const roasteryStore = createEntityStore<Roastery>('roasteries', SEED_ROASTERIES);
const cropStore = createEntityStore<Crop>('crops', SEED_CROPS);

export const roasteriesRepo = {
  list: (): Roastery[] => {
    const items = roasteryStore.getAll();
    // Always keep Official Sponsor (TonBon) first
    return [...items].sort((a, b) => Number(Boolean(b.isOfficialSponsor)) - Number(Boolean(a.isOfficialSponsor)));
  },
  saveAll: (items: Roastery[]) => roasteryStore.saveAll(items),
};

export const cropsRepo = {
  list: (): Crop[] => cropStore.getAll(),
  saveAll: (items: Crop[]) => cropStore.saveAll(items),
};
