import { Member } from '../../types';
import { createEntityStore } from '../storage';
import { SEED_MEMBERS } from '../seed';

const store = createEntityStore<Member>('members', SEED_MEMBERS);

export const membersRepo = {
  list: (): Member[] => store.getAll(),
  saveAll: (items: Member[]) => store.saveAll(items),
  getById: (id: string): Member | undefined => store.getAll().find((m) => m.id === id),
};
