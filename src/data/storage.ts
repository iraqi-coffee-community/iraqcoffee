const STORAGE_PREFIX = 'iqc_v1_';

/**
 * Clean localStorage entity store wrapper.
 * To swap for Supabase / Postgres later, replace the implementation of these
 * CRUD helpers per entity repository while keeping the repository interfaces identical.
 */
export interface EntityStore<T> {
  getAll(): T[];
  saveAll(items: T[]): void;
  reset(): T[];
}

export function createEntityStore<T>(entityKey: string, seedData: T[]): EntityStore<T> {
  const fullKey = `${STORAGE_PREFIX}${entityKey}`;

  const getAll = (): T[] => {
    try {
      const raw = localStorage.getItem(fullKey);
      if (!raw) {
        localStorage.setItem(fullKey, JSON.stringify(seedData));
        return structuredClone(seedData);
      }
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed as T[];
      return structuredClone(seedData);
    } catch {
      return structuredClone(seedData);
    }
  };

  const saveAll = (items: T[]): void => {
    try {
      localStorage.setItem(fullKey, JSON.stringify(items));
    } catch {
      // Ignore storage quota limits gracefully
    }
  };

  const reset = (): T[] => {
    const fresh = structuredClone(seedData);
    saveAll(fresh);
    return fresh;
  };

  return { getAll, saveAll, reset };
}

export function createSingletonStore<T>(entityKey: string, seedValue: T): {
  get(): T;
  set(value: T): void;
} {
  const fullKey = `${STORAGE_PREFIX}${entityKey}`;

  const get = (): T => {
    try {
      const raw = localStorage.getItem(fullKey);
      if (!raw) {
        localStorage.setItem(fullKey, JSON.stringify(seedValue));
        return structuredClone(seedValue);
      }
      return JSON.parse(raw) as T;
    } catch {
      return structuredClone(seedValue);
    }
  };

  const set = (value: T): void => {
    try {
      localStorage.setItem(fullKey, JSON.stringify(value));
    } catch {
      // Ignore storage quota limits gracefully
    }
  };

  return { get, set };
}
