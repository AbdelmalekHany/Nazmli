import type { DesktopIslandCollapsedContent, PrayerKey, PrayerSchedule } from '../types/nazmli';

export const ISLAND_PILL_MODES: readonly DesktopIslandCollapsedContent[] = [
  'next-prayer',
  'up-next',
  'clock',
  'focus',
  'task',
  'habits',
  'focus-goal',
  'note',
  'tasbih',
] as const;

export function isDesktopIslandCollapsedContent(
  value: unknown
): value is DesktopIslandCollapsedContent {
  return typeof value === 'string' && (ISLAND_PILL_MODES as readonly string[]).includes(value);
}

/**
 * Normalizes any persisted or incoming pill mode (migrating legacy
 * `'day-progress'` to `'up-next'`) and respecting `islamicMode` / `showTasbih`.
 */
export function normalizeDesktopIslandCollapsedContent(
  value: unknown,
  islamicMode = true,
  showTasbih = true
): DesktopIslandCollapsedContent {
  let mapped: DesktopIslandCollapsedContent;
  if (isDesktopIslandCollapsedContent(value)) {
    mapped = value;
  } else if (value === 'day-progress') {
    mapped = 'up-next';
  } else {
    mapped = islamicMode ? 'next-prayer' : 'up-next';
  }

  if (mapped === 'tasbih' && (!islamicMode || !showTasbih)) {
    return islamicMode ? 'next-prayer' : 'up-next';
  }
  if (mapped === 'next-prayer' && !islamicMode) {
    return 'up-next';
  }
  return mapped;
}

export function resolvePillPercent(done: number, total: number): number {
  const safeTotal = Math.max(0, total);
  if (safeTotal === 0) return 0;
  return Math.max(0, Math.min(100, Math.round((Math.max(0, done) / safeTotal) * 100)));
}

export interface MinimalPillNote {
  id: string;
  text: string;
  pinned?: boolean;
  updatedAt?: string;
}

export function pickPillNote<T extends MinimalPillNote>(notes: readonly T[]): T | null {
  if (notes.length === 0) return null;
  const pinned = notes.filter((n) => n.pinned);
  const pool = pinned.length > 0 ? pinned : notes;
  return pool
    .slice()
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))[0] ?? null;
}

export function formatFocusGoalSummary(
  loggedMin: number,
  targetMin: number,
  isAr: boolean
): { value: string; subtitle: string; pct: number; goalHit: boolean } {
  const safeLogged = Math.max(0, Math.round(loggedMin));
  const safeTarget = Math.max(15, Math.round(targetMin));
  const pct = resolvePillPercent(safeLogged, safeTarget);
  const remaining = Math.max(0, safeTarget - safeLogged);
  const goalHit = safeLogged >= safeTarget;
  return {
    value: isAr ? `${safeLogged}/${safeTarget} د` : `${safeLogged}/${safeTarget}m`,
    subtitle: goalHit
      ? isAr
        ? 'تم تحقيق الهدف'
        : 'Goal reached'
      : isAr
        ? `متبقي ${remaining}د`
        : `${remaining}m left`,
    pct,
    goalHit,
  };
}

export function formatHabitsSummary(
  done: number,
  total: number,
  isAr: boolean,
  nextHabit?: { id: string; name: string; nameAr?: string } | null
): { value: string; subtitle: string; pct: number; allDone: boolean; nextLabel: string | null } {
  const safeDone = Math.max(0, done);
  const safeTotal = Math.max(0, total);
  const pct = resolvePillPercent(safeDone, safeTotal);
  const left = Math.max(0, safeTotal - safeDone);
  const allDone = safeTotal > 0 && safeDone >= safeTotal;
  const nextLabel = nextHabit
    ? isAr
      ? (nextHabit.nameAr || nextHabit.name)
      : nextHabit.name
    : null;
  return {
    value: `${safeDone}/${safeTotal}`,
    subtitle:
      safeTotal === 0
        ? isAr
          ? 'لا عادات اليوم'
          : 'No habits today'
        : allDone
          ? isAr
            ? 'اكتملت العادات'
            : 'All done'
          : isAr
            ? `متبقي ${left}`
            : `${left} left`,
    pct,
    allDone,
    nextLabel,
  };
}

export interface PillScheduleTask {
  id: string;
  title: string;
  dueDate: string;
  startTime?: string;
  completed: boolean;
  failed?: boolean;
}

export interface UpNextResult {
  kind: 'overdue-task' | 'timed-task' | 'prayer' | 'flexible-task' | 'clear';
  kicker: string;
  title: string;
  badge: string;
  taskId?: string;
  isUrgent: boolean;
  isGold: boolean;
}

function parseMinutesOfDay(hhmm: string | undefined): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm)) return null;
  const [h, m] = hhmm.split(':').map(Number);
  if (h < 0 || h > 23 || m < 0 || m > 59) return null;
  return h * 60 + m;
}

function formatMinuteDelta(diffMin: number, isAr: boolean): string {
  const abs = Math.max(1, Math.round(Math.abs(diffMin)));
  if (abs < 60) {
    return diffMin < 0
      ? isAr ? `متأخر ${abs}د` : `${abs}m late`
      : isAr ? `خلال ${abs}د` : `in ${abs}m`;
  }
  const h = Math.floor(abs / 60);
  const m = abs % 60;
  if (diffMin < 0) {
    return isAr ? `متأخر ${h}س` : `${h}h late`;
  }
  return m > 0
    ? isAr ? `خلال ${h}س ${m}د` : `in ${h}h ${m}m`
    : isAr ? `خلال ${h}س` : `in ${h}h`;
}

export function resolveUpNextItem(params: {
  tasks: readonly PillScheduleTask[];
  prayers: PrayerSchedule | null;
  islamicMode: boolean;
  nowMs: number;
  todayISO: string;
  isAr: boolean;
}): UpNextResult {
  const { tasks, prayers, islamicMode, nowMs, todayISO, isAr } = params;
  const now = new Date(nowMs);
  const nowMin = now.getHours() * 60 + now.getMinutes();

  const openToday = tasks.filter((t) => !t.completed && !t.failed && t.dueDate <= todayISO);
  const timedToday = openToday
    .filter((t) => t.dueDate === todayISO && Boolean(t.startTime))
    .map((t) => ({ task: t, min: parseMinutesOfDay(t.startTime)! }))
    .filter((entry) => Number.isFinite(entry.min))
    .sort((a, b) => a.min - b.min);

  const overdueTimed = timedToday.find((entry) => entry.min < nowMin - 5);
  const overdueDateTask = !overdueTimed
    ? openToday.find((t) => t.dueDate < todayISO)
    : undefined;

  if (overdueTimed) {
    return {
      kind: 'overdue-task',
      kicker: overdueTimed.task.startTime ?? (isAr ? 'مجدولة' : 'Scheduled'),
      title: overdueTimed.task.title,
      badge: formatMinuteDelta(overdueTimed.min - nowMin, isAr),
      taskId: overdueTimed.task.id,
      isUrgent: true,
      isGold: false,
    };
  }

  if (overdueDateTask) {
    return {
      kind: 'overdue-task',
      kicker: isAr ? 'متأخرة' : 'Overdue',
      title: overdueDateTask.title,
      badge: isAr ? 'الآن' : 'Due',
      taskId: overdueDateTask.id,
      isUrgent: true,
      isGold: false,
    };
  }

  const nextTimed = timedToday.find((entry) => entry.min >= nowMin - 5);
  const nextPrayer = islamicMode ? prayers?.nextPrayer : undefined;
  const prayerTimeStr = nextPrayer ? prayers?.[nextPrayer.key as PrayerKey] : undefined;
  const prayerMinRaw = typeof prayerTimeStr === 'string' ? parseMinutesOfDay(prayerTimeStr) : null;
  const prayerDiff =
    prayerMinRaw !== null
      ? prayerMinRaw >= nowMin
        ? prayerMinRaw - nowMin
        : prayerMinRaw + 1440 - nowMin
      : null;

  const taskDiff = nextTimed ? nextTimed.min - nowMin : null;

  if (nextTimed && taskDiff !== null && (prayerDiff === null || taskDiff <= prayerDiff)) {
    return {
      kind: 'timed-task',
      kicker: nextTimed.task.startTime ?? (isAr ? 'القادم' : 'Up next'),
      title: nextTimed.task.title,
      badge: taskDiff <= 1 ? (isAr ? 'الآن' : 'Now') : formatMinuteDelta(taskDiff, isAr),
      taskId: nextTimed.task.id,
      isUrgent: false,
      isGold: false,
    };
  }

  if (nextPrayer && prayerDiff !== null && prayerMinRaw !== null) {
    return {
      kind: 'prayer',
      kicker: isAr ? 'الصلاة القادمة' : 'Next prayer',
      title: isAr ? nextPrayer.labelAr : nextPrayer.label,
      badge: formatMinuteDelta(prayerDiff, isAr),
      isUrgent: false,
      isGold: true,
    };
  }

  const flexTask = openToday[0];
  if (flexTask) {
    return {
      kind: 'flexible-task',
      kicker: isAr ? 'القادم' : 'Up next',
      title: flexTask.title,
      badge: isAr ? `${openToday.length} متاحة` : `${openToday.length} open`,
      taskId: flexTask.id,
      isUrgent: false,
      isGold: false,
    };
  }

  return {
    kind: 'clear',
    kicker: isAr ? 'الجدول' : 'Schedule',
    title: isAr ? 'يومك منظم' : 'Clear ahead',
    badge: isAr ? 'جاهز' : 'Open',
    isUrgent: false,
    isGold: false,
  };
}
