import { afterEach, describe, expect, it } from 'vitest';
import { NazmliDatabase } from '@/infrastructure/db/nazmliDb';
import { DexieSettingsRepository } from '@/infrastructure/db/dexieSettingsRepository';
import { BrowserStorageDurabilityService } from '@/infrastructure/db/storageDurability';

describe('DexieSettingsRepository', () => {
  const openDbs: NazmliDatabase[] = [];

  const createTestDb = () => {
    const db = new NazmliDatabase(
      `nazmli-test-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    );
    openDbs.push(db);
    return db;
  };

  afterEach(async () => {
    while (openDbs.length > 0) {
      const db = openDbs.pop();
      if (db) {
        await db.delete();
      }
    }
  });

  it('creates and returns default settings on first load', async () => {
    const repo = new DexieSettingsRepository(createTestDb());
    const settings = await repo.getSettings();

    expect(settings.id).toBe('default');
    expect(settings.language).toBe('en');
    expect(settings.themeMode).toBe('light');
    expect(settings.textSize).toBe('md');
    expect(settings.reducedMotion).toBe(false);
  });

  it('persists updated settings across repository reloads on the same database', async () => {
    const db = createTestDb();
    const repo1 = new DexieSettingsRepository(db);

    const initial = await repo1.getSettings();
    await repo1.saveSettings({
      ...initial,
      language: 'ar',
      themeMode: 'dark',
      textSize: 'lg',
      reducedMotion: true,
      sidebarCollapsed: true,
    });

    // Simulate reading from a fresh repository instance after app reload
    const repo2 = new DexieSettingsRepository(db);
    const reloaded = await repo2.getSettings();

    expect(reloaded.language).toBe('ar');
    expect(reloaded.themeMode).toBe('dark');
    expect(reloaded.textSize).toBe('lg');
    expect(reloaded.reducedMotion).toBe(true);
    expect(reloaded.sidebarCollapsed).toBe(true);
  });

  it('resets settings back to clean defaults', async () => {
    const db = createTestDb();
    const repo = new DexieSettingsRepository(db);

    const initial = await repo.getSettings();
    await repo.saveSettings({ ...initial, language: 'ar', themeMode: 'dark' });

    const reset = await repo.resetSettings();
    expect(reset.language).toBe('en');
    expect(reset.themeMode).toBe('light');

    const persisted = await repo.getSettings();
    expect(persisted.language).toBe('en');
    expect(persisted.themeMode).toBe('light');
  });
});

describe('BrowserStorageDurabilityService', () => {
  it('returns persisted when navigator.storage.persisted() is true', async () => {
    const service = new BrowserStorageDurabilityService(() => ({
      persisted: async () => true,
      persist: async () => true,
    }));

    const result = await service.ensurePersistentStorage();
    expect(result.state).toBe('persisted');
  });

  it('requests persist() and reports granted state when initially not persisted', async () => {
    const service = new BrowserStorageDurabilityService(() => ({
      persisted: async () => false,
      persist: async () => true,
    }));

    const result = await service.ensurePersistentStorage();
    expect(result.state).toBe('persisted');
  });

  it('reports not-persisted when browser declines persist()', async () => {
    const service = new BrowserStorageDurabilityService(() => ({
      persisted: async () => false,
      persist: async () => false,
    }));

    const result = await service.ensurePersistentStorage();
    expect(result.state).toBe('not-persisted');
  });

  it('reports unsupported cleanly when navigator.storage is missing', async () => {
    const service = new BrowserStorageDurabilityService(() => undefined);
    const result = await service.ensurePersistentStorage();
    expect(result.state).toBe('unsupported');
  });
});
