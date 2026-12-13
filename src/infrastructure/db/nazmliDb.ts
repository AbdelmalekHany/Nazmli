import Dexie, { type EntityTable } from 'dexie';
import type { UserSettings } from '@/domain/models/settings';
import type { Category, Tag, Task } from '@/domain/models/tasks';
import type { Habit, HabitLog, FocusSession } from '@/domain/models/batchA';
import type { Note, Goal } from '@/domain/models/batchB';

export class NazmliDatabase extends Dexie {
  settings!: EntityTable<UserSettings, 'id'>;
  tasks!: EntityTable<Task, 'id'>;
  categories!: EntityTable<Category, 'id'>;
  tags!: EntityTable<Tag, 'id'>;
  habits!: EntityTable<Habit, 'id'>;
  habitLogs!: EntityTable<HabitLog, 'id'>;
  focusSessions!: EntityTable<FocusSession, 'id'>;
  notes!: EntityTable<Note, 'id'>;
  goals!: EntityTable<Goal, 'id'>;

  constructor(databaseName: string = 'nazmli-db') {
    super(databaseName);

    this.version(1).stores({
      settings: 'id, updatedAt',
    });

    this.version(2).stores({
      settings: 'id, updatedAt',
      tasks: 'id, completed, priority, scheduledDate, deadline, categoryId, createdAt, updatedAt, archived',
      categories: 'id, name, createdAt, updatedAt',
      tags: 'id, name, createdAt, updatedAt',
    });

    this.version(3).stores({
      settings: 'id, updatedAt',
      tasks: 'id, completed, priority, scheduledDate, deadline, categoryId, createdAt, updatedAt, archived',
      categories: 'id, name, createdAt, updatedAt',
      tags: 'id, name, createdAt, updatedAt',
      habits: 'id, listName, archived, createdAt',
      habitLogs: 'id, habitId, date, completedAt',
      focusSessions: 'id, mode, linkedTaskId, startedAt, completed',
    });

    this.version(4).stores({
      settings: 'id, updatedAt',
      tasks: 'id, completed, priority, scheduledDate, deadline, categoryId, createdAt, updatedAt, archived',
      categories: 'id, name, createdAt, updatedAt',
      tags: 'id, name, createdAt, updatedAt',
      habits: 'id, listName, archived, createdAt',
      habitLogs: 'id, habitId, date, completedAt',
      focusSessions: 'id, mode, linkedTaskId, startedAt, completed',
      notes: 'id, category, linkedTaskId, linkedGoalId, createdAt, updatedAt',
      goals: 'id, targetDate, completed, createdAt, updatedAt',
    });
  }
}

export const nazmliDb = new NazmliDatabase();
