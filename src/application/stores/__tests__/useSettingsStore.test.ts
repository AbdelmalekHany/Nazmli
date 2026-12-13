import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useSettingsStore } from '@/application/stores/useSettingsStore';
import { domainEventBus } from '@/application/events/eventBus';
import { InMemorySettingsRepository } from '@/infrastructure/db/inMemorySettingsRepository';
import { BrowserStorageDurabilityService } from '@/infrastructure/db/storageDurability';

describe('useSettingsStore', () => {
  let repo: InMemorySettingsRepository;

  beforeEach(async () => {
    domainEventBus.clear();
    repo = new InMemorySettingsRepository();
    const durability = new BrowserStorageDurabilityService(() => ({
      persisted: async () => true,
      persist: async () => true,
    }));

    useSettingsStore.getState().configureAdapters(repo, durability);
    await useSettingsStore.getState().hydrate();
  });

  it('applies RTL direction and Arabic language on documentElement when switched to ar', async () => {
    const listener = vi.fn();
    domainEventBus.on('settings:languageChanged', listener);

    await useSettingsStore.getState().setLanguage('ar');

    expect(document.documentElement.lang).toBe('ar');
    expect(document.documentElement.dir).toBe('rtl');
    expect(listener).toHaveBeenCalledWith({ language: 'ar' });

    await useSettingsStore.getState().setLanguage('en');
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.dir).toBe('ltr');
  });

  it('applies dark theme, text size, and reduced motion attributes and persists them', async () => {
    await useSettingsStore.getState().setThemeMode('dark');
    await useSettingsStore.getState().setTextSize('lg');
    await useSettingsStore.getState().setReducedMotion(true);

    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-text-size')).toBe('lg');
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('true');

    // Re-hydrate from repository to prove persistence
    useSettingsStore.getState().configureAdapters(repo);
    await useSettingsStore.getState().hydrate();

    const reloaded = useSettingsStore.getState().settings;
    expect(reloaded.themeMode).toBe('dark');
    expect(reloaded.textSize).toBe('lg');
    expect(reloaded.reducedMotion).toBe(true);
  });
});
