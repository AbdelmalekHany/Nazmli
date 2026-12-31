import type { PrayerKey } from '../types/nazmli';

export type BadgeTierKind = 'track' | 'unique' | 'max';

export interface BadgeTierDef {
  id: string;
  target: number;
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
}

export interface BadgeTrackDef {
  id: string;
  icon: string;
  unitEn: string;
  unitAr: string;
  islamicOnly?: boolean;
  tiers: BadgeTierDef[];
}

export interface ResolvedBadgeTier extends BadgeTierDef {
  tierNumber: number;
  title: string;
  desc: string;
  unlocked: boolean;
}

export interface ResolvedBadgeTrack {
  id: string;
  icon: string;
  title: string;
  desc: string;
  current: number;
  tierIndex: number; // number of unlocked tiers (0..tiers.length)
  totalTiers: number;
  currentTier: ResolvedBadgeTier | null;
  nextTier: ResolvedBadgeTier | null;
  prevTarget: number;
  target: number;
  unlocked: boolean; // at least 1 tier unlocked
  isMaxed: boolean;
  pct: number; // 0..100 toward next tier (100 if maxed)
  unit: string;
  tiers: ResolvedBadgeTier[];
  kind: BadgeTierKind;
}

export interface SpecialBadgeDef {
  id: string;
  icon: string;
  rarity: 'special' | 'mastery';
  titleEn: string;
  titleAr: string;
  descEn: string;
  descAr: string;
  islamicOnly?: boolean;
}

export interface ResolvedSpecialBadge {
  id: string;
  icon: string;
  rarity: 'special' | 'mastery';
  title: string;
  desc: string;
  current: number;
  target: number;
  unlocked: boolean;
  pct: number;
  progressLabel: string;
}

export interface BadgeStatsInput {
  completedTasks: number;
  totalFocusMin: number;
  focusSessions: number;
  habitCheckoffs: number;
  streakDays: number;
  xp: number;
  fajrDays: number;
  lifetimeTasbih: number;
  completedSubtasks: number;
  weekCompletedTasks: number;
  weeklyGoal: number;
  fullPrayerStreakDays: number;
  hasWellRoundedDay: boolean;
  islamicMode: boolean;
  isAr: boolean;
}

export const FULL_PRAYER_STREAK_TARGET = 14;

export const BADGE_TRACK_DEFS: BadgeTrackDef[] = [
  {
    id: 'track-tasks',
    icon: 'task_alt',
    unitEn: 'tasks',
    unitAr: 'مهمة',
    tiers: [
      { id: 't-1', target: 1, titleEn: 'First Step', titleAr: 'الخطوة الأولى', descEn: 'Complete 1 task', descAr: 'أكمل مهمة واحدة' },
      { id: 't-10', target: 10, titleEn: 'Task Finisher', titleAr: 'منجز المهام', descEn: 'Complete 10 tasks', descAr: 'أكمل ١٠ مهام' },
      { id: 't-50', target: 50, titleEn: 'Task Runner', titleAr: 'متواصل الإنجاز', descEn: 'Complete 50 tasks', descAr: 'أكمل ٥٠ مهمة' },
      { id: 't-100', target: 100, titleEn: 'Century Doer', titleAr: 'مئة مهمة', descEn: 'Complete 100 tasks', descAr: 'أكمل ١٠٠ مهمة' },
      { id: 't-250', target: 250, titleEn: 'Master Finisher', titleAr: 'سيد الإنجاز', descEn: 'Complete 250 tasks', descAr: 'أكمل ٢٥٠ مهمة' },
    ],
  },
  {
    id: 'track-focus-time',
    icon: 'timer',
    unitEn: 'min',
    unitAr: 'د',
    tiers: [
      { id: 'ft-100', target: 100, titleEn: 'Deep Worker', titleAr: 'تركيز عميق', descEn: 'Log 100 focus minutes', descAr: 'سجل ١٠٠ دقيقة تركيز' },
      { id: 'ft-300', target: 300, titleEn: 'Focus Builder', titleAr: 'باني التركيز', descEn: 'Log 300 focus minutes', descAr: 'سجل ٣٠٠ دقيقة تركيز' },
      { id: 'ft-600', target: 600, titleEn: 'Flow Keeper', titleAr: 'حارس التركيز', descEn: 'Log 600 focus minutes', descAr: 'سجل ٦٠٠ دقيقة تركيز' },
      { id: 'ft-1500', target: 1500, titleEn: 'Iron Focus', titleAr: 'تركيز فولاذي', descEn: 'Log 1,500 focus minutes', descAr: 'سجل ١٬٥٠٠ دقيقة تركيز' },
      { id: 'ft-3000', target: 3000, titleEn: 'Time Master', titleAr: 'سيد الوقت', descEn: 'Log 3,000 focus minutes', descAr: 'سجل ٣٬٠٠٠ دقيقة تركيز' },
    ],
  },
  {
    id: 'track-focus-sessions',
    icon: 'flame',
    unitEn: 'sessions',
    unitAr: 'جلسة',
    tiers: [
      { id: 'fs-3', target: 3, titleEn: 'Timer Start', titleAr: 'بداية المؤقت', descEn: 'Finish 3 focus sessions', descAr: 'أتم ٣ جلسات تركيز' },
      { id: 'fs-10', target: 10, titleEn: 'Rhythm Keeper', titleAr: 'إيقاع ثابت', descEn: 'Finish 10 focus sessions', descAr: 'أتم ١٠ جلسات تركيز' },
      { id: 'fs-25', target: 25, titleEn: 'Session Pro', titleAr: 'محترف الجلسات', descEn: 'Finish 25 focus sessions', descAr: 'أتم ٢٥ جلسة تركيز' },
      { id: 'fs-60', target: 60, titleEn: 'Steady Hand', titleAr: 'ثبات الجلسات', descEn: 'Finish 60 focus sessions', descAr: 'أتم ٦٠ جلسة تركيز' },
      { id: 'fs-120', target: 120, titleEn: 'Focus Legend', titleAr: 'أسطورة التركيز', descEn: 'Finish 120 focus sessions', descAr: 'أتم ١٢٠ جلسة تركيز' },
    ],
  },
  {
    id: 'track-habits',
    icon: 'spa',
    unitEn: 'logs',
    unitAr: 'سجل',
    tiers: [
      { id: 'h-3', target: 3, titleEn: 'Habit Starter', titleAr: 'بداية العادة', descEn: 'Log 3 habit check-offs', descAr: 'سجل ٣ إنجازات للعادات' },
      { id: 'h-14', target: 14, titleEn: 'Habit Builder', titleAr: 'باني العادات', descEn: 'Log 14 habit check-offs', descAr: 'سجل ١٤ إنجازاً للعادات' },
      { id: 'h-50', target: 50, titleEn: 'Routine Keeper', titleAr: 'حارس الروتين', descEn: 'Log 50 habit check-offs', descAr: 'سجل ٥٠ إنجازاً للعادات' },
      { id: 'h-150', target: 150, titleEn: 'Habit Pillar', titleAr: 'ركن العادات', descEn: 'Log 150 habit check-offs', descAr: 'سجل ١٥٠ إنجازاً للعادات' },
      { id: 'h-365', target: 365, titleEn: 'Unbreakable', titleAr: 'ثابت لا ينكسر', descEn: 'Log 365 habit check-offs', descAr: 'سجل ٣٦٥ إنجازاً للعادات' },
    ],
  },
  {
    id: 'track-streak',
    icon: 'trending_up',
    unitEn: 'days',
    unitAr: 'يوم',
    tiers: [
      { id: 's-3', target: 3, titleEn: 'Streak Holder', titleAr: 'سلسلة متواصلة', descEn: 'Stay active 3 days in a row', descAr: 'نشاط ٣ أيام متتالية' },
      { id: 's-7', target: 7, titleEn: 'Week Runner', titleAr: 'أسبوع متصل', descEn: 'Stay active 7 days in a row', descAr: 'نشاط ٧ أيام متتالية' },
      { id: 's-14', target: 14, titleEn: 'Fortnight', titleAr: 'أسبوعان متصلان', descEn: 'Stay active 14 days in a row', descAr: 'نشاط ١٤ يوماً متتالية' },
      { id: 's-30', target: 30, titleEn: 'Month Keeper', titleAr: 'شهر كامل', descEn: 'Stay active 30 days in a row', descAr: 'نشاط ٣٠ يوماً متتالية' },
      { id: 's-60', target: 60, titleEn: 'Iron Streak', titleAr: 'سلسلة لا تنقطع', descEn: 'Stay active 60 days in a row', descAr: 'نشاط ٦٠ يوماً متتالية' },
    ],
  },
  {
    id: 'track-xp',
    icon: 'trophy',
    unitEn: 'XP',
    unitAr: 'XP',
    tiers: [
      { id: 'xp-250', target: 250, titleEn: 'Rising', titleAr: 'بداية الصعود', descEn: 'Reach 250 total XP', descAr: 'صل إلى ٢٥٠ نقطة XP' },
      { id: 'xp-1000', target: 1000, titleEn: 'Steadfast', titleAr: 'ثابت الخطى', descEn: 'Reach 1,000 total XP', descAr: 'صل إلى ١٬٠٠٠ نقطة XP' },
      { id: 'xp-2500', target: 2500, titleEn: 'Resolute', titleAr: 'راسخ العزيمة', descEn: 'Reach 2,500 total XP', descAr: 'صل إلى ٢٬٥٠٠ نقطة XP' },
      { id: 'xp-5000', target: 5000, titleEn: 'Exemplar', titleAr: 'قدوة', descEn: 'Reach 5,000 total XP', descAr: 'صل إلى ٥٬٠٠٠ نقطة XP' },
      { id: 'xp-10000', target: 10000, titleEn: 'Grandmaster', titleAr: 'خبير', descEn: 'Reach 10,000 total XP', descAr: 'صل إلى ١٠٬٠٠٠ نقطة XP' },
    ],
  },
  {
    id: 'track-fajr',
    icon: 'sunrise',
    unitEn: 'days',
    unitAr: 'يوم',
    islamicOnly: true,
    tiers: [
      { id: 'fj-3', target: 3, titleEn: 'Dawn Keeper', titleAr: 'حافظ الفجر', descEn: 'Log Fajr across 3 days', descAr: 'سجل الفجر ٣ أيام' },
      { id: 'fj-7', target: 7, titleEn: 'Dawn Regular', titleAr: 'مواظب الفجر', descEn: 'Log Fajr across 7 days', descAr: 'سجل الفجر ٧ أيام' },
      { id: 'fj-30', target: 30, titleEn: 'Dawn Pillar', titleAr: 'ركن الفجر', descEn: 'Log Fajr across 30 days', descAr: 'سجل الفجر ٣٠ يوماً' },
      { id: 'fj-100', target: 100, titleEn: 'Fajr Champion', titleAr: 'بطل الفجر', descEn: 'Log Fajr across 100 days', descAr: 'سجل الفجر ١٠٠ يوم' },
    ],
  },
  {
    id: 'track-dhikr',
    icon: 'mosque',
    unitEn: 'tasbih',
    unitAr: 'تسبيحة',
    islamicOnly: true,
    tiers: [
      { id: 'dh-33', target: 33, titleEn: 'Dhikr Starter', titleAr: 'بداية الذكر', descEn: 'Reach 33 lifetime Tasbih', descAr: 'أتم ٣٣ تسبيحة إجمالاً' },
      { id: 'dh-99', target: 99, titleEn: 'Dhikr Companion', titleAr: 'رفيق الذكر', descEn: 'Reach 99 lifetime Tasbih', descAr: 'أتم ٩٩ تسبيحة إجمالاً' },
      { id: 'dh-333', target: 333, titleEn: 'Tasbih Keeper', titleAr: 'حافظ التسبيح', descEn: 'Reach 333 lifetime Tasbih', descAr: 'أتم ٣٣٣ تسبيحة إجمالاً' },
      { id: 'dh-1000', target: 1000, titleEn: 'Remembrance', titleAr: 'كثير الذكر', descEn: 'Reach 1,000 lifetime Tasbih', descAr: 'أتم ١٬٠٠٠ تسبيحة إجمالاً' },
      { id: 'dh-3300', target: 3300, titleEn: 'Heart at Rest', titleAr: 'مطمئن القلب', descEn: 'Reach 3,300 lifetime Tasbih', descAr: 'أتم ٣٬٣٠٠ تسبيحة إجمالاً' },
    ],
  },
];

function getTrackValue(trackId: string, stats: BadgeStatsInput): number {
  switch (trackId) {
    case 'track-tasks':
      return stats.completedTasks;
    case 'track-focus-time':
      return stats.totalFocusMin;
    case 'track-focus-sessions':
      return stats.focusSessions;
    case 'track-habits':
      return stats.habitCheckoffs;
    case 'track-streak':
      return stats.streakDays;
    case 'track-xp':
      return stats.xp;
    case 'track-fajr':
      return stats.fajrDays;
    case 'track-dhikr':
      return stats.lifetimeTasbih;
    default:
      return 0;
  }
}

export function resolveBadgeTrack(def: BadgeTrackDef, current: number, isAr: boolean): ResolvedBadgeTrack {
  const safeCurrent = Math.max(0, current);
  const tiers: ResolvedBadgeTier[] = def.tiers.map((tier, idx) => ({
    ...tier,
    tierNumber: idx + 1,
    title: isAr ? tier.titleAr : tier.titleEn,
    desc: isAr ? tier.descAr : tier.descEn,
    unlocked: safeCurrent >= tier.target,
  }));

  const unlockedCount = tiers.filter((t) => t.unlocked).length;
  const totalTiers = tiers.length;
  const isMaxed = unlockedCount === totalTiers;
  const currentTier = unlockedCount > 0 ? tiers[unlockedCount - 1] : null;
  const nextTier = isMaxed ? null : tiers[unlockedCount];
  const prevTarget = currentTier ? currentTier.target : 0;
  const target = nextTier ? nextTier.target : tiers[totalTiers - 1].target;
  const span = Math.max(1, target - prevTarget);
  const pct = isMaxed
    ? 100
    : Math.min(100, Math.max(0, Math.round(((safeCurrent - prevTarget) / span) * 100)));

  const displayTier = currentTier ?? tiers[0];

  return {
    id: def.id,
    icon: def.icon,
    title: displayTier.title,
    desc: displayTier.desc,
    current: safeCurrent,
    tierIndex: unlockedCount,
    totalTiers,
    currentTier,
    nextTier,
    prevTarget,
    target,
    unlocked: unlockedCount > 0,
    isMaxed,
    pct,
    unit: isAr ? def.unitAr : def.unitEn,
    tiers,
    kind: isMaxed ? 'max' : 'track',
  };
}

export function computeHasWellRoundedDay(params: {
  taskDates: string[];
  sessionDates: string[];
  habitDates: string[];
  prayerDates: string[];
  islamicMode: boolean;
}): boolean {
  const taskSet = new Set(params.taskDates);
  const sessionSet = new Set(params.sessionDates);
  const habitSet = new Set(params.habitDates);
  const prayerSet = new Set(params.prayerDates);
  for (const date of taskSet) {
    if (!sessionSet.has(date) || !habitSet.has(date)) continue;
    if (!params.islamicMode || prayerSet.has(date)) return true;
  }
  return false;
}

export function computeMaxPrayersInADay(prayedByDate: Record<string, PrayerKey[]>): number {
  let max = 0;
  for (const list of Object.values(prayedByDate)) {
    const uniqueCount = new Set(list).size;
    if (uniqueCount > max) max = uniqueCount;
  }
  return max;
}

const ALL_FIVE_PRAYERS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function parseISODateUTC(iso: string): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return null;
  const y = Number(match[1]);
  const m = Number(match[2]);
  const d = Number(match[3]);
  return Date.UTC(y, m - 1, d);
}

/** Longest historical streak of consecutive calendar days with all 5 daily prayers logged. */
export function computeBestFullPrayerStreak(prayedByDate: Record<string, PrayerKey[]>): number {
  const fullDayTimestamps: number[] = [];
  for (const [iso, list] of Object.entries(prayedByDate)) {
    const unique = new Set(list);
    if (!ALL_FIVE_PRAYERS.every((p) => unique.has(p))) continue;
    const ts = parseISODateUTC(iso);
    if (ts !== null) fullDayTimestamps.push(ts);
  }
  if (fullDayTimestamps.length === 0) return 0;
  fullDayTimestamps.sort((a, b) => a - b);

  const DAY_MS = 86_400_000;
  let best = 1;
  let run = 1;
  for (let i = 1; i < fullDayTimestamps.length; i++) {
    const diffDays = Math.round((fullDayTimestamps[i] - fullDayTimestamps[i - 1]) / DAY_MS);
    if (diffDays === 1) {
      run += 1;
      if (run > best) best = run;
    } else if (diffDays > 1) {
      run = 1;
    }
  }
  return best;
}

export interface BadgeCollectionSummary {
  tracks: ResolvedBadgeTrack[];
  specialBadges: ResolvedSpecialBadge[];
  unlockedTiersCount: number;
  totalTiersCount: number;
  maxedTracksCount: number;
  uniqueUnlockedCount: number;
  totalEarnedCount: number;
  totalPossibleCount: number;
}

export function computeBadgeCollection(stats: BadgeStatsInput): BadgeCollectionSummary {
  const visibleDefs = BADGE_TRACK_DEFS.filter((d) => stats.islamicMode || !d.islamicOnly);
  const tracks = visibleDefs.map((def) => resolveBadgeTrack(def, getTrackValue(def.id, stats), stats.isAr));

  const unlockedTiersCount = tracks.reduce((sum, t) => sum + t.tierIndex, 0);
  const totalTiersCount = tracks.reduce((sum, t) => sum + t.totalTiers, 0);
  const maxedTracksCount = tracks.filter((t) => t.isMaxed).length;
  const tier2TracksCount = tracks.filter((t) => t.tierIndex >= 2).length;
  const trackCount = tracks.length;
  const weeklyGoalSafe = Math.max(1, stats.weeklyGoal);

  const specials: ResolvedSpecialBadge[] = [
    {
      id: 'u-well-rounded',
      icon: 'auto_awesome',
      rarity: 'special',
      title: stats.isAr ? 'يوم متوازن' : 'Balanced Day',
      desc: stats.islamicMode
        ? stats.isAr
          ? 'مهمة وتركيز وعادة وصلاة في يوم واحد'
          : 'Task, focus, habit, and prayer in one day'
        : stats.isAr
          ? 'مهمة وتركيز وعادة في يوم واحد'
          : 'Task, focus, and habit in one day',
      current: stats.hasWellRoundedDay ? 1 : 0,
      target: 1,
      unlocked: stats.hasWellRoundedDay,
      pct: stats.hasWellRoundedDay ? 100 : 0,
      progressLabel: stats.hasWellRoundedDay ? '1/1' : '0/1',
    },
    ...(stats.islamicMode
      ? [
          {
            id: 'u-full-prayers',
            icon: 'star',
            rarity: 'special' as const,
            title: stats.isAr ? 'سلسلة الصلوات الخمس' : 'Full Prayer Streak',
            desc: stats.isAr
              ? `سجل الصلوات الخمس ${FULL_PRAYER_STREAK_TARGET} يوماً متتالية`
              : `Log all 5 prayers for ${FULL_PRAYER_STREAK_TARGET} days in a row`,
            current: Math.min(FULL_PRAYER_STREAK_TARGET, Math.max(0, stats.fullPrayerStreakDays)),
            target: FULL_PRAYER_STREAK_TARGET,
            unlocked: stats.fullPrayerStreakDays >= FULL_PRAYER_STREAK_TARGET,
            pct: Math.min(
              100,
              Math.round((Math.min(FULL_PRAYER_STREAK_TARGET, Math.max(0, stats.fullPrayerStreakDays)) / FULL_PRAYER_STREAK_TARGET) * 100)
            ),
            progressLabel: `${Math.min(FULL_PRAYER_STREAK_TARGET, Math.max(0, stats.fullPrayerStreakDays))}/${FULL_PRAYER_STREAK_TARGET}`,
          },
        ]
      : []),
    {
      id: 'u-perfect-week',
      icon: 'calendar_check',
      rarity: 'special',
      title: stats.isAr ? 'أسبوع مكتمل' : 'Perfect Week',
      desc: stats.isAr ? 'حقق هدفك الأسبوعي للمهام كاملاً' : 'Hit 100% of your weekly task goal',
      current: Math.min(weeklyGoalSafe, stats.weekCompletedTasks),
      target: weeklyGoalSafe,
      unlocked: stats.weekCompletedTasks >= weeklyGoalSafe,
      pct: Math.min(100, Math.round((stats.weekCompletedTasks / weeklyGoalSafe) * 100)),
      progressLabel: `${Math.min(weeklyGoalSafe, stats.weekCompletedTasks)}/${weeklyGoalSafe}`,
    },
    {
      id: 'u-subtasks',
      icon: 'list_checks',
      rarity: 'special',
      title: stats.isAr ? 'منظم التفاصيل' : 'Detail Keeper',
      desc: stats.isAr ? 'أكمل ١٠ خطوات فرعية' : 'Complete 10 subtasks',
      current: Math.min(10, stats.completedSubtasks),
      target: 10,
      unlocked: stats.completedSubtasks >= 10,
      pct: Math.min(100, Math.round((Math.min(10, stats.completedSubtasks) / 10) * 100)),
      progressLabel: `${Math.min(10, stats.completedSubtasks)}/10`,
    },
    {
      id: 'm-all-rounder',
      icon: 'award',
      rarity: 'mastery',
      title: stats.isAr ? 'شامل الإنجاز' : 'All-Rounder',
      desc: stats.isAr ? 'بلغ المستوى ٢ في كل مسار أوسمة' : 'Reach Tier 2 in every badge track',
      current: tier2TracksCount,
      target: trackCount,
      unlocked: trackCount > 0 && tier2TracksCount >= trackCount,
      pct: trackCount > 0 ? Math.min(100, Math.round((tier2TracksCount / trackCount) * 100)) : 0,
      progressLabel: `${tier2TracksCount}/${trackCount}`,
    },
    {
      id: 'm-apex-master',
      icon: 'trophy',
      rarity: 'mastery',
      title: stats.isAr ? 'قمة الأوسمة' : 'Apex Master',
      desc: stats.isAr ? 'أكمل ٣ مسارات أوسمة للحد الأقصى' : 'Max out 3 badge tracks',
      current: Math.min(3, maxedTracksCount),
      target: 3,
      unlocked: maxedTracksCount >= 3,
      pct: Math.min(100, Math.round((Math.min(3, maxedTracksCount) / 3) * 100)),
      progressLabel: `${Math.min(3, maxedTracksCount)}/3`,
    },
  ];

  const uniqueUnlockedCount = specials.filter((s) => s.unlocked).length;

  return {
    tracks,
    specialBadges: specials,
    unlockedTiersCount,
    totalTiersCount,
    maxedTracksCount,
    uniqueUnlockedCount,
    totalEarnedCount: unlockedTiersCount + uniqueUnlockedCount,
    totalPossibleCount: totalTiersCount + specials.length,
  };
}
