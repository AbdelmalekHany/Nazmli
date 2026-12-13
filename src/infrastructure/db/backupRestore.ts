import { BackupSchema, type NazmliBackup } from '@/domain/models/tasks';
import type { NazmliDatabase } from './nazmliDb';

export async function exportNazmliBackup(db: NazmliDatabase): Promise<NazmliBackup> {
  return {
    format: 'nazmli-backup', version: 1, exportedAt: Date.now(),
    settings: await db.settings.toArray(), tasks: await db.tasks.toArray(),
    categories: await db.categories.toArray(), tags: await db.tags.toArray(),
    habits: await db.habits.toArray(), habitLogs: await db.habitLogs.toArray(), focusSessions: await db.focusSessions.toArray(),
    notes: await db.notes.toArray(), goals: await db.goals.toArray(),
  };
}

export function validateNazmliBackup(text: string) {
  try { return BackupSchema.safeParse(JSON.parse(text)); }
  catch { return { success: false, error: null } as const; }
}

export async function restoreNazmliBackup(db: NazmliDatabase, backup: NazmliBackup) {
  await db.transaction('rw', db.settings, db.tasks, db.categories, db.tags, async () => {
    await Promise.all([db.settings.clear(), db.tasks.clear(), db.categories.clear(), db.tags.clear()]);
    if (backup.settings.length) await db.settings.bulkPut(backup.settings as never[]);
    if (backup.tasks.length) await db.tasks.bulkPut(backup.tasks);
    if (backup.categories.length) await db.categories.bulkPut(backup.categories);
    if (backup.tags.length) await db.tags.bulkPut(backup.tags);
  });
  await db.transaction('rw', db.habits, db.habitLogs, db.focusSessions, db.notes, db.goals, async () => {
    await Promise.all([db.habits.clear(), db.habitLogs.clear(), db.focusSessions.clear(), db.notes.clear(), db.goals.clear()]);
    if (backup.habits.length) await db.habits.bulkPut(backup.habits);
    if (backup.habitLogs.length) await db.habitLogs.bulkPut(backup.habitLogs);
    if (backup.focusSessions.length) await db.focusSessions.bulkPut(backup.focusSessions);
    if (backup.notes.length) await db.notes.bulkPut(backup.notes);
    if (backup.goals.length) await db.goals.bulkPut(backup.goals);
  });
}
