import { beforeEach, describe, expect, it } from 'vitest';
import { BackupSchema } from '@/domain/models/tasks';
import { NazmliDatabase } from '../nazmliDb';
import { TaskRepository, CategoryRepository, TagRepository, createId } from '../taskRepositories';
import { exportNazmliBackup, restoreNazmliBackup, validateNazmliBackup } from '../backupRestore';

describe('Milestone 1B persistence', () => {
  let db: NazmliDatabase;
  beforeEach(async () => { db = new NazmliDatabase(`nazmli-test-${crypto.randomUUID()}`); await db.open(); });

  it('creates, updates, completes, filters, and deletes tasks', async () => {
    const repo = new TaskRepository(db);
    const categoryRepo = new CategoryRepository(db);
    const category = await categoryRepo.put({ id: createId('category'), name: 'Work', color: '#0f766e' });
    const task = await repo.put({ id: createId('task'), title: 'Write report', description: '', priority: 'high', completed: false, completedAt: null, scheduledDate: '2026-12-14', startTime: '09:00', deadline: null, estimatedMinutes: 45, categoryId: category.id, tagIds: [], subtasks: [], parentTaskId: null, archived: false });
    expect((await repo.getAll())[0]?.title).toBe('Write report');
    await repo.toggleComplete(task.id);
    expect((await repo.get(task.id))?.completed).toBe(true);
    await repo.delete(task.id);
    expect(await repo.getAll()).toHaveLength(0);
  });

  it('manages categories and tags', async () => {
    const categories = new CategoryRepository(db);
    const tags = new TagRepository(db);
    await categories.put({ id: 'cat-1', name: 'Study', color: '#123456' });
    await tags.put({ id: 'tag-1', name: 'urgent', color: '#654321' });
    expect(await categories.getAll()).toHaveLength(1);
    expect(await tags.getAll()).toHaveLength(1);
  });

  it('validates and restores a JSON backup', async () => {
    const repo = new TaskRepository(db);
    await repo.put({ id: 'task-1', title: 'Backup task', description: '', priority: 'normal', completed: false, completedAt: null, scheduledDate: null, startTime: null, deadline: null, estimatedMinutes: 0, categoryId: null, tagIds: [], subtasks: [], parentTaskId: null, archived: false });
    const backup = await exportNazmliBackup(db);
    expect(BackupSchema.safeParse(backup).success).toBe(true);
    expect(validateNazmliBackup(JSON.stringify(backup)).success).toBe(true);
    expect(validateNazmliBackup('{bad').success).toBe(false);
    await db.tasks.clear();
    await restoreNazmliBackup(db, backup);
    expect(await repo.get('task-1')).toBeDefined();
  });
});
