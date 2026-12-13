import {
  HabitSchema,
  HabitLogSchema,
  FocusSessionSchema,
  type Habit,
  type FocusSession,
} from "@/domain/models/batchA";
import type { NazmliDatabase } from "./nazmliDb";

const id = (prefix: string) =>
  `${prefix}-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`}`;

export class HabitRepository {
  constructor(private db: NazmliDatabase) {}
  getAll() {
    return this.db.habits.filter((h) => !h.archived).toArray();
  }
  async put(
    habit: Omit<Habit, "createdAt"> & Partial<Pick<Habit, "createdAt">>,
  ) {
    const value = HabitSchema.parse({ createdAt: Date.now(), ...habit });
    await this.db.habits.put(value);
    return value;
  }
  async delete(habitId: string) {
    await this.db.transaction(
      "rw",
      this.db.habits,
      this.db.habitLogs,
      async () => {
        await this.db.habits.delete(habitId);
        await this.db.habitLogs.where("habitId").equals(habitId).delete();
      },
    );
  }
}
export class HabitLogRepository {
  constructor(private db: NazmliDatabase) {}
  getAll() {
    return this.db.habitLogs.toArray();
  }
  async toggle(habitId: string, date: string) {
    const existing = await this.db.habitLogs.where({ habitId, date }).first();
    if (existing) {
      await this.db.habitLogs.delete(existing.id);
      return false;
    }
    const value = HabitLogSchema.parse({
      id: id("log"),
      habitId,
      date,
      completedAt: Date.now(),
    });
    await this.db.habitLogs.put(value);
    return true;
  }
}
export class FocusRepository {
  constructor(private db: NazmliDatabase) {}
  async create(session: Omit<FocusSession, "id" | "startedAt" | "endedAt">) {
    const value = FocusSessionSchema.parse({
      ...session,
      id: id("focus"),
      startedAt: Date.now(),
      endedAt: null,
    });
    await this.db.focusSessions.put(value);
    return value;
  }
  async finish(
    session: FocusSession,
    elapsedSeconds: number,
    completed: boolean,
  ) {
    const value = FocusSessionSchema.parse({
      ...session,
      elapsedSeconds,
      endedAt: Date.now(),
      completed,
    });
    await this.db.focusSessions.put(value);
    return value;
  }
  getAll() {
    return this.db.focusSessions.orderBy("startedAt").reverse().toArray();
  }
}
