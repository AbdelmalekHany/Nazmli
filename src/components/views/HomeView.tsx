import { useMemo, useState } from 'react';
import { timeStringToMinutes, useNazmli } from '../../context/NazmliContext';
import { CITY_COORDS, offsetDateISO } from '../../data/defaults';
import { formatCountdown, formatHijriDate } from '../../utils/prayerTimes';
import { DaylightPrayersCard } from '../DaylightPrayersCard';
import { Icon } from '../Icon';

const LEVEL_REWARDS = [
  { level: 2, icon: 'mosque', label: 'Crescent Keeper', labelAr: 'حارس الهلال' },
  { level: 3, icon: 'flame', label: 'Focus Flame', labelAr: 'شعلة التركيز' },
  { level: 5, icon: 'award', label: 'Golden Rosette', labelAr: 'الوردة الذهبية' },
  { level: 10, icon: 'star', label: 'Rhythm Master', labelAr: 'سيد الإيقاع' },
];

function RosetteWatermark({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 200 200"
      className={`pointer-events-none select-none ${className}`}
      fill="none"
      aria-hidden="true"
    >
      <g stroke="currentColor" strokeWidth="1" opacity="0.5">
        <rect x="45" y="45" width="110" height="110" />
        <rect x="45" y="45" width="110" height="110" transform="rotate(45 100 100)" />
        <rect x="65" y="65" width="70" height="70" />
        <rect x="65" y="65" width="70" height="70" transform="rotate(45 100 100)" />
        <circle cx="100" cy="100" r="68" strokeDasharray="3 4" />
        <circle cx="100" cy="100" r="24" />
      </g>
    </svg>
  );
}

function getGreeting(hour: number, isAr: boolean): string {
  if (isAr) {
    if (hour < 12) return 'صباح الخير';
    if (hour < 18) return 'مساء الخير';
    return 'مساء النور';
  }
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function HomeSettingSwitch({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      data-checked={checked}
      className="nz-switch-track nz-switch-track-md w-9 h-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
    >
      <span className="nz-switch-knob w-4 h-4" />
    </button>
  );
}

export function HomeView() {
  const {
    data,
    prayers,
    nowMinutes,
    todayISO,
    levelInfo,
    setActiveView,
    updatePreferences,
    toggleTask,
    updateTask,
    togglePrayerLogged,
    timerMode,
    timerDurationMin,
    timerSecondsLeft,
    timerRunning,
    timerTaskId,
    setTimerTaskId,
    toggleTimerRunning,
    switchTimerMode,
    openAddTaskModal,
    addTask,
    setTaskDetailsId,
    setSetupModalOpen,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const [quickTaskTitle, setQuickTaskTitle] = useState('');
  const now = new Date();
  const dateLabel = now.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  const hijriLabel = formatHijriDate(data.preferences.language);
  const cityLabel =
    data.preferences.city === 'custom'
      ? `${data.preferences.customLat.toFixed(1)}, ${data.preferences.customLng.toFixed(1)}`
      : isAr
        ? CITY_COORDS[data.preferences.city].labelAr
        : CITY_COORDS[data.preferences.city].shortLabel;

  const prayedToday = data.prayedByDate[todayISO] ?? [];

  // Task metrics
  const todayTasks = useMemo(
    () => data.tasks.filter((t) => t.dueDate === todayISO).sort((a, b) => (a.startTime ?? '23:59').localeCompare(b.startTime ?? '23:59')),
    [data.tasks, todayISO]
  );
  const completedTodayCount = todayTasks.filter((t) => t.completed).length;
  const pendingToday = todayTasks.filter((t) => !t.completed && !t.failed);
  const overdueTasks = useMemo(
    () => data.tasks.filter((t) => !t.completed && !t.failed && t.dueDate < todayISO),
    [data.tasks, todayISO]
  );
  const highTodayCount = pendingToday.filter((t) => t.priority === 'high').length;
  const nextScheduledTask = pendingToday.find((t) => t.startTime);

  const totalDoneRatio = todayTasks.length > 0 ? Math.round((completedTodayCount / todayTasks.length) * 100) : 0;

  // Focus metrics
  const todaySessions = data.sessions.filter((s) => s.date === todayISO && s.mode === 'focus');
  const todayFocusMin = todaySessions.reduce((acc, s) => acc + s.durationMin, 0);
  const dailyFocusTarget = Math.max(1, data.preferences.dailyFocusTarget || 120);
  const focusTargetPct = Math.min(100, Math.round((todayFocusMin / dailyFocusTarget) * 100));

  // Habits metrics
  const habitsDoneToday = data.habits.filter((h) => h.completedDates.includes(todayISO)).length;
  const habitsLeft = Math.max(0, data.habits.length - habitsDoneToday);
  const habitsPct = data.habits.length > 0 ? Math.round((habitsDoneToday / data.habits.length) * 100) : 0;

  const handleQuickAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const clean = quickTaskTitle.trim();
    if (!clean) return;
    addTask({
      title: clean,
      dueDate: todayISO,
      durationMin: 30,
      priority: 'medium',
      category: 'personal',
    });
    setQuickTaskTitle('');
  };

  // Weekly streak & progress
  const weekCompletedTasks = useMemo(() => {
    const weekStart = offsetDateISO(-6);
    return data.tasks.filter((t) => t.completed && t.dueDate >= weekStart && t.dueDate <= todayISO).length;
  }, [data.tasks, todayISO]);

  const weeklyGoal = Math.max(1, data.preferences.weeklyGoal);
  const weeklyPct = Math.min(100, Math.round((Math.max(weekCompletedTasks, 0) / weeklyGoal) * 100));

  const streakDays = useMemo(() => {
    const letters = isAr ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    const nowDay = new Date().getDay();
    return Array.from({ length: 7 }, (_, i) => {
      const offset = i - 4;
      const iso = offsetDateISO(offset);
      const hasActivity =
        data.tasks.some((t) => t.completed && t.dueDate === iso) ||
        data.habits.some((h) => h.completedDates.includes(iso)) ||
        data.sessions.some((s) => s.date === iso) ||
        (data.prayedByDate[iso]?.length ?? 0) > 0;
      const dayIdx = (nowDay + offset + 7) % 7;
      return {
        label: letters[dayIdx],
        iso,
        done: offset < 0 && hasActivity,
        isToday: offset === 0,
      };
    });
  }, [data.tasks, data.habits, data.sessions, data.prayedByDate, isAr]);

  const currentStreakCount = useMemo(() => {
    let count = 0;
    for (let i = 0; i < 60; i++) {
      const iso = offsetDateISO(-i);
      const active =
        data.tasks.some((t) => t.completed && t.dueDate === iso) ||
        data.habits.some((h) => h.completedDates.includes(iso)) ||
        data.sessions.some((s) => s.date === iso) ||
        (data.prayedByDate[iso]?.length ?? 0) > 0;
      if (active) count += 1;
      else if (i > 0) break;
    }
    return count;
  }, [data.tasks, data.habits, data.sessions, data.prayedByDate]);

  // Focus timer ring calculations
  const linkedTask = data.tasks.find((t) => t.id === timerTaskId) ?? pendingToday[0];
  const totalSec =
    timerMode === 'focus'
      ? timerDurationMin * 60
      : timerMode === 'short-break'
        ? (data.pomodoroShortMin ?? 5) * 60
        : (data.pomodoroLongMin ?? 15) * 60;
  const ringProgress = Math.max(0, Math.min(1, 1 - timerSecondsLeft / Math.max(1, totalSec)));
  const ringCircumference = 2 * Math.PI * 38;
  const mm = String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0');
  const ss = String(timerSecondsLeft % 60).padStart(2, '0');

  const xpToNext = Math.max(0, levelInfo.nextLevelXP - levelInfo.currentXP);

  // Split today's tasks around next prayer for vertical schedule timeline
  const nextPrayerMin = timeStringToMinutes(prayers.nextPrayer.time);
  const firstActiveId = pendingToday[0]?.id;

  const isBrandNewUser = data.tasks.length === 0 && data.habits.length === 0;

  return (
    <div className="w-full flex flex-col gap-4 lg:gap-5">
      {/* Greeting Header */}
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-1">
        <div className="flex flex-col gap-0.5 min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
            {data.preferences.islamicMode && (
              <>
                <span className="font-arabic text-[15px] text-nz-primary leading-none">
                  السلام عليكم ورحمة الله
                </span>
                <span className="text-nz-primary/80 text-[12px] nz-star-twinkle" aria-hidden="true">
                  ✦
                </span>
                <span className="font-body text-nz-on-surface-variant">{hijriLabel}</span>
                <span className="text-nz-outline">·</span>
              </>
            )}
            <span className="font-body text-nz-on-surface-variant">{dateLabel}</span>
          </div>
          <h1 className="font-display text-[28px] leading-tight text-nz-on-surface tracking-tight">
            {getGreeting(now.getHours(), isAr)}{isAr ? '، ' : ', '}
            {data.preferences.userName || (isAr ? 'صديق' : 'Friend')}
          </h1>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          {data.preferences.islamicMode && (
            <button
              type="button"
              onClick={() => setActiveView('today')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-nz-surface border border-gold/45 text-gold font-label text-[12px] font-medium hover:bg-gold/10 transition-colors"
            >
              <Icon name="mosque" size={13} />
              <span className="tabular-nums">
                {isAr
                  ? `${prayers.nextPrayer.labelAr} بعد ${formatCountdown(prayers.nextPrayer.minutesUntil, true)}`
                  : `${prayers.nextPrayer.label} in ${formatCountdown(prayers.nextPrayer.minutesUntil)}`}
              </span>
            </button>
          )}

          <button
            type="button"
            onClick={() => openAddTaskModal(todayISO)}
            className="nz-btn-glow inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
          >
            <Icon name="add" size={15} />
            <span>{isAr ? 'إضافة مهمة' : 'Add Task'}</span>
          </button>
        </div>
      </header>

      {/* First-Run "A fresh start" Banner */}
      {isBrandNewUser && (
        <div className="rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-primary/35 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-[17px] text-nz-on-surface">
              {isAr ? 'بداية جديدة' : 'A fresh start'}
            </h2>
            <p className="font-body text-[13px] text-nz-on-surface-variant">
              {isAr
                ? 'أضف مهمتك الأولى أو اختر عادة يومية أو افتح معالج الإعداد السريع لتخصيص نظملي.'
                : 'Add your first task, pick a daily habit, or run the quick setup guide to tailor Nazmli.'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSetupModalOpen(true)}
              className="px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12.5px] text-nz-on-surface hover:bg-nz-surface-high"
            >
              {isAr ? 'فتح الإعداد' : 'Open setup'}
            </button>
            <button
              type="button"
              onClick={() => openAddTaskModal(todayISO)}
              className="px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
            >
              {isAr ? 'أضف أول مهمة' : 'Add first task'}
            </button>
          </div>
        </div>
      )}

      {/* Overdue Task Action Strip */}
      {overdueTasks.length > 0 && (
        <div className="rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-secondary/40 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <Icon name="warning" size={16} className="text-nz-secondary shrink-0" />
            <span className="font-body text-[13px] text-nz-on-surface truncate">
              {isAr
                ? `لديك ${overdueTasks.length} مهمة متأخرة من أيام سابقة.`
                : `You have ${overdueTasks.length} overdue task${overdueTasks.length === 1 ? '' : 's'} from earlier days.`}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveView('tasks')}
              className="px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] text-nz-on-surface-variant hover:text-nz-on-surface"
            >
              {isAr ? 'مراجعة' : 'Review'}
            </button>
            <button
              type="button"
              onClick={() => {
                overdueTasks.forEach((t) => updateTask(t.id, { dueDate: todayISO, failed: false }));
                showToast(
                  isAr
                    ? `تم نقل ${overdueTasks.length} مهام متأخرة إلى اليوم`
                    : `Moved ${overdueTasks.length} overdue task${overdueTasks.length === 1 ? '' : 's'} to today`
                );
              }}
              className="px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-secondary-container text-nz-on-secondary-container font-label text-[12px] font-semibold hover:opacity-90"
            >
              {isAr ? 'نقل لليوم' : 'Move to today'}
            </button>
          </div>
        </div>
      )}

      {/* Main Bento Layout matching Stitch Home */}
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1.42fr)_minmax(350px,1fr)] gap-4 items-start">
        {/* LEFT COLUMN */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Unified Daylight & Prayers Card (shortcut to Today) */}
          {data.preferences.islamicMode && (
            <DaylightPrayersCard
              prayers={prayers}
              nowMinutes={nowMinutes}
              cityLabel={cityLabel}
              prayedToday={prayedToday}
              isAr={isAr}
              onTogglePrayer={togglePrayerLogged}
              onOpenPreferences={() => setActiveView('preferences')}
              onOpenToday={() => setActiveView('today')}
            />
          )}

          {/* Today's Schedule Vertical Timeline (shortcut to Today) */}
          <section
            onClick={() => setActiveView('today')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                setActiveView('today');
              }
            }}
            aria-label={isAr ? 'جدول اليوم — فتح عرض اليوم' : "Today's Schedule — Open Today view"}
            className="group nz-card-glow cursor-pointer rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/80 p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
          >
            <div className="flex items-start justify-between gap-2 mb-4">
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-8 h-8 rounded-[var(--nz-radius)] bg-nz-primary/12 border border-nz-primary/25 flex items-center justify-center text-nz-primary shrink-0 mt-0.5 transition-colors duration-200 group-hover:bg-nz-primary/20 group-hover:border-nz-primary/45">
                  <Icon name="calendar_check" size={16} />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-[18px] text-nz-on-surface leading-snug">
                    {isAr ? 'جدول اليوم' : "Today's Schedule"}
                  </h2>
                  <p className="font-body text-[12.5px] text-nz-on-surface-variant mt-0.5">
                    {todayTasks.length === 0
                      ? isAr ? 'لا توجد مهام مجدولة لليوم بعد' : 'No tasks scheduled for today yet'
                      : isAr
                        ? `تم إنجاز ${completedTodayCount} من ${todayTasks.length}`
                        : `${completedTodayCount} of ${todayTasks.length} tasks done`}
                  </p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary/10 border border-nz-primary/25 font-label text-[12px] font-medium text-nz-primary shrink-0 transition-colors duration-200 group-hover:bg-nz-primary/18 group-hover:border-nz-primary/45">
                <span>{isAr ? 'اليوم' : 'Today'}</span>
                <Icon
                  name="arrow_forward"
                  size={12}
                  className="transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                />
              </span>
            </div>

            {todayTasks.length === 0 ? (
              <div className="relative overflow-hidden py-7 px-5 text-center flex flex-col items-center gap-3.5 rounded-[var(--nz-radius)] bg-gradient-to-b from-nz-surface/80 to-nz-surface/40 border border-nz-outline-variant/60">
                <div
                  className="pointer-events-none absolute -top-10 inset-x-0 h-28 bg-[radial-gradient(ellipse_60%_80%_at_50%_0%,rgba(var(--nz-accent-rgb),0.12),transparent_72%)]"
                  aria-hidden="true"
                />
                {/* Subtle decorative timeline rhythm for empty state */}
                <div className="pointer-events-none absolute inset-y-4 start-5 hidden sm:flex flex-col items-center justify-between opacity-35" aria-hidden="true">
                  <span className="w-2 h-2 rounded-full border border-nz-primary/70 bg-nz-primary/20" />
                  <span className="flex-1 w-[1px] my-1 bg-gradient-to-b from-nz-primary/50 via-nz-outline-variant to-transparent" />
                  <span className="w-2 h-2 rounded-full border border-nz-outline-variant" />
                </div>

                <div className="relative w-11 h-11 rounded-full bg-nz-primary/12 border border-nz-primary/30 flex items-center justify-center text-nz-primary shadow-[0_0_24px_-6px_rgba(var(--nz-accent-rgb),0.4)] transition-transform duration-300 group-hover:scale-105">
                  <Icon name="calendar_check" size={19} />
                </div>
                <div className="relative flex flex-col gap-1 max-w-xs">
                  <span className="font-display text-[15.5px] text-nz-on-surface">
                    {isAr ? 'مساحة يوم هادئة ومفتوحة' : 'A calm, open day ahead'}
                  </span>
                  <span className="font-body text-[12.5px] text-nz-on-surface-variant leading-relaxed">
                    {isAr
                      ? 'أضف مهمة رئيسية أدناه للبدء، أو افتح عرض اليوم لترتيب ساعاتك.'
                      : 'Add one anchor task below to get started, or open Today to map out your hours.'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="relative flex flex-col gap-3 ps-7">
                {/* Vertical connector line */}
                <div className="absolute start-[11px] top-3 bottom-3 w-[1.5px] bg-nz-outline-variant/65" aria-hidden="true" />

                {todayTasks.map((task, idx) => {
                  const isActive = task.id === firstActiveId && !task.completed;
                  const taskMin = task.startTime ? timeStringToMinutes(task.startTime) : 23 * 60;
                  const prevMin = idx > 0 && todayTasks[idx - 1].startTime ? timeStringToMinutes(todayTasks[idx - 1].startTime!) : 0;
                  const showPrayerDivider =
                    data.preferences.islamicMode &&
                    idx > 0 &&
                    prevMin < nextPrayerMin &&
                    taskMin >= nextPrayerMin;

                  const subTotal = task.subtasks?.length ?? task.totalSteps ?? 0;
                  const subDone = task.subtasks ? task.subtasks.filter((s) => s.done).length : task.stepsDone ?? 0;
                  const subPct = subTotal > 0 ? Math.round((subDone / subTotal) * 100) : 0;

                  return (
                    <div key={task.id} className="flex flex-col gap-3">
                      {showPrayerDivider && (
                        <div className="relative flex items-center gap-2 py-0.5 text-gold font-label text-[12px]">
                          <span className="absolute -start-[26px] w-[18px] h-[18px] rounded-full bg-nz-bg border border-gold/60 flex items-center justify-center">
                            <Icon name="mosque" size={10} className="text-gold" />
                          </span>
                          <span className="font-medium shrink-0">
                            {isAr
                              ? `صلاة ${prayers.nextPrayer.labelAr} · ${prayers.nextPrayer.time}`
                              : `${prayers.nextPrayer.label} Prayer · ${prayers.nextPrayer.time}`}
                          </span>
                          <span className="flex-1 border-b border-dashed border-gold/40" />
                          <span className="font-mono text-[11px] text-gold/90 shrink-0">
                            {isAr ? 'استراحة صلاة' : 'Pause window'}
                          </span>
                        </div>
                      )}

                      <div className="relative">
                        {/* Timeline node dot */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleTask(task.id);
                          }}
                          aria-label={task.completed ? 'Mark task incomplete' : 'Mark task complete'}
                          className={`absolute -start-[26px] top-3.5 w-[18px] h-[18px] rounded-full flex items-center justify-center border transition-colors ${
                            task.completed
                              ? 'bg-nz-primary/20 border-nz-primary text-nz-primary'
                              : isActive
                                ? 'bg-nz-primary border-nz-primary text-nz-on-primary nz-active-node-pulse'
                                : 'bg-nz-surface border-nz-outline text-transparent hover:border-nz-primary'
                          }`}
                        >
                          {task.completed ? (
                            <Icon name="check" size={10} strokeWidth={2.6} />
                          ) : isActive ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-nz-on-primary" />
                          ) : null}
                        </button>

                        <div
                          className={`rounded-[var(--nz-radius)] border px-3.5 py-3 transition-colors ${
                            isActive
                              ? 'bg-nz-surface border-nz-primary/55'
                              : task.completed
                                ? 'bg-nz-surface/50 border-nz-outline-variant/45 opacity-70'
                                : 'bg-nz-surface border-nz-outline-variant/65 hover:border-nz-outline'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-baseline gap-2.5 min-w-0">
                              <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                                {task.startTime ?? (isAr ? 'مرنة' : 'Flex')}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setTaskDetailsId(task.id);
                                }}
                                className={`text-start font-body text-[13.5px] font-medium truncate hover:underline ${
                                  task.completed ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'
                                }`}
                              >
                                {task.title}
                              </button>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {isActive && task.priority === 'high' && (
                                <span className="px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-secondary-container text-nz-on-secondary-container font-label text-[10.5px] font-semibold">
                                  {isAr ? 'عالية' : 'High'}
                                </span>
                              )}
                              <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">
                                {task.durationMin}{isAr ? 'د' : 'm'}
                              </span>
                            </div>
                          </div>

                          {isActive && (
                            <div className={`flex items-center gap-3 mt-2.5 ${subTotal > 0 ? 'justify-between' : 'justify-end'}`}>
                              {subTotal > 0 && (
                                <div className="flex-1 flex items-center gap-2 min-w-0">
                                  <div className="flex-1 h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                                    <div
                                      className="h-full rounded-full bg-nz-primary transition-all"
                                      style={{ width: `${subPct}%` }}
                                    />
                                  </div>
                                  <span className="font-mono text-[11px] text-nz-primary tabular-nums shrink-0">
                                    {subDone}/{subTotal} {isAr ? 'خطوات' : 'steps'}
                                  </span>
                                </div>
                              )}
                              <div className="flex items-center gap-1.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setTimerTaskId(task.id);
                                    setActiveView('pomodoro');
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary/15 border border-nz-primary/35 text-nz-primary font-label text-[11.5px] font-semibold hover:bg-nz-primary hover:text-nz-on-primary transition-colors"
                                >
                                  <Icon name="play_arrow" size={11} />
                                  <span>{isAr ? 'تركيز' : 'Focus'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleTask(task.id);
                                  }}
                                  className="px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant text-nz-on-surface font-label text-[11.5px] font-medium hover:border-nz-primary hover:text-nz-primary transition-colors shrink-0"
                                >
                                  {isAr ? 'إكمال' : 'Complete'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Lightweight inline quick-add task input */}
            <form
              onSubmit={handleQuickAddTask}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => e.stopPropagation()}
              className="mt-3.5 pt-3 border-t border-nz-outline-variant/55 flex items-center gap-2"
            >
              <Icon name="add" size={15} className="text-nz-primary/75 shrink-0" />
              <input
                type="text"
                value={quickTaskTitle}
                onChange={(e) => setQuickTaskTitle(e.target.value)}
                placeholder={isAr ? 'أضف مهمة سريعة لليوم...' : 'Quick add a task for today...'}
                aria-label={isAr ? 'أضف مهمة سريعة لليوم' : 'Quick add a task for today'}
                className="flex-1 min-w-0 bg-transparent font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none py-1"
              />
              {quickTaskTitle.trim() ? (
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary text-nz-on-primary font-label text-[12px] font-semibold shrink-0 hover:opacity-90 transition-opacity"
                >
                  {isAr ? 'إضافة' : 'Add'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAddTaskModal(todayISO)}
                  className="font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary transition-colors shrink-0 px-1.5 py-1"
                >
                  {isAr ? 'تفاصيل أكثر' : 'More options'}
                </button>
              )}
            </form>
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Focus Timer Card (shortcut to Focus / Pomodoro) */}
          <section
            onClick={() => setActiveView('pomodoro')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                setActiveView('pomodoro');
              }
            }}
            aria-label={isAr ? 'مؤقت التركيز — فتح صفحة التركيز' : 'Focus Timer — Open Focus view'}
            className="group nz-card-glow cursor-pointer relative overflow-hidden rounded-[var(--nz-radius-md)] bg-gradient-to-br from-nz-primary/[0.08] via-nz-surface-low to-nz-surface-low border border-nz-primary/30 p-5 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2 min-w-0">
                <span className={`w-2 h-2 rounded-full shrink-0 ${timerRunning ? 'bg-nz-primary animate-pulse' : 'bg-nz-primary/45'}`} />
                <h2 className="font-display text-[17px] text-nz-on-surface truncate">
                  {isAr ? 'مؤقت التركيز' : 'Focus Timer'}
                </h2>
                <Icon
                  name="chevron_right"
                  size={14}
                  className="text-nz-primary/65 group-hover:text-nz-primary transition-all duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5 shrink-0"
                />
              </div>

              <div
                onClick={(e) => e.stopPropagation()}
                className="nz-seg-group grid-cols-2 bg-nz-surface min-w-[116px]"
              >
                <span
                  aria-hidden="true"
                  className={`nz-seg-thumb w-[calc(50%-2px)] ${
                    timerMode !== 'focus' ? 'translate-x-full rtl:-translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => switchTimerMode('focus')}
                  className={`nz-seg-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] font-medium ${
                    timerMode === 'focus' ? 'text-nz-primary font-semibold' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  {isAr ? 'تركيز' : 'Focus'}
                </button>
                <button
                  type="button"
                  onClick={() => switchTimerMode('short-break')}
                  className={`nz-seg-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] font-medium ${
                    timerMode !== 'focus' ? 'text-nz-primary font-semibold' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  {isAr ? 'استراحة' : 'Break'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-5">
              {/* Segmented Chronometer Tick Ring */}
              <div className="relative w-[104px] h-[104px] shrink-0 flex items-center justify-center transition-transform duration-300 group-hover:scale-[1.03]">
                <div
                  className={`pointer-events-none absolute -inset-1.5 rounded-full nz-mini-halo ${timerRunning ? 'nz-mini-halo-running' : ''}`}
                  aria-hidden="true"
                />
                <svg viewBox="0 0 100 100" className="relative w-full h-full -rotate-90" aria-hidden="true">
                  {/* Outer subtle chronometer tick marks */}
                  <circle
                    cx="50"
                    cy="50"
                    r="46"
                    fill="none"
                    stroke="var(--nz-outline-variant)"
                    strokeWidth="2.5"
                    strokeDasharray="1.5 6.5"
                    opacity="0.6"
                    className={`nz-mini-orbit ${timerRunning ? 'nz-mini-orbit-running' : ''}`}
                  />
                  {/* Track */}
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="var(--nz-surface-highest)"
                    strokeWidth="6"
                  />
                  {/* Progress arc */}
                  <circle
                    cx="50"
                    cy="50"
                    r="38"
                    fill="none"
                    stroke="var(--nz-primary)"
                    strokeWidth="6"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - ringProgress)}
                    className="transition-all duration-300"
                  />
                </svg>
                <span className="absolute font-mono text-[19px] font-semibold text-nz-on-surface tabular-nums">
                  {mm}:{ss}
                </span>
              </div>

              <div className="min-w-0 flex-1 flex flex-col gap-2">
                <div className="font-label text-[11px] font-semibold uppercase tracking-wider text-nz-on-surface-variant">
                  {linkedTask
                    ? (isAr ? 'المهمة المرتبطة' : 'Linked Task')
                    : timerMode === 'focus'
                      ? (isAr ? 'جلسة تركيز' : 'Focus Session')
                      : (isAr ? 'استراحة قصيرة' : 'Short Break')}
                </div>
                <div className="font-body text-[14px] font-medium text-nz-on-surface truncate">
                  {linkedTask
                    ? linkedTask.title
                    : timerMode === 'focus'
                      ? (isAr ? `${timerDurationMin} دقيقة من التركيز العميق` : `${timerDurationMin}m deep work block`)
                      : (isAr ? `${data.pomodoroShortMin ?? 5} دقائق لتجديد النشاط` : `${data.pomodoroShortMin ?? 5}m calm recharge`)}
                </div>
                <div className="flex items-center gap-2.5 mt-1">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTimerRunning();
                    }}
                    className="nz-btn-glow inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
                  >
                    <Icon name={timerRunning ? 'pause' : 'play_arrow'} size={14} />
                    <span>{timerRunning ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'بدء' : 'Start')}</span>
                  </button>
                  <span className="px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface/80 border border-nz-outline-variant/65 font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
                    {isAr
                      ? `${todaySessions.length} جلسة`
                      : `${todaySessions.length} session${todaySessions.length === 1 ? '' : 's'}`}
                  </span>
                </div>
              </div>
            </div>
          </section>

          {/* 4 KPI Tiles as direct shortcuts to their pages */}
          <div className="grid grid-cols-2 gap-3">
            {/* Tile 1: Completed -> Tasks */}
            <div
              onClick={() => setActiveView('tasks')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveView('tasks');
                }
              }}
              className="group nz-card-glow cursor-pointer min-w-0 min-h-[116px] rounded-[var(--nz-radius-md)] bg-gradient-to-br from-nz-primary/[0.09] via-nz-surface-low to-nz-surface-low border border-nz-primary/30 p-4 flex flex-col justify-between gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-nz-on-surface-variant group-hover:text-nz-on-surface transition-colors truncate">
                  <span className="truncate">{isAr ? 'المكتملة' : 'Completed'}</span>
                  <Icon
                    name="chevron_right"
                    size={12}
                    className="text-nz-primary/65 group-hover:text-nz-primary shrink-0 transition-all duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  />
                </span>
                <span className="w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-primary/12 border border-nz-primary/25 flex items-center justify-center text-nz-primary shrink-0 transition-colors duration-200 group-hover:bg-nz-primary/20 group-hover:border-nz-primary/45">
                  <Icon name="check_circle" size={14} />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-display text-[28px] leading-none text-nz-primary tabular-nums">
                  {completedTodayCount}
                </span>
                <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums shrink-0">
                  {todayTasks.length > 0 ? `${completedTodayCount}/${todayTasks.length} · ${totalDoneRatio}%` : `0 / 0`}
                </span>
              </div>
              {todayTasks.length === 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 h-1 rounded-full bg-nz-surface-highest/80 overflow-hidden">
                    <div className="h-full w-0 rounded-full bg-nz-primary" />
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openAddTaskModal(todayISO);
                    }}
                    className="font-label text-[11px] font-medium text-nz-primary hover:underline whitespace-nowrap shrink-0"
                  >
                    {isAr ? '+ أضف مهمة' : '+ Add task'}
                  </button>
                </div>
              ) : (
                <div className="w-full h-1.5 rounded-full bg-nz-surface-highest/85 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-nz-primary transition-all duration-300"
                    style={{ width: `${totalDoneRatio}%` }}
                  />
                </div>
              )}
            </div>

            {/* Tile 2: Remaining -> Tasks */}
            <div
              onClick={() => setActiveView('tasks')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveView('tasks');
                }
              }}
              className="group nz-card-glow-gold cursor-pointer min-w-0 min-h-[116px] rounded-[var(--nz-radius-md)] bg-gradient-to-br from-gold/[0.09] via-nz-surface-low to-nz-surface-low border border-gold/30 p-4 flex flex-col justify-between gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-nz-on-surface-variant group-hover:text-nz-on-surface transition-colors truncate">
                  <span className="truncate">{isAr ? 'المتبقية' : 'Remaining'}</span>
                  <Icon
                    name="chevron_right"
                    size={12}
                    className="text-gold/65 group-hover:text-gold shrink-0 transition-all duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  />
                </span>
                <span className="w-7 h-7 rounded-[var(--nz-radius-sm)] bg-gold/12 border border-gold/25 flex items-center justify-center text-gold shrink-0 transition-colors duration-200 group-hover:bg-gold/20 group-hover:border-gold/45">
                  <Icon name="clock" size={14} />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-display text-[28px] leading-none text-nz-on-surface tabular-nums">
                  {pendingToday.length}
                </span>
                {pendingToday.length > 0 && (
                  <span className="font-label text-[11px] text-gold tabular-nums shrink-0">
                    {isAr ? `${highTodayCount} عالية` : `${highTodayCount} high`}
                  </span>
                )}
              </div>
              {todayTasks.length === 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 h-1 rounded-full bg-nz-surface-highest/80 overflow-hidden" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openAddTaskModal(todayISO);
                    }}
                    className="font-label text-[11px] font-medium text-gold hover:underline whitespace-nowrap shrink-0"
                  >
                    {isAr ? '+ أضف مهمة' : '+ Add task'}
                  </button>
                </div>
              ) : (
                <div className="flex flex-col gap-1">
                  <div className="w-full h-1 rounded-full bg-nz-surface-highest/85 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        pendingToday.length === 0 ? 'bg-nz-primary' : 'bg-gold'
                      }`}
                      style={{
                        width: `${
                          pendingToday.length === 0
                            ? 100
                            : Math.max(8, Math.round((pendingToday.length / todayTasks.length) * 100))
                        }%`,
                      }}
                    />
                  </div>
                  <div className="font-body text-[11px] text-nz-on-surface-variant leading-tight truncate">
                    {pendingToday.length === 0
                      ? (isAr ? 'أنجزت كل مهام اليوم' : 'All caught up')
                      : nextScheduledTask?.startTime
                        ? isAr ? `التالية: ${nextScheduledTask.startTime}` : `Next: ${nextScheduledTask.startTime}`
                        : isAr ? 'بدون وقت محدد' : 'Flexible timing'}
                  </div>
                </div>
              )}
            </div>

            {/* Tile 3: Focus Time -> Pomodoro */}
            <div
              onClick={() => setActiveView('pomodoro')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveView('pomodoro');
                }
              }}
              className="group nz-card-glow cursor-pointer min-w-0 min-h-[116px] rounded-[var(--nz-radius-md)] bg-gradient-to-br from-nz-primary/[0.09] via-nz-surface-low to-nz-surface-low border border-nz-primary/30 p-4 flex flex-col justify-between gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-nz-on-surface-variant group-hover:text-nz-on-surface transition-colors truncate">
                  <span className="truncate">{isAr ? 'وقت التركيز' : 'Focus Time'}</span>
                  <Icon
                    name="chevron_right"
                    size={12}
                    className="text-nz-primary/65 group-hover:text-nz-primary shrink-0 transition-all duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  />
                </span>
                <span className="w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-primary/12 border border-nz-primary/25 flex items-center justify-center text-nz-primary shrink-0 transition-colors duration-200 group-hover:bg-nz-primary/20 group-hover:border-nz-primary/45">
                  <Icon name="timer" size={14} />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-display text-[28px] leading-none text-nz-on-surface tabular-nums">
                  {todayFocusMin}{isAr ? 'د' : 'm'}
                </span>
                <span className="font-mono text-[11px] text-nz-primary/90 tabular-nums shrink-0">
                  {todaySessions.length === 0
                    ? `/ ${dailyFocusTarget}${isAr ? 'د' : 'm'}`
                    : isAr
                      ? `${data.pomodoroFocusMin ?? 25}د × ${todaySessions.length}`
                      : `${data.pomodoroFocusMin ?? 25}m × ${todaySessions.length}`}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-nz-surface-highest/85 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-nz-primary transition-all duration-300"
                    style={{ width: `${focusTargetPct}%` }}
                  />
                </div>
                {todaySessions.length === 0 ? (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTimerRunning();
                    }}
                    className="font-label text-[11px] font-medium text-nz-primary hover:underline whitespace-nowrap shrink-0"
                  >
                    {timerRunning ? (isAr ? 'جارٍ...' : 'Running') : (isAr ? 'بدء' : 'Start')}
                  </button>
                ) : (
                  <span className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                    {focusTargetPct}%
                  </span>
                )}
              </div>
            </div>

            {/* Tile 4: Habits -> Habits */}
            <div
              onClick={() => setActiveView('habits')}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveView('habits');
                }
              }}
              className="group nz-card-glow-gold cursor-pointer min-w-0 min-h-[116px] rounded-[var(--nz-radius-md)] bg-gradient-to-br from-gold/[0.09] via-nz-surface-low to-nz-surface-low border border-gold/30 p-4 flex flex-col justify-between gap-2.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-nz-on-surface-variant group-hover:text-nz-on-surface transition-colors truncate">
                  <span className="truncate">{isAr ? 'العادات' : 'Habits'}</span>
                  <Icon
                    name="chevron_right"
                    size={12}
                    className="text-gold/65 group-hover:text-gold shrink-0 transition-all duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                  />
                </span>
                <span className="w-7 h-7 rounded-[var(--nz-radius-sm)] bg-gold/12 border border-gold/25 flex items-center justify-center text-gold shrink-0 transition-colors duration-200 group-hover:bg-gold/20 group-hover:border-gold/45">
                  <Icon name="spa" size={14} />
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-display text-[28px] leading-none text-gold tabular-nums">
                  {data.habits.length === 0 ? '0' : `${habitsDoneToday}/${data.habits.length}`}
                </span>
                {data.habits.length > 0 && (
                  <span className="font-label text-[11px] text-nz-on-surface-variant tabular-nums shrink-0">
                    {isAr ? `${habitsLeft} متبقية` : `${habitsLeft} left`}
                  </span>
                )}
              </div>
              {data.habits.length === 0 ? (
                <div className="flex items-center justify-between gap-2">
                  <div className="flex-1 h-1 rounded-full bg-nz-surface-highest/80 overflow-hidden" />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setActiveView('habits');
                    }}
                    className="font-label text-[11px] font-medium text-gold hover:underline whitespace-nowrap shrink-0"
                  >
                    {isAr ? '+ أضف عادة' : '+ Add habit'}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <div className="flex-1 h-1.5 rounded-full bg-nz-surface-highest/85 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gold transition-all duration-300"
                      style={{ width: `${habitsPct}%` }}
                    />
                  </div>
                  <span className="font-mono text-[10.5px] text-gold tabular-nums shrink-0">
                    {habitsPct}%
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Combined Momentum Card (Streak + Level/XP, shortcut to Analytics) */}
          <section
            onClick={() => setActiveView('analytics')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                setActiveView('analytics');
              }
            }}
            aria-label={isAr ? 'الزخم والتقدم — فتح التحليلات' : 'Momentum — Open Analytics'}
            className="group nz-card-glow-gold cursor-pointer relative overflow-hidden rounded-[var(--nz-radius-md)] bg-gradient-to-br from-gold/[0.08] via-nz-surface-low to-nz-surface-low border border-gold/28 p-4.5 flex flex-col gap-3.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-gold"
          >
            <RosetteWatermark className="absolute -bottom-10 -end-8 w-36 h-36 text-gold opacity-[0.07] nz-rosette-idle-slow transition-opacity duration-300 group-hover:opacity-[0.13]" />

            {/* Top: Streak header + weekly goal ratio */}
            <div className="relative flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7 h-7 rounded-full bg-gold/15 border border-gold/35 flex items-center justify-center shrink-0 transition-colors duration-200 group-hover:bg-gold/22 group-hover:border-gold/50">
                    <Icon name="flame" size={14} className="text-gold nz-flame-idle" />
                  </span>
                  <div className="flex items-center gap-1 min-w-0">
                    <h2 className="font-display text-[17px] text-nz-on-surface truncate">
                      {isAr ? 'الزخم' : 'Momentum'}
                    </h2>
                    <Icon
                      name="chevron_right"
                      size={13}
                      className="text-gold/65 group-hover:text-gold shrink-0 transition-all duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                    />
                  </div>
                </div>
                <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                  <span className="text-gold font-semibold">
                    {currentStreakCount === 0
                      ? (isAr ? '٠ أيام' : '0d')
                      : isAr ? `${currentStreakCount}ي` : `${currentStreakCount}d`}
                  </span>
                  {' · '}
                  <span className="text-nz-primary">
                    {isAr ? `${weekCompletedTasks}/${weeklyGoal}` : `${weekCompletedTasks}/${weeklyGoal} wk`}
                  </span>
                </span>
              </div>

              <div className="grid grid-cols-7 gap-1.5 text-center">
                {streakDays.map((d) => (
                  <div key={d.iso} className="flex flex-col items-center gap-1">
                    <span className="font-label text-[10.5px] text-nz-on-surface-variant">{d.label}</span>
                    <div
                      className={`w-6 h-6 rounded-full flex items-center justify-center border transition-all ${
                        d.done
                          ? 'bg-nz-primary border-nz-primary text-nz-on-primary shadow-[0_0_10px_rgba(var(--nz-accent-rgb),0.25)]'
                          : d.isToday
                            ? 'bg-nz-primary/15 border-nz-primary text-nz-primary nz-today-medallion'
                            : 'bg-nz-surface/90 border-nz-outline-variant/75 text-transparent'
                      }`}
                    >
                      {d.done ? (
                        <Icon name="check" size={11} strokeWidth={2.8} />
                      ) : d.isToday ? (
                        <span className="w-1.5 h-1.5 rounded-full bg-nz-primary" />
                      ) : (
                        <span className="w-1 h-1 rounded-full bg-nz-outline-variant/70" />
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center gap-2.5">
                <div className="flex-1 h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-nz-primary to-gold transition-all nz-bar-sheen"
                    style={{ width: `${weeklyPct}%` }}
                  />
                </div>
                <span className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                  {weeklyPct}%
                </span>
              </div>
            </div>

            {/* Bottom: Level & XP hairline section */}
            <div className="relative pt-3 border-t border-nz-outline-variant/55 flex flex-col gap-2">
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-label text-[12.5px] font-semibold text-nz-on-surface truncate">
                  {isAr
                    ? `المستوى ${levelInfo.level} · ${levelInfo.titleAr}`
                    : `Level ${levelInfo.level} · ${levelInfo.title}`}
                </span>
                <span className="font-mono text-[11px] text-gold tabular-nums shrink-0">
                  {levelInfo.currentXP.toLocaleString()} / {levelInfo.nextLevelXP.toLocaleString()} XP
                </span>
              </div>

              <div className="w-full h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-gold/80 to-gold transition-all nz-bar-sheen nz-bar-sheen-delayed"
                  style={{ width: `${levelInfo.pct}%` }}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                <span className="font-body text-[11.5px] text-nz-on-surface-variant flex items-center gap-1 min-w-0">
                  <Icon name="trending_up" size={12} className="text-nz-primary shrink-0" />
                  <span className="truncate">
                    {isAr
                      ? `${xpToNext} نقطة للمستوى ${levelInfo.level + 1}`
                      : `${xpToNext} XP to Lv. ${levelInfo.level + 1}`}
                  </span>
                </span>
                <div className="flex items-center gap-2 shrink-0" aria-label={isAr ? 'مكافآت المستوى' : 'Level rewards'}>
                  {LEVEL_REWARDS.map((reward) => {
                    const unlocked = levelInfo.level >= reward.level;
                    return (
                      <span
                        key={reward.level}
                        title={`${isAr ? reward.labelAr : reward.label} · ${isAr ? `المستوى ${reward.level}` : `Lv. ${reward.level}`}`}
                        className={`inline-flex items-center justify-center w-6 h-6 rounded-full border transition-colors ${
                          unlocked
                            ? 'border-gold/45 bg-gold/14 text-gold'
                            : 'border-nz-outline-variant/65 bg-nz-surface/60 text-nz-on-surface-variant/60'
                        }`}
                      >
                        <Icon name={reward.icon} size={12} />
                      </span>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      <section
        aria-label={isAr ? 'إعدادات الجزيرة العائمة' : 'Desktop Island settings'}
        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-[var(--nz-radius-md)] border border-nz-outline-variant/80 bg-nz-surface-low px-3 py-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-8 h-8 rounded-[var(--nz-radius-sm)] bg-nz-primary/10 border border-nz-primary/20 flex items-center justify-center text-nz-primary shrink-0">
            <Icon name="notifications" size={15} />
          </span>
          <div className="min-w-0">
            <h2 className="font-label text-[12.5px] font-semibold text-nz-on-surface">
              {isAr ? 'الجزيرة العائمة' : 'Desktop Island'}
            </h2>
            <p className="font-body text-[11px] text-nz-on-surface-variant truncate">
              {isAr ? 'التركيز والصلوات والمهام عند تمرير المؤشر' : 'Focus, prayers, and tasks on hover'}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4 self-end sm:self-auto shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">
              {isAr ? 'الجزيرة' : 'Island'}
            </span>
            <HomeSettingSwitch
              checked={data.preferences.desktopIslandEnabled}
              onChange={(value) => updatePreferences({ desktopIslandEnabled: value })}
              label={isAr ? 'إظهار الجزيرة العائمة' : 'Show Desktop Island'}
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">
              {isAr ? 'بدء ويندوز' : 'Startup'}
            </span>
            <HomeSettingSwitch
              checked={data.preferences.launchOnStartup}
              onChange={(value) => updatePreferences({ launchOnStartup: value })}
              label={isAr ? 'تشغيل نظملي عند تسجيل الدخول' : 'Launch Nazmli on Windows startup'}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
