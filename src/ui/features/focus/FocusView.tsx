import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  TimerReset,
  Coffee,
  Brain,
} from "lucide-react";
import type { Task } from "@/domain/models/tasks";
import type { FocusSession } from "@/domain/models/batchA";
import { nazmliDb } from "@/infrastructure/db/nazmliDb";
import { FocusRepository } from "@/infrastructure/db/batchARepositories";
import { TaskRepository } from "@/infrastructure/db/taskRepositories";
import { AppIcon } from "@/ui/design-system/AppIcon";

const focusRepo = new FocusRepository(nazmliDb);
const taskRepo = new TaskRepository(nazmliDb);
type Mode = "focus" | "short" | "long";
type PlanSegment = { mode: Mode; minutes: number };

export function FocusView() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>("focus");
  const [durations, setDurations] = useState({ focus: 25, short: 5, long: 15 });
  const [cycles, setCycles] = useState(4);
  const [totalMinutes, setTotalMinutes] = useState(120);
  const [autoPlan, setAutoPlan] = useState(true);
  const [plan, setPlan] = useState<PlanSegment[]>([]);
  const [planIndex, setPlanIndex] = useState(0);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskId, setTaskId] = useState("");
  const [mute, setMute] = useState(false);
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(durations.focus * 60);
  const [session, setSession] = useState<FocusSession | null>(null);
  const endRef = useRef<number | null>(null);
  const finishRef = useRef<(completed: boolean) => Promise<void>>(async () => {});

  useEffect(() => {
    void taskRepo.getAll().then(setTasks);
  }, []);

  const buildPlan = useMemo(() => {
    const segments: PlanSegment[] = [];
    let left = Math.max(1, totalMinutes) * 60;
    let focusCount = 0;

    while (left > 0) {
      const focusSeconds = Math.min(durations.focus * 60, left);
      segments.push({ mode: "focus", minutes: focusSeconds / 60 });
      left -= focusSeconds;
      if (left <= 0) break;

      focusCount += 1;
      const isLong = focusCount % cycles === 0;
      const breakMode: Mode = isLong ? "long" : "short";
      const breakSeconds = Math.min(durations[breakMode] * 60, left);
      segments.push({ mode: breakMode, minutes: breakSeconds / 60 });
      left -= breakSeconds;
    }

    return segments;
  }, [totalMinutes, durations, cycles]);

  useEffect(() => {
    if (autoPlan) return;
    setRunning(false);
    setSession(null);
    endRef.current = null;
    setRemaining(durations[mode] * 60);
  }, [autoPlan, mode, durations]);

  useEffect(() => {
    if (!autoPlan) return;
    setPlan(buildPlan);
    setPlanIndex(0);
    setCompletedCycles(0);
    setMode(buildPlan[0]?.mode ?? "focus");
    setRemaining(Math.round((buildPlan[0]?.minutes ?? durations.focus) * 60));
    setRunning(false);
    setSession(null);
    endRef.current = null;
  }, [buildPlan, autoPlan, durations.focus]);

  const chime = () => {
    if (mute) return;
    try {
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.5);
    } catch {
      /* Audio may be unavailable. */
    }
  };

  const activePlan = autoPlan ? plan : [{ mode, minutes: durations[mode] }];
  const activeSegment = activePlan[planIndex] ??
    activePlan[0] ?? { mode, minutes: durations[mode] };
  const segmentSeconds = Math.max(1, Math.round(activeSegment.minutes * 60));
  const progress = Math.max(0, Math.min(1, remaining / segmentSeconds));
  const circumference = 2 * Math.PI * 108;
  const dashOffset = circumference * (1 - progress);

  const finish = async (completed: boolean) => {
    if (!session) return;
    const elapsed = Math.max(0, segmentSeconds - remaining);
    await focusRepo.finish(session, elapsed, completed);
    setSession(null);
    chime();

    if (completed && activeSegment.mode === "focus") {
      setCompletedCycles((current) => current + 1);
    }

    const nextIndex = planIndex + 1;
    if (autoPlan && nextIndex < plan.length) {
      const next = plan[nextIndex];
      if (next) {
        setPlanIndex(nextIndex);
        setMode(next.mode);
        setRemaining(Math.round(next.minutes * 60));
      }
    } else if (completed) {
      setRemaining(segmentSeconds);
    }
    setRunning(false);
    endRef.current = null;
  };

  useEffect(() => {
    if (!running || endRef.current === null) return;
    const tick = () => {
      const left = Math.max(
        0,
        Math.ceil((endRef.current! - Date.now()) / 1000),
      );
      setRemaining(left);
      if (left === 0) void finishRef.current(true);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [running, planIndex, session]);

  const start = async () => {
    if (running) return;
    let currentSession = session;
    if (!currentSession) {
      currentSession = await focusRepo.create({
        mode: activeSegment.mode,
        linkedTaskId: taskId || null,
        plannedSeconds: segmentSeconds,
        elapsedSeconds: 0,
        completed: false,
      });
      setSession(currentSession);
    }
    endRef.current = Date.now() + remaining * 1000;
    setRunning(true);
  };

  const pause = () => {
    if (endRef.current !== null) {
      setRemaining(
        Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000)),
      );
    }
    setRunning(false);
  };

  const reset = () => {
    setRunning(false);
    setSession(null);
    endRef.current = null;
    setRemaining(segmentSeconds);
  };

  const changeMode = (next: Mode) => {
    setAutoPlan(false);
    setPlanIndex(0);
    setMode(next);
    setRunning(false);
    setSession(null);
    endRef.current = null;
    setRemaining(durations[next] * 60);
  };

  const enablePlan = () => {
    setAutoPlan(true);
    setPlan(buildPlan);
    setPlanIndex(0);
    setCompletedCycles(0);
    setMode(buildPlan[0]?.mode ?? "focus");
    setRemaining(Math.round((buildPlan[0]?.minutes ?? durations.focus) * 60));
  };

  finishRef.current = finish;

  const mm = Math.floor(remaining / 60);
  const ss = remaining % 60;
  const focusSegments = plan.filter(
    (segment) => segment.mode === "focus",
  ).length;

  return (
    <div className="nz-focus-view grid gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <section className="nz-card p-6 text-center">
        <div className="flex justify-center gap-2">
          {(["focus", "short", "long"] as Mode[]).map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => changeMode(item)}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold ${!autoPlan && mode === item ? "bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)]" : "bg-[var(--nz-bg-elevated)] text-[var(--nz-text-muted)]"}`}
            >
              {t(`focus.modes.${item}`)}
            </button>
          ))}
        </div>

        {autoPlan && (
          <div className="mx-auto mt-4 flex max-w-sm items-center justify-center gap-2 rounded-[var(--nz-radius-pill)] bg-[var(--nz-accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--nz-accent-primary)]">
            <AppIcon
              icon={activeSegment.mode === "focus" ? Brain : Coffee}
              className="h-4 w-4"
            />
            {t(`focus.modes.${activeSegment.mode}`)} · {planIndex + 1}/
            {plan.length}
          </div>
        )}

        <div
          className="relative mx-auto mt-7 h-56 w-56"
          role="timer"
          aria-label={`${mm}:${String(ss).padStart(2, "0")}`}
        >
          <svg viewBox="0 0 240 240" className="h-full w-full -rotate-90">
            <circle
              cx="120"
              cy="120"
              r="108"
              fill="none"
              stroke="var(--nz-bg-elevated)"
              strokeWidth="10"
            />
            <circle
              cx="120"
              cy="120"
              r="108"
              fill="none"
              stroke="var(--nz-accent-primary)"
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-500"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="font-[var(--nz-font-display)] text-5xl font-bold tabular-nums text-[var(--nz-text-primary)]">
              {String(mm).padStart(2, "0")}:{String(ss).padStart(2, "0")}
            </div>
            <div className="mt-2 text-xs font-semibold text-[var(--nz-text-muted)]">
              {t(`focus.modes.${activeSegment.mode}`)}
            </div>
          </div>
        </div>

        <div className="mt-6 flex justify-center gap-2">
          {!running ? (
            <button
              type="button"
              onClick={() => void start()}
              className="nz-pressable inline-flex h-11 items-center gap-2 rounded-[var(--nz-radius-control)] bg-[linear-gradient(135deg,var(--nz-accent-primary),var(--nz-accent-secondary))] px-5 text-sm font-bold text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]"
            >
              <AppIcon icon={Play} className="h-4 w-4" />
              {session ? t("focus.resume") : t("focus.start")}
            </button>
          ) : (
            <button
              type="button"
              onClick={pause}
              className="nz-pressable inline-flex h-11 items-center gap-2 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] px-5 text-sm font-semibold"
            >
              <AppIcon icon={Pause} className="h-4 w-4" />
              {t("focus.pause")}
            </button>
          )}
          <button
            type="button"
            aria-label={t("focus.reset")}
            onClick={reset}
            className="nz-pressable flex h-11 w-11 items-center justify-center rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)]"
          >
            <AppIcon icon={RotateCcw} className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={mute ? t("focus.unmute") : t("focus.mute")}
            onClick={() => setMute((value) => !value)}
            className="nz-pressable flex h-11 w-11 items-center justify-center rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)]"
          >
            {mute ? (
              <AppIcon icon={VolumeX} className="h-4 w-4" />
            ) : (
              <AppIcon icon={Volume2} className="h-4 w-4" />
            )}
          </button>
        </div>
      </section>

      <aside className="space-y-4">
        <section className="nz-card p-4">
          <h3 className="text-sm font-semibold">{t("focus.linkTask")}</h3>
          <select
            aria-label={t("focus.linkTask")}
            value={taskId}
            onChange={(event) => setTaskId(event.target.value)}
            disabled={running || !!session}
            className="mt-3 w-full rounded-[var(--nz-radius-control)] px-3 py-2 text-sm"
          >
            <option value="">{t("focus.noTask")}</option>
            {tasks
              .filter((task) => !task.completed && !task.archived)
              .map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
          </select>
        </section>

        <section className="nz-card p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold">{t("focus.sessionPlan")}</h3>
            <button
              type="button"
              onClick={enablePlan}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${autoPlan ? "bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)]" : "bg-[var(--nz-bg-elevated)] text-[var(--nz-text-muted)]"}`}
            >
              {t("focus.autoPlan")}
            </button>
          </div>
          {autoPlan && (
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <label>
                {t("focus.totalMinutes")}
                <input
                  type="number"
                  min="30"
                  max="480"
                  value={totalMinutes}
                  disabled={running}
                  onChange={(event) =>
                    setTotalMinutes(
                      Math.max(30, Math.min(480, Number(event.target.value))),
                    )
                  }
                  className="mt-1 w-full rounded-[var(--nz-radius-control)] px-2 py-2"
                />
              </label>
              <label>
                {t("focus.focusMinutes")}
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={durations.focus}
                  disabled={running}
                  onChange={(event) =>
                    setDurations((value) => ({
                      ...value,
                      focus: Math.max(1, Number(event.target.value)),
                    }))
                  }
                  className="mt-1 w-full rounded-[var(--nz-radius-control)] px-2 py-2"
                />
              </label>
              <label>
                {t("focus.shortMinutes")}
                <input
                  type="number"
                  min="1"
                  max="60"
                  value={durations.short}
                  disabled={running}
                  onChange={(event) =>
                    setDurations((value) => ({
                      ...value,
                      short: Math.max(1, Number(event.target.value)),
                    }))
                  }
                  className="mt-1 w-full rounded-[var(--nz-radius-control)] px-2 py-2"
                />
              </label>
              <label>
                {t("focus.longMinutes")}
                <input
                  type="number"
                  min="1"
                  max="90"
                  value={durations.long}
                  disabled={running}
                  onChange={(event) =>
                    setDurations((value) => ({
                      ...value,
                      long: Math.max(1, Number(event.target.value)),
                    }))
                  }
                  className="mt-1 w-full rounded-[var(--nz-radius-control)] px-2 py-2"
                />
              </label>
            </div>
          )}
          {!autoPlan && (
            <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
              <label>
                {t("focus.focusMinutes")}
                <input
                  type="number"
                  min="1"
                  value={durations.focus}
                  onChange={(event) =>
                    setDurations((value) => ({
                      ...value,
                      focus: Math.max(1, Number(event.target.value)),
                    }))
                  }
                  className="mt-1 w-full rounded-[var(--nz-radius-control)] px-2 py-2"
                />
              </label>
              <label>
                {t("focus.shortMinutes")}
                <input
                  type="number"
                  min="1"
                  value={durations.short}
                  onChange={(event) =>
                    setDurations((value) => ({
                      ...value,
                      short: Math.max(1, Number(event.target.value)),
                    }))
                  }
                  className="mt-1 w-full rounded-[var(--nz-radius-control)] px-2 py-2"
                />
              </label>
              <label>
                {t("focus.longMinutes")}
                <input
                  type="number"
                  min="1"
                  value={durations.long}
                  onChange={(event) =>
                    setDurations((value) => ({
                      ...value,
                      long: Math.max(1, Number(event.target.value)),
                    }))
                  }
                  className="mt-1 w-full rounded-[var(--nz-radius-control)] px-2 py-2"
                />
              </label>
              <label>
                {t("focus.cycleCount")}
                <input
                  type="number"
                  min="1"
                  value={cycles}
                  onChange={(event) =>
                    setCycles(Math.max(1, Number(event.target.value)))
                  }
                  className="mt-1 w-full rounded-[var(--nz-radius-control)] px-2 py-2"
                />
              </label>
            </div>
          )}

          {autoPlan && (
            <div className="mt-4 border-t border-[var(--nz-border-subtle)] pt-3">
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="text-[var(--nz-text-muted)]">
                  {t("focus.planPreview")}
                </span>
                <span className="font-bold tabular-nums">
                  {focusSegments} {t("focus.focusSessions")}
                </span>
              </div>
              <div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
                {plan.map((segment, index) => (
                  <span
                    key={`${segment.mode}-${index}`}
                    title={t(`focus.modes.${segment.mode}`)}
                    className={`flex h-8 items-center gap-1 rounded-[var(--nz-radius-pill)] px-2 text-[11px] font-semibold ${index === planIndex ? "bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)]" : segment.mode === "focus" ? "bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]" : "bg-[var(--nz-status-warning-bg)] text-[var(--nz-status-warning-text)]"}`}
                  >
                    <span>{segment.mode === "focus" ? "F" : "B"}</span>
                    <span className="tabular-nums">
                      {Math.round(segment.minutes)}
                    </span>
                  </span>
                ))}
              </div>
              <p className="mt-3 text-xs text-[var(--nz-text-muted)]">
                {completedCycles} {t("focus.completedFocus")}
              </p>
            </div>
          )}
        </section>

        <section className="nz-card p-4">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <AppIcon
              icon={TimerReset}
              className="h-4 w-4 text-[var(--nz-accent-primary)]"
            />
            {t("focus.autoAdvance")}
          </div>
          <p className="mt-2 text-xs leading-relaxed text-[var(--nz-text-muted)]">
            {t("focus.autoAdvanceHint")}
          </p>
        </section>
      </aside>
    </div>
  );
}
