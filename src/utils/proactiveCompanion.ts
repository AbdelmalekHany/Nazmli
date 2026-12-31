import { offsetDateISO } from '../data/defaults';
import type {
  FocusSession,
  HabitItem,
  NotificationAction,
  NotificationItem,
  PopupNotificationKind,
  PrayerKey,
  PrayerSchedule,
  PreferencesState,
  ProactivePacing,
  TaskItem,
  WorkingHoursConfig,
} from '../types/nazmli';
import { isWithinQuietHours } from './desktopBridge';
import { computeHabitStreak, isHabitScheduledOnDate } from './habits';

const TRACKER_STORAGE_KEY = 'nazmli_proactive_tracker_v1';

export interface FreeTimeWindow {
  start: number;
  end: number;
  durationMin: number;
  startHHMM: string;
  endHHMM: string;
}

export interface MissedTaskInsight {
  task: TaskItem;
  scheduledMin: number;
  lateByMin: number;
  suggestedSlot?: string;
}

export interface DueHabitInsight {
  habit: HabitItem;
  streak: number;
  isAtRisk: boolean;
}

export interface DayCompanionAnalysis {
  todayISO: string;
  nowMinutes: number;
  missedTimedTasks: MissedTaskInsight[];
  overdueTasks: TaskItem[];
  unscheduledTodayTasks: TaskItem[];
  upcomingTimedTasks: TaskItem[];
  pendingDueHabits: DueHabitInsight[];
  focusSessionsToday: number;
  focusMinutesToday: number;
  freeWindows: FreeTimeWindow[];
  nextFreeMinutesBeforePrayer: number | null;
  nextOpenSlotHHMM: string | null;
  needsAttentionCount: number;
}

export interface PlannedTaskPlacement {
  task: TaskItem;
  fromDate: string;
  fromStartTime?: string;
  toDate: string;
  toStartTime: string;
  reason: 'missed' | 'overdue' | 'unscheduled';
}

export interface DayOrganizationPlan {
  placements: PlannedTaskPlacement[];
  overflowToTomorrow: TaskItem[];
  tomorrowISO: string;
  totalItemsConsidered: number;
}

export interface ProactiveTrackerState {
  dateISO: string;
  nudgesToday: number;
  lastNudgeAtMs: number | null;
  lastActiveAtMs: number;
  consecutiveDismissals: number;
  mutedDateISO: string | null;
  nudgedTopics: Record<string, number>;
  snoozedTopics: Record<string, number>;
}

export interface ProactiveNudgeCandidate {
  topicKey: string;
  eventId: string;
  popupKind: PopupNotificationKind;
  bellKind: NotificationItem['kind'];
  title: string;
  body: string;
  subtitle?: string;
  priority: number;
  durationMs: number;
  actions: NotificationAction[];
}

export function parseHHMMMinutes(hhmm: string | undefined): number | null {
  if (!hhmm) return null;
  const parts = hhmm.trim().split(':');
  if (parts.length !== 2) return null;
  const h = Number(parts[0]);
  const m = Number(parts[1]);
  if (Number.isNaN(h) || Number.isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) {
    return null;
  }
  return h * 60 + m;
}

export function formatMinutesAsHHMM(totalMin: number): string {
  const clamped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function ceilTo5Min(min: number): number {
  return Math.ceil(min / 5) * 5;
}

function priorityScore(p: TaskItem['priority']): number {
  return p === 'high' ? 3 : p === 'medium' ? 2 : 1;
}

function computeBusyIntervals(params: {
  todayISO: string;
  nowMinutes: number;
  islamicMode: boolean;
  prayers: PrayerSchedule;
  tasks: TaskItem[];
  excludeTaskIds?: Set<string>;
}): Array<{ start: number; end: number }> {
  const { todayISO, islamicMode, prayers, tasks, excludeTaskIds } = params;
  const busy: Array<{ start: number; end: number }> = [];

  if (islamicMode) {
    const prayerTimes = [prayers.fajr, prayers.dhuhr, prayers.asr, prayers.maghrib, prayers.isha];
    for (const pTime of prayerTimes) {
      const pMin = parseHHMMMinutes(pTime);
      if (pMin !== null) {
        busy.push({ start: pMin, end: pMin + 20 });
      }
    }
  }

  for (const task of tasks) {
    if (task.completed || task.failed || task.dueDate !== todayISO || !task.startTime) continue;
    if (excludeTaskIds?.has(task.id)) continue;
    const start = parseHHMMMinutes(task.startTime);
    if (start === null) continue;
    const dur = Math.max(5, Number(task.durationMin) || 30);
    busy.push({ start, end: start + dur });
  }

  return mergeIntervals(busy);
}

function mergeIntervals(intervals: Array<{ start: number; end: number }>): Array<{ start: number; end: number }> {
  if (intervals.length === 0) return [];
  const sorted = [...intervals].sort((a, b) => a.start - b.start);
  const merged: Array<{ start: number; end: number }> = [{ ...sorted[0] }];
  for (let i = 1; i < sorted.length; i++) {
    const prev = merged[merged.length - 1];
    const curr = sorted[i];
    if (curr.start <= prev.end) {
      prev.end = Math.max(prev.end, curr.end);
    } else {
      merged.push({ ...curr });
    }
  }
  return merged;
}

function findEarliestOpenSlot(
  durationMin: number,
  earliestStart: number,
  busy: Array<{ start: number; end: number }>,
  latestEnd: number
): number | null {
  let cursor = ceilTo5Min(earliestStart);
  const safeDur = Math.max(5, durationMin);
  for (const block of busy) {
    if (block.end <= cursor) continue;
    if (cursor + safeDur <= block.start) return cursor;
    cursor = Math.max(cursor, ceilTo5Min(block.end));
  }
  return cursor + safeDur <= latestEnd ? cursor : null;
}

function computeFreeWindows(
  windowStart: number,
  windowEnd: number,
  busy: Array<{ start: number; end: number }>
): FreeTimeWindow[] {
  const start = ceilTo5Min(windowStart);
  if (windowEnd <= start) return [];
  const windows: FreeTimeWindow[] = [];
  let cursor = start;

  for (const block of busy) {
    if (block.end <= cursor) continue;
    if (block.start >= windowEnd) break;
    if (block.start > cursor) {
      const gapEnd = Math.min(windowEnd, block.start);
      if (gapEnd - cursor >= 15) {
        windows.push({
          start: cursor,
          end: gapEnd,
          durationMin: gapEnd - cursor,
          startHHMM: formatMinutesAsHHMM(cursor),
          endHHMM: formatMinutesAsHHMM(gapEnd),
        });
      }
    }
    cursor = Math.max(cursor, ceilTo5Min(block.end));
  }

  if (windowEnd - cursor >= 15) {
    windows.push({
      start: cursor,
      end: windowEnd,
      durationMin: windowEnd - cursor,
      startHHMM: formatMinutesAsHHMM(cursor),
      endHHMM: formatMinutesAsHHMM(windowEnd),
    });
  }

  return windows;
}

export function analyzeDayCompanionState(params: {
  todayISO: string;
  nowMinutes: number;
  workingHours: WorkingHoursConfig;
  prayers: PrayerSchedule;
  islamicMode: boolean;
  missedTaskGraceMin?: number;
  tasks: TaskItem[];
  habits: HabitItem[];
  sessions: FocusSession[];
  prayedByDate?: Record<string, PrayerKey[]>;
}): DayCompanionAnalysis {
  const {
    todayISO,
    nowMinutes,
    workingHours,
    prayers,
    islamicMode,
    missedTaskGraceMin = 20,
    tasks,
    habits,
    sessions,
  } = params;

  const workStart = parseHHMMMinutes(workingHours.start) ?? 9 * 60;
  const workEnd = parseHHMMMinutes(workingHours.end) ?? 18 * 60;
  const planningEnd = Math.max(workEnd, 22 * 60);
  const earliestNow = Math.max(workStart, nowMinutes + 5);

  const overdueTasks = tasks
    .filter((t) => !t.completed && !t.failed && t.dueDate < todayISO)
    .sort((a, b) => priorityScore(b.priority) - priorityScore(a.priority) || a.dueDate.localeCompare(b.dueDate));

  const todayPending = tasks.filter((t) => !t.completed && !t.failed && t.dueDate === todayISO);

  const rawMissed: Array<{ task: TaskItem; scheduledMin: number; lateByMin: number }> = [];
  const upcomingTimedTasks: TaskItem[] = [];
  const unscheduledTodayTasks: TaskItem[] = [];

  for (const t of todayPending) {
    if (!t.startTime) {
      unscheduledTodayTasks.push(t);
      continue;
    }
    const startMin = parseHHMMMinutes(t.startTime);
    if (startMin === null) {
      unscheduledTodayTasks.push(t);
      continue;
    }
    if (nowMinutes >= startMin + missedTaskGraceMin) {
      rawMissed.push({
        task: t,
        scheduledMin: startMin,
        lateByMin: nowMinutes - startMin,
      });
    } else {
      upcomingTimedTasks.push(t);
    }
  }

  rawMissed.sort((a, b) => a.scheduledMin - b.scheduledMin);
  upcomingTimedTasks.sort((a, b) => (a.startTime ?? '').localeCompare(b.startTime ?? ''));
  unscheduledTodayTasks.sort(
    (a, b) => priorityScore(b.priority) - priorityScore(a.priority) || a.title.localeCompare(b.title)
  );

  // Exclude missed timed tasks from busy blocks so we can propose fresh future slots for them
  const missedIds = new Set(rawMissed.map((m) => m.task.id));
  const busyWithoutMissed = computeBusyIntervals({
    todayISO,
    nowMinutes,
    islamicMode,
    prayers,
    tasks,
    excludeTaskIds: missedIds,
  });

  const missedTimedTasks: MissedTaskInsight[] = rawMissed.map((m) => {
    const slot = findEarliestOpenSlot(
      Math.max(5, Number(m.task.durationMin) || 30),
      Math.max(nowMinutes + 5, earliestNow),
      busyWithoutMissed,
      planningEnd
    );
    return {
      ...m,
      suggestedSlot: slot !== null ? formatMinutesAsHHMM(slot) : undefined,
    };
  });

  const visibleHabits = habits.filter((h) => islamicMode || !h.spiritual);
  const pendingDueHabits: DueHabitInsight[] = visibleHabits
    .filter((h) => isHabitScheduledOnDate(h, todayISO) && !h.completedDates.includes(todayISO))
    .map((habit) => {
      const streak = computeHabitStreak(habit);
      return {
        habit,
        streak,
        isAtRisk: streak > 0,
      };
    })
    .sort((a, b) => Number(b.isAtRisk) - Number(a.isAtRisk) || b.streak - a.streak);

  const todayFocusSessions = sessions.filter((s) => s.date === todayISO && s.mode === 'focus');
  const focusSessionsToday = todayFocusSessions.length;
  const focusMinutesToday = todayFocusSessions.reduce((acc, s) => acc + s.durationMin, 0);

  const freeWindows = computeFreeWindows(Math.max(nowMinutes + 5, earliestNow), planningEnd, busyWithoutMissed);
  const nextOpenSlotHHMM = freeWindows[0]?.startHHMM ?? null;

  let nextFreeMinutesBeforePrayer: number | null = null;
  if (islamicMode) {
    const nextPrayerMin = parseHHMMMinutes(prayers.nextPrayer.time);
    if (nextPrayerMin !== null && nextPrayerMin > nowMinutes) {
      const windowsBeforePrayer = computeFreeWindows(nowMinutes, nextPrayerMin, busyWithoutMissed);
      nextFreeMinutesBeforePrayer = windowsBeforePrayer.reduce((sum, w) => sum + w.durationMin, 0);
    }
  }

  const needsAttentionCount =
    missedTimedTasks.length + overdueTasks.length + unscheduledTodayTasks.length;

  return {
    todayISO,
    nowMinutes,
    missedTimedTasks,
    overdueTasks,
    unscheduledTodayTasks,
    upcomingTimedTasks,
    pendingDueHabits,
    focusSessionsToday,
    focusMinutesToday,
    freeWindows,
    nextFreeMinutesBeforePrayer,
    nextOpenSlotHHMM,
    needsAttentionCount,
  };
}

export function buildDayOrganizationPlan(params: {
  analysis: DayCompanionAnalysis;
  workingHours: WorkingHoursConfig;
  prayers: PrayerSchedule;
  islamicMode: boolean;
  tasks: TaskItem[];
  tomorrowISO?: string;
}): DayOrganizationPlan {
  const { analysis, workingHours, prayers, islamicMode, tasks } = params;
  const tomorrowISO = params.tomorrowISO ?? offsetDateISO(1);
  const workStart = parseHHMMMinutes(workingHours.start) ?? 9 * 60;
  const workEnd = parseHHMMMinutes(workingHours.end) ?? 18 * 60;
  const latestEnd = Math.max(workEnd, 22 * 60);
  const earliestStart = Math.max(workStart, analysis.nowMinutes + 5);

  const itemsToPlace: Array<{ task: TaskItem; reason: PlannedTaskPlacement['reason'] }> = [
    ...analysis.missedTimedTasks.map((m) => ({ task: m.task, reason: 'missed' as const })),
    ...analysis.overdueTasks.map((t) => ({ task: t, reason: 'overdue' as const })),
    ...analysis.unscheduledTodayTasks.map((t) => ({ task: t, reason: 'unscheduled' as const })),
  ];

  const replanIds = new Set(itemsToPlace.map((i) => i.task.id));
  const busy = computeBusyIntervals({
    todayISO: analysis.todayISO,
    nowMinutes: analysis.nowMinutes,
    islamicMode,
    prayers,
    tasks,
    excludeTaskIds: replanIds,
  });

  const placements: PlannedTaskPlacement[] = [];
  const overflowToTomorrow: TaskItem[] = [];

  for (const item of itemsToPlace) {
    const dur = Math.max(5, Number(item.task.durationMin) || 30);
    const slot = findEarliestOpenSlot(dur, earliestStart, busy, latestEnd);
    if (slot === null) {
      overflowToTomorrow.push(item.task);
      continue;
    }
    placements.push({
      task: item.task,
      fromDate: item.task.dueDate,
      fromStartTime: item.task.startTime,
      toDate: analysis.todayISO,
      toStartTime: formatMinutesAsHHMM(slot),
      reason: item.reason,
    });
    busy.push({ start: slot, end: slot + dur + 5 });
    busy.sort((a, b) => a.start - b.start);
  }

  return {
    placements,
    overflowToTomorrow,
    tomorrowISO,
    totalItemsConsidered: itemsToPlace.length,
  };
}

export function createFreshTracker(todayISO: string, nowMs: number = Date.now()): ProactiveTrackerState {
  return {
    dateISO: todayISO,
    nudgesToday: 0,
    lastNudgeAtMs: null,
    lastActiveAtMs: nowMs,
    consecutiveDismissals: 0,
    mutedDateISO: null,
    nudgedTopics: {},
    snoozedTopics: {},
  };
}

export function normalizeTrackerForDate(
  tracker: ProactiveTrackerState,
  todayISO: string,
  nowMs: number = Date.now()
): ProactiveTrackerState {
  const activeSnoozes: Record<string, number> = {};
  for (const [k, untilMs] of Object.entries(tracker.snoozedTopics ?? {})) {
    if (typeof untilMs === 'number' && untilMs > nowMs) {
      activeSnoozes[k] = untilMs;
    }
  }
  if (tracker.dateISO === todayISO) {
    return {
      ...tracker,
      snoozedTopics: activeSnoozes,
    };
  }
  return {
    dateISO: todayISO,
    nudgesToday: 0,
    lastNudgeAtMs: null,
    lastActiveAtMs: nowMs,
    consecutiveDismissals: 0,
    mutedDateISO: tracker.mutedDateISO === todayISO ? todayISO : null,
    nudgedTopics: {},
    snoozedTopics: activeSnoozes,
  };
}

export function loadProactiveTracker(todayISO: string, nowMs: number = Date.now()): ProactiveTrackerState {
  try {
    if (typeof localStorage === 'undefined') return createFreshTracker(todayISO, nowMs);
    const raw = localStorage.getItem(TRACKER_STORAGE_KEY);
    if (!raw) return createFreshTracker(todayISO, nowMs);
    const parsed = JSON.parse(raw) as Partial<ProactiveTrackerState>;
    if (!parsed || typeof parsed !== 'object') return createFreshTracker(todayISO, nowMs);
    return normalizeTrackerForDate(
      {
        ...createFreshTracker(todayISO, nowMs),
        ...parsed,
        nudgedTopics: parsed.nudgedTopics && typeof parsed.nudgedTopics === 'object' ? parsed.nudgedTopics : {},
        snoozedTopics: parsed.snoozedTopics && typeof parsed.snoozedTopics === 'object' ? parsed.snoozedTopics : {},
      },
      todayISO,
      nowMs
    );
  } catch {
    return createFreshTracker(todayISO, nowMs);
  }
}

export function persistProactiveTracker(tracker: ProactiveTrackerState): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TRACKER_STORAGE_KEY, JSON.stringify(tracker));
  } catch {
    // ignore storage errors
  }
}

export function getProactiveBudget(pacing: ProactivePacing, consecutiveDismissals: number): {
  maxDailyNudges: number;
  cooldownMs: number;
} {
  const baseMin = pacing === 'balanced' ? 75 : 120;
  const maxDailyNudges = pacing === 'balanced' ? 5 : 3;
  const backoffFactor = consecutiveDismissals >= 2 ? Math.min(4, Math.pow(2, consecutiveDismissals - 1)) : 1;
  return {
    maxDailyNudges,
    cooldownMs: baseMin * 60_000 * backoffFactor,
  };
}

export function recordNudgeFired(
  tracker: ProactiveTrackerState,
  topicKey: string,
  todayISO: string,
  nowMs: number = Date.now()
): ProactiveTrackerState {
  const normalized = normalizeTrackerForDate(tracker, todayISO, nowMs);
  return {
    ...normalized,
    nudgesToday: normalized.nudgesToday + 1,
    lastNudgeAtMs: nowMs,
    lastActiveAtMs: nowMs,
    nudgedTopics: {
      ...normalized.nudgedTopics,
      [topicKey]: nowMs,
    },
  };
}

export function recordNudgeActed(
  tracker: ProactiveTrackerState,
  todayISO: string,
  nowMs: number = Date.now()
): ProactiveTrackerState {
  const normalized = normalizeTrackerForDate(tracker, todayISO, nowMs);
  return {
    ...normalized,
    consecutiveDismissals: 0,
    lastActiveAtMs: nowMs,
  };
}

export function recordNudgeDismissed(
  tracker: ProactiveTrackerState,
  todayISO: string,
  nowMs: number = Date.now()
): ProactiveTrackerState {
  const normalized = normalizeTrackerForDate(tracker, todayISO, nowMs);
  return {
    ...normalized,
    consecutiveDismissals: normalized.consecutiveDismissals + 1,
  };
}

export function snoozeProactiveTopic(
  tracker: ProactiveTrackerState,
  topicKey: string,
  snoozeMinutes: number,
  todayISO: string,
  nowMs: number = Date.now()
): ProactiveTrackerState {
  const normalized = normalizeTrackerForDate(tracker, todayISO, nowMs);
  return {
    ...normalized,
    snoozedTopics: {
      ...normalized.snoozedTopics,
      [topicKey]: nowMs + Math.max(15, snoozeMinutes) * 60_000,
    },
  };
}

export function muteProactiveToday(
  tracker: ProactiveTrackerState,
  todayISO: string,
  nowMs: number = Date.now()
): ProactiveTrackerState {
  const normalized = normalizeTrackerForDate(tracker, todayISO, nowMs);
  return {
    ...normalized,
    mutedDateISO: todayISO,
  };
}

function isTopicSuppressed(tracker: ProactiveTrackerState, topicKey: string, nowMs: number): boolean {
  const snoozeUntil = tracker.snoozedTopics[topicKey];
  if (typeof snoozeUntil === 'number' && nowMs < snoozeUntil) return true;
  if (typeof tracker.nudgedTopics[topicKey] === 'number') return true;
  return false;
}

export function selectProactiveNudge(params: {
  analysis: DayCompanionAnalysis;
  plan: DayOrganizationPlan;
  preferences: PreferencesState;
  workingHours: WorkingHoursConfig;
  prayers: PrayerSchedule;
  isFocusing: boolean;
  nowMs: number;
  tracker: ProactiveTrackerState;
  forceImmediate?: boolean;
  returnedFromAbsence?: boolean;
}): ProactiveNudgeCandidate | null {
  const {
    analysis,
    plan,
    preferences,
    workingHours,
    prayers,
    isFocusing,
    nowMs,
    forceImmediate = false,
    returnedFromAbsence = false,
  } = params;

  const isAr = preferences.language === 'ar';
  const tracker = normalizeTrackerForDate(params.tracker, analysis.todayISO, nowMs);

  if (!forceImmediate) {
    if (!preferences.notificationsEnabled || !preferences.proactiveCheckInsEnabled) return null;
    if (tracker.mutedDateISO === analysis.todayISO) return null;
    if (preferences.pauseDuringFocus && isFocusing) return null;
    if (isWithinQuietHours(preferences, new Date(nowMs))) return null;

    const budget = getProactiveBudget(preferences.proactivePacing, tracker.consecutiveDismissals);
    if (tracker.nudgesToday >= budget.maxDailyNudges) return null;
    if (tracker.lastNudgeAtMs !== null && nowMs - tracker.lastNudgeAtMs < budget.cooldownMs) {
      return null;
    }
  }

  // 1. Missed timed task follow-up
  for (const missed of analysis.missedTimedTasks) {
    const topicKey = `missed-task:${missed.task.id}`;
    if (!forceImmediate && isTopicSuppressed(tracker, topicKey, nowMs)) continue;

    const slot = missed.suggestedSlot;
    const schedStr = missed.task.startTime ?? '';
    const title = isAr
      ? `هل فاتتك مهمة "${missed.task.title}"؟`
      : `Missed "${missed.task.title}"?`;
    const body = slot
      ? isAr
        ? `كانت مجدولة الساعة ${schedStr} (تأخرت ${missed.lateByMin}د). أنقلها إلى ${slot} أم نبدأ بها الآن؟`
        : `Scheduled for ${schedStr} (${missed.lateByMin}m ago). Move it to ${slot} or start now.`
      : isAr
        ? `كانت مجدولة الساعة ${schedStr} (تأخرت ${missed.lateByMin}د). هل أنجزتها أم نؤجلها للغد؟`
        : `Scheduled for ${schedStr} (${missed.lateByMin}m ago). Mark it done or move it to tomorrow.`;

    const actions: NotificationAction[] = [];
    if (slot) {
      actions.push({
        id: `reschedule-task:${missed.task.id}:${slot}`,
        label: isAr ? `نقل إلى ${slot}` : `Move to ${slot}`,
        variant: 'primary',
      });
    } else {
      actions.push({
        id: `focus-task:${missed.task.id}`,
        label: isAr ? 'بدء التركيز' : 'Start Focus',
        variant: 'primary',
      });
    }
    actions.push({
      id: `complete-task:${missed.task.id}`,
      label: isAr ? 'أنجزتها' : 'Mark Done',
      variant: 'secondary',
    });
    actions.push({
      id: slot ? `snooze-topic:${topicKey}:60` : `tomorrow-task:${missed.task.id}`,
      label: slot ? (isAr ? 'تذكير بعد ساعة' : 'Snooze 1h') : (isAr ? 'للغد' : 'Tomorrow'),
      variant: 'secondary',
    });

    return {
      topicKey,
      eventId: `${analysis.todayISO}:${topicKey}${forceImmediate ? `:${nowMs}` : ''}`,
      popupKind: 'missed-task',
      bellKind: 'task',
      title,
      body,
      priority: 4,
      durationMs: 9500,
      actions,
    };
  }

  // 2. Consolidated Day Organizer Check-in (overdue / unscheduled items waiting for structure)
  const organizeTopicKey = `organize-day:${analysis.todayISO}`;
  const workStart = parseHHMMMinutes(workingHours.start) ?? 9 * 60;
  const workEnd = parseHHMMMinutes(workingHours.end) ?? 18 * 60;
  const needsOrganizing =
    plan.placements.length > 0 &&
    (analysis.overdueTasks.length > 0 ||
      analysis.missedTimedTasks.length > 0 ||
      (analysis.unscheduledTodayTasks.length >= 1 &&
        (returnedFromAbsence || forceImmediate || analysis.nowMinutes >= workStart + 30)));

  if (needsOrganizing && (forceImmediate || !isTopicSuppressed(tracker, organizeTopicKey, nowMs))) {
    const count = plan.placements.length;
    const firstSlot = plan.placements[0].toStartTime;
    const prayerHint = preferences.islamicMode
      ? isAr
        ? ` مع مراعاة صلاة ${prayers.nextPrayer.labelAr}`
        : ` around ${prayers.nextPrayer.label}`
      : '';
    const title = isAr
      ? `لنرتّب ${count} ${count === 1 ? 'مهمة' : 'مهام'} لليوم`
      : `Organize ${count} open ${count === 1 ? 'task' : 'tasks'} today?`;
    const body = isAr
      ? `وجدت أوقاتاً مناسبة تبدأ من ${firstSlot}${prayerHint} لتنظيم يومك بضغطة واحدة.`
      : `Found clean time slots starting at ${firstSlot}${prayerHint}. I can place them for you in one click.`;

    return {
      topicKey: organizeTopicKey,
      eventId: `${analysis.todayISO}:${organizeTopicKey}${forceImmediate ? `:${nowMs}` : ''}`,
      popupKind: 'companion',
      bellKind: 'companion',
      title,
      body,
      priority: 3,
      durationMs: 9500,
      actions: [
        {
          id: 'organize-day',
          label: isAr ? 'نظّم يومي الآن' : 'Organize My Day',
          variant: 'primary',
        },
        {
          id: 'open-today',
          label: isAr ? 'عرض اليوم' : 'Open Today',
          variant: 'secondary',
        },
        {
          id: `snooze-topic:${organizeTopicKey}:120`,
          label: isAr ? 'لاحقاً' : 'Later',
          variant: 'secondary',
        },
      ],
    };
  }

  // 3. Due Habits Gentle Evening/Afternoon Follow-up
  const habitNudgeMin = parseHHMMMinutes(preferences.habitNudgeTime) ?? 18 * 60;
  const habitTopicKey = `habits-check:${analysis.todayISO}`;
  const habitsReadyToNudge =
    analysis.pendingDueHabits.length > 0 && (forceImmediate || analysis.nowMinutes >= habitNudgeMin);

  if (habitsReadyToNudge && (forceImmediate || !isTopicSuppressed(tracker, habitTopicKey, nowMs))) {
    const firstHabit = analysis.pendingDueHabits[0];
    const habitName = isAr ? firstHabit.habit.nameAr || firstHabit.habit.name : firstHabit.habit.name;
    const count = analysis.pendingDueHabits.length;

    const title =
      count === 1
        ? isAr
          ? `تذكير لطيف: "${habitName}"`
          : `Habit check-in: "${habitName}"`
        : isAr
          ? `متبقي ${count} عادات لليوم`
          : `${count} habits waiting today`;

    const streakNote = firstHabit.isAtRisk
      ? isAr
        ? `سلسلتك (${firstHabit.streak} أيام) جاهزة للاستمرار اليوم.`
        : `Keep your ${firstHabit.streak}-day streak alive before tonight.`
      : isAr
        ? 'خطوة صغيرة الآن تحفظ انتظام يومك بدون ضغط.'
        : 'A quick check-in keeps your daily rhythm steady.';

    const actions: NotificationAction[] =
      count === 1
        ? [
            {
              id: `complete-habit:${firstHabit.habit.id}`,
              label: isAr ? 'تمت اليوم' : 'Check Off',
              variant: 'primary',
            },
            {
              id: 'open-habits',
              label: isAr ? 'العادات' : 'Habits',
              variant: 'secondary',
            },
            {
              id: `snooze-topic:${habitTopicKey}:90`,
              label: isAr ? 'لاحقاً' : 'Later',
              variant: 'secondary',
            },
          ]
        : [
            {
              id: 'open-habits',
              label: isAr ? 'تسجيل العادات' : 'Log Habits',
              variant: 'primary',
            },
            {
              id: `snooze-topic:${habitTopicKey}:90`,
              label: isAr ? 'لاحقاً' : 'Later',
              variant: 'secondary',
            },
          ];

    return {
      topicKey: habitTopicKey,
      eventId: `${analysis.todayISO}:${habitTopicKey}${forceImmediate ? `:${nowMs}` : ''}`,
      popupKind: 'habit-nudge',
      bellKind: 'habit',
      title,
      body: streakNote,
      priority: 3,
      durationMs: 9000,
      actions,
    };
  }

  // 4. Midday Focus Momentum Nudge (if user has open tasks, 0 focus sessions, and clear window)
  const momentumTopicKey = `momentum-focus:${analysis.todayISO}`;
  const candidateTask =
    analysis.upcomingTimedTasks[0] ?? analysis.unscheduledTodayTasks[0] ?? analysis.overdueTasks[0];
  const openGapMin = analysis.freeWindows[0]?.durationMin ?? 0;
  const momentumEligible =
    Boolean(candidateTask) &&
    analysis.focusSessionsToday === 0 &&
    openGapMin >= 30 &&
    (forceImmediate ||
      (analysis.nowMinutes >= workStart + 90 && analysis.nowMinutes <= workEnd - 45));

  if (
    momentumEligible &&
    candidateTask &&
    (forceImmediate || !isTopicSuppressed(tracker, momentumTopicKey, nowMs))
  ) {
    const windowSummary =
      preferences.islamicMode && analysis.nextFreeMinutesBeforePrayer !== null
        ? isAr
          ? `لديك ${analysis.nextFreeMinutesBeforePrayer} دقيقة متاحة قبل ${prayers.nextPrayer.labelAr}.`
          : `You have ${analysis.nextFreeMinutesBeforePrayer}m free before ${prayers.nextPrayer.label}.`
        : isAr
          ? `لديك فترة هادئة (${openGapMin}د) متاحة الآن.`
          : `You have a clear ${openGapMin}m block open right now.`;

    return {
      topicKey: momentumTopicKey,
      eventId: `${analysis.todayISO}:${momentumTopicKey}${forceImmediate ? `:${nowMs}` : ''}`,
      popupKind: 'companion',
      bellKind: 'companion',
      title: isAr
        ? `نبدأ جلسة قصيرة على "${candidateTask.title}"؟`
        : `Start a focus block for "${candidateTask.title}"?`,
      body: windowSummary,
      priority: 2,
      durationMs: 8500,
      actions: [
        {
          id: `focus-task:${candidateTask.id}`,
          label: isAr ? 'بدء التركيز' : 'Start Focus',
          variant: 'primary',
        },
        {
          id: 'mute-proactive-today',
          label: isAr ? 'إيقاف لليوم' : 'Quiet today',
          variant: 'secondary',
        },
      ],
    };
  }

  return null;
}
