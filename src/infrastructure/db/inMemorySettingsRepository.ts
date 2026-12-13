import {
  UserSettingsSchema,
  createDefaultUserSettings,
  type UserSettings,
} from '@/domain/models/settings';
import type { ISettingsRepository } from '@/ports/repositories';

export class InMemorySettingsRepository implements ISettingsRepository {
  private current: UserSettings;

  constructor(initial?: UserSettings) {
    this.current = initial ? { ...initial } : createDefaultUserSettings();
  }

  async getSettings(): Promise<UserSettings> {
    return { ...this.current };
  }

  async saveSettings(settings: UserSettings): Promise<UserSettings> {
    this.current = UserSettingsSchema.parse({
      ...settings,
      id: 'default',
      updatedAt: Date.now(),
    });
    return { ...this.current };
  }

  async resetSettings(): Promise<UserSettings> {
    this.current = createDefaultUserSettings();
    return { ...this.current };
  }
}
