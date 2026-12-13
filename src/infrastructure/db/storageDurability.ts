import type {
  IStorageDurabilityService,
  StorageDurabilityInfo,
} from '@/ports/repositories';

interface NavigatorStorageLike {
  persisted?: () => Promise<boolean>;
  persist?: () => Promise<boolean>;
}

export class BrowserStorageDurabilityService implements IStorageDurabilityService {
  private readonly getStorage: () => NavigatorStorageLike | undefined;

  constructor(
    getStorage: () => NavigatorStorageLike | undefined = () =>
      typeof navigator !== 'undefined' ? navigator.storage : undefined,
  ) {
    this.getStorage = getStorage;
  }

  async getPersistenceStatus(): Promise<StorageDurabilityInfo> {
    const storage = this.getStorage();
    if (!storage || typeof storage.persisted !== 'function') {
      return { state: 'unsupported', checkedAt: Date.now() };
    }

    try {
      const isPersisted = await storage.persisted();
      return {
        state: isPersisted ? 'persisted' : 'not-persisted',
        checkedAt: Date.now(),
      };
    } catch {
      return { state: 'unsupported', checkedAt: Date.now() };
    }
  }

  async ensurePersistentStorage(): Promise<StorageDurabilityInfo> {
    const storage = this.getStorage();
    if (!storage) {
      return { state: 'unsupported', checkedAt: Date.now() };
    }

    try {
      if (typeof storage.persisted === 'function') {
        const alreadyPersisted = await storage.persisted();
        if (alreadyPersisted) {
          return { state: 'persisted', checkedAt: Date.now() };
        }
      }

      if (typeof storage.persist === 'function') {
        const granted = await storage.persist();
        return {
          state: granted ? 'persisted' : 'not-persisted',
          checkedAt: Date.now(),
        };
      }

      return { state: 'unsupported', checkedAt: Date.now() };
    } catch {
      return { state: 'unsupported', checkedAt: Date.now() };
    }
  }
}
