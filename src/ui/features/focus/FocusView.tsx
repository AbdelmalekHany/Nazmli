import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Brain,
  Check,
  Coffee,
  Flame,
  Pause,
  Play,
  RotateCcw,
  TimerReset,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type { Task } from '@/domain/models/tasks';
import type { FocusSession } from '@/domain/models/batchA';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';
import { FocusRepository } from '@/infrastructure/db/batchARepositories';
import { TaskRepository } from '@/infrastructure/db/taskRepositories';
import { CustomSelect, FeatureHeading, FormField } from '@/ui/design-system/FeatureChrome';
import { useSlidingIndicator } from '@/ui/design-system/useSlidingIndicator';

const focusRepo = new FocusRepository(nazmliDb);
const taskRepo = new TaskRepository(nazmliDb);
type Mode = 'focus' | 'short' | 'long';
type PlanSegment = { mode: Mode; minutes: number };

export function FocusView() {
  const { t } = useTranslation();
  const [mode, setMode] = useState<Mode>('focus');
  const [durations, setDurations] = useState({ focus: 25, short: 5, long: 15 });
  const [cycles, setCycles] = useState(4);
  const [totalMinutes, setTotalMinutes] = useState(120);
  const [autoPlan, setAutoPlan] = useState(true);
  const [plan, setPlan] = useState<PlanSegment[]>([]);
  const [planIndex, setPlanIndex] = useState(0);
  const [completedCycles, setCompletedCycles] = useState(0);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [taskId, setTaskId] = useState('');
  const [mute, setMute] = useState(false);
  const [running, setRunning] = useState(false);
  const [remaining, setRemaining] = useState(durations.focus * 60);
  const [session, setSession] = useState<FocusSession | null>(null);
  const endRef = useRef<number | null>(null);
  const finishRef = useRef<(completed: boolean) => Promise<void>>(async () => {});
  const modeIndicator = useSlidingIndicator(!autoPlan ? mode : null, [autoPlan, mode]);

  useEffect(() => {
    void taskRepo.getAll().then(setTasks);
  }, []);

  const buildPlan = useMemo(() => {
    const segments: PlanSegment[] = [];
    let remainingSeconds = Math.max(1, totalMinutes) * 60;
    let focusCount = 0;
    while (remainingSeconds > 0) {
      const focusSeconds = Math.min(durations.focus * 60, remainingSeconds);
      segments.push({ mode: 'focus', minutes: focusSeconds / 60 });
      remainingSeconds -= focusSeconds;
      if (remainingSeconds <= 0) break;
      focusCount++;
      const breakMode: Mode = focusCount % cycles === 0 ? 'long' : 'short';
      const breakSeconds = Math.min(durations[breakMode] * 60, remainingSeconds);
      segments.push({ mode: breakMode, minutes: breakSeconds / 60 });
      remainingSeconds -= breakSeconds;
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
    setMode(buildPlan[0]?.mode ?? 'focus');
    setRemaining(Math.round((buildPlan[0]?.minutes ?? durations.focus) * 60));
    setRunning(false);
    setSession(null);
    endRef.current = null;
  }, [buildPlan, autoPlan, durations.focus]);

  const chime = () => {
    if (mute) return;
    try {
      const context = new AudioContext();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = 880;
      gain.gain.setValueAtTime(0.08, context.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.5);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start();
      oscillator.stop(context.currentTime + 0.5);
    } catch {
      // Audio may be unavailable.
    }
  };

  const activePlan = autoPlan ? plan : [{ mode, minutes: durations[mode] }];
  const activeSegment = activePlan[planIndex] ?? activePlan[0] ?? { mode, minutes: durations[mode] };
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
    if (completed && activeSegment.mode === 'focus') {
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
      const timeLeft = Math.max(0, Math.ceil((endRef.current! - Date.now()) / 1000));
      setRemaining(timeLeft);
      if (timeLeft === 0) void finishRef.current(true);
    };
    tick();
    const intervalId = window.setInterval(tick, 250);
    return () => window.clearInterval(intervalId);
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
      setRemaining(Math.max(0, Math.ceil((endRef.current - Date.now()) / 1000)));
    }
    setRunning(false);
  };
  const reset = () => {
    setRunning(false);
    setSession(null);
    endRef.current = null;
    setRemaining(segmentSeconds);
  };
  const changeMode = (nextMode: Mode) => {
    setAutoPlan(false);
    setPlanIndex(0);
    setMode(nextMode);
    setRunning(false);
    setSession(null);
    endRef.current = null;
    setRemaining(durations[nextMode] * 60);
  };
  const enablePlan = () => {
    setAutoPlan(true);
    setPlan(buildPlan);
    setPlanIndex(0);
    setCompletedCycles(0);
    setMode(buildPlan[0]?.mode ?? 'focus');
    setRemaining(Math.round((buildPlan[0]?.minutes ?? durations.focus) * 60));
  };

  finishRef.current = finish;
  const minutes = Math.floor(remaining / 60);
  const seconds = remaining % 60;
  const focusSegments = autoPlan
    ? plan.filter((segment) => segment.mode === 'focus').length
    : 1;
  const modeOptions: Mode[] = ['focus', 'short', 'long'];

  return (
    <div className="nz-focus-view space-y-6">
      <FeatureHeading
        icon={Brain}
        title={t('sections.focus.title')}
        description={t('sections.focus.subtitle')}
      >
        <span className={`inline-flex items-center gap-2 rounded-full px-3 py-2 text-xs font-bold ${running ? 'bg-[var(--nz-status-success-bg)] text-[var(--nz-status-success-text)]' : 'bg-[var(--nz-bg-card-muted)] text-[var(--nz-text-muted)]'}`}>
          <span className={`h-2 w-2 rounded-full ${running ? 'nz-live-dot bg-[var(--nz-status-success-text)]' : 'bg-[var(--nz-text-muted)]'}`} />
          {running ? t('focus.pause') : t('focus.start')}
        </span>
      </FeatureHeading>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(19rem,.8fr)]">
        <section className="nz-focus-stage relative isolate overflow-hidden rounded-[2rem] p-5 text-white shadow-[var(--nz-shadow-md)] sm:p-8">
          <div className="pointer-events-none absolute -end-24 -top-24 -z-10 h-80 w-80 rounded-full bg-[var(--nz-aurora-1)] opacity-30 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-36 -start-20 -z-10 h-80 w-80 rounded-full bg-[var(--nz-aurora-3)] opacity-25 blur-3xl" />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10"><Brain className="h-5 w-5" /></span>
              <div><p className="text-sm font-bold">{t('focus.sessionPlan')}</p><p className="mt-0.5 text-xs text-white/65">{t(`focus.modes.${activeSegment.mode}`)}</p></div>
            </div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white/85">
              <span className={`h-2 w-2 rounded-full ${running ? 'nz-live-dot bg-[var(--nz-mint)]' : 'bg-white/45'}`} />
              {running ? t('focus.pause') : t('focus.start')}
              {autoPlan && <span className="text-white/60">· {planIndex + 1}/{plan.length}</span>}
            </span>
          </div>

          <div ref={modeIndicator.containerRef} className="nz-mode-switch mx-auto mt-4 flex w-fit items-center gap-1 rounded-2xl border border-white/15 bg-black/10 p-1.5 backdrop-blur sm:mt-7">
            {modeIndicator.rect.ready && !autoPlan && (
              <span
                aria-hidden="true"
                className="nz-glide-pill nz-mode-indicator"
                style={{
                  width: `${modeIndicator.rect.width}px`,
                  transform: `translate3d(${modeIndicator.rect.x}px, 0, 0)`,
                }}
              />
            )}
            {modeOptions.map((item) => (
              <button
                key={item}
                ref={modeIndicator.setItemRef(item)}
                type="button"
                aria-pressed={!autoPlan && mode === item}
                onClick={() => changeMode(item)}
                className={`nz-pressable rounded-xl px-4 py-2.5 text-xs font-bold transition sm:px-5 ${!autoPlan && mode === item ? 'text-[var(--nz-hero-sky-top)]' : 'text-white/75 hover:bg-white/10 hover:text-white'}`}
              >
                {t(`focus.modes.${item}`)}
              </button>
            ))}
          </div>

          <div className="nz-focus-ring relative mx-auto mt-3 flex h-48 w-48 max-w-full items-center justify-center sm:mt-5 sm:h-[18rem] sm:w-[18rem]">
            <div className="nz-focus-halo absolute inset-8 rounded-full bg-white/10 blur-2xl" />
            <svg viewBox="0 0 240 240" className="relative h-full w-full -rotate-90">
              <circle cx="120" cy="120" r="108" fill="none" stroke="var(--nz-focus-track)" strokeWidth="8" />
              <circle cx="120" cy="120" r="108" fill="none" stroke="var(--nz-sun)" strokeWidth="8" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={dashOffset} className="nz-timer-progress" />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-[10px] font-bold uppercase tracking-[.24em] text-white/65">{t(`focus.modes.${activeSegment.mode}`)}</span>
              <span className="mt-2 font-[var(--nz-font-display)] text-6xl font-bold leading-none tracking-tight tabular-nums sm:text-7xl" role="timer" aria-label={`${minutes}:${String(seconds).padStart(2, '0')}`}>
                {String(minutes).padStart(2, '0')}:{String(seconds).padStart(2, '0')}
              </span>
              <span className="mt-3 text-xs text-white/60">{Math.round(activeSegment.minutes)} min</span>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap items-center justify-center gap-3">
            {!running ? (
              <button type="button" onClick={() => void start()} className="nz-primary-button inline-flex h-12 min-w-36 items-center justify-center gap-2 rounded-2xl bg-[var(--nz-sun)] px-6 text-sm font-extrabold text-[var(--nz-on-sun)] shadow-[var(--nz-glow-sun)]">
                <Play className="h-4 w-4 fill-current" />{session ? t('focus.resume') : t('focus.start')}
              </button>
            ) : (
              <button type="button" onClick={pause} className="inline-flex h-12 min-w-36 items-center justify-center gap-2 rounded-2xl bg-white px-6 text-sm font-extrabold text-[var(--nz-hero-sky-top)] shadow-lg">
                <Pause className="h-4 w-4 fill-current" />{t('focus.pause')}
              </button>
            )}
            <button type="button" aria-label={t('focus.reset')} onClick={reset} className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-white hover:bg-white/20"><RotateCcw className="h-4 w-4" /></button>
            <button type="button" aria-label={mute ? t('focus.unmute') : t('focus.mute')} onClick={() => setMute((value) => !value)} className={`flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 ${mute ? 'bg-white text-[var(--nz-hero-sky-top)]' : 'bg-white/10 text-white hover:bg-white/20'}`}>{mute ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}</button>
          </div>

          {autoPlan && (
            <div className="mx-auto mt-7 hidden max-w-lg flex-wrap items-center justify-center gap-2 border-t border-white/15 pt-5 sm:flex">
              {plan.map((segment, index) => (
                <span key={`${segment.mode}-${index}`} className={`inline-flex h-8 items-center gap-1.5 rounded-xl px-2.5 text-[11px] font-bold ${index === planIndex ? 'bg-[var(--nz-sun)] text-[var(--nz-on-sun)]' : segment.mode === 'focus' ? 'bg-white/15 text-white' : 'bg-black/15 text-white/70'}`}>
                  <span>{segment.mode === 'focus' ? <Brain className="h-3 w-3" /> : <Coffee className="h-3 w-3" />}</span>{Math.round(segment.minutes)}
                </span>
              ))}
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <section className="rounded-3xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)]">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><TimerReset className="h-5 w-5" /></span>
              <div><h3 className="font-bold">{t('focus.sessionPlan')}</h3><p className="text-xs text-[var(--nz-text-muted)]">{t('focus.planPreview')}</p></div>
            </div>
            <button type="button" aria-pressed={autoPlan} onClick={enablePlan} className={`flex w-full items-center justify-between rounded-xl border px-3 py-2.5 text-sm font-semibold transition ${autoPlan ? 'border-[var(--nz-accent-ring)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]' : 'border-[var(--nz-border-subtle)] text-[var(--nz-text-secondary)] hover:bg-[var(--nz-bg-card-muted)]'}`}>
              <span>{t('focus.autoPlan')}</span><span className={`flex h-5 w-5 items-center justify-center rounded-md ${autoPlan ? 'bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)]' : 'border border-[var(--nz-border-strong)]'}`}>{autoPlan && <Check className="h-3.5 w-3.5" />}</span>
            </button>
            <div className="mt-4 grid grid-cols-2 gap-3">
              <FormField label={t('focus.totalMinutes')}><input type="number" min="30" max="480" value={totalMinutes} disabled={running} onChange={(event) => setTotalMinutes(Math.max(30, Math.min(480, Number(event.target.value))))} className="w-full" /></FormField>
              <FormField label={t('focus.focusMinutes')}><input type="number" min="1" max="120" value={durations.focus} disabled={running} onChange={(event) => setDurations((value) => ({ ...value, focus: Math.max(1, Number(event.target.value)) }))} className="w-full" /></FormField>
              <FormField label={t('focus.shortMinutes')}><input type="number" min="1" max="60" value={durations.short} disabled={running} onChange={(event) => setDurations((value) => ({ ...value, short: Math.max(1, Number(event.target.value)) }))} className="w-full" /></FormField>
              <FormField label={t('focus.longMinutes')}><input type="number" min="1" max="90" value={durations.long} disabled={running} onChange={(event) => setDurations((value) => ({ ...value, long: Math.max(1, Number(event.target.value)) }))} className="w-full" /></FormField>
              {!autoPlan && <FormField label={t('focus.cycleCount')}><input type="number" min="1" value={cycles} onChange={(event) => setCycles(Math.max(1, Number(event.target.value)))} className="w-full" /></FormField>}
            </div>
            <div className="mt-4 flex items-center justify-between rounded-xl bg-[var(--nz-bg-card-muted)] px-3.5 py-3">
              <span className="text-xs text-[var(--nz-text-muted)]">{t('focus.completedFocus')}</span>
              <span className="flex items-center gap-1.5 text-sm font-bold tabular-nums"><Flame className="h-4 w-4 text-[var(--nz-status-warning-text)]" />{completedCycles} / {focusSegments}</span>
            </div>
            {autoPlan && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {plan.map((segment, index) => (
                  <span key={`${segment.mode}-${index}`} className={`inline-flex h-7 items-center gap-1 rounded-lg px-2 text-[10px] font-bold ${index === planIndex ? 'bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)]' : 'bg-[var(--nz-bg-card-muted)] text-[var(--nz-text-muted)]'}`}>
                    {segment.mode === 'focus' ? <Brain className="h-3 w-3" /> : <Coffee className="h-3 w-3" />}{Math.round(segment.minutes)}
                  </span>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-3xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)]">
            <div className="mb-4 flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--nz-status-success-bg)] text-[var(--nz-status-success-text)]"><Check className="h-5 w-5" /></span>
              <div><h3 className="font-bold">{t('focus.linkTask')}</h3><p className="text-xs text-[var(--nz-text-muted)]">{t('focus.noTask')}</p></div>
            </div>
            <FormField label={t('focus.linkTask')}>
              <CustomSelect
                ariaLabel={t('focus.linkTask')}
                value={taskId}
                onChange={setTaskId}
                disabled={running || !!session}
                className="w-full"
                options={[
                  { value: '', label: t('focus.noTask') },
                  ...tasks.filter((task) => !task.completed && !task.archived).map((task) => ({ value: task.id, label: task.title })),
                ]}
              />
            </FormField>
          </section>

          <section className="flex gap-3 rounded-3xl border border-[var(--nz-status-warning-border)] bg-[var(--nz-status-warning-bg)] p-4">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--nz-bg-surface)] text-[var(--nz-status-warning-text)]"><Coffee className="h-4 w-4" /></span>
            <div><h3 className="text-sm font-bold text-[var(--nz-status-warning-text)]">{t('focus.autoAdvance')}</h3><p className="mt-1 text-xs leading-relaxed text-[var(--nz-status-warning-text)]">{t('focus.autoAdvanceHint')}</p></div>
          </section>
        </aside>
      </div>
    </div>
  );
}
