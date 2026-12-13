import { z } from 'zod';

export const NoteSchema = z.object({
  id: z.string(), title: z.string().min(1).max(200), body: z.string().max(10000).default(''),
  category: z.string().max(100).default(''), tags: z.array(z.string()).default([]),
  linkedTaskId: z.string().nullable().default(null), linkedGoalId: z.string().nullable().default(null),
  createdAt: z.number(), updatedAt: z.number(),
});
export type Note = z.infer<typeof NoteSchema>;

export const MilestoneSchema = z.object({
  id: z.string(), title: z.string().min(1).max(200), completed: z.boolean().default(false),
  completedAt: z.number().nullable().default(null), createdAt: z.number(),
});
export type Milestone = z.infer<typeof MilestoneSchema>;

export const GoalSchema = z.object({
  id: z.string(), title: z.string().min(1).max(200), description: z.string().max(5000).default(''),
  targetDate: z.string().nullable().default(null), completed: z.boolean().default(false),
  linkedTaskIds: z.array(z.string()).default([]), milestones: z.array(MilestoneSchema).default([]),
  createdAt: z.number(), updatedAt: z.number(),
});
export type Goal = z.infer<typeof GoalSchema>;
