import {
  TaskSchema,
  CategorySchema,
  TagSchema,
  type Task,
  type Category,
  type Tag,
} from '@/domain/models/tasks';
import type { NazmliDatabase } from './nazmliDb';

export class TaskRepository {
  constructor(private readonly db: NazmliDatabase) {}

  getAll() { return this.db.tasks.orderBy('createdAt').reverse().toArray(); }
  async get(id: string) { return this.db.tasks.get(id); }
  async put(task: Omit<Task, 'createdAt' | 'updatedAt'> & Partial<Pick<Task, 'createdAt' | 'updatedAt'>>) {
    const now = Date.now();
    const value = TaskSchema.parse({ ...task, id: task.id, createdAt: task.createdAt ?? now, updatedAt: now, archived: task.archived ?? false });
    await this.db.tasks.put(value);
    return value;
  }
  async delete(id: string) { await this.db.tasks.delete(id); }
  async toggleComplete(id: string) {
    const task = await this.db.tasks.get(id);
    if (!task) return;
    const completed = !task.completed;
    const value = TaskSchema.parse({ ...task, completed, completedAt: completed ? Date.now() : null, updatedAt: Date.now() });
    await this.db.tasks.put(value);
    return value;
  }
}

export class CategoryRepository {
  constructor(private readonly db: NazmliDatabase) {}
  getAll() { return this.db.categories.toArray(); }
  async put(category: Omit<Category, 'createdAt' | 'updatedAt'> & Partial<Pick<Category, 'createdAt' | 'updatedAt'>>) {
    const now = Date.now();
    const value = CategorySchema.parse({ ...category, id: category.id, createdAt: category.createdAt ?? now, updatedAt: now });
    await this.db.categories.put(value); return value;
  }
  async delete(id: string) { await this.db.categories.delete(id); }
}

export class TagRepository {
  constructor(private readonly db: NazmliDatabase) {}
  getAll() { return this.db.tags.toArray(); }
  async put(tag: Omit<Tag, 'createdAt' | 'updatedAt'> & Partial<Pick<Tag, 'createdAt' | 'updatedAt'>>) {
    const now = Date.now();
    const value = TagSchema.parse({ ...tag, id: tag.id, createdAt: tag.createdAt ?? now, updatedAt: now });
    await this.db.tags.put(value); return value;
  }
  async delete(id: string) { await this.db.tags.delete(id); }
}

export function createId(prefix: 'task' | 'category' | 'tag' = 'task') {
  const random = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${prefix}-${random}`;
}
