import type { UserSettings } from '@/domain/models/settings';

export interface ISettingsRepository {
  getSettings(): Promise<UserSettings>;
  saveSettings(settings: UserSettings): Promise<UserSettings>;
  resetSettings(): Promise<UserSettings>;
}

export type StoragePersistenceState = 'persisted' | 'not-persisted' | 'unsupported';

export interface StorageDurabilityInfo {
  state: StoragePersistenceState;
  checkedAt: number;
}

export interface IStorageDurabilityService {
  ensurePersistentStorage(): Promise<StorageDurabilityInfo>;
  getPersistenceStatus(): Promise<StorageDurabilityInfo>;
}

/**
 * Replaceable repository port marker for future domain aggregates (Milestones 1B+).
 */
export interface IRepository<TEntity, TId = string> {
  getById(id: TId): Promise<TEntity | undefined>;
  getAll(): Promise<TEntity[]>;
  put(entity: TEntity): Promise<TEntity>;
  delete(id: TId): Promise<void>;
}
