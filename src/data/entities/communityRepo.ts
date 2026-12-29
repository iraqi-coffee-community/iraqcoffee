import { CommunityPost, ExpertQuestion } from '../../types';
import { createEntityStore } from '../storage';
import { SEED_POSTS, SEED_QUESTIONS } from '../seed';

const postsStore = createEntityStore<CommunityPost>('posts', SEED_POSTS);
const questionsStore = createEntityStore<ExpertQuestion>('questions', SEED_QUESTIONS);

export const postsRepo = {
  list: (): CommunityPost[] => postsStore.getAll(),
  saveAll: (items: CommunityPost[]) => postsStore.saveAll(items),
};

export const questionsRepo = {
  list: (): ExpertQuestion[] => questionsStore.getAll(),
  saveAll: (items: ExpertQuestion[]) => questionsStore.saveAll(items),
};
