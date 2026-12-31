import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BADGE_TRACK_DEFS,
  FULL_PRAYER_STREAK_TARGET,
  computeBadgeCollection,
  computeBestFullPrayerStreak,
  computeHasWellRoundedDay,
  computeMaxPrayersInADay,
  resolveBadgeTrack,
  type BadgeStatsInput,
} from './badges';

function baseStats(overrides: Partial<BadgeStatsInput> = {}): BadgeStatsInput {
  return {
    completedTasks: 0,
    totalFocusMin: 0,
    focusSessions: 0,
    habitCheckoffs: 0,
    streakDays: 0,
    xp: 0,
    fajrDays: 0,
    lifetimeTasbih: 0,
    completedSubtasks: 0,
    weekCompletedTasks: 0,
    weeklyGoal: 10,
    fullPrayerStreakDays: 0,
    hasWellRoundedDay: false,
    islamicMode: true,
    isAr: false,
    ...overrides,
  };
}

function makeDateISO(offsetDays: number): string {
  const d = new Date(Date.UTC(2026, 11, 1 + offsetDays));
  return d.toISOString().slice(0, 10);
}

test('Steadfast XP track continues into Resolute, Exemplar, and Grandmaster', () => {
  const xpDef = BADGE_TRACK_DEFS.find((d) => d.id === 'track-xp');
  assert.ok(xpDef);

  const beforeSteadfast = resolveBadgeTrack(xpDef, 250, false);
  assert.equal(beforeSteadfast.currentTier?.title, 'Rising');
  assert.equal(beforeSteadfast.nextTier?.title, 'Steadfast');
  assert.equal(beforeSteadfast.pct, 0);

  const atSteadfast = resolveBadgeTrack(xpDef, 1000, false);
  assert.equal(atSteadfast.currentTier?.title, 'Steadfast');
  assert.equal(atSteadfast.nextTier?.title, 'Resolute');
  assert.equal(atSteadfast.tierIndex, 2);
  assert.equal(atSteadfast.isMaxed, false);
  assert.equal(atSteadfast.pct, 0);

  const midWay = resolveBadgeTrack(xpDef, 1750, false);
  assert.equal(midWay.currentTier?.title, 'Steadfast');
  assert.equal(midWay.nextTier?.title, 'Resolute');
  assert.equal(midWay.pct, 50);

  const atMax = resolveBadgeTrack(xpDef, 12500, false);
  assert.equal(atMax.currentTier?.title, 'Grandmaster');
  assert.equal(atMax.nextTier, null);
  assert.equal(atMax.isMaxed, true);
  assert.equal(atMax.pct, 100);
});

test('computeHasWellRoundedDay respects islamicMode toggle', () => {
  const dates = {
    taskDates: ['2026-12-30'],
    sessionDates: ['2026-12-30'],
    habitDates: ['2026-12-30'],
    prayerDates: [],
  };
  assert.equal(computeHasWellRoundedDay({ ...dates, islamicMode: true }), false);
  assert.equal(computeHasWellRoundedDay({ ...dates, islamicMode: false }), true);
  assert.equal(
    computeHasWellRoundedDay({ ...dates, prayerDates: ['2026-12-30'], islamicMode: true }),
    true
  );
});

test('computeMaxPrayersInADay deduplicates prayers on the same date', () => {
  const max = computeMaxPrayersInADay({
    '2026-12-29': ['fajr', 'fajr', 'dhuhr'],
    '2026-12-30': ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'],
  });
  assert.equal(max, 5);
});

test('computeBestFullPrayerStreak requires all 5 prayers on consecutive calendar days', () => {
  assert.equal(computeBestFullPrayerStreak({}), 0);

  // 14 consecutive full days unlocks the badge, even after a later missed day
  const record: Record<string, Array<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'>> = {};
  for (let i = 0; i < 14; i++) {
    record[makeDateISO(i)] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  }
  // Day 14 missing (gap), Day 15 only 4 prayers, Day 16 duplicate fajr
  record[makeDateISO(15)] = ['fajr', 'dhuhr', 'asr', 'maghrib'];
  record[makeDateISO(16)] = ['fajr', 'fajr', 'dhuhr', 'asr', 'maghrib'];
  assert.equal(computeBestFullPrayerStreak(record), 14);

  // Single day or short run does not unlock the special badge
  const shortRecord: Record<string, Array<'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha'>> = {};
  for (let i = 0; i < 3; i++) {
    shortRecord[makeDateISO(i)] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  }
  assert.equal(computeBestFullPrayerStreak(shortRecord), 3);
  const shortSummary = computeBadgeCollection(baseStats({ fullPrayerStreakDays: 3 }));
  const shortBadge = shortSummary.specialBadges.find((b) => b.id === 'u-full-prayers');
  assert.equal(shortBadge?.unlocked, false);
  assert.equal(shortBadge?.target, FULL_PRAYER_STREAK_TARGET);
  assert.equal(shortBadge?.progressLabel, `3/${FULL_PRAYER_STREAK_TARGET}`);
});

test('unique and max badges unlock accurately and hide islamic badges when disabled', () => {
  const summaryOff = computeBadgeCollection(baseStats({ islamicMode: false }));
  assert.equal(summaryOff.tracks.some((t) => t.id === 'track-fajr'), false);
  assert.equal(summaryOff.specialBadges.some((b) => b.id === 'u-full-prayers'), false);

  const summaryMaster = computeBadgeCollection(
    baseStats({
      completedTasks: 250,
      totalFocusMin: 3000,
      focusSessions: 120,
      habitCheckoffs: 14,
      streakDays: 7,
      xp: 1000,
      fajrDays: 7,
      lifetimeTasbih: 99,
      completedSubtasks: 10,
      weekCompletedTasks: 10,
      weeklyGoal: 10,
      fullPrayerStreakDays: FULL_PRAYER_STREAK_TARGET,
      hasWellRoundedDay: true,
      islamicMode: true,
    })
  );

  assert.equal(summaryMaster.maxedTracksCount, 3);
  const allRounder = summaryMaster.specialBadges.find((b) => b.id === 'm-all-rounder');
  const apexMaster = summaryMaster.specialBadges.find((b) => b.id === 'm-apex-master');
  const balanced = summaryMaster.specialBadges.find((b) => b.id === 'u-well-rounded');
  const perfectWeek = summaryMaster.specialBadges.find((b) => b.id === 'u-perfect-week');
  const fullPrayers = summaryMaster.specialBadges.find((b) => b.id === 'u-full-prayers');
  assert.equal(allRounder?.unlocked, true);
  assert.equal(apexMaster?.unlocked, true);
  assert.equal(balanced?.unlocked, true);
  assert.equal(perfectWeek?.unlocked, true);
  assert.equal(fullPrayers?.unlocked, true);
});

test('Arabic localization provides non-empty titles and descriptions for all tiers', () => {
  const summaryAr = computeBadgeCollection(baseStats({ isAr: true, xp: 1000 }));
  const xpTrack = summaryAr.tracks.find((t) => t.id === 'track-xp');
  assert.ok(xpTrack);
  assert.equal(xpTrack.currentTier?.title, 'ثابت الخطى');
  assert.equal(xpTrack.nextTier?.title, 'راسخ العزيمة');
  for (const t of summaryAr.tracks) {
    assert.ok(t.title.trim().length > 0);
    for (const tier of t.tiers) {
      assert.ok(tier.title.trim().length > 0);
      assert.ok(tier.desc.trim().length > 0);
    }
  }
});
