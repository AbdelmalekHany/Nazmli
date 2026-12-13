import { create } from 'zustand';
import {
  createDefaultUserSettings,
  type AppLanguage,
  type TextSize,
  type ThemeMode,
  type UserSettings,
} from '@/domain/models/settings';
import { domainEventBus } from '@/application/events/eventBus';
import type {
  ISettingsRepository,
  IStorageDurabilityService,
  StorageDurabilityInfo,
} from '@/ports/repositories';
import { DexieSettingsRepository } from '@/infrastructure/db/dexieSettingsRepository';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';
import { BrowserStorageDurabilityService } from '@/infrastructure/db/storageDurability';
import i18n, { getLanguageDirection } from '@/ui/i18n';

export function applyDocumentPreferences(settings: UserSettings): void {
  const dir = getLanguageDirection(settings.language);
  if (typeof document !== 'undefined') {
    const root = document.documentElement;
    root.lang = settings.language;
    root.dir = dir;
    root.setAttribute('data-theme', settings.themeMode);
    root.setAttribute('data-text-size', settings.textSize);
    root.setAttribute('data-reduced-motion', String(settings.reducedMotion));
  }

  if (i18n.language !== settings.language) {
    void i18n.changeLanguage(settings.language);
  }
}

export interface SettingsStoreState {
  settings: UserSettings;
  hydrated: boolean;
  isSaving: boolean;
  lastSavedAt: number | null;
  storageDurability: StorageDurabilityInfo;
  repository: ISettingsRepository;
  durabilityService: IStorageDurabilityService;

  configureAdapters: (
    repository: ISettingsRepository,
    durabilityService?: IStorageDurabilityService,
  ) => void;
  hydrate: () => Promise<void>;
  setLanguage: (language: AppLanguage) => Promise<void>;
  setThemeMode: (themeMode: ThemeMode) => Promise<void>;
  setTextSize: (textSize: TextSize) => Promise<void>;
  setReducedMotion: (reducedMotion: boolean) => Promise<void>;
  setSidebarCollapsed: (collapsed: boolean) => Promise<void>;
  requestPersistentStorage: () => Promise<StorageDurabilityInfo>;
  resetToDefaults: () => Promise<void>;
}

const defaultRepo = new DexieSettingsRepository(nazmliDb);
const defaultDurability = new BrowserStorageDurabilityService();

export const useSettingsStore = create<SettingsStoreState>((set, get) => {
  const persistUpdate = async (patch: Partial<UserSettings>) => {
    const previous = get().settings;
    const optimistic: UserSettings = {
      ...previous,
      ...patch,
      id: 'default',
      updatedAt: Date.now(),
    };

    applyDocumentPreferences(optimistic);
    set({ settings: optimistic, isSaving: true });

    try {
      const saved = await get().repository.saveSettings(optimistic);
      set({ settings: saved, isSaving: false, lastSavedAt: saved.updatedAt });
    } catch {
      set({ isSaving: false });
    }
  };

  return {
    settings: createDefaultUserSettings(),
    hydrated: false,
    isSaving: false,
    lastSavedAt: null,
    storageDurability: { state: 'unsupported', checkedAt: 0 },
    repository: defaultRepo,
    durabilityService: defaultDurability,

    configureAdapters: (repository, durabilityService) => {
      set({
        repository,
        ...(durabilityService ? { durabilityService } : {}),
        hydrated: false,
      });
    },

    hydrate: async () => {
      const { repository, durabilityService } = get();
      const loaded = await repository.getSettings();
      applyDocumentPreferences(loaded);
      const durability = await durabilityService.ensurePersistentStorage();
      set({
        settings: loaded,
        hydrated: true,
        lastSavedAt: loaded.updatedAt,
        storageDurability: durability,
      });
    },

    setLanguage: async (language) => {
      await persistUpdate({ language });
      domainEventBus.emit('settings:languageChanged', { language });
    },

    setThemeMode: async (themeMode) => {
      await persistUpdate({ themeMode });
      domainEventBus.emit('settings:themeChanged', { themeMode });
    },

    setTextSize: async (textSize) => {
      await persistUpdate({ textSize });
      domainEventBus.emit('settings:textSizeChanged', { textSize });
    },

    setReducedMotion: async (reducedMotion) => {
      await persistUpdate({ reducedMotion });
    },

    setSidebarCollapsed: async (sidebarCollapsed) => {
      await persistUpdate({ sidebarCollapsed });
    },

    requestPersistentStorage: async () => {
      const durability = await get().durabilityService.ensurePersistentStorage();
      set({ storageDurability: durability });
      return durability;
    },

    resetToDefaults: async () => {
      const defaults = await get().repository.resetSettings();
      applyDocumentPreferences(defaults);
      set({
        settings: defaults,
        lastSavedAt: defaults.updatedAt,
      });
      domainEventBus.emit('settings:reset', { timestamp: Date.now() });
    },
  };
});
