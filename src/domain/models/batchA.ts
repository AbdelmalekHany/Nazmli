import { z } from "zod";

export const HabitSchema = z.object({
  id: z.string(),
  name: z.string().min(1).max(100),
  listName: z.string().min(1).max(100).default("Daily"),
  color: z.string().max(30).default("#0f766e"),
  createdAt: z.number(),
  archived: z.boolean().default(false),
});
export type Habit = z.infer<typeof HabitSchema>;

export const HabitLogSchema = z.object({
  id: z.string(),
  habitId: z.string(),
  date: z.string(),
  completedAt: z.number().nullable(),
});
export type HabitLog = z.infer<typeof HabitLogSchema>;

export const FocusSessionSchema = z.object({
  id: z.string(),
  mode: z.enum(["focus", "short", "long"]),
  linkedTaskId: z.string().nullable(),
  plannedSeconds: z.number().int().positive(),
  elapsedSeconds: z.number().int().nonnegative(),
  startedAt: z.number(),
  endedAt: z.number().nullable(),
  completed: z.boolean(),
});
export type FocusSession = z.infer<typeof FocusSessionSchema>;
