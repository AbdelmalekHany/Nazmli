import { useMemo, useState } from 'react';
import { useNazmli } from '../../context/NazmliContext';
import type { AlarmTone } from '../../types/nazmli';
import { playAlarmTone, playVoiceCue } from '../../utils/audio';
import { CustomSelect } from '../CustomSelect';
import { Icon } from '../Icon';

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
    updatePreferences,
    setTaskDetailsId,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const [queueFilter, setQueueFilter] = useState('');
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
  const cycleCount = todaySessions.filter((s) => s.mode === 'focus').length % 4;
  const endsAtLabel = useMemo(() => {
    if (!timerRunning && timerSecondsLeft >= (timerMode === 'focus' ? focusMin : timerMode === 'short-break' ? shortMin : longMin) * 60) {
      return null;
    }
    const endDate = new Date(Date.now() + timerSecondsLeft * 1000);
    return endDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [timerRunning, timerSecondsLeft, timerMode, focusMin, shortMin, longMin]);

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
  const accentStroke = isBreak ? '#E5B85C' : 'var(--nz-primary)';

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
    <div className="w-full min-h-[calc(100vh-108px)] flex flex-col">
      {/* Unboxed Header */}
      <header className="pb-4 border-b border-nz-outline-variant/75 flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-nz-on-surface">
            {isAr ? 'التركيز' : 'Focus'}
          </h1>
          <p className="font-body text-[13px] text-nz-on-surface-variant mt-0.5">
            {isAr
              ? `${todaySessions.length} جلسة اليوم · ${todaySessions.reduce((a, s) => a + s.durationMin, 0)} د تركيز`
              : `${todaySessions.length} session${todaySessions.length === 1 ? '' : 's'} today · ${todaySessions.reduce((a, s) => a + s.durationMin, 0)}m focused`}
          </p>
        </div>
      </header>

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT: Expanded Modern Focus Centerpiece + Controls + Settings */}
        <section className="lg:col-span-7 lg:pe-8 py-6 sm:py-8 flex flex-col items-center justify-center gap-7 lg:border-e border-nz-outline-variant/75">
          {/* Mode Switcher */}
          <div className="inline-flex items-center p-1 rounded-[var(--nz-radius-md)] bg-nz-surface/90 border border-nz-outline-variant/85 shadow-sm">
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
                  onClick={() => switchTimerMode(m.id)}
                  className={`px-4 py-1.5 rounded-[var(--nz-radius)] font-label text-[13px] font-medium transition-all duration-200 ${
                    active
                      ? isBreakTab
                        ? 'bg-nz-surface-highest text-gold font-semibold shadow-sm'
                        : 'bg-nz-surface-highest text-nz-primary font-semibold shadow-sm'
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
              } ${timerRunning ? 'nz-focus-halo-active' : 'opacity-30 scale-95'}`}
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

            {/* Inner subtle glass dial backdrop */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-[16%] rounded-full bg-nz-surface-low/80 backdrop-blur-md border border-nz-outline-variant/45 shadow-[inset_0_2px_24px_rgba(0,0,0,0.28)]"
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
                opacity={timerRunning ? 0.34 : 0.12}
                className={`nz-focus-orbit ${timerRunning ? '' : 'nz-focus-orbit-paused'}`}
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
                transform={`rotate(${tipAngleDeg} ${cx} ${cy})`}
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
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={resetTimer}
              title={isAr ? 'إعادة ضبط المؤقت' : 'Reset timer'}
              className="w-12 h-12 rounded-full bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant hover:text-nz-on-surface hover:border-nz-outline active:scale-95 transition-all flex items-center justify-center"
            >
              <Icon name="restart_alt" size={19} />
            </button>

            <button
              type="button"
              onClick={toggleTimerRunning}
              className={`inline-flex items-center gap-2.5 px-9 py-3.5 rounded-full font-label text-[15px] font-semibold active:scale-[0.97] transition-all duration-200 ${
                isBreak
                  ? 'bg-gold text-black shadow-[0_8px_28px_rgba(229,184,92,0.28)] hover:brightness-105'
                  : 'bg-nz-primary text-nz-on-primary shadow-[0_8px_28px_rgba(var(--nz-accent-rgb),0.28)] hover:brightness-105'
              }`}
            >
              <Icon name={timerRunning ? 'pause' : 'play_arrow'} size={20} />
              <span>{timerRunning ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'بدء' : 'Start')}</span>
            </button>

            <button
              type="button"
              onClick={() => extendTimerMinutes(5)}
              title={isAr ? 'إضافة 5 دقائق إضافية' : 'Add 5 extra minutes'}
              className="h-12 px-3.5 rounded-full bg-nz-surface border border-nz-outline-variant font-mono text-[12px] font-semibold text-nz-on-surface-variant hover:text-nz-primary hover:border-nz-primary active:scale-95 transition-all flex items-center justify-center"
            >
              +5m
            </button>

            <button
              type="button"
              onClick={() => completeTimerSession(true)}
              title={isAr ? 'إنهاء وتسجيل المدة المنقضية الآن' : 'Finish and log elapsed time now'}
              className="w-12 h-12 rounded-full bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant hover:text-nz-primary hover:border-nz-primary active:scale-95 transition-all flex items-center justify-center"
            >
              <Icon name="check" size={19} />
            </button>
          </div>

          {/* Quick Duration Presets & 4-Session Long Break Cycle */}
          <div className="flex flex-wrap items-center justify-center gap-2 -mt-2">
            {[15, 25, 45, 60].map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={timerRunning}
                onClick={() => {
                  setPomodoroDurations(preset, shortMin, longMin);
                  if (timerMode !== 'focus') switchTimerMode('focus');
                }}
                className={`px-2.5 py-1 rounded-[var(--nz-radius-sm)] border font-mono text-[11.5px] transition-colors ${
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
                className="px-2.5 py-1 rounded-[var(--nz-radius-sm)] border border-gold/45 bg-gold/10 font-label text-[11.5px] text-gold hover:bg-gold/20 disabled:opacity-45 transition-colors"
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
                  className={`w-2 h-2 rounded-full ${
                    idx < cycleCount ? 'bg-nz-primary' : 'bg-nz-surface-highest border border-nz-outline-variant'
                  }`}
                />
              ))}
            </div>
            <span>
              {isAr
                ? `${4 - cycleCount} متبقية للاستراحة الطويلة · Space للتشغيل`
                : `${4 - cycleCount} to long break · Space to toggle`}
            </span>
          </div>

          {/* On-Page Timer Settings (per Stitch refinement) */}
          <div className="w-full max-w-2xl pt-5 border-t border-nz-outline-variant/75 flex flex-col gap-3.5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[16px] text-nz-on-surface">{isAr ? 'إعدادات المؤقت' : 'Timer Settings'}</h2>
              <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'يُحفظ تلقائياً' : 'Saved automatically'}</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'تركيز (د)' : 'Focus (min)'}</span>
                <input
                  type="number"
                  min={5}
                  max={120}
                  step={5}
                  value={focusMin}
                  onChange={(e) => setPomodoroDurations(Number(e.target.value) || 25, shortMin, longMin)}
                  className="px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-[13px] text-nz-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'استراحة قصيرة' : 'Short break'}</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={shortMin}
                  onChange={(e) => setPomodoroDurations(focusMin, Number(e.target.value) || 5, longMin)}
                  className="px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-[13px] text-nz-on-surface"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'استراحة طويلة' : 'Long break'}</span>
                <input
                  type="number"
                  min={5}
                  max={60}
                  step={5}
                  value={longMin}
                  onChange={(e) => setPomodoroDurations(focusMin, shortMin, Number(e.target.value) || 15)}
                  className="px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-[13px] text-nz-on-surface"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <button
                type="button"
                role="switch"
                aria-checked={data.preferences.autoStartBreaks}
                onClick={() => updatePreferences({ autoStartBreaks: !data.preferences.autoStartBreaks })}
                className="flex items-center gap-2.5"
              >
                <span
                  className={`w-8 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                    data.preferences.autoStartBreaks
                      ? 'bg-nz-primary justify-end'
                      : 'bg-nz-surface-highest border border-nz-outline-variant justify-start'
                  }`}
                >
                  <span className={`w-3 h-3 rounded-full ${data.preferences.autoStartBreaks ? 'bg-nz-on-primary' : 'bg-nz-on-surface-variant'}`} />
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
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] text-nz-primary hover:border-nz-primary"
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
                className="flex items-center gap-2.5"
              >
                <span
                  className={`w-8 h-4 rounded-full p-0.5 flex items-center transition-colors ${
                    data.preferences.voiceCuesEnabled && data.preferences.voiceCueOnPomodoro
                      ? 'bg-nz-primary justify-end'
                      : 'bg-nz-surface-highest border border-nz-outline-variant justify-start'
                  }`}
                >
                  <span
                    className={`w-3 h-3 rounded-full ${
                      data.preferences.voiceCuesEnabled && data.preferences.voiceCueOnPomodoro
                        ? 'bg-nz-on-primary'
                        : 'bg-nz-on-surface-variant'
                    }`}
                  />
                </span>
                <span className="font-body text-[12.5px] text-nz-on-surface">
                  {isAr ? 'نغمة مميزة عند البدء والإيقاف والانتهاء' : 'Signature sound cue on start / pause / finish'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => playVoiceCue('pomodoro-start', data.preferences, true)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius)] bg-nz-surface border border-gold/40 font-label text-[12px] text-gold hover:bg-gold/10"
              >
                <Icon name="play_arrow" size={13} />
                <span>{isAr ? 'معاينة النغمة' : 'Preview sound'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* RIGHT: Linked Task Queue + Today's Session Log */}
        <aside className="lg:col-span-5 lg:ps-6 py-4 flex flex-col divide-y divide-nz-outline-variant/75">
          {/* Linked Task Queue */}
          <section className="pb-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-[11.5px] font-semibold uppercase tracking-wider text-nz-on-surface-variant">
                {isAr ? 'قائمة المهام المرتبطة' : 'Linked Task Queue'}
              </h2>
              <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">{openTasks.length}</span>
            </div>

            {openTasks.length > 4 && (
              <label className="relative flex items-center">
                <Icon name="search" size={13} className="text-nz-on-surface-variant absolute start-2.5 pointer-events-none" />
                <input
                  type="search"
                  value={queueFilter}
                  onChange={(e) => setQueueFilter(e.target.value)}
                  placeholder={isAr ? 'بحث في المهام...' : 'Filter linked tasks...'}
                  className="w-full ps-8 pe-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/80 font-body text-[12px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none focus:border-nz-primary"
                />
              </label>
            )}

            {openTasks.length === 0 ? (
              <p className="font-body text-[13px] text-nz-on-surface-variant">
                {isAr ? 'لا توجد مهام مفتوحة للربط الآن.' : 'No open tasks to link right now.'}
              </p>
            ) : filteredQueue.length === 0 ? (
              <p className="font-body text-[12.5px] text-nz-on-surface-variant">
                {isAr ? 'لا توجد مهام مطابقة للبحث.' : 'No matching tasks found.'}
              </p>
            ) : (
              <div className="divide-y divide-nz-outline-variant/50 max-h-64 overflow-y-auto">
                {filteredQueue.map((t) => {
                  const selected = linkedTask?.id === t.id;
                  return (
                    <div key={t.id} className="py-2 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          aria-label={isAr ? 'إكمال المهمة' : 'Complete task'}
                          title={isAr ? 'إكمال المهمة' : 'Complete task'}
                          className="w-4 h-4 rounded-full border border-nz-outline hover:border-nz-primary hover:bg-nz-primary/15 shrink-0 flex items-center justify-center transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setTimerTaskId(t.id)}
                          className="flex items-center gap-2 min-w-0 flex-1 text-start"
                        >
                          <span className={`font-body text-[13px] truncate ${selected ? 'text-nz-primary font-medium' : 'text-nz-on-surface'}`}>
                            {t.title}
                          </span>
                          {selected && (
                            <span className="w-1.5 h-1.5 rounded-full bg-nz-primary shrink-0" />
                          )}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setTaskDetailsId(t.id)}
                        className="font-mono text-[11px] text-nz-on-surface-variant hover:text-nz-on-surface shrink-0"
                      >
                        {t.durationMin}{isAr ? 'د' : 'm'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Today's Completed Session Log */}
          <section className="pt-5 flex flex-col gap-3 flex-1">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-[11.5px] font-semibold uppercase tracking-wider text-nz-on-surface-variant">
                {isAr ? 'سجل جلسات اليوم' : "Today's Session Log"}
              </h2>
              <span className="font-mono text-[11.5px] text-nz-primary tabular-nums">
                {todaySessions.reduce((a, s) => a + s.durationMin, 0)}{isAr ? 'د' : 'm'}
              </span>
            </div>

            {todaySessions.length === 0 ? (
              <p className="font-body text-[13px] text-nz-on-surface-variant">
                {isAr ? 'أنهِ جلسة تركيز لتظهر هنا.' : 'Finish a focus block to see it logged here.'}
              </p>
            ) : (
              <div className="divide-y divide-nz-outline-variant/55">
                {todaySessions.map((s) => (
                  <div key={s.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-body text-[13px] text-nz-on-surface truncate">
                        {s.taskTitle || (isAr ? 'جلسة تركيز' : 'Focus session')}
                      </div>
                      <div className="font-mono text-[11px] text-nz-on-surface-variant">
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
