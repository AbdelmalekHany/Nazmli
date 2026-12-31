import { useEffect, useMemo, useRef, useState } from 'react';
import { useNazmli } from '../../context/NazmliContext';
import type { AlarmTone } from '../../types/nazmli';
import { playAlarmTone, playVoiceCue } from '../../utils/audio';
import { CustomSelect } from '../CustomSelect';
import { EmptyState } from '../EmptyState';
import { Icon } from '../Icon';
import { NumberStepper } from '../NumberStepper';
import { PageContextBar } from '../PageContextBar';

export function PomodoroView() {
  const {
    data,
    todayISO,
    timerMode,
    timerDurationMin,
    timerSecondsLeft,
    timerRunning,
    timerTaskId,
    setTimerTaskId,
    setPomodoroDurations,
    toggleTimerRunning,
    resetTimer,
    switchTimerMode,
    extendTimerMinutes,
    completeTimerSession,
    toggleTask,
    toggleTaskSubtask,
    addTaskSubtask,
    openAddTaskModal,
    updatePreferences,
    setTaskDetailsId,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const [queueFilter, setQueueFilter] = useState('');
  const [quickStepDraft, setQuickStepDraft] = useState('');
  const focusMin = data.pomodoroFocusMin ?? timerDurationMin;
  const shortMin = data.pomodoroShortMin ?? 5;
  const longMin = data.pomodoroLongMin ?? 15;

  const openTasks = useMemo(() => data.tasks.filter((t) => !t.completed && !t.failed), [data.tasks]);
  const filteredQueue = useMemo(() => {
    const q = queueFilter.trim().toLowerCase();
    if (!q) return openTasks;
    return openTasks.filter((t) => t.title.toLowerCase().includes(q));
  }, [openTasks, queueFilter]);
  const linkedTask = openTasks.find((t) => t.id === timerTaskId) ?? openTasks[0] ?? null;
  const todaySessions = useMemo(
    () => data.sessions.filter((s) => s.date === todayISO),
    [data.sessions, todayISO]
  );
  const todayFocusMin = useMemo(
    () => todaySessions.filter((s) => s.mode === 'focus').reduce((a, s) => a + s.durationMin, 0),
    [todaySessions]
  );
  const dailyFocusTarget = Math.max(15, data.preferences.dailyFocusTarget);
  const dailyTargetPct = Math.min(100, Math.round((todayFocusMin / dailyFocusTarget) * 100));
  const focusSessionsCompletedToday = todaySessions.filter((s) => s.mode === 'focus').length;
  const cycleCount = focusSessionsCompletedToday % 4;
  const prevFocusCountRef = useRef(focusSessionsCompletedToday);
  const [focusFlareSeq, setFocusFlareSeq] = useState(0);

  useEffect(() => {
    if (focusSessionsCompletedToday > prevFocusCountRef.current) {
      setFocusFlareSeq((n) => n + 1);
    }
    prevFocusCountRef.current = focusSessionsCompletedToday;
  }, [focusSessionsCompletedToday]);
  const endsAtLabel = useMemo(() => {
    if (!timerRunning || timerSecondsLeft <= 0) {
      return null;
    }
    const endDate = new Date(Date.now() + timerSecondsLeft * 1000);
    return endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [timerRunning, timerSecondsLeft]);

  const totalSec =
    timerMode === 'focus'
      ? focusMin * 60
      : timerMode === 'short-break'
        ? shortMin * 60
        : longMin * 60;
  const elapsedSec = Math.max(0, totalSec - timerSecondsLeft);
  const progress = Math.max(0, Math.min(1, elapsedSec / Math.max(1, totalSec)));
  const progressPct = Math.round(progress * 100);
  const isBreak = timerMode !== 'focus';
  const accentStroke = isBreak ? 'var(--nz-gold)' : 'var(--nz-primary)';

  const cx = 160;
  const cy = 160;
  const radius = 122;
  const circumference = 2 * Math.PI * radius;
  const tipAngleDeg = progress * 360;

  // 60 crisp watchmaker dial ticks around the outer perimeter
  const dialTicks = useMemo(() => {
    return Array.from({ length: 60 }, (_, i) => {
      const major = i % 5 === 0;
      const angle = (i / 60) * 2 * Math.PI - Math.PI / 2;
      const outer = 148;
      const inner = major ? 139 : 143;
      return {
        i,
        major,
        x1: cx + Math.cos(angle) * inner,
        y1: cy + Math.sin(angle) * inner,
        x2: cx + Math.cos(angle) * outer,
        y2: cy + Math.sin(angle) * outer,
        active: i / 60 <= progress && progress > 0,
      };
    });
  }, [progress]);

  const mm = String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0');
  const ss = String(timerSecondsLeft % 60).padStart(2, '0');
  const elapsedMin = Math.floor(elapsedSec / 60);

  const statusText = timerRunning
    ? timerMode === 'focus'
      ? isAr ? 'قيد التركيز' : 'Focusing'
      : isAr ? 'في استراحة' : 'On Break'
    : timerSecondsLeft < totalSec
      ? isAr ? 'متوقف مؤقتاً' : 'Paused'
      : isAr ? 'جاهز' : 'Ready';

  return (
    <div className="w-full min-h-full flex flex-col">
      {/* Unified Page Header */}
      <PageContextBar
        title={isAr ? 'التركيز' : 'Focus'}
        icon="focus"
        stats={[
          {
            label: isAr ? 'جلسات اليوم' : 'Sessions',
            value: todaySessions.length,
          },
          {
            label: isAr ? 'الدورة' : 'Cycle',
            value: `${cycleCount}/4`,
          },
          {
            label: isAr ? 'الهدف اليومي' : 'Daily target',
            value: `${todayFocusMin}/${dailyFocusTarget}${isAr ? 'د' : 'm'}`,
            tone: dailyTargetPct >= 100 ? 'gold' : 'primary',
            progress: dailyTargetPct,
          },
        ]}
        actions={
          <button
            type="button"
            onClick={() => openAddTaskModal(todayISO)}
            className="nz-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:text-nz-primary font-label text-[12.5px] font-medium whitespace-nowrap shrink-0"
          >
            <Icon name="add" size={14} />
            <span>{isAr ? 'إضافة مهمة' : 'Add Task'}</span>
          </button>
        }
      >
        <span className={isBreak ? 'text-gold font-medium' : 'text-nz-primary font-medium'}>
          {statusText}
        </span>
        <span className="text-nz-outline/65" aria-hidden="true">·</span>
        <span className="tabular-nums">
          {todayFocusMin}{isAr ? 'د تركيز اليوم' : 'm focused today'}
        </span>
        {linkedTask && (
          <>
            <span className="hidden sm:inline text-nz-outline/65" aria-hidden="true">·</span>
            <span className="hidden sm:inline truncate max-w-[260px] text-nz-on-surface-variant/85">
              {linkedTask.title}
            </span>
          </>
        )}
      </PageContextBar>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT: Expanded Modern Focus Centerpiece + Controls + Settings */}
        <section className="relative lg:col-span-7 lg:pe-8 py-6 sm:py-8 flex flex-col items-center justify-center gap-7 lg:border-e border-nz-outline-variant/75">
          <span
            aria-hidden="true"
            className={`pointer-events-none hidden lg:block absolute inset-y-6 end-0 w-px ${isBreak ? 'nz-spine-flow-gold' : 'nz-spine-flow-subtle'} nz-flow-d1`}
          />
          {/* Mode Switcher */}
          <div className="nz-seg-group grid-cols-3 p-1 rounded-[var(--nz-radius-md)] bg-nz-surface/90 shadow-sm min-w-[290px]">
            <span
              aria-hidden="true"
              className={`nz-seg-thumb nz-seg-thumb-lg w-[calc((100%-8px)/3)] ${
                timerMode === 'short-break'
                  ? 'translate-x-full rtl:-translate-x-full'
                  : timerMode === 'long-break'
                    ? 'translate-x-[200%] rtl:-translate-x-[200%]'
                    : 'translate-x-0'
              }`}
            />
            {[
              { id: 'focus' as const, label: isAr ? `تركيز ${focusMin}د` : `Focus ${focusMin}m` },
              { id: 'short-break' as const, label: isAr ? `استراحة ${shortMin}د` : `Break ${shortMin}m` },
              { id: 'long-break' as const, label: isAr ? `طويلة ${longMin}د` : `Long ${longMin}m` },
            ].map((m) => {
              const active = timerMode === m.id;
              const isBreakTab = m.id !== 'focus';
              return (
                <button
                  key={m.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => switchTimerMode(m.id)}
                  className={`nz-seg-btn px-3.5 py-1.5 rounded-[var(--nz-radius)] font-label text-[13px] font-medium whitespace-nowrap ${
                    active
                      ? isBreakTab
                        ? 'text-gold font-semibold'
                        : 'text-nz-primary font-semibold'
                      : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  {m.label}
                </button>
              );
            })}
          </div>

          {/* Large Animated Chronometer Centerpiece */}
          <div className="relative w-[clamp(286px,32vw,390px)] aspect-square flex items-center justify-center select-none my-1">
            {/* Soft ambient breathing halo */}
            <div
              aria-hidden="true"
              className={`pointer-events-none absolute -inset-6 rounded-full nz-focus-halo ${
                isBreak ? 'nz-focus-halo-break' : ''
              } ${timerRunning ? 'nz-focus-halo-active' : 'opacity-45'}`}
            />

            {/* Calm expanding pulse ring while actively focusing */}
            {timerRunning && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-3 rounded-full border nz-focus-ripple ${
                  isBreak ? 'border-gold/30' : 'border-nz-primary/30'
                }`}
              />
            )}

            {/* Celebratory completion ring flare when a focus session finishes */}
            {focusFlareSeq > 0 && (
              <div
                key={`flare-${focusFlareSeq}`}
                aria-hidden="true"
                className="pointer-events-none absolute inset-2 rounded-full border-2 border-nz-primary nz-focus-complete-flare"
              />
            )}

            {/* Inner subtle glass dial backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[16%] rounded-full bg-nz-surface-low/95 border border-nz-outline-variant/45 shadow-[inset_0_2px_18px_rgba(var(--nz-accent-rgb),0.08)] dark:shadow-[inset_0_2px_24px_rgba(0,0,0,0.28)]"
            />

            <svg viewBox="0 0 320 320" className="relative w-full h-full overflow-visible" aria-hidden="true">
              {/* Slow-rotating delicate outer orbit ring */}
              <circle
                cx={cx}
                cy={cy}
                r={156}
                fill="none"
                stroke={accentStroke}
                strokeWidth="1"
                strokeDasharray="2 14"
                opacity={timerRunning ? 0.34 : 0.18}
                className={timerRunning ? 'nz-focus-orbit' : 'nz-focus-orbit-idle'}
              />

              {/* 60 Precision dial ticks */}
              {dialTicks.map((t) => (
                <line
                  key={t.i}
                  x1={t.x1}
                  y1={t.y1}
                  x2={t.x2}
                  y2={t.y2}
                  stroke={t.active ? accentStroke : 'var(--nz-outline-variant)'}
                  strokeWidth={t.major ? 2 : 1.1}
                  strokeLinecap="round"
                  opacity={t.active ? (t.major ? 0.95 : 0.65) : t.major ? 0.65 : 0.32}
                  className="transition-all duration-300"
                />
              ))}

              {/* Track & progress group rotated so 0% begins cleanly at 12 o'clock */}
              <g transform={`rotate(-90 ${cx} ${cy})`}>
                {/* Recessed track ring */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke="var(--nz-surface-highest)"
                  strokeWidth="11"
                  opacity="0.72"
                />

                {/* Soft luminous aura stroke beneath active arc */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={accentStroke}
                  strokeWidth="18"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - progress)}
                  opacity={progress > 0 ? (timerRunning ? 0.2 : 0.1) : 0}
                  className="nz-focus-arc-smooth"
                />

                {/* Main crisp progress arc */}
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill="none"
                  stroke={accentStroke}
                  strokeWidth="11"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={circumference * (1 - progress)}
                  className="nz-focus-arc-smooth"
                />
              </g>

              {/* Luminous orbiting indicator dot at arc tip */}
              <g
                style={{ transform: `rotate(${tipAngleDeg}deg)` }}
                opacity={progress > 0 ? 1 : 0}
                className="nz-focus-tip-smooth"
              >
                <circle cx={cx} cy={cy - radius} r="10" fill={accentStroke} opacity="0.22" />
                <circle cx={cx} cy={cy - radius} r="5.5" fill={accentStroke} stroke="var(--nz-surface-low)" strokeWidth="2" />
              </g>
            </svg>

            {/* Centered Time & Live Context */}
            <div className="absolute inset-[18%] flex flex-col items-center justify-center text-center gap-2 px-4">
              <div className="inline-flex items-center gap-2">
                <span
                  className={`w-2 h-2 rounded-full ${
                    timerRunning
                      ? `${isBreak ? 'bg-gold' : 'bg-nz-primary'} nz-focus-dot-live`
                      : timerSecondsLeft < totalSec
                        ? 'bg-gold/75'
                        : 'bg-nz-outline-variant'
                  }`}
                />
                <span
                  className={`font-label text-[12px] font-semibold uppercase tracking-[0.14em] ${
                    isBreak ? 'text-gold' : 'text-nz-primary'
                  }`}
                >
                  {statusText}
                </span>
              </div>

              <span
                key={timerMode}
                className="font-mono text-[clamp(52px,5.2vw,72px)] leading-none font-medium tracking-tight text-nz-on-surface tabular-nums nz-focus-digits-enter"
              >
                {mm}:{ss}
              </span>

              {linkedTask && (
                <span className="font-body text-[13.5px] text-nz-on-surface-variant max-w-[85%] truncate">
                  {linkedTask.title}
                </span>
              )}

              <span className="font-mono text-[11px] text-nz-on-surface-variant/70 tabular-nums mt-0.5">
                {elapsedSec > 0
                  ? isAr
                    ? `${progressPct}% · مضت ${elapsedMin}د${endsAtLabel ? ` · ينتهي ${endsAtLabel}` : ''}`
                    : `${progressPct}% · ${elapsedMin}m elapsed${endsAtLabel ? ` · ends ${endsAtLabel}` : ''}`
                  : isAr
                    ? `${totalSec / 60} دقيقة`
                    : `${totalSec / 60} min block`}
              </span>
            </div>
          </div>

          {/* Tactile Transport Controls */}
          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={resetTimer}
              title={isAr ? 'إعادة ضبط المؤقت' : 'Reset timer'}
              className="nz-icon-btn-danger nz-icon-spin w-12 h-12 rounded-full bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant flex items-center justify-center"
            >
              <Icon name="restart_alt" size={19} />
            </button>

            <button
              type="button"
              onClick={toggleTimerRunning}
              className={`inline-flex items-center gap-2.5 px-9 py-3.5 rounded-full font-label text-[15px] font-semibold ${
                isBreak
                  ? 'nz-btn-glow-gold bg-gold text-nz-on-gold shadow-[0_8px_28px_rgba(var(--nz-gold-rgb),0.28)]'
                  : 'nz-btn-glow bg-nz-primary text-nz-on-primary shadow-[0_8px_28px_rgba(var(--nz-accent-rgb),0.28)]'
              }`}
            >
              <Icon name={timerRunning ? 'pause' : 'play_arrow'} size={20} />
              <span>{timerRunning ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'بدء' : 'Start')}</span>
            </button>

            <button
              type="button"
              onClick={() => extendTimerMinutes(5)}
              title={isAr ? 'إضافة 5 دقائق إضافية' : 'Add 5 extra minutes'}
              className="nz-glow-chip h-12 px-3.5 rounded-full bg-nz-surface border border-nz-outline-variant font-mono text-[12px] font-semibold text-nz-on-surface-variant hover:text-nz-primary flex items-center justify-center"
            >
              +5m
            </button>

            <button
              type="button"
              onClick={() => completeTimerSession(true)}
              title={isAr ? 'إنهاء وتسجيل المدة المنقضية الآن' : 'Finish and log elapsed time now'}
              className="nz-icon-btn w-12 h-12 rounded-full bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant flex items-center justify-center"
            >
              <Icon name="check" size={19} />
            </button>

            {isBreak && (
              <button
                type="button"
                onClick={() => switchTimerMode('focus')}
                className="nz-glow-chip h-12 px-4 rounded-full bg-nz-surface border border-nz-primary/40 font-label text-[12.5px] font-semibold text-nz-primary hover:bg-nz-primary/12 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Icon name="arrow_forward" size={14} className="rtl:rotate-180" />
                <span>{isAr ? 'تخطي الاستراحة' : 'Skip break'}</span>
              </button>
            )}
          </div>

          {/* Quick Duration Presets & 4-Session Long Break Cycle */}
          <div className="flex flex-wrap items-center justify-center gap-2 -mt-2">
            {[15, 25, 45, 60].map((preset) => (
              <button
                key={preset}
                type="button"
                aria-pressed={timerMode === 'focus' && focusMin === preset}
                disabled={timerRunning}
                onClick={() => {
                  setPomodoroDurations(preset, shortMin, longMin);
                  if (timerMode !== 'focus') switchTimerMode('focus');
                }}
                className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] border font-mono text-[11.5px] ${
                  timerMode === 'focus' && focusMin === preset
                    ? 'bg-nz-primary/15 border-nz-primary/55 text-nz-primary font-semibold'
                    : 'bg-nz-surface border-nz-outline-variant/75 text-nz-on-surface-variant hover:text-nz-on-surface disabled:opacity-45'
                }`}
              >
                {preset}{isAr ? 'د' : 'm'}
              </button>
            ))}
            {linkedTask && linkedTask.durationMin >= 5 && linkedTask.durationMin <= 120 && linkedTask.durationMin !== focusMin && (
              <button
                type="button"
                disabled={timerRunning}
                onClick={() => {
                  setPomodoroDurations(linkedTask.durationMin, shortMin, longMin);
                  if (timerMode !== 'focus') switchTimerMode('focus');
                }}
                className="nz-btn-gold px-2.5 py-1 rounded-[var(--nz-radius-sm)] border border-gold/45 bg-gold/10 font-label text-[11.5px] text-gold disabled:opacity-45"
              >
                {isAr ? `مطابقة المهمة (${linkedTask.durationMin}د)` : `Match task (${linkedTask.durationMin}m)`}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 -mt-4 text-[11px] font-mono text-nz-on-surface-variant/85">
            <div className="flex items-center gap-1" aria-label={isAr ? 'دورة الاستراحة الطويلة' : 'Long break cycle'}>
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className={`w-2 h-2 rounded-full transition-colors ${
                    idx < cycleCount
                      ? 'bg-nz-primary nz-check-pop'
                      : idx === cycleCount
                        ? 'bg-nz-primary/35 border border-nz-primary/65'
                        : 'bg-nz-surface-highest border border-nz-outline-variant'
                  }`}
                />
              ))}
            </div>
            <span>
              {isAr
                ? `${4 - cycleCount} متبقية للاستراحة الطويلة`
                : `${4 - cycleCount} sessions to long break`}
            </span>
          </div>

          {/* On-Page Timer Settings (per Stitch refinement) */}
          <div className="w-full max-w-2xl pt-5 border-t border-nz-outline-variant/75 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[16px] text-nz-on-surface">{isAr ? 'الضبط' : 'Settings'}</h2>
              <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'يُحفظ تلقائياً' : 'Saved automatically'}</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'تركيز (د)' : 'Focus (min)'}</span>
                <NumberStepper
                  min={5}
                  max={120}
                  step={5}
                  ariaLabel={isAr ? 'تركيز (د)' : 'Focus (min)'}
                  value={focusMin}
                  onChange={(val) => setPomodoroDurations(val, shortMin, longMin)}
                  className="w-full"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'استراحة قصيرة (د)' : 'Short break (min)'}</span>
                <NumberStepper
                  min={1}
                  max={30}
                  step={1}
                  ariaLabel={isAr ? 'استراحة قصيرة (د)' : 'Short break (min)'}
                  value={shortMin}
                  onChange={(val) => setPomodoroDurations(focusMin, val, longMin)}
                  className="w-full"
                />
              </div>
              <div className="flex flex-col gap-1">
                <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'استراحة طويلة (د)' : 'Long break (min)'}</span>
                <NumberStepper
                  min={5}
                  max={60}
                  step={5}
                  ariaLabel={isAr ? 'استراحة طويلة (د)' : 'Long break (min)'}
                  value={longMin}
                  onChange={(val) => setPomodoroDurations(focusMin, shortMin, val)}
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                role="switch"
                aria-checked={data.preferences.autoStartBreaks}
                onClick={() => updatePreferences({ autoStartBreaks: !data.preferences.autoStartBreaks })}
                className="nz-switch-row flex items-center gap-2.5 px-2 py-1 -mx-2 rounded-[var(--nz-radius)]"
              >
                <span
                  data-checked={data.preferences.autoStartBreaks}
                  className="nz-switch-track nz-switch-track-sm w-8 h-4"
                >
                  <span className="nz-switch-knob w-3 h-3" />
                </span>
                <span className="font-body text-[12.5px] text-nz-on-surface">{isAr ? 'بدء الاستراحات تلقائياً' : 'Auto-start breaks'}</span>
              </button>

              <div className="flex items-center gap-2">
                <CustomSelect<AlarmTone>
                  value={data.preferences.alarmTone}
                  onChange={(val) => updatePreferences({ alarmTone: val })}
                  ariaLabel={isAr ? 'نغمة الانتهاء' : 'Finish sound'}
                  size="sm"
                  className="min-w-[132px]"
                  options={[
                    { value: 'soft-bell', label: isAr ? 'جرس هادئ' : 'Soft Bell', icon: 'notifications' },
                    { value: 'warm-chime', label: isAr ? 'رنين دافئ' : 'Warm Chime', icon: 'volume_up' },
                    { value: 'fajr-flute', label: isAr ? 'ناي الفجر' : 'Fajr Flute', icon: 'spa' },
                  ]}
                />
                <button
                  type="button"
                  onClick={() => playAlarmTone(data.preferences.alarmTone, 3)}
                  className="nz-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] text-nz-primary"
                >
                  <Icon name="volume" size={13} />
                  <span>{isAr ? 'تجربة' : 'Test'}</span>
                </button>
              </div>
            </div>

            {/* Toggleable Signature Sound Cue (pure harmonic tones — no spoken lines, no ambient audio) */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2.5 border-t border-nz-outline-variant/55">
              <button
                type="button"
                role="switch"
                aria-checked={data.preferences.voiceCuesEnabled && data.preferences.voiceCueOnPomodoro}
                onClick={() =>
                  updatePreferences({
                    voiceCuesEnabled: !(data.preferences.voiceCuesEnabled && data.preferences.voiceCueOnPomodoro)
                      ? true
                      : data.preferences.voiceCuesEnabled,
                    voiceCueOnPomodoro: !(data.preferences.voiceCuesEnabled && data.preferences.voiceCueOnPomodoro),
                  })
                }
                className="nz-switch-row flex items-center gap-2.5 px-2 py-1 -mx-2 rounded-[var(--nz-radius)]"
              >
                <span
                  data-checked={data.preferences.voiceCuesEnabled && data.preferences.voiceCueOnPomodoro}
                  className="nz-switch-track nz-switch-track-sm w-8 h-4"
                >
                  <span className="nz-switch-knob w-3 h-3" />
                </span>
                <span className="font-body text-[12.5px] text-nz-on-surface">
                  {isAr ? 'نغمة عند البدء والإيقاف والانتهاء' : 'Play sound on start, pause, and finish'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => playVoiceCue('pomodoro-start', data.preferences, true)}
                className="nz-btn-gold inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius)] bg-nz-surface border border-gold/40 font-label text-[12px] text-gold"
              >
                <Icon name="play_arrow" size={13} />
                <span>{isAr ? 'معاينة النغمة' : 'Preview sound'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT: Active Task Steps + Linked Task Queue + Today's Session Log */}
        <aside className="lg:col-span-5 lg:ps-6 py-4 flex flex-col divide-y divide-nz-outline-variant/75">
          {/* Linked Task Steps & Quick Add */}
          {linkedTask && (
            <section className="pb-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span className="font-label text-[12.5px] font-semibold text-nz-primary">
                    {isAr ? 'الخطوات' : 'Steps'}
                  </span>
                  <h2 className="font-display text-[17px] text-nz-on-surface truncate mt-0.5">
                    {linkedTask.title}
                  </h2>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleTask(linkedTask.id)}
                    className="nz-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary"
                  >
                    <Icon name="check" size={12} />
                    <span>{isAr ? 'إكمال' : 'Done'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskDetailsId(linkedTask.id)}
                    className="nz-link-pill px-2 py-1 font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary"
                  >
                    {isAr ? 'التفاصيل' : 'Details'}
                  </button>
                </div>
              </div>

              {linkedTask.subtasks && linkedTask.subtasks.length > 0 ? (
                <div className="flex flex-col gap-1.5 max-h-44 overflow-y-auto pe-1">
                  {linkedTask.subtasks.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => toggleTaskSubtask(linkedTask.id, st.id)}
                      className="nz-row-glow flex items-center gap-2.5 py-1 px-1.5 -mx-1.5 rounded-[var(--nz-radius-sm)] hover:bg-nz-surface/50 text-start group transition-colors"
                    >
                      <span
                        className={`nz-dot-glow w-4 h-4 rounded-[var(--nz-radius-sm)] border flex items-center justify-center shrink-0 ${
                          st.done
                            ? 'bg-nz-primary border-nz-primary text-nz-on-primary'
                            : 'border-nz-outline-variant group-hover:border-nz-primary'
                        }`}
                      >
                        {st.done && <Icon name="check" size={11} strokeWidth={2.8} />}
                      </span>
                      <span
                        className={`font-body text-[13px] truncate ${
                          st.done ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'
                        }`}
                      >
                        {st.title}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="font-body text-[12px] text-nz-on-surface-variant">
                  {isAr
                    ? 'أضف خطوات صغيرة لمتابعة التقدم.'
                    : 'Add small steps to track progress.'}
                </p>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const clean = quickStepDraft.trim();
                  if (!clean) return;
                  addTaskSubtask(linkedTask.id, clean);
                  setQuickStepDraft('');
                }}
                className="flex items-center gap-2"
              >
                <input
                  type="text"
                  value={quickStepDraft}
                  onChange={(e) => setQuickStepDraft(e.target.value)}
                  placeholder={isAr ? '+ أضف خطوة...' : '+ Add step...'}
                  className="nz-input-field flex-1 min-w-0 px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/80 font-body text-[12.5px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={!quickStepDraft.trim()}
                  className="nz-btn-secondary inline-flex items-center gap-1 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] font-semibold text-nz-primary hover:text-nz-primary disabled:opacity-45 disabled:pointer-events-none whitespace-nowrap shrink-0"
                >
                  <Icon name="add" size={13} />
                  <span>{isAr ? 'إضافة' : 'Add'}</span>
                </button>
              </form>
            </section>
          )}

          {/* Linked Task Queue */}
          <section className={`${linkedTask ? 'py-5' : 'pb-5'} flex flex-col gap-3`}>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h2 className="font-label text-[12.5px] font-semibold text-nz-on-surface-variant">
                  {isAr ? 'المهام' : 'Task Queue'}
                </h2>
                <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">{openTasks.length}</span>
              </div>
              {openTasks.length > 0 && (
                <button
                  type="button"
                  onClick={() => openAddTaskModal(todayISO)}
                  className="nz-link-pill px-2 py-0.5 inline-flex items-center gap-1 font-label text-[11.5px] font-medium text-nz-primary"
                >
                  <Icon name="add" size={12} />
                  <span>{isAr ? 'مهمة' : 'Add task'}</span>
                </button>
              )}
            </div>

            {openTasks.length > 4 && (
              <label className="relative flex items-center">
                <Icon name="search" size={13} className="text-nz-on-surface-variant absolute start-2.5 pointer-events-none" />
                <input
                  type="search"
                  value={queueFilter}
                  onChange={(e) => setQueueFilter(e.target.value)}
                  placeholder={isAr ? 'بحث في المهام...' : 'Filter linked tasks...'}
                  className="nz-input-field w-full ps-8 pe-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/80 font-body text-[12px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none"
                />
              </label>
            )}

            {openTasks.length === 0 ? (
              <EmptyState
                variant="compact"
                icon="list_checks"
                title={isAr ? 'لا توجد مهام مفتوحة للربط الآن' : 'No open tasks to link right now'}
                description={isAr ? 'أضف مهمة لربط جلسات التركيز بها.' : 'Add a task to link your focus timer and track steps.'}
                actionLabel={isAr ? 'إضافة مهمة' : 'Add task'}
                actionIcon="add"
                onAction={() => openAddTaskModal(todayISO)}
              />
            ) : filteredQueue.length === 0 ? (
              <EmptyState
                variant="compact"
                tone="neutral"
                icon="search"
                title={isAr ? 'لا توجد مهام مطابقة للبحث' : 'No matching tasks found'}
                description={isAr ? 'جرّب عبارة أخرى أو امسح البحث.' : 'Try another search term or clear your filter.'}
                actionLabel={isAr ? 'مسح البحث' : 'Clear search'}
                actionTone="danger"
                onAction={() => setQueueFilter('')}
              />
            ) : (
              <div className="divide-y divide-nz-outline-variant/50 max-h-56 overflow-y-auto">
                {filteredQueue.map((t) => {
                  const selected = linkedTask?.id === t.id;
                  const stTotal = t.subtasks?.length ?? 0;
                  const stDone = t.subtasks?.filter((s) => s.done).length ?? 0;
                  return (
                    <div key={t.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          aria-label={isAr ? 'إكمال المهمة' : 'Complete task'}
                          title={isAr ? 'إكمال المهمة' : 'Complete task'}
                          className="nz-dot-glow w-4 h-4 rounded-full border border-nz-outline hover:border-nz-primary hover:bg-nz-primary/15 shrink-0 flex items-center justify-center"
                        />
                        <button
                          type="button"
                          onClick={() => setTimerTaskId(t.id)}
                          className="nz-row-glow px-1.5 py-1 rounded-[var(--nz-radius-sm)] flex items-center gap-2 min-w-0 flex-1 text-start"
                        >
                          <span className={`font-body text-[13px] truncate ${selected ? 'text-nz-primary font-medium' : 'text-nz-on-surface'}`}>
                            {t.title}
                          </span>
                          {stTotal > 0 && (
                            <span className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                              · {stDone}/{stTotal}
                            </span>
                          )}
                          {selected && (
                            <span className="w-1.5 h-1.5 rounded-full bg-nz-primary nz-focus-dot-live shrink-0" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTaskDetailsId(t.id)}
                        className="nz-link-pill px-1.5 py-0.5 font-mono text-[11px] text-nz-on-surface-variant hover:text-nz-primary tabular-nums shrink-0"
                      >
                        {t.durationMin}{isAr ? 'د' : 'm'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Completed Session Log + Daily Focus Target Bar */}
          <section className="pt-5 flex flex-col gap-3 flex-1">
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-label text-[12.5px] font-semibold text-nz-on-surface-variant">
                  {isAr ? 'الجلسات' : 'Sessions'}
                </h2>
                <span className={`font-mono text-[11.5px] tabular-nums ${dailyTargetPct >= 100 ? 'text-gold font-semibold' : 'text-nz-primary'}`}>
                  {todayFocusMin}/{dailyFocusTarget}{isAr ? 'د' : 'm'}
                </span>
              </div>
              <div className="h-[3px] w-full rounded-full bg-nz-surface-highest overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-500 ease-out ${
                    dailyTargetPct >= 100 ? 'bg-gold' : 'bg-nz-primary'
                  }`}
                  style={{ width: `${dailyTargetPct}%` }}
                />
              </div>
            </div>

            {todaySessions.length === 0 ? (
              <EmptyState
                variant="compact"
                tone="gold"
                icon="timer"
                title={isAr ? 'لم تسجّل جلسات تركيز اليوم بعد' : 'No focus sessions logged yet today'}
                description={
                  isAr
                    ? `متبقي ${dailyFocusTarget} دقيقة لتحقيق هدف التركيز اليومي.`
                    : `${dailyFocusTarget}m remaining toward today's focus target.`
                }
              />
            ) : (
              <div className="divide-y divide-nz-outline-variant/55">
                {todaySessions.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-body text-[13px] text-nz-on-surface truncate">
                        {s.taskTitle || (isAr ? 'جلسة تركيز' : 'Focus session')}
                      </div>
                      <div className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
                        {new Date(s.completedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </div>
                    <span className="font-mono text-[12px] text-nz-primary tabular-nums shrink-0">
                      {s.durationMin}{isAr ? 'د' : 'm'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
