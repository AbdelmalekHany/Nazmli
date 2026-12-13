import { z } from 'zod';

export const AppLanguageSchema = z.enum(['en', 'ar']);
export type AppLanguage = z.infer<typeof AppLanguageSchema>;

export const ThemeModeSchema = z.enum(['light', 'dark']);
export type ThemeMode = z.infer<typeof ThemeModeSchema>;

export const TextSizeSchema = z.enum(['sm', 'md', 'lg']);
export type TextSize = z.infer<typeof TextSizeSchema>;

export const UserSettingsSchema = z.object({
  id: z.literal('default'),
  language: AppLanguageSchema,
  themeMode: ThemeModeSchema,
  textSize: TextSizeSchema,
  reducedMotion: z.boolean(),
  sidebarCollapsed: z.boolean(),
  updatedAt: z.number().int().nonnegative(),
});

export type UserSettings = z.infer<typeof UserSettingsSchema>;

export function createDefaultUserSettings(now: number = Date.now()): UserSettings {
  return {
    id: 'default',
    language: 'en',
    themeMode: 'light',
    textSize: 'md',
    reducedMotion: false,
    sidebarCollapsed: false,
    updatedAt: now,
  };
}
