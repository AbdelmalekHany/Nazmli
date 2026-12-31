import type { PrayerKey, PrayerSchedule, PreferencesState, TaskItem } from '../types/nazmli';

const FIRED_EVENTS_STORAGE_KEY = 'nazmli_fired_events_v1';
const RETENTION_MS = 36 * 60 * 60 * 1000;

/** Max time after a scheduled timestamp that a missed event can still fire (e.g. after sleep/wake). */
export const CATCHUP_WINDOW_MS = 5 * 60 * 1000;

export interface ScheduledReminderEvent {
  eventId: string;
  kind: 'prayer-pre' | 'prayer-at' | 'post-prayer-azkar' | 'task-start' | 'evening-review';
  targetMs: number;
  scheduledHHMM: string;
  priority: number;
  prayerKey?: PrayerKey;
  prayerTime?: string;
  leadMin?: number;
  task?: TaskItem;
}

export function formatHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function parseHHMMToTodayMs(hhmm: string, baseDate: Date = new Date()): number | null {
  const parts = hhmm.split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), h, m, 0, 0);
  return d.getTime();
}

export function loadFiredEvents(nowMs: number = Date.now()): Map<string, number> {
  const map = new Map<string, number>();
  try {
    const raw = localStorage.getItem(FIRED_EVENTS_STORAGE_KEY);
    if (!raw) return map;
    const parsed = JSON.parse(raw) as Record<string, number>;
    if (!parsed || typeof parsed !== 'object') return map;
    for (const [k, ts] of Object.entries(parsed)) {
      if (typeof ts === 'number' && nowMs - ts < RETENTION_MS) {
        map.set(k, ts);
      }
    }
  } catch {
    // ignore storage errors
  }
  return map;
}

export function persistFiredEvents(map: Map<string, number>, nowMs: number = Date.now()): void {
  try {
    const obj: Record<string, number> = {};
    for (const [k, ts] of map.entries()) {
      if (nowMs - ts < RETENTION_MS) {
        obj[k] = ts;
      }
    }
    localStorage.setItem(FIRED_EVENTS_STORAGE_KEY, JSON.stringify(obj));
  } catch {
    // ignore storage errors
  }
}

export function collectTodayScheduledEvents(params: {
  todayISO: string;
  now: Date;
  preferences: PreferencesState;
  prayers: PrayerSchedule;
  tasks: TaskItem[];
}): ScheduledReminderEvent[] {
  const { todayISO, now, preferences, prayers, tasks } = params;
  const events: ScheduledReminderEvent[] = [];

  if (preferences.islamicMode) {
    const leadMin =
      preferences.prePrayerReminder === 'off' ? null : Number(preferences.prePrayerReminder);
    const prayerList: Array<[PrayerKey, string]> = [
      ['fajr', prayers.fajr],
      ['dhuhr', prayers.dhuhr],
      ['asr', prayers.asr],
      ['maghrib', prayers.maghrib],
      ['isha', prayers.isha],
    ];

    for (const [key, timeStr] of prayerList) {
      const slotMs = parseHHMMToTodayMs(timeStr, now);
      if (slotMs === null) continue;

      if (leadMin !== null && leadMin > 0) {
        const targetMs = slotMs - leadMin * 60_000;
        events.push({
          eventId: `${todayISO}:prayer:${key}:pre:${leadMin}`,
          kind: 'prayer-pre',
          targetMs,
          scheduledHHMM: formatHHMM(new Date(targetMs)),
          priority: 5,
          prayerKey: key,
          prayerTime: timeStr,
          leadMin,
        });
      }

      events.push({
        eventId: `${todayISO}:prayer:${key}:at`,
        kind: 'prayer-at',
        targetMs: slotMs,
        scheduledHHMM: timeStr,
        priority: 5,
        prayerKey: key,
        prayerTime: timeStr,
      });

      if (preferences.azkarAfterPrayers) {
        const targetMs = slotMs + 10 * 60_000;
        events.push({
          eventId: `${todayISO}:azkar-after:${key}`,
          kind: 'post-prayer-azkar',
          targetMs,
          scheduledHHMM: formatHHMM(new Date(targetMs)),
          priority: 2,
          prayerKey: key,
          prayerTime: timeStr,
        });
      }
    }
  }

  if (preferences.remindTaskStart) {
    const leadMin = Number(preferences.taskLeadTime) || 0;
    for (const task of tasks) {
      if (task.completed || task.failed || task.dueDate !== todayISO || !task.startTime) continue;
      const startMs = parseHHMMToTodayMs(task.startTime, now);
      if (startMs === null) continue;
      const targetMs = startMs - leadMin * 60_000;
      events.push({
        eventId: `${todayISO}:task:${task.id}:${task.startTime}:${leadMin}`,
        kind: 'task-start',
        targetMs,
        scheduledHHMM: task.startTime,
        priority: 4,
        leadMin,
        task,
      });
    }
  }

  if (preferences.eveningReviewEnabled) {
    const revMs = parseHHMMToTodayMs(preferences.eveningReviewTime, now);
    if (revMs !== null) {
      events.push({
        eventId: `${todayISO}:evening-review:${preferences.eveningReviewTime}`,
        kind: 'evening-review',
        targetMs: revMs,
        scheduledHHMM: preferences.eveningReviewTime,
        priority: 3,
      });
    }
  }

  events.sort((a, b) => a.targetMs - b.targetMs || b.priority - a.priority);
  return events;
}

export function getNextTimerDelayMs(
  targetTimestamps: number[],
  nowMs: number,
  maxDelayMs: number = 30_000
): number {
  let soonest = maxDelayMs;
  for (const ts of targetTimestamps) {
    const diff = ts - nowMs;
    if (diff > 0 && diff < soonest) {
      soonest = diff;
    }
  }
  return Math.max(250, soonest + 25);
}

export function getPriorityForPopupKind(kind: string): number {
  switch (kind) {
    case 'prayer':
      return 5;
    case 'focus-complete':
    case 'break-over':
    case 'task':
    case 'missed-task':
      return 4;
    case 'companion':
    case 'habit-nudge':
    case 'evening-review':
    case 'level-up':
      return 3;
    case 'ayah':
    case 'azkar':
    case 'duaa':
      return 2;
    default:
      return 1;
  }
}

export function getDurationForPopupKind(kind: string, hasUndo = false): number {
  if (hasUndo) return 5200;
  switch (kind) {
    case 'prayer':
    case 'focus-complete':
    case 'break-over':
    case 'task':
      return 8000;
    case 'missed-task':
    case 'habit-nudge':
    case 'companion':
      return 9500;
    case 'evening-review':
      return 7000;
    case 'ayah':
    case 'azkar':
    case 'duaa':
      return 7500;
    case 'level-up':
      return 5400;
    default:
      return 3600;
  }
}
