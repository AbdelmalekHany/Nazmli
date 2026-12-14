import {
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  Flame,
  Plus,
  Target,
  Timer,
  type LucideIcon,
} from "lucide-react";
import type { Task } from "@/domain/models/tasks";
import type { Habit, HabitLog, FocusSession } from "@/domain/models/batchA";
import type { NavSectionId } from "@/domain/models/navigation";
import { nazmliDb } from "@/infrastructure/db/nazmliDb";
import { HabitLogRepository } from "@/infrastructure/db/batchARepositories";
import { AppIcon } from "@/ui/design-system/AppIcon";
import { AnimatedNumber } from "@/ui/design-system/AnimatedNumber";
import { getCelestial, getDayPhase } from "@/ui/design-system/dayPhase";
import {
  useElementSize,
  useMinuteNow,
  usePointerGlow,
  usePointerParallax,
  useTween,
} from "@/ui/design-system/motion";

type CssVars = CSSProperties & { [key: `--${string}`]: string | number | undefined };
type Tone = "mint" | "primary" | "sun" | "coral";

const TONES: Record<Tone, string> = {
  mint: "var(--nz-mint)",
  primary: "var(--nz-accent-primary)",
  sun: "var(--nz-sun)",
  coral: "var(--nz-coral)",
};
const HABIT_TONES: Tone[] = ["mint", "sun", "coral", "primary"];
const PRIORITY_TONE: Record<Task["priority"], Tone> = {
  urgent: "coral",
  high: "coral",
  normal: "primary",
  low: "mint",
};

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
  const now = useMinuteNow();
  const rootRef = usePointerGlow<HTMLDivElement>();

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
    return () => {
      alive = false;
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
  const openToday = [...todayTasks]
    .filter((x) => !x.completed)
    .sort((a, b) =>
      (a.startTime || "99:99").localeCompare(b.startTime || "99:99"),
    );
  const next = openToday[0];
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

  // Last seven days (oldest first): real history for sparklines and habit strips.
  const week = useMemo(
    () =>
      Array.from({ length: 7 }, (_, i) => {
        const d = new Date();
        d.setDate(d.getDate() - (6 - i));
        return dateKey(d);
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today],
  );
  const completedSeries = week.map(
    (k) =>
      tasks.filter(
        (x) => x.completedAt && dateKey(new Date(x.completedAt)) === k,
      ).length,
  );
  const focusSeries = week.map((k) =>
    Math.round(
      sessions
        .filter((x) => dateKey(new Date(x.startedAt)) === k)
        .reduce((sum, x) => sum + x.elapsedSeconds, 0) / 60,
    ),
  );
  const habitSeries = week.map((k) => logs.filter((x) => x.date === k).length);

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

  const toggleHabit = async (habitId: string) => {
    await logRepo.toggle(habitId, today);
    setLogs(await logRepo.getAll());
  };

  return (
    <div ref={rootRef} className="nz-dashboard-view space-y-5">
      <div className="nz-page-heading flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-[var(--nz-text-secondary)]">
            {date}
          </p>
          <h1 className="mt-1">
            {greeting.split(" ").map((word, i, words) => (
              <span key={`${word}-${i}`}>
                <span className="nz-word" style={{ "--i": i } as CssVars}>
                  {word}
                </span>
                {i < words.length - 1 ? " " : null}
              </span>
            ))}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => onNavigate("tasks")}
          className="nz-pressable nz-add-task nz-shimmer inline-flex h-11 items-center gap-2 rounded-[var(--nz-radius-control)] px-4 text-sm font-bold text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]"
        >
          <AppIcon icon={Plus} className="h-4 w-4" />
          {t("dashboard.addTask")}
        </button>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(280px,1fr)]">
        <HeroScene
          next={next}
          progress={progress}
          sessionCount={todaySessions.length}
        />

        <div className="grid grid-cols-2 gap-3">
          <StatCard
            icon={CheckCircle2}
            tone="mint"
            label={t("dashboard.completedToday")}
            value={completed}
            of={todayTasks.length}
            hint={
              remaining ? t("dashboard.remainingToday") : t("dashboard.allDone")
            }
            series={completedSeries}
          />
          <StatCard
            icon={Clock3}
            tone="primary"
            label={t("dashboard.remaining")}
            value={remaining}
            hint={t("dashboard.remainingHint")}
          />
          <StatCard
            icon={Timer}
            tone="sun"
            label={t("dashboard.focusToday")}
            value={focusMinutes}
            unit={t("dashboard.minutes")}
            hint={`${todaySessions.length} ${t("dashboard.sessions")}`}
            series={focusSeries}
          />
          <StatCard
            icon={Target}
            tone="coral"
            label={t("dashboard.habitsToday")}
            value={completedHabitIds.size}
            of={habits.length}
            hint={
              habits.length
                ? t("dashboard.habitsHint")
                : t("dashboard.noHabits")
            }
            series={habitSeries}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <section data-glow className="nz-card p-5 lg:col-span-5">
          <SectionTitle
            title={t("dashboard.nextUp")}
            count={openToday.length}
            action={t("dashboard.viewAll")}
            onAction={() => onNavigate("planner")}
          />
          {openToday.length > 0 ? (
            <ol className="nz-tl mt-4">
              {openToday.slice(0, 4).map((task, index) => (
                <li
                  key={task.id}
                  className={`nz-tl-item ${index === 0 ? "is-next" : ""}`}
                  style={
                    {
                      "--i": index,
                      "--tone": TONES[PRIORITY_TONE[task.priority]],
                    } as CssVars
                  }
                >
                  <span aria-hidden="true" className="nz-tl-node" />
                  <button
                    type="button"
                    onClick={() => onNavigate("tasks")}
                    className="nz-tl-card"
                  >
                    <span className="nz-tl-time">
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
                </li>
              ))}
            </ol>
          ) : (
            todayTasks.length === 0 && (
              <EmptyInline
                title={t("dashboard.nothingScheduled")}
                action={t("dashboard.planDay")}
                onAction={() => onNavigate("planner")}
              />
            )
          )}
        </section>

        <section data-glow className="nz-card p-5 lg:col-span-3">
          <SectionTitle
            title={t("dashboard.todaysHabits")}
            count={`${completedHabitIds.size}/${habits.length}`}
            action={t("dashboard.viewAll")}
            onAction={() => onNavigate("habits")}
          />
          <div className="mt-4 space-y-1">
            {habits.slice(0, 5).map((habit, index) => (
              <HabitRow
                key={habit.id}
                index={index}
                name={habit.name}
                tone={HABIT_TONES[index % HABIT_TONES.length] ?? "mint"}
                done={completedHabitIds.has(habit.id)}
                week={week.map((k) =>
                  logs.some((l) => l.habitId === habit.id && l.date === k),
                )}
                onToggle={() => void toggleHabit(habit.id)}
              />
            ))}
            {habits.length === 0 && (
              <EmptyInline
                title={t("dashboard.noHabits")}
                action={t("dashboard.createHabit")}
                onAction={() => onNavigate("habits")}
              />
            )}
          </div>
        </section>

        <section
          data-glow
          className="nz-card flex flex-col items-center p-5 text-center lg:col-span-4"
        >
          <SectionTitle title={t("dashboard.focusToday")} />
          <div className="nz-focus-orb mt-5">
            <svg viewBox="0 0 160 160" aria-hidden="true">
              <defs>
                <linearGradient id="nz-ring-grad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" style={{ stopColor: "var(--nz-accent-primary)" }} />
                  <stop offset="100%" style={{ stopColor: "var(--nz-sun)" }} />
                </linearGradient>
              </defs>
              <circle className="nz-ring-track" cx="80" cy="80" r="68" />
              <circle
                className="nz-ring-fill"
                cx="80"
                cy="80"
                r="68"
                stroke="url(#nz-ring-grad)"
                style={{ "--circ": "427.3px" } as CssVars}
              />
              <g className="nz-ring-orbit">
                <circle cx="80" cy="12" r="4.5" style={{ fill: "var(--nz-sun)" }} />
              </g>
            </svg>
            <div className="relative">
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
            className="nz-pressable nz-shimmer mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[var(--nz-radius-control)] bg-[var(--nz-text-primary)] text-sm font-bold text-[var(--nz-bg-surface)]"
          >
            <AppIcon icon={Timer} className="h-4 w-4" />
            {t("dashboard.startFocus")}
          </button>
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <section data-glow className="nz-card p-5">
          <SectionTitle title={t("dashboard.upcoming")} count={upcoming.length} />
          {upcoming.length ? (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {upcoming.slice(0, 4).map((task, index) => (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => onNavigate("calendar")}
                  className="nz-upcoming flex items-center gap-3 rounded-[var(--nz-radius-inner)] border border-[var(--nz-border-subtle)] p-3 text-start"
                  style={{ "--i": index } as CssVars}
                >
                  <span className="nz-date-tile flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-[12px] bg-[var(--nz-status-danger-bg)] text-[var(--nz-coral)]">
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
        <section data-glow className="nz-card p-5">
          <SectionTitle title={t("dashboard.quickActions")} />
          <div className="mt-4 grid grid-cols-3 gap-2">
            {(
              [
                ["tasks", Plus, t("dashboard.addTask")],
                ["focus", Timer, t("dashboard.startFocus")],
                ["habits", Flame, t("dashboard.logHabit")],
              ] as [NavSectionId, LucideIcon, string][]
            ).map(([section, icon, label]) => (
              <button
                key={section}
                type="button"
                onClick={() => onNavigate(section)}
                className="nz-pressable nz-qa flex min-h-24 flex-col items-center justify-center gap-2 rounded-[var(--nz-radius-inner)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-1 text-center text-xs font-semibold"
              >
                <span className="nz-qa-icon">
                  <AppIcon icon={icon} className="h-5 w-5" />
                </span>
                <span>{label}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Hero: a sky that follows the real local time                        */
/* ------------------------------------------------------------------ */

const STARS: [number, number, number, number][] = [
  [8, 12, 2, 0], [16, 30, 1.5, 1.2], [24, 8, 2, 2.4], [33, 22, 1.5, 0.6],
  [41, 10, 2.5, 1.8], [49, 27, 1.5, 3], [57, 7, 2, 0.9], [64, 19, 1.5, 2.1],
  [72, 11, 2.5, 1.5], [79, 28, 1.5, 0.3], [86, 9, 2, 2.7], [92, 21, 2, 1.1],
  [12, 45, 1.5, 2.2], [28, 40, 2, 0.4], [68, 38, 1.5, 1.7], [88, 42, 2, 2.9],
  [4, 24, 1.5, 0.8], [96, 34, 1.5, 1.9],
];

const Minaret = ({ x, top }: { x: number; top: number }) => (
  <g>
    <rect x={x - 4} y={top} width={8} height={130 - top} />
    <rect x={x - 7} y={top + 18} width={14} height={4} />
    <path d={`M${x - 4} ${top}L${x} ${top - 18}L${x + 4} ${top}Z`} />
    <rect x={x - 0.6} y={top - 30} width={1.2} height={12} />
  </g>
);

const Mosque = ({ cx, y, w, r }: { cx: number; y: number; w: number; r: number }) => {
  const ry = r * 0.9;
  const side = 13;
  return (
    <g>
      <rect x={cx - w / 2} y={y} width={w} height={130 - y} />
      <path d={`M${cx - r} ${y}a${r} ${ry} 0 0 1 ${2 * r} 0z`} />
      <path d={`M${cx - w / 2 + 2} ${y}a${side} ${side * 1.15} 0 0 1 ${side * 2} 0z`} />
      <path d={`M${cx + w / 2 - 2 - side * 2} ${y}a${side} ${side * 1.15} 0 0 1 ${side * 2} 0z`} />
      <rect x={cx - 1} y={y - ry - 11} width={2} height={11} />
      <circle cx={cx} cy={y - ry - 13} r={2.6} />
    </g>
  );
};

// [x, top y, width]
const BACK_BLOCKS: [number, number, number][] = [
  [320, 98, 40], [366, 84, 34], [406, 102, 52], [462, 92, 26],
  [800, 92, 46], [850, 76, 30], [884, 98, 60], [950, 86, 36],
  [1096, 100, 40], [1140, 88, 50],
];

// [x, width, height]
const FRONT_BLOCKS: [number, number, number][] = [
  [0, 70, 44], [66, 44, 60], [112, 60, 40], [176, 36, 72], [216, 64, 46],
  [284, 40, 56], [328, 70, 38], [402, 48, 66], [454, 56, 44], [514, 34, 78],
  [552, 70, 42], [626, 52, 58], [682, 40, 48], [726, 64, 40], [794, 46, 70],
  [844, 60, 44], [908, 38, 62], [950, 70, 40], [1024, 50, 56], [1078, 44, 72],
  [1126, 74, 42],
];
const FRONT_DOMES: [number, number][] = [[248, 14], [652, 12], [985, 14], [1163, 15]];
const WINDOWS = FRONT_BLOCKS.flatMap(([x, w, h], i) => {
  const y = 170 - h;
  const spots: [number, number][] =
    h >= 56
      ? [[x + 8, y + 10], [x + w - 14, y + 10], [x + w / 2 - 3, y + 26]]
      : [[x + w / 2 - 3, y + 12]];
  return spots.map(([wx, wy], k) => ({
    x: wx,
    y: wy,
    d: `${((i * 7 + k * 3) % 50) / 10}s`,
  }));
});

const SkyLayers = memo(function SkyLayers() {
  return (
    <>
      <div aria-hidden="true" className="nz-stars">
        {STARS.map(([x, y, s, d], i) => (
          <i
            key={i}
            className="nz-star"
            style={
              { "--x": `${x}%`, "--y": `${y}%`, "--s": `${s}px`, "--d": `${d}s` } as CssVars
            }
          />
        ))}
        <i className="nz-meteor" />
      </div>
      <div aria-hidden="true" className="nz-cloud nz-cloud--a" />
      <div aria-hidden="true" className="nz-cloud nz-cloud--b" />
    </>
  );
});

const Skyline = memo(function Skyline() {
  return (
    <>
      <div aria-hidden="true" className="nz-skyline nz-skyline--back">
        <svg viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax meet">
          <g className="nz-city-back">
            <rect x="0" y="130" width="1200" height="40" />
            <Mosque cx={172} y={106} w={104} r={44} />
            <Minaret x={96} top={52} />
            <Minaret x={248} top={52} />
            <Mosque cx={670} y={88} w={140} r={52} />
            <Minaret x={578} top={36} />
            <Minaret x={762} top={36} />
            <Mosque cx={1022} y={108} w={56} r={24} />
            <Minaret x={1076} top={58} />
            {BACK_BLOCKS.map(([x, y, w], i) => (
              <rect key={i} x={x} y={y} width={w} height={130 - y} />
            ))}
          </g>
        </svg>
      </div>
      <div aria-hidden="true" className="nz-skyline nz-skyline--front">
        <svg viewBox="0 0 1200 170" preserveAspectRatio="xMidYMax meet">
          <g className="nz-city-front">
            {FRONT_BLOCKS.map(([x, w, h], i) => (
              <rect key={i} x={x} y={170 - h} width={w} height={h} />
            ))}
            {FRONT_DOMES.map(([cx, r], i) => {
              const block = FRONT_BLOCKS.find(([x, w]) => cx > x && cx < x + w);
              const top = block ? 170 - block[2] : 120;
              return (
                <path key={i} d={`M${cx - r} ${top}a${r} ${r} 0 0 1 ${2 * r} 0z`} />
              );
            })}
          </g>
          {WINDOWS.map((win, i) => (
            <rect
              key={i}
              className="nz-win"
              x={win.x}
              y={win.y}
              width={4}
              height={6}
              rx={1}
              style={{ "--d": win.d } as CssVars}
            />
          ))}
        </svg>
      </div>
    </>
  );
});

function HeroScene({
  next,
  progress,
  sessionCount,
}: {
  next: Task | undefined;
  progress: number;
  sessionCount: number;
}) {
  const { t, i18n } = useTranslation();
  const isRtl = i18n.language === "ar";
  const locale = isRtl ? "ar" : "en";
  const now = useMinuteNow();
  const phase = getDayPhase(now);
  const { body, progress: celestialTarget } = getCelestial(now);
  // The sun (or moon) rises into place on first load, then follows the clock.
  const s = useTween(celestialTarget, 1900);
  const ref = useRef<HTMLElement>(null);
  const { w, h } = useElementSize(ref);
  usePointerParallax(ref);

  // Quadratic arc over the inline-end 62% of the card (viewBox units are %).
  const x = 38 + 58 * s;
  const y = 86 - 208 * s + 208 * s * s;
  const doneControl = `${38 + 29 * s} ${86 - 104 * s}`;
  const px = (isRtl ? -1 : 1) * (x / 100) * w;
  const py = (y / 100) * h;

  const clockParts = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, {
        hour: "numeric",
        minute: "2-digit",
      }).formatToParts(now),
    [locale, now],
  );

  return (
    <div data-phase={phase} className="nz-sky nz-hero-wrap relative">
      <span aria-hidden="true" className="nz-hero-spill" />
      <section
        ref={ref}
        className="nz-card nz-hero relative flex min-h-[380px] flex-col overflow-hidden border-0 p-6 sm:p-7"
      >
        <div aria-hidden="true" className="nz-sky-bg absolute inset-0" />
        <SkyLayers />
        <svg
          aria-hidden="true"
          className="nz-arc rtl-flip"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <path className="nz-arc-track" d="M38 86Q67 -18 96 86" />
          <path className="nz-arc-done" d={`M38 86Q${doneControl} ${x} ${y}`} />
        </svg>
        <div
          aria-hidden="true"
          className="nz-celestial"
          style={{ transform: `translate3d(${px}px, ${py}px, 0)` }}
        >
          <div className={body === "sun" ? "nz-sun" : "nz-moon"} />
        </div>
        <Skyline />

        <div className="relative flex items-start justify-between gap-3">
          <span className="nz-hero-chip">
            <span className="nz-live-dot h-2 w-2 rounded-full bg-[var(--nz-mint)] shadow-[0_0_0_4px_var(--nz-status-success-bg)]" />
            {t("dashboard.live")}
          </span>
          <span className="nz-hero-chip tabular-nums">{progress}%</span>
        </div>

        <div className="relative mt-12 sm:mt-14">
          <div className="nz-clock">
            {clockParts.map((part, i) => {
              if (part.type === "dayPeriod") {
                return (
                  <span key={i} className="nz-clock-period">
                    {part.value}
                  </span>
                );
              }
              if (part.type === "literal" && part.value.trim() === ":") {
                return (
                  <span key={i} className="nz-colon">
                    :
                  </span>
                );
              }
              if (part.type === "hour" || part.type === "minute") {
                return (
                  <span key={`${part.type}-${part.value}`} className="nz-tick">
                    {part.value}
                  </span>
                );
              }
              return <span key={i}>{part.value}</span>;
            })}
          </div>
          <p className="nz-hero-chip mt-4 max-w-md">
            {next ? (
              <span className="min-w-0 truncate">
                {t("dashboard.nextUp")}: <bdi>{next.title}</bdi>
              </span>
            ) : (
              t("dashboard.nothingNext")
            )}
          </p>
        </div>

        <div className="relative mt-auto flex flex-wrap gap-2 pt-8">
          {next && (
            <span className="nz-hero-chip">
              {next.startTime || t("dashboard.nextUp")}
            </span>
          )}
          <span className="nz-hero-chip">
            {sessionCount} {t("dashboard.focusToday")}
          </span>
        </div>
      </section>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Widgets                                                             */
/* ------------------------------------------------------------------ */

function Sparkline({ data }: { data: number[] }) {
  const width = 64;
  const height = 26;
  const pad = 3;
  const max = Math.max(...data, 1);
  const points = data.map((v, i) => [
    pad + (i * (width - pad * 2)) / (data.length - 1),
    height - pad - (v / max) * (height - pad * 2),
  ]);
  const last = points[points.length - 1] ?? [0, 0];
  return (
    <svg
      aria-hidden="true"
      className="nz-spark rtl-flip"
      viewBox={`0 0 ${width} ${height}`}
    >
      <path
        className="nz-spark-line"
        pathLength={1}
        d={`M${points.map((p) => p.join(" ")).join("L")}`}
      />
      <circle className="nz-spark-dot" cx={last[0] ?? 0} cy={last[1] ?? 0} r={2.6} />
    </svg>
  );
}

function StatCard({
  icon,
  tone,
  label,
  value,
  of,
  unit,
  hint,
  series,
}: {
  icon: LucideIcon;
  tone: Tone;
  label: string;
  value: number;
  of?: number;
  unit?: string;
  hint: string;
  series?: number[];
}) {
  // Only draw a trend once there is something real to show.
  const trend = series && series.filter((v) => v > 0).length >= 2 ? series : null;
  return (
    <div
      data-glow
      className="nz-card nz-stat min-h-40 p-4"
      style={{ "--tone": TONES[tone] } as CssVars}
    >
      <div className="flex items-center gap-2 text-xs font-medium text-[var(--nz-text-secondary)]">
        <span className="nz-stat-icon">
          <AppIcon icon={icon} className="h-4 w-4" />
        </span>
        {label}
      </div>
      <div className="mt-3 flex items-end justify-between gap-2">
        <div className="font-[var(--nz-font-display)] text-[clamp(1.5rem,3vw,1.75rem)] font-bold tabular-nums">
          <AnimatedNumber value={value} />
          {of !== undefined && (
            <span className="text-[var(--nz-text-muted)]">
              /<AnimatedNumber value={of} />
            </span>
          )}
          {unit && (
            <span className="ms-1 text-xs font-semibold text-[var(--nz-text-muted)]">
              {unit}
            </span>
          )}
        </div>
        {trend && <Sparkline data={trend} />}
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
          className="nz-link-arrow inline-flex items-center gap-1 text-xs font-bold text-[var(--nz-accent-primary)]"
        >
          {action}
          <AppIcon icon={ArrowRight} flipInRtl className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

const BURST_COLORS = [
  "var(--nz-mint)",
  "var(--nz-sun)",
  "var(--nz-coral)",
  "var(--nz-accent-primary)",
];

function HabitRow({
  index,
  name,
  tone,
  done,
  week,
  onToggle,
}: {
  index: number;
  name: string;
  tone: Tone;
  done: boolean;
  week: boolean[];
  onToggle: () => void;
}) {
  const [burst, setBurst] = useState(0);
  return (
    <button
      type="button"
      aria-pressed={done}
      onClick={() => {
        if (!done) setBurst((n) => n + 1);
        onToggle();
      }}
      className="nz-habit-line"
      style={{ "--i": index, "--tone": TONES[tone] } as CssVars}
    >
      <span className="nz-habit-tile">
        <AppIcon icon={Flame} className="h-4 w-4" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{name}</span>
        <span aria-hidden="true" className="nz-week">
          {week.map((on, k) => (
            <i
              key={k}
              className={`${on ? "is-done" : ""} ${k === week.length - 1 ? "is-today" : ""}`}
              style={{ "--k": k } as CssVars}
            />
          ))}
        </span>
      </span>
      <span className={`nz-check ${done ? "is-done" : ""}`}>
        <AppIcon icon={Check} className="h-4 w-4" strokeWidth={3} />
        {burst > 0 && (
          <span key={burst} aria-hidden="true" className="nz-burst">
            {Array.from({ length: 8 }, (_, k) => (
              <i
                key={k}
                style={
                  {
                    "--a": `${k * 45}deg`,
                    "--c": BURST_COLORS[k % BURST_COLORS.length],
                  } as CssVars
                }
              />
            ))}
          </span>
        )}
      </span>
    </button>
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
