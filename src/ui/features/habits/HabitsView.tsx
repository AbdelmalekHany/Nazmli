import { Fragment, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Check, Plus, Trash2 } from "lucide-react";
import type { Habit, HabitLog } from "@/domain/models/batchA";
import { nazmliDb } from "@/infrastructure/db/nazmliDb";
import {
  HabitRepository,
  HabitLogRepository,
} from "@/infrastructure/db/batchARepositories";

const habitRepo = new HabitRepository(nazmliDb);
const logRepo = new HabitLogRepository(nazmliDb);
const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export function HabitsView() {
  const { t } = useTranslation();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [name, setName] = useState("");
  const [list, setList] = useState("Daily");
  const [anchor, setAnchor] = useState(new Date());
  const refresh = async () => {
    setHabits(await habitRepo.getAll());
    setLogs(await logRepo.getAll());
  };
  useEffect(() => {
    void refresh();
  }, []);
  const week = useMemo(() => {
    const s = new Date(anchor);
    s.setDate(anchor.getDate() - ((anchor.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(s);
      d.setDate(s.getDate() + i);
      return d;
    });
  }, [anchor]);
  const done = (habitId: string, key: string) =>
    logs.some((x) => x.habitId === habitId && x.date === key);
  const streak = (habitId: string) => {
    let n = 0;
    const d = new Date();
    for (let i = 0; i < 365; i++) {
      const k = dateKey(d);
      if (done(habitId, k)) {
        n++;
      } else if (i > 0) {
        break;
      }
      d.setDate(d.getDate() - 1);
    }
    return n;
  };
  const consistency = (habit: Habit) => {
    let completed = 0;
    for (const d of week) if (done(habit.id, dateKey(d))) completed++;
    return Math.round((completed / 7) * 100);
  };
  const add = async () => {
    if (!name.trim()) return;
    await habitRepo.put({
      id: `habit-${typeof crypto !== "undefined" && crypto.randomUUID ? crypto.randomUUID() : Date.now()}`,
      name: name.trim(),
      listName: list.trim() || "Daily",
      color: "var(--nz-accent-primary)",
      archived: false,
    });
    setName("");
    await refresh();
  };
  const lists = Array.from(new Set(habits.map((h) => h.listName)));
  return (
    <div className="nz-habits-view space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{t("habits.title")}</h2>
          <p className="text-sm text-[var(--nz-text-muted)]">
            {t("habits.description")}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setAnchor(new Date())}
          className="rounded border px-3 py-2 text-sm"
        >
          {t("habits.today")}
        </button>
      </div>
      <section className="rounded border bg-[var(--nz-bg-surface)] p-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_12rem_auto]">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={t("habits.name")}
            className="rounded border px-3 py-2 text-sm"
          />
          <input
            value={list}
            onChange={(e) => setList(e.target.value)}
            placeholder={t("habits.list")}
            className="rounded border px-3 py-2 text-sm"
          />
          <button
            type="button"
            onClick={() => void add()}
            className="inline-flex items-center justify-center gap-2 rounded bg-[var(--nz-accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--nz-accent-contrast)]"
          >
            <Plus className="h-4 w-4" /> {t("habits.add")}
          </button>
        </div>
      </section>
      <div className="overflow-x-auto rounded border bg-[var(--nz-bg-surface)]">
        <table className="w-full min-w-[680px] text-sm">
          <thead>
            <tr className="border-b">
              <th className="p-3 text-start">{t("habits.habit")}</th>
              {week.map((d) => (
                <th key={dateKey(d)} className="p-3 text-center">
                  {d.toLocaleDateString(undefined, {
                    weekday: "short",
                    day: "numeric",
                  })}
                </th>
              ))}
              <th className="p-3 text-center">{t("habits.streak")}</th>
              <th className="p-3 text-center">{t("habits.consistency")}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {lists.map((listName) => (
              <Fragment key={listName}>
                <tr className="bg-[var(--nz-bg-card-muted)]">
                  <td
                    colSpan={10}
                    className="px-3 py-2 text-xs font-semibold uppercase text-[var(--nz-text-muted)]"
                  >
                    {listName}
                  </td>
                </tr>
                {habits
                  .filter((h) => h.listName === listName)
                  .map((habit) => (
                    <tr key={habit.id} className="border-t">
                      <td className="p-3 font-medium">
                        <span
                          className="me-2 inline-block h-2.5 w-2.5 rounded-full"
                          style={{ background: habit.color }}
                        />{" "}
                        {habit.name}
                      </td>
                      {week.map((d) => {
                        const key = dateKey(d);
                        const checked = done(habit.id, key);
                        return (
                          <td key={key} className="p-2 text-center">
                            <button
                              type="button"
                              aria-label={`${habit.name} ${key}`}
                              onClick={async () => {
                                await logRepo.toggle(habit.id, key);
                                await refresh();
                              }}
                              className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full border ${checked ? "border-[var(--nz-accent-primary)] bg-[var(--nz-accent-primary)] text-[var(--nz-accent-contrast)]" : "hover:bg-[var(--nz-bg-elevated)]"}`}
                            >
                              {checked && <Check className="h-4 w-4" />}
                            </button>
                          </td>
                        );
                      })}
                      <td className="p-3 text-center tabular-nums">
                        {streak(habit.id)} {t("habits.days")}
                      </td>
                      <td className="p-3 text-center tabular-nums">
                        {consistency(habit)}%
                      </td>
                      <td className="p-3 text-end">
                        <button
                          type="button"
                          aria-label={`${t("habits.delete")} ${habit.name}`}
                          onClick={async () => {
                            await habitRepo.delete(habit.id);
                            await refresh();
                          }}
                          className="rounded p-2 text-[var(--nz-status-danger-text)]"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
              </Fragment>
            ))}
          </tbody>
        </table>
        {habits.length === 0 && (
          <p className="p-8 text-center text-sm text-[var(--nz-text-muted)]">
            {t("habits.empty")}
          </p>
        )}
      </div>
    </div>
  );
}
