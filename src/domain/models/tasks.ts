import { z } from 'zod';
import { HabitSchema, HabitLogSchema, FocusSessionSchema } from './batchA';
import { NoteSchema, GoalSchema } from './batchB';

export const TaskPrioritySchema = z.enum(['low', 'normal', 'high', 'urgent']);
export type TaskPriority = z.infer<typeof TaskPrioritySchema>;

export const SubtaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(200),
  completed: z.boolean(),
});
export type Subtask = z.infer<typeof SubtaskSchema>;

export const TaskSchema = z.object({
  id: z.string(),
  title: z.string().min(1).max(300),
  description: z.string().max(5000).default(''),
  priority: TaskPrioritySchema,
  completed: z.boolean(),
  completedAt: z.number().nullable().default(null),
  scheduledDate: z.string().nullable().default(null),
  startTime: z.string().nullable().default(null),
  deadline: z.string().nullable().default(null),
  estimatedMinutes: z.number().int().nonnegative().default(0),
  categoryId: z.string().nullable().default(null),
  tagIds: z.array(z.string()).default([]),
  subtasks: z.array(SubtaskSchema).default([]),
  parentTaskId: z.string().nullable().default(null),
  createdAt: z.number(),
  updatedAt: z.number(),
  archived: z.boolean().default(false),
});
export type Task = z.infer<typeof TaskSchema>;

export const CategorySchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  color: z.string().max(30),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Category = z.infer<typeof CategorySchema>;

export const TagSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  color: z.string().max(30),
  createdAt: z.number(),
  updatedAt: z.number(),
});
export type Tag = z.infer<typeof TagSchema>;

export const BackupSchema = z.object({
  format: z.literal('nazmli-backup'),
  version: z.literal(1),
  exportedAt: z.number(),
  settings: z.array(z.record(z.unknown())).default([]),
  tasks: z.array(TaskSchema).default([]),
  categories: z.array(CategorySchema).default([]),
  tags: z.array(TagSchema).default([]),
  habits: z.array(HabitSchema).default([]),
  habitLogs: z.array(HabitLogSchema).default([]),
  focusSessions: z.array(FocusSessionSchema).default([]),
  notes: z.array(NoteSchema).default([]),
  goals: z.array(GoalSchema).default([]),
});
export type NazmliBackup = z.infer<typeof BackupSchema>;
