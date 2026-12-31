import { offsetDateISO } from '../data/defaults';
import type { HabitItem, WeekStart } from '../types/nazmli';

export function getWeekdayOrder(weekStartsOn: WeekStart = 'saturday'): number[] {
  if (weekStartsOn === 'monday') return [1, 2, 3, 4, 5, 6, 0];
  if (weekStartsOn === 'sunday') return [0, 1, 2, 3, 4, 5, 6];
  return [6, 0, 1, 2, 3, 4, 5];
}

const WEEKDAY_SHORT_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const WEEKDAY_SHORT_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'] as const;
const WEEKDAY_FULL_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const WEEKDAY_FULL_AR = ['الأحد', 'الإثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'] as const;

export function getWeekdayShortLabel(day: number, isAr: boolean): string {
  const safe = ((day % 7) + 7) % 7;
  return isAr ? WEEKDAY_SHORT_AR[safe] : WEEKDAY_SHORT_EN[safe];
}

export function getWeekdayFullLabel(day: number, isAr: boolean): string {
  const safe = ((day % 7) + 7) % 7;
  return isAr ? WEEKDAY_FULL_AR[safe] : WEEKDAY_FULL_EN[safe];
}

export function normalizeScheduledDays(days?: number[] | null): number[] | undefined {
  if (!Array.isArray(days) || days.length === 0) return undefined;
  const unique = Array.from(
    new Set(days.filter((d) => typeof d === 'number' && Number.isInteger(d) && d >= 0 && d <= 6))
  ).sort((a, b) => a - b);
  return unique.length > 0 ? unique : undefined;
}

export function getISODayOfWeek(iso: string): number {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1).getDay();
}

export function isHabitScheduledOnDate(
  habit: Pick<HabitItem, 'scheduledDays'>,
  iso: string
): boolean {
  const days = normalizeScheduledDays(habit.scheduledDays);
  if (!days) return true;
  return days.includes(getISODayOfWeek(iso));
}

export function getHabitWeeklyTarget(
  habit: Pick<HabitItem, 'targetPerWeek' | 'scheduledDays'>
): number {
  const days = normalizeScheduledDays(habit.scheduledDays);
  if (days) return days.length;
  return Math.max(1, Math.min(7, habit.targetPerWeek || 1));
}

export function formatHabitSchedule(
  habit: Pick<HabitItem, 'targetPerWeek' | 'scheduledDays'>,
  isAr: boolean,
  weekStartsOn: WeekStart = 'saturday'
): string {
  const days = normalizeScheduledDays(habit.scheduledDays);
  if (days) {
    if (days.length === 7) return isAr ? 'يومياً' : 'Every day';
    const order = getWeekdayOrder(weekStartsOn);
    const ordered = order.filter((d) => days.includes(d));
    const sep = isAr ? '، ' : ', ';
    return ordered.map((d) => getWeekdayShortLabel(d, isAr)).join(sep);
  }
  const target = getHabitWeeklyTarget(habit);
  if (target === 7) return isAr ? 'يومياً' : 'Every day';
  return isAr ? `الهدف ${target}/أسبوع` : `Target ${target}/wk`;
}

export function computeHabitStreak(
  habit: Pick<HabitItem, 'completedDates' | 'scheduledDays'>
): number {
  if (habit.completedDates.length === 0) return 0;
  const set = new Set(habit.completedDates);
  const scheduled = normalizeScheduledDays(habit.scheduledDays);
  let streak = 0;

  for (let i = 0; i < 365; i++) {
    const iso = offsetDateISO(-i);
    const done = set.has(iso);
    const isDue = !scheduled || scheduled.includes(getISODayOfWeek(iso));

    if (done) {
      streak += 1;
    } else if (!isDue) {
      // Rest day for a specific-days habit does not break the streak
      continue;
    } else if (i === 0) {
      // Today isn't over yet
      continue;
    } else {
      break;
    }
  }
  return streak;
}
