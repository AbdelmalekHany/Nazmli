import {
  UserSettingsSchema,
  createDefaultUserSettings,
  type UserSettings,
} from '@/domain/models/settings';
import type { ISettingsRepository } from '@/ports/repositories';
import { NazmliDatabase } from './nazmliDb';

export class DexieSettingsRepository implements ISettingsRepository {
  private readonly db: NazmliDatabase;

  constructor(db: NazmliDatabase) {
    this.db = db;
  }

  async getSettings(): Promise<UserSettings> {
    const record = await this.db.settings.get('default');
    if (!record) {
      const defaults = createDefaultUserSettings();
      await this.db.settings.put(defaults);
      return defaults;
    }

    const parsed = UserSettingsSchema.safeParse(record);
    if (!parsed.success) {
      const fallback = createDefaultUserSettings();
      await this.db.settings.put(fallback);
      return fallback;
    }

    return parsed.data;
  }

  async saveSettings(settings: UserSettings): Promise<UserSettings> {
    const validated = UserSettingsSchema.parse({
      ...settings,
      id: 'default',
      updatedAt: Date.now(),
    });
    await this.db.settings.put(validated);
    return validated;
  }

  async resetSettings(): Promise<UserSettings> {
    const defaults = createDefaultUserSettings();
    await this.db.settings.put(defaults);
    return defaults;
  }
}
