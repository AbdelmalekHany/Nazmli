import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  CalendarDays,
  CheckCircle2,
  Clock3,
  Flame,
  Plus,
  Target,
  ArrowRight,
  Timer,
} from "lucide-react";
import type { Task } from "@/domain/models/tasks";
import type { Habit, HabitLog, FocusSession } from "@/domain/models/batchA";
import type { NavSectionId } from "@/domain/models/navigation";
import { nazmliDb } from "@/infrastructure/db/nazmliDb";
import { HabitLogRepository } from "@/infrastructure/db/batchARepositories";
import { AppIcon } from "@/ui/design-system/AppIcon";

const dateKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const logRepo = new HabitLogRepository(nazmliDb);

export function DashboardView({
  onNavigate,
}: {
  onNavigate: (section: NavSectionId) => void;
}) {
  const { t, i18n } = useTranslation();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [sessions, setSessions] = useState<FocusSession[]>([]);
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    let alive = true;
    const load = async () => {
      const [ts, hs, ls, fs] = await Promise.all([
        nazmliDb.tasks.toArray(),
        nazmliDb.habits.toArray(),
        nazmliDb.habitLogs.toArray(),
        nazmliDb.focusSessions.toArray(),
      ]);
      if (alive) {
        setTasks(ts);
        setHabits(hs.filter((h) => !h.archived));
        setLogs(ls);
        setSessions(fs);
      }
    };
    void load();
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => {
      alive = false;
      window.clearInterval(timer);
    };
  }, []);

  const today = dateKey(now);
  const todayTasks = tasks.filter(
    (x) =>
      !x.archived &&
      (x.scheduledDate === today || x.deadline?.startsWith(today)),
  );
  const completed = todayTasks.filter((x) => x.completed).length;
  const remaining = todayTasks.length - completed;
  const progress = todayTasks.length
    ? Math.round((completed / todayTasks.length) * 100)
    : 0;
  const next = [...todayTasks]
    .filter((x) => !x.completed)
    .sort((a, b) =>
      (a.startTime || "99:99").localeCompare(b.startTime || "99:99"),
    )[0];
  const upcoming = [...tasks]
    .filter(
      (x) => !x.completed && !x.archived && (x.scheduledDate || x.deadline),
    )
    .sort((a, b) =>
      (a.scheduledDate || a.deadline || "").localeCompare(
        b.scheduledDate || b.deadline || "",
      ),
    )
    .slice(0, 5);
  const completedHabitIds = new Set(
    logs.filter((x) => x.date === today).map((x) => x.habitId),
  );
  const todaySessions = sessions.filter(
    (x) => dateKey(new Date(x.startedAt)) === today,
  );
  const focusMinutes = Math.round(
    todaySessions.reduce((sum, x) => sum + x.elapsedSeconds, 0) / 60,
  );

  const greeting = useMemo(() => {
    const hour = now.getHours();
    const key = hour < 12 ? "morning" : hour < 18 ? "afternoon" : "evening";
    return t(`dashboard.greeting.${key}`);
  }, [t, now]);
  const date = new Intl.DateTimeFormat(i18n.language === "ar" ? "ar" : "en", {
    weekday: "long",
    month: "long",
    day: "numeric",
  }).format(now);
  const clock = new Intl.DateTimeFormat(i18n.language === "ar" ? "ar" : "en", {
    hour: "numeric",
    minute: "2-digit",
  }).format(now);

  const toggleHabit = async (habitId: string) => {
    await logRepo.toggle(habitId, today);
    setLogs(await logRepo.getAll());
  };

  return (
    <div className="nz-dashboard-view space-y-5">
      <div className="nz-page-heading flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[var(--nz-text-secondary)]">
            {date}
          </p>
          <h1 className="mt-1">{greeting}</h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("tasks")}
          className="nz-pressable inline-flex h-11 items-center gap-2 rounded-[var(--nz-radius-control)] bg-[linear-gradient(135deg,var(--nz-accent-primary),var(--nz-accent-secondary))] px-4 text-sm font-bold text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]"
        >
          <AppIcon icon={Plus} className="h-4 w-4" />
          {t("dashboard.addTask")}
        </button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <section className="nz-card nz-hero relative min-h-[360px] overflow-hidden border-0 p-6 text-white sm:p-7">
          <div className="absolute inset-0 bg-[linear-gradient(180deg,var(--nz-hero-sky-top),var(--nz-hero-sky-mid)_52%,var(--nz-hero-sky-low)_82%,var(--nz-hero-sky-horizon))]" />
          <div
            className="absolute inset-x-0 bottom-0 h-[120px] opacity-70"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 800 120"
              preserveAspectRatio="xMidYMax slice"
              className="h-full w-full"
            >
              <path
                fill="var(--nz-hero-city-back)"
                d="M0 120V78h45V56h38v22h42V38h52v40h35V64h56v14h48V44h58v34h45V58h50v20h48V32h62v46h42V50h47v28h78v42z"
              />
              <path
                fill="var(--nz-hero-city-front)"
                d="M0 120V96h70V76h54v20h62V68h74v28h58V86h82v10h68V62h52v34h48V74h76v22h52V84h104v36z"
              />
            </svg>
          </div>
          <div className="relative z-10 flex items-start justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur-md">
              <span className="nz-live-dot h-2 w-2 rounded-full bg-[var(--nz-mint)] shadow-[0_0_0_4px_var(--nz-status-success-bg)]" />
              {t("dashboard.live")}
            </span>
            <span className="sr-only" />
            <span className="rounded-full border border-white/15 bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur-md">
              {progress}%
            </span>
          </div>
          <div className="relative z-10 mt-16">
            <div className="font-[var(--nz-font-display)] text-[clamp(3rem,7vw,4.75rem)] font-bold leading-[.95] tabular-nums">
              {clock}
            </div>
            <p className="mt-3 max-w-md text-sm text-white/80">
              {next
                ? `${t("dashboard.nextUp")}: ${next.title}`
                : t("dashboard.nothingNext")}
            </p>
          </div>
          <div className="relative z-10 mt-auto flex flex-wrap gap-2 pt-8">
            {next && (
              <span className="rounded-full border border-white/15 bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur-md">
                {next.startTime || t("dashboard.nextUp")}
              </span>
            )}
            <span className="rounded-full border border-white/15 bg-white/15 px-3 py-1.5 text-xs font-semibold backdrop-blur-md">
              {todaySessions.length} {t("dashboard.focusToday")}
            </span>
          </div>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <StatCard
            icon={CheckCircle2}
            tone="mint"
            label={t("dashboard.completedToday")}
            value={`${completed}/${todayTasks.length}`}
            hint={
              remaining ? t("dashboard.remainingToday") : t("dashboard.allDone")
            }
          />
          <StatCard
            icon={Clock3}
            tone="primary"
            label={t("dashboard.remaining")}
            value={String(remaining)}
            hint={t("dashboard.remainingHint")}
          />
          <StatCard
            icon={Timer}
            tone="sun"
            label={t("dashboard.focusToday")}
            value={`${focusMinutes}`}
            hint={`${todaySessions.length} ${t("dashboard.sessions")}`}
          />
          <StatCard
            icon={Target}
            tone="coral"
            label={t("dashboard.habitsToday")}
            value={`${completedHabitIds.size}/${habits.length}`}
            hint={
              habits.length
                ? t("dashboard.habitsHint")
                : t("dashboard.noHabits")
            }
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <section className="nz-card p-5 lg:col-span-5">
          <SectionTitle
            title={t("dashboard.nextUp")}
            count={todayTasks.filter((x) => !x.completed).length}
            action={t("dashboard.viewAll")}
            onAction={() => onNavigate("planner")}
          />
          <div className="mt-4 space-y-2">
            {todayTasks
              .filter((x) => !x.completed)
              .slice(0, 4)
              .map((task, index) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onNavigate("tasks")}
                  className="flex w-full items-center gap-3 rounded-[var(--nz-radius-inner)] border border-[var(--nz-border-subtle)] bg-[color-mix(in_srgb,var(--nz-accent-primary)_7%,var(--nz-bg-surface))] px-3 py-3 text-start"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-[var(--nz-accent-soft)] text-xs font-bold text-[var(--nz-accent-primary)]">
                    {task.startTime ? task.startTime : index + 1}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">
                      {task.title}
                    </span>
                    <span className="text-xs text-[var(--nz-text-muted)]">
                      {task.estimatedMinutes || 30} {t("dashboard.minutes")}
                    </span>
                  </span>
                </button>
              ))}
            {todayTasks.length === 0 && (
              <EmptyInline
                title={t("dashboard.nothingScheduled")}
                action={t("dashboard.planDay")}
                onAction={() => onNavigate("planner")}
              />
            )}
          </div>
        </section>

        <section className="nz-card p-5 lg:col-span-3">
          <SectionTitle
            title={t("dashboard.todaysHabits")}
            count={`${completedHabitIds.size}/${habits.length}`}
            action={t("dashboard.viewAll")}
            onAction={() => onNavigate("habits")}
          />
          <div className="mt-4 space-y-2">
            {habits.slice(0, 5).map((habit) => {
              const done = completedHabitIds.has(habit.id);
              return (
                <button
                  key={habit.id}
                  type="button"
                  onClick={() => void toggleHabit(habit.id)}
                  className="flex w-full items-center gap-3 rounded-[var(--nz-radius-control)] px-1 py-2 text-start"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-[12px] bg-[var(--nz-status-success-bg)] text-[var(--nz-mint)]">
                    <AppIcon icon={Flame} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {habit.name}
                  </span>
                  <span
                    className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${done ? "border-[var(--nz-mint)] bg-[var(--nz-mint)] text-[var(--nz-on-accent)]" : "border-[var(--nz-border-strong)]"}`}
                  >
                    {done && (
                      <AppIcon icon={CheckCircle2} className="h-4 w-4" />
                    )}
                  </span>
                </button>
              );
            })}
            {habits.length === 0 && (
              <EmptyInline
                title={t("dashboard.noHabits")}
                action={t("dashboard.createHabit")}
                onAction={() => onNavigate("habits")}
              />
            )}
          </div>
        </section>

        <section className="nz-card flex flex-col items-center p-5 text-center lg:col-span-4">
          <SectionTitle title={t("dashboard.focusToday")} />
          <div className="mt-5 flex h-36 w-36 items-center justify-center rounded-full border-[10px] border-[var(--nz-accent-soft)] bg-[var(--nz-bg-elevated)] shadow-[var(--nz-glow-sun)]">
            <div>
              <div className="font-[var(--nz-font-display)] text-3xl font-bold tabular-nums">
                25:00
              </div>
              <div className="mt-1 text-xs text-[var(--nz-text-muted)]">
                {t("focus.modes.focus")}
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate("focus")}
            className="nz-pressable mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--nz-radius-control)] bg-[var(--nz-text-primary)] text-sm font-bold text-[var(--nz-bg-surface)]"
          >
            <AppIcon icon={Timer} className="h-4 w-4" />
            {t("dashboard.startFocus")}
          </button>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section className="nz-card p-5">
          <SectionTitle
            title={t("dashboard.upcoming")}
            count={upcoming.length}
          />
          {upcoming.length ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {upcoming.slice(0, 4).map((task) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onNavigate("calendar")}
                  className="flex items-center gap-3 rounded-[var(--nz-radius-inner)] border border-[var(--nz-border-subtle)] p-3 text-start"
                >
                  <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[12px] bg-[var(--nz-status-danger-bg)] text-[var(--nz-coral)]">
                    <span className="text-sm font-bold tabular-nums">
                      {(task.scheduledDate || task.deadline || "").slice(-2)}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold">
                      {task.title}
                    </span>
                    <span className="text-xs text-[var(--nz-text-muted)]">
                      {task.scheduledDate || task.deadline}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <EmptyInline
              title={t("dashboard.noUpcoming")}
              action={t("dashboard.addTask")}
              onAction={() => onNavigate("tasks")}
            />
          )}
        </section>
        <section className="nz-card p-5">
          <SectionTitle title={t("dashboard.quickActions")} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            {[
              ["tasks", Plus, t("dashboard.addTask")],
              ["focus", Timer, t("dashboard.startFocus")],
              ["habits", Flame, t("dashboard.logHabit")],
            ].map(([section, icon, label]) => (
              <button
                key={String(section)}
                type="button"
                onClick={() => onNavigate(section as NavSectionId)}
                className="nz-pressable flex min-h-24 flex-col items-center justify-center gap-2 rounded-[var(--nz-radius-inner)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] text-xs font-semibold"
              >
                <AppIcon
                  icon={icon as typeof Plus}
                  className="h-5 w-5 text-[var(--nz-accent-primary)]"
                />
                <span>{String(label)}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  tone,
  label,
  value,
  hint,
}: {
  icon: typeof Clock3;
  tone: "mint" | "primary" | "sun" | "coral";
  label: string;
  value: string;
  hint: string;
}) {
  const tones = {
    mint: "var(--nz-mint)",
    primary: "var(--nz-accent-primary)",
    sun: "var(--nz-sun)",
    coral: "var(--nz-coral)",
  };
  return (
    <div className="nz-card min-h-40 p-4">
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--nz-text-secondary)]">
        <span
          className="flex h-7 w-7 items-center justify-center rounded-[9px]"
          style={{
            background:
              "color-mix(in srgb," + tones[tone] + " 14%,transparent)",
            color: tones[tone],
          }}
        >
          <AppIcon icon={icon} className="h-4 w-4" />
        </span>
        {label}
      </div>
      <div className="mt-3 font-[var(--nz-font-display)] text-[clamp(1.5rem,3vw,1.75rem)] font-bold tabular-nums">
        {value}
      </div>
      <div className="mt-1 text-xs text-[var(--nz-text-muted)]">{hint}</div>
    </div>
  );
}

function SectionTitle({
  title,
  count,
  action,
  onAction,
}: {
  title: string;
  count?: number | string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <h2>{title}</h2>
        {count !== undefined && (
          <span className="rounded-full bg-[var(--nz-accent-soft)] px-2 py-0.5 text-xs font-bold text-[var(--nz-accent-primary)]">
            {count}
          </span>
        )}
      </div>
      {action && (
        <button
          type="button"
          onClick={onAction}
          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--nz-accent-primary)]"
        >
          {action}
          <AppIcon icon={ArrowRight} flipInRtl className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

function EmptyInline({
  title,
  action,
  onAction,
}: {
  title: string;
  action: string;
  onAction: () => void;
}) {
  return (
    <div className="mt-4 rounded-[var(--nz-radius-inner)] border border-dashed border-[var(--nz-border-strong)] p-5 text-center">
      <CalendarDays className="mx-auto h-5 w-5 text-[var(--nz-text-muted)]" />
      <p className="mt-2 text-sm text-[var(--nz-text-secondary)]">{title}</p>
      <button
        type="button"
        onClick={onAction}
        className="mt-3 text-xs font-bold text-[var(--nz-accent-primary)]"
      >
        {action}
      </button>
    </div>
  );
}
