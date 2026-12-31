import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_PREFERENCES } from '../data/defaults';
import type { HabitItem, PrayerSchedule, TaskItem, WorkingHoursConfig } from '../types/nazmli';
import {
  analyzeDayCompanionState,
  buildDayOrganizationPlan,
  createFreshTracker,
  getProactiveBudget,
  muteProactiveToday,
  recordNudgeActed,
  recordNudgeDismissed,
  recordNudgeFired,
  selectProactiveNudge,
  snoozeProactiveTopic,
} from './proactiveCompanion';

const SAMPLE_PRAYERS: PrayerSchedule = {
  fajr: '05:00',
  sunrise: '06:25',
  dhuhr: '12:00',
  asr: '15:20',
  maghrib: '18:00',
  isha: '19:20',
  nextPrayer: {
    key: 'asr',
    label: 'Asr',
    labelAr: 'العصر',
    time: '15:20',
    minutesUntil: 80,
  },
};

const WORK_HOURS: WorkingHoursConfig = {
  start: '09:00',
  end: '18:00',
  days: [0, 1, 2, 3, 4, 6],
};

function makeTask(partial: Partial<TaskItem> & Pick<TaskItem, 'id' | 'title'>): TaskItem {
  return {
    dueDate: '2026-12-31',
    durationMin: 30,
    priority: 'medium',
    category: 'work',
    completed: false,
    ...partial,
  };
}

function makeHabit(partial: Partial<HabitItem> & Pick<HabitItem, 'id' | 'name'>): HabitItem {
  return {
    nameAr: partial.name,
    category: 'personal',
    listId: 'general',
    targetPerWeek: 7,
    completedDates: [],
    ...partial,
  };
}

test('analyzeDayCompanionState detects missed timed tasks past grace window and suggests conflict-free future slots around prayers', () => {
  const tasks: TaskItem[] = [
    makeTask({ id: 't-missed', title: 'Write summary', startTime: '10:00', durationMin: 45, priority: 'high' }),
    makeTask({ id: 't-busy', title: 'Team sync', startTime: '14:00', durationMin: 30 }),
    makeTask({ id: 't-flex', title: 'Inbox cleanup', durationMin: 25, priority: 'low' }),
    makeTask({ id: 't-overdue', title: 'Old invoice', dueDate: '2026-12-30', durationMin: 20, priority: 'high' }),
  ];

  // Current time 14:05 -> t-missed (10:00) is missed by 245m; t-busy is 14:00..14:30 (not missed yet with 20m grace)
  const analysis = analyzeDayCompanionState({
    todayISO: '2026-12-31',
    nowMinutes: 14 * 60 + 5,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    islamicMode: true,
    missedTaskGraceMin: 20,
    tasks,
    habits: [],
    sessions: [],
  });

  assert.equal(analysis.missedTimedTasks.length, 1);
  assert.equal(analysis.missedTimedTasks[0].task.id, 't-missed');
  assert.equal(analysis.overdueTasks.length, 1);
  assert.equal(analysis.unscheduledTodayTasks.length, 1);
  // 14:00..14:30 is occupied by t-busy, so suggested slot for 45m missed task must be 14:30 (before Asr 15:20!)
  assert.equal(analysis.missedTimedTasks[0].suggestedSlot, '14:30');
});

test('buildDayOrganizationPlan schedules missed, overdue, and flexible tasks without overlapping upcoming fixed tasks or prayer buffers', () => {
  const tasks: TaskItem[] = [
    makeTask({ id: 't-missed', title: 'Deep report', startTime: '09:30', durationMin: 40, priority: 'medium' }),
    makeTask({ id: 't-overdue', title: 'Send tax form', dueDate: '2026-12-30', durationMin: 30, priority: 'high' }),
    makeTask({ id: 't-fixed', title: 'Client call', startTime: '14:30', durationMin: 30 }),
    makeTask({ id: 't-flex', title: 'Read article', durationMin: 20, priority: 'low' }),
  ];

  // Now = 14:15
  // Busy: Client call 14:30-15:00, Asr prayer 15:20-15:40
  const analysis = analyzeDayCompanionState({
    todayISO: '2026-12-31',
    nowMinutes: 14 * 60 + 15,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    islamicMode: true,
    tasks,
    habits: [],
    sessions: [],
  });

  const plan = buildDayOrganizationPlan({
    analysis,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    islamicMode: true,
    tasks,
    tomorrowISO: '2027-01-01',
  });

  assert.equal(plan.placements.length, 3);
  const byId = new Map(plan.placements.map((p) => [p.task.id, p.toStartTime]));
  // 14:15+5 = 14:20 has only 10m before 14:30 Client call, 15:00..15:20 has only 20m before Asr 15:20!
  // Wait: t-flex (20m) CAN fit 15:00..15:20, while t-missed (40m) and t-overdue (30m) must go after Asr (15:40)!
  assert.equal(byId.get('t-missed'), '15:40'); // 15:40..16:20 + 5m gap
  assert.equal(byId.get('t-overdue'), '16:25'); // 16:25..16:55 + 5m gap
  assert.equal(byId.get('t-flex'), '15:00'); // fits cleanly in 15:00..15:20 before Asr!
});

test('selectProactiveNudge enforces non-annoying caps, cooldowns, snooze, quiet hours, and adaptive backoff', () => {
  const baseDate = new Date(2026, 11, 31, 14, 5, 0, 0);
  const nowMs = baseDate.getTime();
  const tasks: TaskItem[] = [
    makeTask({ id: 't1', title: 'Draft proposal', startTime: '10:00', durationMin: 30 }),
  ];

  const analysis = analyzeDayCompanionState({
    todayISO: '2026-12-31',
    nowMinutes: 14 * 60 + 5,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    islamicMode: true,
    tasks,
    habits: [],
    sessions: [],
  });
  const plan = buildDayOrganizationPlan({
    analysis,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    islamicMode: true,
    tasks,
  });

  const prefs = { ...DEFAULT_PREFERENCES, quietHoursEnabled: true, quietHoursStart: '23:00', quietHoursEnd: '05:00' };
  let tracker = createFreshTracker('2026-12-31', nowMs);

  // 1. Fires missed-task nudge cleanly
  const firstNudge = selectProactiveNudge({
    analysis,
    plan,
    preferences: prefs,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    isFocusing: false,
    nowMs,
    tracker,
  });
  assert.ok(firstNudge);
  assert.equal(firstNudge.popupKind, 'missed-task');

  // 2. Respects focus mode pause
  const duringFocus = selectProactiveNudge({
    analysis,
    plan,
    preferences: { ...prefs, pauseDuringFocus: true },
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    isFocusing: true,
    nowMs,
    tracker,
  });
  assert.equal(duringFocus, null);

  // 3. Respects cooldown after firing (gentle cooldown = 120m)
  tracker = recordNudgeFired(tracker, firstNudge.topicKey, '2026-12-31', nowMs);
  const tooSoon = selectProactiveNudge({
    analysis,
    plan,
    preferences: prefs,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    isFocusing: false,
    nowMs: nowMs + 45 * 60_000,
    tracker,
  });
  assert.equal(tooSoon, null);

  // 4. Adaptive backoff doubles cooldown after 2 consecutive dismissals, resets on action
  tracker = recordNudgeDismissed(tracker, '2026-12-31', nowMs);
  tracker = recordNudgeDismissed(tracker, '2026-12-31', nowMs);
  assert.equal(getProactiveBudget('gentle', tracker.consecutiveDismissals).cooldownMs, 240 * 60_000);
  tracker = recordNudgeActed(tracker, '2026-12-31', nowMs);
  assert.equal(getProactiveBudget('gentle', tracker.consecutiveDismissals).cooldownMs, 120 * 60_000);

  // 5. Snooze and Mute-today suppress further nudges
  const snoozedTracker = snoozeProactiveTopic(createFreshTracker('2026-12-31', nowMs), firstNudge.topicKey, 60, '2026-12-31', nowMs);
  const whileSnoozed = selectProactiveNudge({
    analysis,
    plan,
    preferences: prefs,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    isFocusing: false,
    nowMs: nowMs + 15 * 60_000,
    tracker: snoozedTracker,
  });
  assert.notEqual(whileSnoozed?.topicKey, firstNudge.topicKey);

  const muted = muteProactiveToday(createFreshTracker('2026-12-31', nowMs), '2026-12-31', nowMs);
  assert.equal(
    selectProactiveNudge({
      analysis,
      plan,
      preferences: prefs,
      workingHours: WORK_HOURS,
      prayers: SAMPLE_PRAYERS,
      isFocusing: false,
      nowMs,
      tracker: muted,
    }),
    null
  );
});

test('selectProactiveNudge nudges unlogged due habits after habitNudgeTime and avoids nagging earlier in the day', () => {
  const habit = makeHabit({ id: 'h1', name: 'Read 10 pages', scheduledDays: undefined });
  const morningMs = new Date(2026, 11, 31, 10, 0, 0, 0).getTime();
  const eveningMs = new Date(2026, 11, 31, 18, 30, 0, 0).getTime();

  const morningAnalysis = analyzeDayCompanionState({
    todayISO: '2026-12-31',
    nowMinutes: 10 * 60,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    islamicMode: false,
    tasks: [],
    habits: [habit],
    sessions: [],
  });
  const emptyPlan = buildDayOrganizationPlan({
    analysis: morningAnalysis,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    islamicMode: false,
    tasks: [],
  });
  const prefs = { ...DEFAULT_PREFERENCES, islamicMode: false, habitNudgeTime: '18:00' };
  const tracker = createFreshTracker('2026-12-31', morningMs);

  // Morning: habit nudge should NOT fire prematurely
  assert.equal(
    selectProactiveNudge({
      analysis: morningAnalysis,
      plan: emptyPlan,
      preferences: prefs,
      workingHours: WORK_HOURS,
      prayers: SAMPLE_PRAYERS,
      isFocusing: false,
      nowMs: morningMs,
      tracker,
    }),
    null
  );

  // Evening: habit nudge DOES fire with direct Check Off action
  const eveningAnalysis = analyzeDayCompanionState({
    todayISO: '2026-12-31',
    nowMinutes: 18 * 60 + 30,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    islamicMode: false,
    tasks: [],
    habits: [habit],
    sessions: [],
  });
  const eveningNudge = selectProactiveNudge({
    analysis: eveningAnalysis,
    plan: emptyPlan,
    preferences: prefs,
    workingHours: WORK_HOURS,
    prayers: SAMPLE_PRAYERS,
    isFocusing: false,
    nowMs: eveningMs,
    tracker,
  });
  assert.ok(eveningNudge);
  assert.equal(eveningNudge.popupKind, 'habit-nudge');
  assert.equal(eveningNudge.actions[0].id, 'complete-habit:h1');
});
