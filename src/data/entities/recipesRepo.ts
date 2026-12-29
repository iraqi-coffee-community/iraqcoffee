import { Grinder, Recipe } from '../../types';
import { createEntityStore } from '../storage';
import { SEED_GRINDERS, SEED_RECIPES } from '../seed';

const recipeStore = createEntityStore<Recipe>('recipes', SEED_RECIPES);
const grinderStore = createEntityStore<Grinder>('grinders', SEED_GRINDERS);

export const recipesRepo = {
  list: (): Recipe[] => recipeStore.getAll(),
  saveAll: (items: Recipe[]) => recipeStore.saveAll(items),
};

export const grindersRepo = {
  list: (): Grinder[] => grinderStore.getAll(),
  saveAll: (items: Grinder[]) => grinderStore.saveAll(items),
};
