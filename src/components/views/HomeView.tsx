import { useMemo } from 'react';
import { timeStringToMinutes, useNazmli } from '../../context/NazmliContext';
import { CITY_COORDS, offsetDateISO } from '../../data/defaults';
import type { PrayerKey } from '../../types/nazmli';
import { formatCountdown, formatHijriDate } from '../../utils/prayerTimes';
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

function getPrayerWindowLabel(
  nowMin: number,
  times: Record<'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', number>,
  isAr: boolean
): string {
  if (isAr) {
    if (nowMin < times.fajr) return 'نافذة الليل ← الفجر';
    if (nowMin < times.sunrise) return 'نافذة الفجر ← الشروق';
    if (nowMin < times.dhuhr) return 'نافذة الشروق ← الظهر';
    if (nowMin < times.asr) return 'نافذة الظهر ← العصر';
    if (nowMin < times.maghrib) return 'نافذة العصر ← المغرب';
    if (nowMin < times.isha) return 'نافذة المغرب ← العشاء';
    return 'نافذة العشاء ← الفجر';
  }
  if (nowMin < times.fajr) return 'Night → Fajr window';
  if (nowMin < times.sunrise) return 'Fajr → Sunrise window';
  if (nowMin < times.dhuhr) return 'Sunrise → Dhuhr window';
  if (nowMin < times.asr) return 'Dhuhr → Asr window';
  if (nowMin < times.maghrib) return 'Asr → Maghrib window';
  if (nowMin < times.isha) return 'Maghrib → Isha window';
  return 'Isha → Fajr window';
}

export function HomeView() {
  const {
    data,
    prayers,
    nowMinutes,
    todayISO,
    levelInfo,
    setActiveView,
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
    setTaskDetailsId,
    setSetupModalOpen,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const now = new Date();
  const displayClockDate = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    Math.floor(nowMinutes / 60),
    nowMinutes % 60
  );
  const time12 = displayClockDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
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

  const prayerTimesMin = useMemo(
    () => ({
      fajr: timeStringToMinutes(prayers.fajr),
      sunrise: timeStringToMinutes(prayers.sunrise),
      dhuhr: timeStringToMinutes(prayers.dhuhr),
      asr: timeStringToMinutes(prayers.asr),
      maghrib: timeStringToMinutes(prayers.maghrib),
      isha: timeStringToMinutes(prayers.isha),
    }),
    [prayers]
  );

  // Arc math for Daylight & Prayers
  const dayStart = prayerTimesMin.fajr;
  const dayEnd = prayerTimesMin.isha;
  const daySpan = Math.max(1, dayEnd - dayStart);
  const arcProgress = Math.max(0, Math.min(1, (nowMinutes - dayStart) / daySpan));

  // Quadratic Bezier point along M 40 120 Q 280 28 520 120
  const bezierPoint = (t: number) => {
    const x0 = 40, y0 = 122;
    const cx = 280, cy = 22;
    const x1 = 520, y1 = 122;
    const mt = 1 - t;
    return {
      x: mt * mt * x0 + 2 * mt * t * cx + t * t * x1,
      y: mt * mt * y0 + 2 * mt * t * cy + t * t * y1,
    };
  };

  const arcSlots: Array<{ key: PrayerKey | 'sunrise'; label: string; time: string; min: number; icon: string }> = [
    { key: 'fajr', label: isAr ? 'الفجر' : 'Fajr', time: prayers.fajr, min: prayerTimesMin.fajr, icon: 'sunrise' },
    { key: 'sunrise', label: isAr ? 'الشروق' : 'Sunrise', time: prayers.sunrise, min: prayerTimesMin.sunrise, icon: 'light_mode' },
    { key: 'dhuhr', label: isAr ? 'الظهر' : 'Dhuhr', time: prayers.dhuhr, min: prayerTimesMin.dhuhr, icon: 'light_mode' },
    { key: 'asr', label: isAr ? 'العصر' : 'Asr', time: prayers.asr, min: prayerTimesMin.asr, icon: 'light_mode' },
    { key: 'maghrib', label: isAr ? 'المغرب' : 'Maghrib', time: prayers.maghrib, min: prayerTimesMin.maghrib, icon: 'sunset' },
    { key: 'isha', label: isAr ? 'العشاء' : 'Isha', time: prayers.isha, min: prayerTimesMin.isha, icon: 'dark_mode' },
  ];

  const sunPt = bezierPoint(arcProgress);

  // Build SVG path for elapsed emerald portion
  const elapsedPath = useMemo(() => {
    const steps = 28;
    const pts: string[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = (arcProgress * i) / steps;
      const p = bezierPoint(t);
      pts.push(`${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
    }
    return pts.join(' ');
  }, [arcProgress]);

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
  const freeMinBeforeNextPrayer = useMemo(() => {
    if (!data.preferences.islamicMode) return null;
    const npMin = timeStringToMinutes(prayers.nextPrayer.time);
    if (npMin <= nowMinutes) return null;
    const blocks = todayTasks
      .filter((t) => !t.completed && t.startTime)
      .map((t) => {
        const s = Math.max(nowMinutes, timeStringToMinutes(t.startTime!));
        const e = Math.min(npMin, timeStringToMinutes(t.startTime!) + Math.max(5, t.durationMin));
        return { s, e };
      })
      .filter((b) => b.e > b.s)
      .sort((a, b) => a.s - b.s);
    let busy = 0;
    let last = nowMinutes;
    for (const b of blocks) {
      if (b.s >= last) {
        busy += b.e - b.s;
        last = b.e;
      } else if (b.e > last) {
        busy += b.e - last;
        last = b.e;
      }
    }
    return Math.max(0, npMin - nowMinutes - busy);
  }, [data.preferences.islamicMode, prayers.nextPrayer.time, nowMinutes, todayTasks]);
  const highTodayCount = pendingToday.filter((t) => t.priority === 'high').length;
  const nextScheduledTask = pendingToday.find((t) => t.startTime);

  const totalDoneRatio = todayTasks.length > 0 ? Math.round((completedTodayCount / todayTasks.length) * 100) : 0;

  // Focus metrics
  const todaySessions = data.sessions.filter((s) => s.date === todayISO && s.mode === 'focus');
  const todayFocusMin = todaySessions.reduce((acc, s) => acc + s.durationMin, 0);

  // Habits metrics
  const habitsDoneToday = data.habits.filter((h) => h.completedDates.includes(todayISO)).length;
  const habitsLeft = Math.max(0, data.habits.length - habitsDoneToday);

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
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold hover:opacity-92 transition-opacity active:scale-[0.98]"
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
          {/* Daylight & Prayers Hero Card */}
          {data.preferences.islamicMode && (
            <section className="relative overflow-hidden rounded-[var(--nz-radius-md)] bg-gradient-to-br from-nz-primary/[0.07] via-nz-surface-low to-nz-surface-low border border-nz-primary/30 p-5">
              {/* Soft ambient drifting light */}
              <div className="pointer-events-none absolute inset-0 nz-hero-ambient" aria-hidden="true" />
              {/* Subtle geometric rosette watermark */}
              <RosetteWatermark className="absolute -top-10 -end-10 w-52 h-52 text-nz-primary opacity-[0.07] nz-rosette-idle" />

              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <div className="font-label text-[11px] font-semibold tracking-[0.08em] uppercase text-nz-primary">
                    {isAr ? 'ضوء النهار والصلوات' : 'Daylight & Prayers'}
                  </div>
                  <div className="flex flex-wrap items-baseline gap-3 mt-1">
                    <span className="font-mono text-[38px] leading-none font-medium text-nz-on-surface tracking-tight tabular-nums">
                      {time12}
                    </span>
                    <span className="font-body text-[13px] text-gold">
                      {getPrayerWindowLabel(nowMinutes, prayerTimesMin, isAr)}
                      {freeMinBeforeNextPrayer !== null && (
                        <span className="text-nz-on-surface-variant/85 font-mono text-[11.5px] ms-2 tabular-nums">
                          · {formatCountdown(freeMinBeforeNextPrayer, isAr)} {isAr ? 'متاحة' : 'free'}
                        </span>
                      )}
                    </span>
                  </div>
                </div>

                {/* Location badge (no Qibla anywhere) */}
                <button
                  type="button"
                  onClick={() => setActiveView('preferences')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-nz-surface border border-nz-primary/35 text-nz-primary font-label text-[11.5px] font-medium hover:bg-nz-surface-high transition-colors shrink-0"
                >
                  <Icon name="location" size={12} />
                  <span>{cityLabel}</span>
                </button>
              </div>

              {/* Full-Width Mosque Horizon + Solar Arc */}
              <div className="relative mt-2 pt-2">
                <svg viewBox="0 0 560 156" className="w-full h-auto block" role="img" aria-label="Daylight solar arc across prayer times">
                  <defs>
                    <linearGradient id="nzArcGlow" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="var(--nz-primary)" stopOpacity="0.45" />
                      <stop offset="100%" stopColor="var(--nz-primary)" stopOpacity="1" />
                    </linearGradient>
                    <linearGradient id="nzHorizonFade" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--nz-primary)" stopOpacity="0.09" />
                      <stop offset="100%" stopColor="var(--nz-primary)" stopOpacity="0.01" />
                    </linearGradient>
                  </defs>

                  {/* Outer faint decorative arch */}
                  <path
                    d="M 28 122 Q 280 -10 532 122"
                    fill="none"
                    stroke="var(--nz-outline-variant)"
                    strokeOpacity="0.32"
                    strokeWidth="1"
                  />

                  {/* Full-width symmetrical Mosque Horizon Silhouette (centered grand dome + twin minarets + courtyard arcades) */}
                  <g stroke="var(--nz-outline-variant)" strokeOpacity="0.42" fill="url(#nzHorizonFade)" strokeWidth="1">
                    {/* Left courtyard arcade wall & arches */}
                    <path d="M 38 122 L 38 106 L 178 106 L 178 122 Z" />
                    {[52, 74, 96, 118, 140, 162].map((ax) => (
                      <path key={`la-${ax}`} d={`M ${ax - 6} 122 L ${ax - 6} 113 A 6 6 0 0 1 ${ax + 6} 113 L ${ax + 6} 122`} fill="none" />
                    ))}

                    {/* Right courtyard arcade wall & arches */}
                    <path d="M 382 122 L 382 106 L 522 106 L 522 122 Z" />
                    {[398, 420, 442, 464, 486, 508].map((ax) => (
                      <path key={`ra-${ax}`} d={`M ${ax - 6} 122 L ${ax - 6} 113 A 6 6 0 0 1 ${ax + 6} 113 L ${ax + 6} 122`} fill="none" />
                    ))}

                    {/* Left twin minaret */}
                    <rect x="180" y="62" width="12" height="60" />
                    <path d="M 177 62 L 195 62" />
                    <path d="M 181 62 L 186 44 L 191 62 Z" />
                    <line x1="186" y1="44" x2="186" y2="38" />

                    {/* Right twin minaret */}
                    <rect x="368" y="62" width="12" height="60" />
                    <path d="M 365 62 L 383 62" />
                    <path d="M 369 62 L 374 44 L 379 62 Z" />
                    <line x1="374" y1="44" x2="374" y2="38" />

                    {/* Central sanctuary base & side domes */}
                    <rect x="196" y="96" width="168" height="26" />
                    <path d="M 206 96 A 18 14 0 0 1 242 96" />
                    <path d="M 318 96 A 18 14 0 0 1 354 96" />

                    {/* Grand centered dome */}
                    <path d="M 240 96 C 240 60 280 56 280 48 C 280 56 320 60 320 96 Z" />
                    <line x1="280" y1="48" x2="280" y2="39" />
                    <circle cx="280" cy="38" r="2.2" fill="var(--nz-primary)" stroke="none" className="nz-dome-glint" />

                    {/* Main sanctuary arched portal */}
                    <path d="M 268 122 L 268 108 A 12 12 0 0 1 292 108 L 292 122" fill="none" />
                  </g>

                  {/* Horizon baseline */}
                  <line x1="26" y1="122" x2="534" y2="122" stroke="var(--nz-outline-variant)" strokeOpacity="0.65" strokeWidth="1" />

                  {/* Dashed full solar path */}
                  <path
                    d="M 40 122 Q 280 22 520 122"
                    fill="none"
                    stroke="var(--nz-outline-variant)"
                    strokeOpacity="0.65"
                    strokeWidth="1.5"
                    strokeDasharray="4 4"
                  />

                  {/* Active elapsed emerald path */}
                  <path
                    d={elapsedPath}
                    fill="none"
                    stroke="url(#nzArcGlow)"
                    strokeWidth="2.4"
                    strokeLinecap="round"
                  />

                  {/* Prayer markers along arc */}
                  {arcSlots.map((slot) => {
                    const t = Math.max(0, Math.min(1, (slot.min - dayStart) / daySpan));
                    const pt = bezierPoint(t);
                    const isNext = slot.key === prayers.nextPrayer.key;
                    const isPast = nowMinutes >= slot.min;
                    return (
                      <g key={slot.key}>
                        {isNext && (
                          <circle
                            cx={pt.x}
                            cy={pt.y}
                            r="6.5"
                            fill="none"
                            stroke="#E5B85C"
                            strokeWidth="1"
                            className="nz-marker-ping"
                          />
                        )}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isNext ? 4.2 : 3}
                          fill={isNext ? '#E5B85C' : isPast ? 'var(--nz-primary)' : 'var(--nz-surface-highest)'}
                          stroke={isNext ? '#E5B85C' : isPast ? 'var(--nz-bg)' : 'var(--nz-outline-variant)'}
                          strokeWidth="1.2"
                        />
                        <text
                          x={pt.x}
                          y="142"
                          textAnchor="middle"
                          fontSize="10.5"
                          fill={isNext ? '#E5B85C' : isPast ? 'var(--nz-on-surface-variant)' : 'var(--nz-outline)'}
                          fontFamily="Instrument Sans, sans-serif"
                          fontWeight={isNext ? '600' : '400'}
                        >
                          {slot.label}
                        </text>
                      </g>
                    );
                  })}

                  {/* Gold Diamond Sun Orb at current progress */}
                  <g transform={`translate(${sunPt.x.toFixed(1)}, ${sunPt.y.toFixed(1)})`}>
                    <circle r="11" fill="#E5B85C" className="nz-sun-halo" />
                    <circle r="10.5" fill="none" stroke="#E5B85C" strokeWidth="1" className="nz-sun-ripple" />
                    <rect x="-5.5" y="-5.5" width="11" height="11" transform="rotate(45)" fill="#E5B85C" stroke="var(--nz-bg)" strokeWidth="1.5" />
                    <circle r="2" fill="var(--nz-bg)" />
                  </g>
                </svg>
              </div>
            </section>
          )}

          {/* Prayer Times Strip with Explicit Status on Every Slot (no future premature check-off) */}
          {data.preferences.islamicMode && (
            <section className="rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/80 p-4">
              <div className="flex items-center justify-between gap-2 mb-3">
                <div className="flex items-baseline gap-2 min-w-0">
                  <h2 className="font-display text-[17px] text-nz-on-surface">
                    {isAr ? 'مواقيت الصلاة' : 'Prayer Times'}
                  </h2>
                  <span className="font-body text-[12px] text-nz-on-surface-variant truncate">· {cityLabel}</span>
                </div>
                <span className="font-mono text-[12px] text-nz-primary tabular-nums shrink-0">
                  {prayedToday.length} / 5 {isAr ? 'مؤداة' : 'logged'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
                {arcSlots.map((slot) => {
                  const isSunrise = slot.key === 'sunrise';
                  const isNext = !isSunrise && prayers.nextPrayer.key === slot.key;
                  const isPast = nowMinutes >= slot.min;
                  const isPrayed = !isSunrise && prayedToday.includes(slot.key as PrayerKey);
                  const canToggle = !isSunrise && isPast;

                  const statusLabel = isSunrise
                    ? isPast
                      ? isAr ? 'مضى' : 'Passed'
                      : isAr ? 'قريباً' : 'Soon'
                    : isPrayed
                      ? isAr ? 'صُلّيت' : 'Prayed'
                      : isNext
                        ? isAr
                          ? `بعد ${formatCountdown(prayers.nextPrayer.minutesUntil, true)}`
                          : `Next ${formatCountdown(prayers.nextPrayer.minutesUntil)}`
                        : isPast
                          ? isAr ? 'تسجيل' : 'Log'
                          : isAr ? 'قادمة' : 'Upcoming';

                  return (
                    <button
                      key={slot.key}
                      type="button"
                      disabled={!canToggle}
                      onClick={() => canToggle && togglePrayerLogged(slot.key as PrayerKey)}
                      title={
                        isSunrise
                          ? isAr ? 'وقت الشروق' : 'Sunrise marker'
                          : !isPast
                            ? isAr
                              ? `لم يدخل وقت ${slot.label} بعد (${slot.time})`
                              : `${slot.label} hasn't started yet (${slot.time})`
                            : isPrayed
                              ? isAr ? `إلغاء تسجيل ${slot.label}` : `Unmark ${slot.label}`
                              : isAr ? `تحديد ${slot.label} كمؤداة` : `Mark ${slot.label} as prayed`
                      }
                      className={`px-2 py-2.5 min-w-0 rounded-[var(--nz-radius)] border text-start flex flex-col gap-1 transition-colors ${
                        isPrayed
                          ? 'bg-nz-primary/10 border-nz-primary/50 text-nz-on-surface'
                          : isNext
                            ? 'bg-gold/10 border-gold/65 text-nz-on-surface nz-next-slot-glow'
                            : 'bg-nz-surface border-nz-outline-variant/65 text-nz-on-surface-variant'
                      } ${canToggle ? 'cursor-pointer hover:border-nz-primary' : 'cursor-default opacity-90'}`}
                    >
                      <div className="flex items-center justify-between gap-1 min-w-0">
                        <span className={`font-label text-[11px] font-semibold truncate ${isPrayed ? 'text-nz-primary' : isNext ? 'text-gold' : 'text-nz-on-surface'}`}>
                          {slot.label}
                        </span>
                        <Icon
                          name={isPrayed ? 'check_circle' : isNext ? 'clock' : slot.icon}
                          size={11}
                          className={`shrink-0 ${isPrayed ? 'text-nz-primary' : isNext ? 'text-gold' : 'text-nz-outline'}`}
                        />
                      </div>
                      <span className="font-mono text-[12.5px] font-medium text-nz-on-surface tabular-nums leading-tight whitespace-nowrap">
                        {slot.time}
                      </span>
                      <span
                        className={`font-label text-[10.5px] leading-tight whitespace-nowrap truncate ${
                          isPrayed ? 'text-nz-primary' : isNext ? 'text-gold font-medium' : 'text-nz-on-surface-variant'
                        }`}
                      >
                        {statusLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Today's Schedule Vertical Timeline */}
          <section className="rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/80 p-5">
            <div className="flex items-start justify-between gap-2 mb-4">
              <div>
                <h2 className="font-display text-[18px] text-nz-on-surface">
                  {isAr ? 'جدول اليوم' : "Today's Schedule"}
                </h2>
                <p className="font-body text-[12.5px] text-nz-on-surface-variant mt-0.5">
                  {todayTasks.length === 0
                    ? isAr ? 'لا توجد مهام مجدولة اليوم بعد.' : 'No tasks scheduled yet for today.'
                    : isAr
                      ? `تم إنجاز ${completedTodayCount} من ${todayTasks.length}`
                      : `${completedTodayCount} of ${todayTasks.length} tasks done`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('today')}
                className="font-label text-[12.5px] font-medium text-nz-primary hover:underline shrink-0"
              >
                {isAr ? 'فتح الجدول الزمني' : 'Open Timeline'}
              </button>
            </div>

            {todayTasks.length === 0 ? (
              <div className="py-8 text-center flex flex-col items-center gap-2 border border-dashed border-nz-outline-variant rounded-[var(--nz-radius)]">
                <p className="font-body text-[13px] text-nz-on-surface-variant">
                  {isAr ? 'يومك متاح وفارغ حالياً.' : 'Your day is open and clear.'}
                </p>
                <button
                  type="button"
                  onClick={() => openAddTaskModal(todayISO)}
                  className="font-label text-[12.5px] font-semibold text-nz-primary hover:underline"
                >
                  {isAr ? '+ أضف مهمة لليوم' : '+ Add a task for today'}
                </button>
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
                          onClick={() => toggleTask(task.id)}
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
                                onClick={() => setTaskDetailsId(task.id)}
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
                                  onClick={() => {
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
                                  onClick={() => toggleTask(task.id)}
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
          </section>
        </div>

        {/* RIGHT COLUMN */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Focus Timer Card with Segmented Chronometer Tick Ring */}
          <section className="relative overflow-hidden rounded-[var(--nz-radius-md)] bg-gradient-to-br from-nz-primary/[0.05] via-nz-surface-low to-nz-surface-low border border-nz-primary/28 p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <span className={`w-2 h-2 rounded-full ${timerRunning ? 'bg-nz-primary animate-pulse' : 'bg-nz-outline'}`} />
                <h2 className="font-display text-[17px] text-nz-on-surface">
                  {isAr ? 'مؤقت التركيز' : 'Focus Timer'}
                </h2>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant">
                <button
                  type="button"
                  onClick={() => switchTimerMode('focus')}
                  className={`px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] font-medium transition-colors ${
                    timerMode === 'focus' ? 'bg-nz-surface-highest text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  {isAr ? 'تركيز' : 'Focus'}
                </button>
                <button
                  type="button"
                  onClick={() => switchTimerMode('short-break')}
                  className={`px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] font-medium transition-colors ${
                    timerMode !== 'focus' ? 'bg-nz-surface-highest text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  {isAr ? 'استراحة' : 'Break'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-5">
              {/* Segmented Chronometer Tick Ring */}
              <div className="relative w-[104px] h-[104px] shrink-0 flex items-center justify-center">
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
                  {isAr ? 'المهمة المرتبطة' : 'Linked Task'}
                </div>
                <div className="font-body text-[14px] font-medium text-nz-on-surface truncate">
                  {linkedTask ? linkedTask.title : (isAr ? 'جلسة تركيز عميق' : 'Deep focus session')}
                </div>
                <div className="flex items-center gap-2.5 mt-1">
                  <button
                    type="button"
                    onClick={toggleTimerRunning}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold hover:opacity-90 transition-opacity"
                  >
                    <Icon name={timerRunning ? 'pause' : 'play_arrow'} size={14} />
                    <span>{timerRunning ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'بدء' : 'Start')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveView('pomodoro')}
                    className="font-mono text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary tabular-nums"
                  >
                    {isAr
                      ? `${todaySessions.length} جلسة`
                      : `${todaySessions.length} session${todaySessions.length === 1 ? '' : 's'}`}
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 4 KPI Tiles matching Stitch tinted borders & directional gradients */}
          <div className="grid grid-cols-2 gap-3">
            {/* Tile 1: Completed */}
            <div className="min-w-0 min-h-[108px] rounded-[var(--nz-radius-md)] bg-gradient-to-br from-nz-primary/[0.08] via-nz-surface-low to-nz-surface-low border border-nz-primary/35 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-[12px] text-nz-on-surface-variant truncate">
                  {isAr ? 'مكتملة' : 'Completed'}
                </span>
                <Icon name="check_circle" size={14} className="text-nz-primary shrink-0" />
              </div>
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-display text-[28px] leading-none text-nz-primary tabular-nums">
                  {completedTodayCount}
                </span>
                <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                  {totalDoneRatio}%
                </span>
              </div>
              <div className="grid grid-cols-6 gap-1">
                {Array.from({ length: 6 }, (_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full ${
                      i < Math.round((totalDoneRatio / 100) * 6) ? 'bg-nz-primary' : 'bg-nz-surface-highest'
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Tile 2: Remaining */}
            <div className="min-w-0 min-h-[108px] rounded-[var(--nz-radius-md)] bg-gradient-to-br from-gold/[0.08] via-nz-surface-low to-nz-surface-low border border-gold/35 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-[12px] text-nz-on-surface-variant truncate">
                  {isAr ? 'متبقية' : 'Remaining'}
                </span>
                <Icon name="clock" size={14} className="text-gold shrink-0" />
              </div>
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-display text-[28px] leading-none text-nz-on-surface tabular-nums">
                  {pendingToday.length}
                </span>
                <span className="font-label text-[11.5px] text-gold tabular-nums shrink-0">
                  {isAr ? `${highTodayCount} عالية` : `${highTodayCount} high`}
                </span>
              </div>
              <div className="font-mono text-[11.5px] text-nz-on-surface-variant leading-tight truncate">
                {pendingToday.length === 0
                  ? isAr ? 'لا توجد مهام' : 'None today'
                  : nextScheduledTask?.startTime
                    ? isAr ? `التالية: ${nextScheduledTask.startTime}` : `Next: ${nextScheduledTask.startTime}`
                    : isAr ? 'بدون وقت محدد' : 'No timed task'}
              </div>
            </div>

            {/* Tile 3: Focus Time */}
            <div className="min-w-0 min-h-[108px] rounded-[var(--nz-radius-md)] bg-gradient-to-br from-nz-primary/[0.08] via-nz-surface-low to-nz-surface-low border border-nz-primary/35 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-[12px] text-nz-on-surface-variant truncate">
                  {isAr ? 'وقت التركيز' : 'Focus Time'}
                </span>
                <Icon name="timer" size={14} className="text-nz-primary shrink-0" />
              </div>
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-display text-[28px] leading-none text-nz-on-surface tabular-nums">
                  {todayFocusMin}{isAr ? 'د' : 'm'}
                </span>
                <span className="font-mono text-[11px] text-nz-primary tabular-nums shrink-0">
                  {todaySessions.length === 0
                    ? isAr ? '0 جلسات' : '0 sessions'
                    : isAr
                      ? `${data.pomodoroFocusMin ?? 25}د × ${todaySessions.length}`
                      : `${data.pomodoroFocusMin ?? 25}m × ${todaySessions.length}`}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {Array.from({ length: 4 }, (_, i) => (
                  <span
                    key={i}
                    className={`h-1.5 rounded-full ${i < todaySessions.length ? 'bg-nz-primary/85' : 'bg-nz-surface-highest'}`}
                  />
                ))}
              </div>
            </div>

            {/* Tile 4: Habits */}
            <div className="min-w-0 min-h-[108px] rounded-[var(--nz-radius-md)] bg-gradient-to-br from-gold/[0.08] via-nz-surface-low to-nz-surface-low border border-gold/35 p-4 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-[12px] text-nz-on-surface-variant truncate">
                  {isAr ? 'العادات' : 'Habits'}
                </span>
                <Icon name="spa" size={14} className="text-gold shrink-0" />
              </div>
              <div className="flex items-baseline justify-between gap-2 min-w-0">
                <span className="font-display text-[28px] leading-none text-gold tabular-nums">
                  {habitsDoneToday}/{data.habits.length}
                </span>
                <span className="font-label text-[11.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                  {isAr ? `${habitsLeft} متبقية` : `${habitsLeft} left`}
                </span>
              </div>
              {data.habits.length === 0 ? (
                <div className="font-mono text-[11.5px] text-nz-on-surface-variant leading-tight truncate">
                  {isAr ? 'لا عادات بعد' : 'No habits yet'}
                </div>
              ) : (
                <div className="flex items-center gap-1.5">
                  {data.habits.slice(0, 6).map((h) => {
                    const done = h.completedDates.includes(todayISO);
                    return (
                      <span
                        key={h.id}
                        className={`w-2.5 h-2.5 rounded-full ${
                          done ? 'bg-gold' : 'bg-nz-surface-highest border border-nz-outline-variant'
                        }`}
                      />
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Streak Card with Glowing Day Medallions */}
          <section className="relative overflow-hidden rounded-[var(--nz-radius-md)] bg-gradient-to-br from-gold/[0.05] via-nz-surface-low to-nz-surface-low border border-gold/25 p-5 flex flex-col gap-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-gold/15 border border-gold/40 flex items-center justify-center">
                  <Icon name="flame" size={14} className="text-gold nz-flame-idle" />
                </span>
                <h2 className="font-display text-[17px] text-nz-on-surface">
                  {isAr ? `سلسلة ${currentStreakCount} أيام` : `${currentStreakCount}-Day Streak`}
                </h2>
              </div>
              <span className="font-mono text-[12px] text-nz-primary tabular-nums">
                {isAr ? `الأسبوعي: ${weekCompletedTasks}/${weeklyGoal}` : `Weekly: ${weekCompletedTasks}/${weeklyGoal}`}
              </span>
            </div>

            <div className="grid grid-cols-7 gap-2 text-center">
              {streakDays.map((d) => (
                <div key={d.iso} className="flex flex-col items-center gap-1.5">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">{d.label}</span>
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center border transition-all ${
                      d.done
                        ? 'bg-nz-primary border-nz-primary text-nz-on-primary shadow-[0_0_12px_rgba(4,225,153,0.28)]'
                        : d.isToday
                          ? 'bg-nz-primary/15 border-nz-primary text-nz-primary nz-today-medallion'
                          : 'bg-nz-surface border-nz-outline-variant/70 text-transparent'
                    }`}
                  >
                    {d.done ? (
                      <Icon name="check" size={12} strokeWidth={2.8} />
                    ) : d.isToday ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-nz-primary" />
                    ) : null}
                  </div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-1.5">
              <div className="w-full h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-nz-primary to-gold transition-all nz-bar-sheen"
                  style={{ width: `${weeklyPct}%` }}
                />
              </div>
              <span className="font-body text-[12px] text-nz-on-surface-variant">
                {isAr ? `تم تحقيق ${weeklyPct}% من الهدف الأسبوعي` : `${weeklyPct}% of weekly goal reached`}
              </span>
            </div>
          </section>

          {/* Level · Steadfast Card with Rosette Watermark */}
          <section
            onClick={() => setActiveView('analytics')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && setActiveView('analytics')}
            className="relative overflow-hidden rounded-[var(--nz-radius-md)] bg-gradient-to-br from-gold/[0.07] via-nz-surface-low to-nz-surface-low border border-gold/35 hover:border-gold/60 p-5 flex flex-col gap-3 cursor-pointer transition-colors"
          >
            <RosetteWatermark className="absolute -bottom-10 -end-8 w-36 h-36 text-gold opacity-[0.07] nz-rosette-idle-slow" />

            <div className="relative flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon name="award" size={16} className="text-gold" />
                <h2 className="font-display text-[17px] text-nz-on-surface">
                  {isAr
                    ? `المستوى ${levelInfo.level} · ${levelInfo.titleAr}`
                    : `Level ${levelInfo.level} · ${levelInfo.title}`}
                </h2>
              </div>
              <span className="font-mono text-[12px] text-gold tabular-nums">
                {levelInfo.currentXP.toLocaleString()} / {levelInfo.nextLevelXP.toLocaleString()} XP
              </span>
            </div>

            <div className="relative w-full h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-gold/80 to-gold transition-all nz-bar-sheen nz-bar-sheen-delayed"
                style={{ width: `${levelInfo.pct}%` }}
              />
            </div>

            <div
              className="relative grid grid-cols-2 sm:grid-cols-4 gap-2"
              role="group"
              aria-label={isAr ? 'مكافآت المستوى' : 'Level rewards'}
            >
              {LEVEL_REWARDS.map((reward) => {
                const unlocked = levelInfo.level >= reward.level;
                return (
                  <div
                    key={reward.level}
                    title={isAr ? `تُفتح عند المستوى ${reward.level}` : `Unlocks at level ${reward.level}`}
                    className={`flex items-center gap-1.5 min-w-0 rounded-[var(--nz-radius-sm)] border px-2 py-1.5 ${
                      unlocked
                        ? 'border-gold/40 bg-gold/10 text-gold'
                        : 'border-nz-outline-variant/70 bg-nz-surface/50 text-nz-on-surface-variant opacity-60'
                    }`}
                  >
                    <Icon name={reward.icon} size={14} className="shrink-0" />
                    <span className="font-label text-[10px] leading-tight truncate">
                      {isAr ? reward.labelAr : reward.label}
                    </span>
                  </div>
                );
              })}
            </div>

            <p className="relative font-body text-[12.5px] text-nz-on-surface-variant flex items-center gap-1.5">
              <Icon name="trending_up" size={14} className="text-nz-primary shrink-0" />
              <span>
                {isAr
                  ? `${xpToNext} نقطة للمستوى ${levelInfo.level + 1} — أكمل جلسة تركيز أو مهمتين اليوم.`
                  : `${xpToNext} XP to Level ${levelInfo.level + 1} — finish 1 focus session or 2 tasks today.`}
              </span>
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
