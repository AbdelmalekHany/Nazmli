import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFocusGoalSummary,
  formatHabitsSummary,
  ISLAND_PILL_MODES,
  isDesktopIslandCollapsedContent,
  normalizeDesktopIslandCollapsedContent,
  pickPillNote,
  resolvePillPercent,
  resolveUpNextItem,
} from './islandPill';
import type { PrayerSchedule } from '../types/nazmli';

test('isDesktopIslandCollapsedContent accepts all 9 curated modes and rejects unknown values', () => {
  assert.deepEqual(ISLAND_PILL_MODES, [
    'next-prayer',
    'up-next',
    'clock',
    'focus',
    'task',
    'habits',
    'focus-goal',
    'note',
    'tasbih',
  ]);
  for (const mode of ISLAND_PILL_MODES) {
    assert.equal(isDesktopIslandCollapsedContent(mode), true);
  }
  assert.equal(isDesktopIslandCollapsedContent('day-progress'), false);
  assert.equal(isDesktopIslandCollapsedContent('invalid-mode'), false);
  assert.equal(isDesktopIslandCollapsedContent(null), false);
});

test('normalizeDesktopIslandCollapsedContent migrates legacy day-progress and respects toggles', () => {
  assert.equal(normalizeDesktopIslandCollapsedContent('day-progress', true, true), 'up-next');
  assert.equal(normalizeDesktopIslandCollapsedContent('habits', true, true), 'habits');
  assert.equal(normalizeDesktopIslandCollapsedContent('focus-goal', false, false), 'focus-goal');
  assert.equal(normalizeDesktopIslandCollapsedContent('note', false, false), 'note');

  assert.equal(normalizeDesktopIslandCollapsedContent('tasbih', true, true), 'tasbih');
  assert.equal(normalizeDesktopIslandCollapsedContent('tasbih', true, false), 'next-prayer');
  assert.equal(normalizeDesktopIslandCollapsedContent('tasbih', false, true), 'up-next');

  assert.equal(normalizeDesktopIslandCollapsedContent('next-prayer', false, true), 'up-next');
  assert.equal(normalizeDesktopIslandCollapsedContent(undefined, true, true), 'next-prayer');
  assert.equal(normalizeDesktopIslandCollapsedContent(undefined, false, true), 'up-next');
});

test('resolvePillPercent clamps percentages cleanly and handles zero total', () => {
  assert.equal(resolvePillPercent(0, 0), 0);
  assert.equal(resolvePillPercent(3, 4), 75);
  assert.equal(resolvePillPercent(12, 5), 100);
  assert.equal(resolvePillPercent(-2, 5), 0);
});

test('pickPillNote prefers newest pinned note, falling back to newest note', () => {
  assert.equal(pickPillNote([]), null);
  const notes = [
    { id: '1', text: 'Unpinned new', pinned: false, updatedAt: '2026-12-31T12:00:00Z' },
    { id: '2', text: 'Pinned old', pinned: true, updatedAt: '2026-12-30T10:00:00Z' },
    { id: '3', text: 'Pinned new', pinned: true, updatedAt: '2026-12-31T08:00:00Z' },
  ];
  assert.equal(pickPillNote(notes)?.id, '3');
});

test('formatFocusGoalSummary and formatHabitsSummary expose actionable labels', () => {
  const focusInProgress = formatFocusGoalSummary(45, 120, false);
  assert.equal(focusInProgress.value, '45/120m');
  assert.equal(focusInProgress.subtitle, '75m left');
  assert.equal(focusInProgress.goalHit, false);

  const focusDone = formatFocusGoalSummary(130, 120, false);
  assert.equal(focusDone.goalHit, true);
  assert.equal(focusDone.pct, 100);

  const habitsWithNext = formatHabitsSummary(2, 5, false, {
    id: 'h1',
    name: 'Drink 2L water',
    nameAr: 'شرب الماء',
  });
  assert.equal(habitsWithNext.value, '2/5');
  assert.equal(habitsWithNext.nextLabel, 'Drink 2L water');
  assert.equal(habitsWithNext.allDone, false);

  const habitsComplete = formatHabitsSummary(4, 4, true, null);
  assert.equal(habitsComplete.subtitle, 'اكتملت العادات');
  assert.equal(habitsComplete.allDone, true);
});

test('resolveUpNextItem prioritizes overdue tasks, then nearest timed task vs prayer', () => {
  const nowMs = new Date('2026-12-31T15:00:00').getTime();
  const prayers: PrayerSchedule = {
    fajr: '05:18',
    sunrise: '06:51',
    dhuhr: '11:59',
    asr: '14:46',
    maghrib: '17:05',
    isha: '18:28',
    nextPrayer: { key: 'maghrib', label: 'Maghrib', labelAr: 'المغرب', time: '17:05', minutesUntil: 125 },
  };

  const upcomingTaskCloser = resolveUpNextItem({
    tasks: [
      { id: 't1', title: 'Standup sync', dueDate: '2026-12-31', startTime: '15:20', completed: false },
    ],
    prayers,
    islamicMode: true,
    nowMs,
    todayISO: '2026-12-31',
    isAr: false,
  });
  assert.equal(upcomingTaskCloser.kind, 'timed-task');
  assert.equal(upcomingTaskCloser.title, 'Standup sync');
  assert.equal(upcomingTaskCloser.badge, 'in 20m');

  const prayerCloser = resolveUpNextItem({
    tasks: [
      { id: 't2', title: 'Evening wrap', dueDate: '2026-12-31', startTime: '19:00', completed: false },
    ],
    prayers,
    islamicMode: true,
    nowMs,
    todayISO: '2026-12-31',
    isAr: false,
  });
  assert.equal(prayerCloser.kind, 'prayer');
  assert.equal(prayerCloser.title, 'Maghrib');
  assert.equal(prayerCloser.isGold, true);

  const overdueTask = resolveUpNextItem({
    tasks: [
      { id: 't0', title: 'Missed call', dueDate: '2026-12-31', startTime: '14:40', completed: false },
    ],
    prayers,
    islamicMode: true,
    nowMs,
    todayISO: '2026-12-31',
    isAr: false,
  });
  assert.equal(overdueTask.kind, 'overdue-task');
  assert.equal(overdueTask.isUrgent, true);
  assert.equal(overdueTask.badge, '20m late');
});
