import { useMemo, useState } from 'react';
import { useNazmli } from '../../context/NazmliContext';
import { getWeekStartISO, offsetDateISO } from '../../data/defaults';
import type { ActivityEntry, PrayerKey } from '../../types/nazmli';
import {
  computeBadgeCollection,
  computeBestFullPrayerStreak,
  computeHasWellRoundedDay,
} from '../../utils/badges';
import { getHabitWeeklyTarget } from '../../utils/habits';
import { localizeCategory, localizePrayerName, localizePriority } from '../../utils/i18n';
import { EmptyState } from '../EmptyState';
import { Icon } from '../Icon';
import { PageContextBar } from '../PageContextBar';
import { RosetteWatermark } from '../RosetteWatermark';

const PRAYER_ORDER: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

type BadgeFilter = 'all' | 'active' | 'maxed' | 'special';

export function AnalyticsView() {
  const { data, levelInfo, setDailyReviewOpen, setActiveView, todayISO } = useNazmli();
  const isAr = data.preferences.language === 'ar';
  const islamic = data.preferences.islamicMode;
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityEntry['kind']>('all');
  const [showAllActivity, setShowAllActivity] = useState(false);
  const [badgeFilter, setBadgeFilter] = useState<BadgeFilter>('all');
  const [expandedTrackId, setExpandedTrackId] = useState<string | null>(null);

  const completedTasks = useMemo(() => data.tasks.filter((t) => t.completed), [data.tasks]);
  const openTasks = useMemo(() => data.tasks.filter((t) => !t.completed && !t.failed), [data.tasks]);

  const subtaskTotals = useMemo(() => {
    let total = 0;
    let done = 0;
    data.tasks.forEach((t) => {
      if (t.subtasks && t.subtasks.length > 0) {
        total += t.subtasks.length;
        done += t.subtasks.filter((s) => s.done).length;
      }
    });
    return { total, done };
  }, [data.tasks]);

  const focusSessions = useMemo(() => data.sessions.filter((s) => s.mode === 'focus'), [data.sessions]);
  const breakSessions = useMemo(() => data.sessions.filter((s) => s.mode !== 'focus'), [data.sessions]);
  const totalFocusMin = useMemo(() => focusSessions.reduce((a, s) => a + s.durationMin, 0), [focusSessions]);
  const totalBreakMin = useMemo(() => breakSessions.reduce((a, s) => a + s.durationMin, 0), [breakSessions]);
  const todayFocusMin = useMemo(
    () => focusSessions.filter((s) => s.date === todayISO).reduce((a, s) => a + s.durationMin, 0),
    [focusSessions, todayISO]
  );
  const avgFocusMin = focusSessions.length > 0 ? Math.round(totalFocusMin / focusSessions.length) : 0;

  // Weekly task goal progress (since current week start)
  const weekStartISO = useMemo(() => getWeekStartISO(todayISO), [todayISO]);
  const weekCompletedTasks = useMemo(
    () =>
      completedTasks.filter((t) => {
        const doneDate = t.completedAt ? t.completedAt.slice(0, 10) : t.dueDate;
        return doneDate >= weekStartISO;
      }).length,
    [completedTasks, weekStartISO]
  );
  const weeklyGoal = Math.max(1, data.preferences.weeklyGoal);
  const weeklyGoalPct = Math.min(100, Math.round((weekCompletedTasks / weeklyGoal) * 100));

  const dailyFocusTarget = Math.max(15, data.preferences.dailyFocusTarget);
  const todayFocusPct = Math.min(100, Math.round((todayFocusMin / dailyFocusTarget) * 100));

  // Consecutive active days across completed tasks, focus sessions, habits, and prayers
  const streakStats = useMemo(() => {
    const activeDates = new Set<string>();
    data.tasks.forEach((t) => {
      if (t.completed) activeDates.add(t.completedAt ? t.completedAt.slice(0, 10) : t.dueDate);
    });
    data.sessions.forEach((s) => activeDates.add(s.date));
    data.habits.forEach((h) => {
      if (islamic || !h.spiritual) h.completedDates.forEach((d) => activeDates.add(d));
    });
    if (islamic) {
      Object.entries(data.prayedByDate).forEach(([iso, list]) => {
        if (list.length > 0) activeDates.add(iso);
      });
    }

    let streak = 0;
    for (let i = 0; i < 60; i++) {
      const iso = offsetDateISO(-i);
      if (activeDates.has(iso)) {
        streak += 1;
      } else if (i === 0) {
        continue; // allow streak from yesterday before first check-off today
      } else {
        break;
      }
    }

    const last7 = Array.from({ length: 7 }, (_, i) => {
      const iso = offsetDateISO(i - 6);
      const [y, m, d] = iso.split('-').map(Number);
      const label = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
        weekday: 'narrow',
      });
      return { iso, label, active: activeDates.has(iso), isToday: iso === todayISO };
    });

    return { streak, last7 };
  }, [data.tasks, data.sessions, data.habits, data.prayedByDate, islamic, isAr, todayISO]);

  // XP source breakdown across all tracked domains
  const xpSources = useMemo(() => {
    const sums = { task: 0, focus: 0, habit: 0, prayer: 0, tasbih: 0 };
    data.activityLog.forEach((a) => {
      if (a.kind === 'task') sums.task += a.xp;
      else if (a.kind === 'focus') sums.focus += a.xp;
      else if (a.kind === 'habit') sums.habit += a.xp;
      else if (a.kind === 'prayer') sums.prayer += a.xp;
      else if (a.kind === 'tasbih') sums.tasbih += a.xp;
    });
    const list = islamic
      ? [
          { key: 'task', label: isAr ? 'المهام' : 'Tasks', xp: sums.task, icon: 'check_circle', barClass: 'bg-nz-primary' },
          { key: 'focus', label: isAr ? 'التركيز' : 'Focus', xp: sums.focus, icon: 'timer', barClass: 'bg-gold' },
          { key: 'habit', label: isAr ? 'العادات' : 'Habits', xp: sums.habit, icon: 'spa', barClass: 'bg-nz-primary/75' },
          { key: 'prayer', label: isAr ? 'الصلوات' : 'Prayers', xp: sums.prayer, icon: 'mosque', barClass: 'bg-gold/80' },
          { key: 'tasbih', label: isAr ? 'التسبيح' : 'Tasbih', xp: sums.tasbih, icon: 'bolt', barClass: 'bg-nz-primary/55' },
        ]
      : [
          { key: 'task', label: isAr ? 'المهام' : 'Tasks', xp: sums.task, icon: 'check_circle', barClass: 'bg-nz-primary' },
          { key: 'focus', label: isAr ? 'التركيز' : 'Focus', xp: sums.focus, icon: 'timer', barClass: 'bg-gold' },
          { key: 'habit', label: isAr ? 'العادات' : 'Habits', xp: sums.habit, icon: 'spa', barClass: 'bg-nz-primary/75' },
        ];
    const total = Math.max(1, list.reduce((sum, item) => sum + item.xp, 0));
    return list.map((item) => ({
      ...item,
      pct: Math.round((item.xp / total) * 100),
    }));
  }, [data.activityLog, islamic, isAr]);

  // 7-day focus bar chart
  const weeklyFocusBars = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = offsetDateISO(i - 6);
      const mins = focusSessions.filter((s) => s.date === iso).reduce((a, s) => a + s.durationMin, 0);
      const [y, m, d] = iso.split('-').map(Number);
      const label = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'short' });
      return { iso, label, mins, hitTarget: mins >= dailyFocusTarget, isToday: iso === todayISO };
    });
  }, [focusSessions, dailyFocusTarget, isAr, todayISO]);

  const weeklyFocusTotal = useMemo(() => weeklyFocusBars.reduce((sum, b) => sum + b.mins, 0), [weeklyFocusBars]);
  const maxBar = Math.max(Math.ceil(dailyFocusTarget * 1.25), 60, ...weeklyFocusBars.map((b) => b.mins));
  const targetLineBottomPct = Math.min(82, Math.max(10, Math.round((dailyFocusTarget / maxBar) * 100)));
  const bestDay = weeklyFocusBars.reduce((best, cur) => (cur.mins > best.mins ? cur : best), weeklyFocusBars[0]);

  // Peak focus window computed from real focus sessions (3-hour bucket)
  const peakFocusWindow = useMemo(() => {
    if (focusSessions.length === 0) return '—';
    const buckets: Record<number, number> = {};
    focusSessions.forEach((s) => {
      const hour = new Date(s.completedAt).getHours();
      const start = Math.floor(hour / 3) * 3;
      buckets[start] = (buckets[start] ?? 0) + s.durationMin;
    });
    const best = Object.entries(buckets).sort((a, b) => b[1] - a[1])[0];
    if (!best) return '—';
    const startH = Number(best[0]);
    const endH = (startH + 3) % 24;
    return `${String(startH).padStart(2, '0')}:00–${String(endH).padStart(2, '0')}:00`;
  }, [focusSessions]);

  // Task completion rate & category/priority breakdown
  const taskCompletionPct = data.tasks.length > 0 ? Math.round((completedTasks.length / data.tasks.length) * 100) : 0;

  const categoryBreakdown = useMemo(() => {
    const map: Record<string, { total: number; done: number }> = {
      work: { total: 0, done: 0 },
      personal: { total: 0, done: 0 },
      spiritual: { total: 0, done: 0 },
      study: { total: 0, done: 0 },
    };
    data.tasks.forEach((t) => {
      if (!map[t.category]) map[t.category] = { total: 0, done: 0 };
      map[t.category].total += 1;
      if (t.completed) map[t.category].done += 1;
    });
    const maxCat = Math.max(1, ...Object.values(map).map((c) => c.total));
    return Object.entries(map)
      .filter(([cat]) => islamic || cat !== 'spiritual' || map[cat].total > 0)
      .map(([cat, stats]) => ({
        cat,
        total: stats.total,
        done: stats.done,
        barPct: Math.round((stats.total / maxCat) * 100),
        donePct: stats.total > 0 ? Math.round((stats.done / stats.total) * 100) : 0,
      }));
  }, [data.tasks, islamic]);

  const priorityOpenCounts = useMemo(() => {
    const counts = { high: 0, medium: 0, low: 0 };
    openTasks.forEach((t) => {
      counts[t.priority] = (counts[t.priority] ?? 0) + 1;
    });
    return counts;
  }, [openTasks]);

  // Habit 7-day consistency
  const last7DatesSet = useMemo(
    () => new Set(Array.from({ length: 7 }, (_, i) => offsetDateISO(i - 6))),
    [todayISO]
  );
  const habitSummary = useMemo(() => {
    const visibleHabits = data.habits.filter((h) => islamic || !h.spiritual);
    const rows = visibleHabits.map((h) => {
      const weeklyDone = h.completedDates.filter((d) => last7DatesSet.has(d)).length;
      const target = getHabitWeeklyTarget(h);
      const pct = Math.min(100, Math.round((weeklyDone / target) * 100));
      return {
        id: h.id,
        label: isAr ? h.nameAr || h.name : h.name,
        weeklyDone,
        target,
        pct,
        doneToday: h.completedDates.includes(todayISO),
        lifetime: h.completedDates.length,
      };
    });
    const totalDone = rows.reduce((s, r) => s + r.weeklyDone, 0);
    const totalTarget = Math.max(1, rows.reduce((s, r) => s + r.target, 0));
    const totalLifetime = rows.reduce((s, r) => s + r.lifetime, 0);
    return {
      rows,
      weeklyPct: visibleHabits.length > 0 ? Math.min(100, Math.round((totalDone / totalTarget) * 100)) : 0,
      totalDone,
      totalTarget: rows.reduce((s, r) => s + r.target, 0),
      totalLifetime,
    };
  }, [data.habits, islamic, last7DatesSet, isAr, todayISO]);

  // Prayer stats across logged days
  const prayerStats = useMemo(() => {
    const loggedDays = Object.entries(data.prayedByDate).filter(([, list]) => list.length > 0);
    const totalLoggedCount = loggedDays.reduce((s, [, list]) => s + list.length, 0);
    const dayDenom = Math.max(1, loggedDays.length);
    const perPrayer = PRAYER_ORDER.map((key) => {
      const count = loggedDays.filter(([, list]) => list.includes(key)).length;
      return {
        key,
        label: localizePrayerName(key, isAr),
        count,
        pct: Math.round((count / dayDenom) * 100),
      };
    });
    const fajrDays = perPrayer.find((p) => p.key === 'fajr')?.count ?? 0;
    return { loggedDaysCount: loggedDays.length, totalLoggedCount, perPrayer, fajrDays };
  }, [data.prayedByDate, isAr]);

  // Progressive badge tracks + Unique & Maximum badges
  const badgeSummary = useMemo(() => {
    const taskDates = completedTasks.map((t) => (t.completedAt ? t.completedAt.slice(0, 10) : t.dueDate));
    const sessionDates = focusSessions.map((s) => s.date);
    const habitDates = data.habits
      .filter((h) => islamic || !h.spiritual)
      .flatMap((h) => h.completedDates);
    const prayerDates = Object.entries(data.prayedByDate)
      .filter(([, list]) => list.length > 0)
      .map(([iso]) => iso);

    return computeBadgeCollection({
      completedTasks: completedTasks.length,
      totalFocusMin,
      focusSessions: focusSessions.length,
      habitCheckoffs: habitSummary.totalLifetime,
      streakDays: streakStats.streak,
      xp: data.xp,
      fajrDays: prayerStats.fajrDays,
      lifetimeTasbih: data.tasbih.totalLifetime,
      completedSubtasks: subtaskTotals.done,
      weekCompletedTasks,
      weeklyGoal,
      fullPrayerStreakDays: computeBestFullPrayerStreak(data.prayedByDate),
      hasWellRoundedDay: computeHasWellRoundedDay({
        taskDates,
        sessionDates,
        habitDates,
        prayerDates,
        islamicMode: islamic,
      }),
      islamicMode: islamic,
      isAr,
    });
  }, [
    completedTasks,
    focusSessions,
    data.habits,
    data.prayedByDate,
    data.tasbih.totalLifetime,
    data.xp,
    totalFocusMin,
    habitSummary.totalLifetime,
    streakStats.streak,
    prayerStats.fajrDays,
    subtaskTotals.done,
    weekCompletedTasks,
    weeklyGoal,
    islamic,
    isAr,
  ]);

  const unlockedBadgesCount = badgeSummary.totalEarnedCount;
  const totalBadgesCount = badgeSummary.totalPossibleCount;

  const visibleTracks = useMemo(() => {
    if (badgeFilter === 'special') return [];
    if (badgeFilter === 'maxed') return badgeSummary.tracks.filter((t) => t.isMaxed);
    if (badgeFilter === 'active') return badgeSummary.tracks.filter((t) => !t.isMaxed);
    return badgeSummary.tracks;
  }, [badgeSummary.tracks, badgeFilter]);

  const visibleSpecials = useMemo(() => {
    if (badgeFilter === 'active') return badgeSummary.specialBadges.filter((b) => !b.unlocked);
    if (badgeFilter === 'maxed') return badgeSummary.specialBadges.filter((b) => b.rarity === 'mastery' && b.unlocked);
    if (badgeFilter === 'special') return badgeSummary.specialBadges;
    return badgeSummary.specialBadges;
  }, [badgeSummary.specialBadges, badgeFilter]);

  const activityFilterKinds: Array<'all' | ActivityEntry['kind']> = islamic
    ? ['all', 'task', 'focus', 'habit', 'prayer', 'tasbih']
    : ['all', 'task', 'focus', 'habit'];

  const filteredActivity = useMemo(
    () =>
      activityFilter === 'all'
        ? data.activityLog
        : data.activityLog.filter((a) => a.kind === activityFilter),
    [data.activityLog, activityFilter]
  );

  const visibleActivity = showAllActivity ? filteredActivity : filteredActivity.slice(0, 20);
  const hasEveningNote = data.eveningReviewNote.trim().length > 0;

  return (
    <div className="w-full flex flex-col gap-5 pb-6">
      {/* Unified Page Header */}
      <PageContextBar
        title={isAr ? 'التحليلات' : 'Analytics'}
        icon="analytics"
        iconTone="gold"
        stats={[
          {
            label: isAr ? 'المستوى' : 'Level',
            value: isAr ? `المستوى ${levelInfo.level}` : `Lv. ${levelInfo.level}`,
            tone: 'gold',
            progress: levelInfo.pct,
          },
          {
            label: isAr ? 'السلسلة' : 'Streak',
            value: isAr
              ? `${streakStats.streak} ${streakStats.streak === 1 ? 'يوم' : streakStats.streak === 2 ? 'يومان' : streakStats.streak >= 3 && streakStats.streak <= 10 ? 'أيام' : streakStats.streak === 0 ? 'أيام' : 'يوماً'}`
              : `${streakStats.streak}d`,
            tone: streakStats.streak > 0 ? 'primary' : 'default',
          },
          {
            label: isAr ? 'الأوسمة' : 'Badges',
            value: `${unlockedBadgesCount}/${totalBadgesCount}`,
          },
        ]}
        actions={
          <button
            type="button"
            onClick={() => setDailyReviewOpen(true)}
            className="nz-btn-glow inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold whitespace-nowrap shrink-0"
          >
            <Icon name={hasEveningNote ? 'check_circle' : 'calendar_check'} size={15} />
            <span>{isAr ? 'المراجعة اليومية' : 'Daily Review'}</span>
          </button>
        }
      >
        <span>
          {isAr
            ? 'ملخص مهامك وجلسات التركيز وعاداتك ونشاطك.'
            : 'Summary of your tasks, focus sessions, habits, and activity.'}
        </span>
      </PageContextBar>

      {/* Level Hero + Personal Goals & Streak */}
      <section className="rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/80 p-5 flex flex-col gap-5 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-gold to-nz-primary" />
        <RosetteWatermark className="z-0 absolute -bottom-14 -end-12 w-44 h-44 text-gold opacity-[0.07]" />
        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-full bg-gold/15 border border-gold/45 flex items-center justify-center shrink-0">
              <Icon name="award" size={19} className="text-gold" />
            </span>
            <div>
              <h2 className="font-display text-[21px] text-nz-on-surface leading-tight">
                {isAr
                  ? `المستوى ${levelInfo.level} · ${levelInfo.titleAr}`
                  : `Level ${levelInfo.level} · ${levelInfo.title}`}
              </h2>
              <p className="font-body text-[12.5px] text-nz-on-surface-variant">
                {isAr
                  ? `متبقي ${levelInfo.nextLevelXP - levelInfo.currentXP} XP للمستوى ${levelInfo.level + 1} · ${unlockedBadgesCount}/${totalBadgesCount} أوسمة مفتوحة`
                  : `${levelInfo.nextLevelXP - levelInfo.currentXP} XP to Level ${levelInfo.level + 1} · ${unlockedBadgesCount}/${totalBadgesCount} badges unlocked`}
              </p>
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[20px] font-bold text-gold tabular-nums">
              {data.xp.toLocaleString()} XP
            </span>
            <span className="font-mono text-[12px] text-nz-on-surface-variant tabular-nums">
              ({levelInfo.pct}%)
            </span>
          </div>
        </div>

        <div className="relative z-10 w-full h-2.5 rounded-full bg-nz-surface-highest overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-nz-primary to-gold transition-all"
            style={{ width: `${levelInfo.pct}%` }}
          />
        </div>

        {/* Weekly Goal, Today Focus Target & Active Streak — unboxed hairline grid */}
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 divide-y md:divide-y-0 md:divide-x rtl:md:divide-x-reverse divide-nz-outline-variant/60 pt-4 border-t border-nz-outline-variant/60">
          <div className="pb-4 md:pb-0 md:pe-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-[12px] font-medium text-nz-on-surface-variant">
                {isAr ? 'هدف المهام الأسبوعي' : 'Weekly Task Goal'}
              </span>
              <span className="font-mono text-[12px] font-semibold text-nz-primary tabular-nums">
                {weekCompletedTasks}/{weeklyGoal}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
              <div
                className="h-full rounded-full bg-nz-primary transition-all"
                style={{ width: `${weeklyGoalPct}%` }}
              />
            </div>
            <span className="font-body text-[12px] text-nz-on-surface-variant">
              {weeklyGoalPct >= 100
                ? isAr ? 'تحقق هدف الأسبوع!' : 'Weekly goal reached!'
                : isAr ? `متبقي ${Math.max(0, weeklyGoal - weekCompletedTasks)} مهام` : `${Math.max(0, weeklyGoal - weekCompletedTasks)} tasks left this week`}
            </span>
          </div>

          <div className="py-4 md:py-0 md:px-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-[12px] font-medium text-nz-on-surface-variant">
                {isAr ? 'هدف التركيز اليومي' : 'Today Focus Target'}
              </span>
              <span className="font-mono text-[12px] font-semibold text-gold tabular-nums">
                {todayFocusMin}/{dailyFocusTarget}{isAr ? 'د' : 'm'}
              </span>
            </div>
            <div className="h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
              <div
                className="h-full rounded-full bg-gold transition-all"
                style={{ width: `${todayFocusPct}%` }}
              />
            </div>
            <span className="font-body text-[12px] text-nz-on-surface-variant">
              {todayFocusPct >= 100
                ? isAr ? 'بلغت هدف التركيز اليوم!' : 'Daily focus target hit!'
                : isAr ? `متبقي ${Math.max(0, dailyFocusTarget - todayFocusMin)} دقيقة` : `${Math.max(0, dailyFocusTarget - todayFocusMin)}m left for today's goal`}
            </span>
          </div>

          <div className="pt-4 md:pt-0 md:ps-5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-label text-[12px] font-medium text-nz-on-surface-variant">
                <Icon name="flame" size={13} className="text-gold" />
                <span>{isAr ? 'السلسلة النشطة' : 'Active Streak'}</span>
              </span>
              <span className="font-mono text-[12px] font-semibold text-nz-on-surface tabular-nums">
                {streakStats.streak} {isAr ? 'أيام' : streakStats.streak === 1 ? 'day' : 'days'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-1.5">
              {streakStats.last7.map((d) => (
                <div key={d.iso} className="flex flex-col items-center gap-1 flex-1">
                  <span
                    className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                      d.active
                        ? 'bg-nz-primary border-nz-primary text-nz-on-primary'
                        : d.isToday
                          ? 'bg-nz-primary/15 border-nz-primary text-nz-primary nz-today-medallion'
                          : 'bg-nz-surface border-nz-outline-variant/70'
                    }`}
                  >
                    {d.active && <Icon name="check" size={10} strokeWidth={2.8} />}
                  </span>
                  <span className="font-label text-[10px] text-nz-on-surface-variant">{d.label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* XP Source Breakdown — clean hairline columns without box clutter */}
        <div
          className={`relative z-10 grid gap-x-5 gap-y-3 pt-4 border-t border-nz-outline-variant/60 ${
            islamic ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5' : 'grid-cols-1 sm:grid-cols-3'
          }`}
        >
          {xpSources.map((src) => (
            <div key={src.key} className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1.5 font-label text-[12px] text-nz-on-surface-variant truncate">
                  <Icon name={src.icon} size={13} className="text-nz-primary shrink-0" />
                  <span className="truncate">{src.label}</span>
                </span>
                <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">{src.pct}%</span>
              </div>
              <span className="font-display text-[19px] text-nz-on-surface tabular-nums leading-none">
                +{src.xp} XP
              </span>
              <div className="h-1 rounded-full bg-nz-surface-highest overflow-hidden">
                <div
                  className={`h-full ${src.barClass} transition-all`}
                  style={{ width: `${src.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hairline KPI Strip */}
      <section
        className={`grid grid-cols-2 sm:grid-cols-3 ${
          islamic ? 'lg:grid-cols-6' : 'lg:grid-cols-5'
        } divide-y lg:divide-y-0 lg:divide-x rtl:lg:divide-x-reverse divide-nz-outline-variant/75 border-y border-nz-outline-variant/75 py-4`}
      >
        <div className="px-4 py-2">
          <span className="font-label text-[12px] font-medium text-nz-on-surface-variant">
            {isAr ? 'أفضل وقت للتركيز' : 'Peak Focus Window'}
          </span>
          <div className="font-display text-[20px] text-nz-on-surface mt-1 tabular-nums">{peakFocusWindow}</div>
        </div>
        <div className="px-4 py-2">
          <span className="font-label text-[12px] font-medium text-nz-on-surface-variant">
            {isAr ? 'أفضل يوم تركيز' : 'Best Focus Day'}
          </span>
          <div className="font-display text-[20px] text-nz-primary mt-1 tabular-nums">
            {bestDay?.mins > 0 ? `${bestDay.label} · ${bestDay.mins}${isAr ? 'د' : 'm'}` : isAr ? 'لا بيانات' : 'No data yet'}
          </div>
        </div>
        <div className="px-4 py-2">
          <span className="font-label text-[12px] font-medium text-nz-on-surface-variant">
            {isAr ? 'جلسات التركيز' : 'Focus Sessions'}
          </span>
          <div className="font-display text-[20px] text-nz-on-surface mt-1 tabular-nums">
            {focusSessions.length}
            {avgFocusMin > 0 && (
              <span className="font-mono text-[12px] text-nz-on-surface-variant ms-1.5 font-normal">
                {isAr ? `· بمعدل ${avgFocusMin} د` : `· ${avgFocusMin}m avg`}
              </span>
            )}
          </div>
        </div>
        <div className="px-4 py-2">
          <span className="font-label text-[12px] font-medium text-nz-on-surface-variant">
            {isAr ? 'نسبة إنجاز المهام' : 'Task Completion'}
          </span>
          <div className="font-display text-[20px] text-nz-on-surface mt-1 tabular-nums">
            {taskCompletionPct}%
            <span className="font-mono text-[12px] text-nz-on-surface-variant ms-1.5 font-normal">
              ({completedTasks.length}/{data.tasks.length})
            </span>
          </div>
        </div>
        <div className="px-4 py-2">
          <span className="font-label text-[12px] font-medium text-nz-on-surface-variant">
            {isAr ? 'انتظام العادات' : 'Habit Consistency'}
          </span>
          <div className="font-display text-[20px] text-nz-primary mt-1 tabular-nums">
            {habitSummary.weeklyPct}%
            <span className="font-mono text-[12px] text-nz-on-surface-variant ms-1.5 font-normal">
              ({habitSummary.totalDone}/{Math.max(0, habitSummary.totalTarget)})
            </span>
          </div>
        </div>
        {islamic && (
          <div className="px-4 py-2">
            <span className="font-label text-[12px] font-medium text-nz-on-surface-variant">
              {isAr ? 'الصلوات والتسبيح' : 'Prayers & Tasbih'}
            </span>
            <div className="font-display text-[20px] text-gold mt-1 tabular-nums">
              {prayerStats.totalLoggedCount}
              <span className="font-mono text-[12px] text-nz-on-surface-variant ms-1.5 font-normal">
                · {data.tasbih.totalLifetime} {isAr ? 'ذكر' : 'dhikr'}
              </span>
            </div>
          </div>
        )}
      </section>

      {/* Daily Focus Chart & Task Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 flex flex-col gap-3 rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/75 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-[17px] text-nz-on-surface">
                {isAr ? 'وقت التركيز' : 'Focus Time'}
              </h2>
              <p className="font-body text-[12px] text-nz-on-surface-variant">
                {isAr
                  ? `هدفك اليومي ${dailyFocusTarget}د · استراحات مسجلة: ${breakSessions.length} (${totalBreakMin}د)`
                  : `Daily target: ${dailyFocusTarget}m · Breaks taken: ${breakSessions.length} (${totalBreakMin}m)`}
              </p>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[13px] font-semibold text-nz-primary tabular-nums">
                {weeklyFocusTotal}{isAr ? 'د هذا الأسبوع' : 'm this week'}
              </span>
              <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">
                · {totalFocusMin}{isAr ? 'د إجمالاً' : 'm all-time'}
              </span>
            </div>
          </div>

          <div className="relative h-48 flex items-end justify-between gap-2.5 pt-6 border-b border-nz-outline-variant/65 pb-2">
            {/* Daily focus target reference line */}
            <div
              className="pointer-events-none absolute inset-x-0 border-t border-dashed border-gold/55 flex justify-end"
              style={{ bottom: `${targetLineBottomPct}%` }}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 -top-px h-px nz-line-flow-gold"
              />
              <span className="relative -mt-4 px-1.5 py-0.5 rounded bg-nz-surface-low font-mono text-[10px] text-gold tabular-nums">
                {isAr ? `الهدف ${dailyFocusTarget}د` : `Goal ${dailyFocusTarget}m`}
              </span>
            </div>

            {weeklyFocusBars.map((bar) => (
              <div key={bar.iso} className="relative z-10 flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <span
                  className={`font-mono text-[10.5px] tabular-nums ${
                    bar.hitTarget ? 'text-gold font-semibold' : 'text-nz-on-surface-variant'
                  }`}
                >
                  {bar.mins}
                </span>
                <div
                  className={`w-full max-w-[64px] rounded-t-[var(--nz-radius-sm)] transition-all ${
                    bar.hitTarget
                      ? 'bg-gradient-to-t from-nz-primary to-gold'
                      : bar.mins > 0
                        ? 'bg-nz-primary/80'
                        : 'bg-nz-outline-variant/40'
                  }`}
                  style={{ height: bar.mins > 0 ? `${Math.max(8, Math.round((bar.mins / maxBar) * 100))}%` : '2px' }}
                />
                <span
                  className={`font-label text-[11px] ${
                    bar.isToday ? 'text-nz-primary font-semibold' : 'text-nz-on-surface-variant'
                  }`}
                >
                  {bar.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 flex flex-col justify-between gap-4 rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/75 p-4">
          <div className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] text-nz-on-surface">
                {isAr ? 'الفئات' : 'Categories'}
              </h2>
              {subtaskTotals.total > 0 && (
                <span className="font-mono text-[11.5px] text-nz-primary tabular-nums">
                  {subtaskTotals.done}/{subtaskTotals.total} {isAr ? 'خطوات' : 'steps'}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-3">
              {categoryBreakdown.map((item) => (
                <div key={item.cat} className="flex flex-col gap-1">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-label capitalize text-nz-on-surface">{localizeCategory(item.cat, isAr)}</span>
                    <span className="font-mono text-nz-on-surface-variant tabular-nums">
                      {item.done}/{item.total} {isAr ? 'مكتمل' : 'done'} ({item.donePct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-nz-surface-highest overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${item.cat === 'spiritual' ? 'bg-gold' : 'bg-nz-primary'}`}
                      style={{ width: `${item.done > 0 ? Math.max(4, item.donePct) : 0}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-nz-outline-variant/65 flex items-center justify-between gap-2 text-[11.5px]">
            <span className="font-label text-nz-on-surface-variant">
              {isAr ? 'المهام المفتوحة:' : 'Open tasks:'}
            </span>
            <div className="flex items-center gap-3 font-mono tabular-nums">
              <span className="text-nz-secondary">
                {localizePriority('high', isAr)}: {priorityOpenCounts.high}
              </span>
              <span className="text-gold">
                {localizePriority('medium', isAr)}: {priorityOpenCounts.medium}
              </span>
              <span className="text-nz-on-surface-variant">
                {localizePriority('low', isAr)}: {priorityOpenCounts.low}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Habit Consistency & Prayer Consistency */}
      <div className={`grid grid-cols-1 ${islamic ? 'lg:grid-cols-12' : ''} gap-6`}>
        <section
          className={`${
            islamic ? 'lg:col-span-7' : ''
          } flex flex-col gap-3 rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/75 p-4`}
        >
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] text-nz-on-surface">
              {isAr ? 'عادات الأسبوع' : 'Weekly Habits'}
            </h2>
            <span className="font-mono text-[12px] text-nz-primary tabular-nums">
              {habitSummary.weeklyPct}% {isAr ? 'من الأهداف' : 'of weekly target'}
            </span>
          </div>

          {habitSummary.rows.length === 0 ? (
            <EmptyState
              variant="compact"
              icon="spa"
              title={isAr ? 'لا توجد عادات مضافة بعد' : 'No habits tracked yet'}
              description={
                isAr
                  ? 'أضف عادات يومية أو أسبوعية لمتابعة انتظامك هنا.'
                  : 'Add daily or weekly habits to track your consistency here.'
              }
              actionLabel={isAr ? 'فتح العادات' : 'Open Habits'}
              actionIcon="add"
              onAction={() => setActiveView('habits')}
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-1">
              {habitSummary.rows.slice(0, 6).map((h) => (
                <div key={h.id} className="pb-2.5 border-b border-nz-outline-variant/45 flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-[12.5px] font-medium text-nz-on-surface truncate">{h.label}</span>
                    <span className="font-mono text-[11.5px] text-nz-primary tabular-nums shrink-0">
                      {h.weeklyDone}/{h.target}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${h.pct >= 100 ? 'bg-gold' : 'bg-nz-primary'}`}
                      style={{ width: `${h.pct}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {islamic && (
          <section className="lg:col-span-5 flex flex-col gap-3 rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/75 p-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[17px] text-nz-on-surface">
                {isAr ? 'الصلوات' : 'Prayers'}
              </h2>
              <span className="font-mono text-[12px] text-gold tabular-nums">
                {prayerStats.loggedDaysCount} {isAr ? 'أيام مسجلة' : 'logged days'}
              </span>
            </div>

            <div className="flex flex-col gap-2.5 pt-1">
              {prayerStats.perPrayer.map((p) => (
                <div key={p.key} className="flex items-center gap-3">
                  <span className="w-16 font-label text-[12.5px] text-nz-on-surface shrink-0">{p.label}</span>
                  <div className="flex-1 h-2 rounded-full bg-nz-surface-highest overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-nz-primary to-gold transition-all"
                      style={{ width: `${p.count > 0 ? Math.max(6, p.pct) : 0}%` }}
                    />
                  </div>
                  <span className="w-14 text-end font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                    {p.count} ({p.pct}%)
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {/* Progressive Rewards, Unique & Maximum Badges */}
      <section className="flex flex-col gap-4 pt-2 border-t border-nz-outline-variant/75">
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-display text-[18px] text-nz-on-surface">{isAr ? 'الأوسمة' : 'Badges'}</h2>
            <p className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
              {isAr
                ? `${badgeSummary.unlockedTiersCount}/${badgeSummary.totalTiersCount} مستوى · ${badgeSummary.maxedTracksCount}/${badgeSummary.tracks.length} مكتمل للحد الأقصى · ${badgeSummary.uniqueUnlockedCount}/${badgeSummary.specialBadges.length} خاص`
                : `${badgeSummary.unlockedTiersCount}/${badgeSummary.totalTiersCount} tiers · ${badgeSummary.maxedTracksCount}/${badgeSummary.tracks.length} maxed · ${badgeSummary.uniqueUnlockedCount}/${badgeSummary.specialBadges.length} special`}
            </p>
          </div>

          <div
            className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant"
            role="group"
            aria-label={isAr ? 'تصفية الأوسمة' : 'Filter badges'}
          >
            {(
              [
                { id: 'all', en: 'All', ar: 'الكل' },
                { id: 'active', en: 'In progress', ar: 'قيد التقدم' },
                { id: 'maxed', en: 'Maxed', ar: 'المكتملة' },
                { id: 'special', en: 'Special', ar: 'خاصة' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={badgeFilter === opt.id}
                onClick={() => setBadgeFilter(opt.id)}
                className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] ${
                  badgeFilter === opt.id
                    ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                    : 'text-nz-on-surface-variant'
                }`}
              >
                {isAr ? opt.ar : opt.en}
              </button>
            ))}
          </div>
        </div>

        {/* Tiered Progression Tracks */}
        {visibleTracks.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-start">
            {visibleTracks.map((track) => {
              const isExpanded = expandedTrackId === track.id;
              return (
                <div
                  key={track.id}
                  className={`p-4 rounded-[var(--nz-radius-md)] border flex flex-col gap-3 transition-all ${
                    track.isMaxed
                      ? 'nz-card-glow-gold bg-gradient-to-b from-gold/[0.08] to-nz-surface-low border-gold/65 shadow-[0_10px_28px_-16px_rgba(var(--nz-gold-rgb),0.55)] relative overflow-hidden'
                      : track.unlocked
                        ? 'nz-card-glow bg-nz-surface-low border-nz-primary/45'
                        : 'bg-nz-surface/50 border-nz-outline-variant/65'
                  }`}
                >
                  {track.isMaxed && (
                    <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-gold/60 via-gold to-gold/60" />
                  )}

                  <div className="flex items-start gap-3">
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        track.isMaxed
                          ? 'bg-gold/20 border border-gold/60 text-gold shadow-[0_0_12px_-2px_rgba(var(--nz-gold-rgb),0.5)]'
                          : track.unlocked
                            ? 'bg-nz-primary/14 border border-nz-primary/45 text-nz-primary'
                            : 'bg-nz-surface-high text-nz-outline'
                      }`}
                    >
                      <Icon name={track.icon} size={17} />
                    </span>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-label text-[13px] font-semibold text-nz-on-surface truncate">
                          {track.title}
                        </span>
                        <span
                          className={`font-mono text-[10px] font-semibold uppercase tracking-wide shrink-0 ${
                            track.isMaxed
                              ? 'text-gold'
                              : track.unlocked
                                ? 'text-nz-primary'
                                : 'text-nz-on-surface-variant'
                          }`}
                        >
                          {track.isMaxed
                            ? isAr
                              ? 'مكتمل'
                              : 'MAX'
                            : `${track.tierIndex}/${track.totalTiers}`}
                        </span>
                      </div>

                      <div className="font-body text-[11.5px] text-nz-on-surface-variant mt-0.5 truncate">
                        {track.isMaxed
                          ? isAr
                            ? 'وصلت للحد الأقصى'
                            : 'Max tier reached'
                          : track.unlocked && track.nextTier
                            ? isAr
                              ? `التالي: ${track.nextTier.title}`
                              : `Next: ${track.nextTier.title}`
                            : isAr
                              ? 'المستوى الأول'
                              : 'First tier'}
                      </div>
                    </div>
                  </div>

                  {/* Tier step pips */}
                  <div
                    className="flex items-center gap-1"
                    aria-label={isAr ? `مستوى ${track.tierIndex} من ${track.totalTiers}` : `Tier ${track.tierIndex} of ${track.totalTiers}`}
                  >
                    {track.tiers.map((tier) => (
                      <span
                        key={tier.id}
                        title={`${tier.title} (${tier.target.toLocaleString()} ${track.unit})`}
                        className={`h-1 flex-1 rounded-full transition-colors ${
                          tier.unlocked
                            ? track.isMaxed
                              ? 'bg-gold'
                              : 'bg-nz-primary'
                            : track.nextTier?.id === tier.id
                              ? 'bg-nz-primary/30'
                              : 'bg-nz-surface-highest'
                        }`}
                      />
                    ))}
                  </div>

                  {/* Progress toward next tier */}
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            track.isMaxed ? 'bg-gold' : 'bg-nz-primary'
                          }`}
                          style={{ width: `${track.pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                        {track.current.toLocaleString()}/{track.target.toLocaleString()}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-0.5">
                      <span className="font-body text-[11px] text-nz-on-surface-variant truncate">
                        {track.nextTier ? track.nextTier.desc : track.desc}
                      </span>
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        onClick={() => setExpandedTrackId(isExpanded ? null : track.id)}
                        className="font-label text-[11px] font-medium text-nz-primary hover:underline shrink-0 whitespace-nowrap"
                      >
                        {isExpanded
                          ? isAr
                            ? 'إخفاء'
                            : 'Hide'
                          : isAr
                            ? 'المستويات'
                            : 'Tiers'}
                      </button>
                    </div>
                  </div>

                  {/* Expandable tier ladder */}
                  {isExpanded && (
                    <div className="pt-2.5 mt-0.5 border-t border-nz-outline-variant/60 flex flex-col gap-1.5">
                      {track.tiers.map((tier) => {
                        const isNext = track.nextTier?.id === tier.id;
                        return (
                          <div
                            key={tier.id}
                            className={`flex items-center justify-between gap-2 text-[11.5px] px-2 py-1 rounded-[var(--nz-radius-sm)] ${
                              tier.unlocked
                                ? 'bg-gold/10 text-nz-on-surface'
                                : isNext
                                  ? 'bg-nz-primary/10 text-nz-on-surface'
                                  : 'text-nz-on-surface-variant'
                            }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0">
                              <Icon
                                name={tier.unlocked ? 'check_circle' : 'radio_button_unchecked'}
                                size={13}
                                className={
                                  tier.unlocked
                                    ? track.isMaxed
                                      ? 'text-gold shrink-0'
                                      : 'text-nz-primary shrink-0'
                                    : isNext
                                      ? 'text-nz-primary/70 shrink-0'
                                      : 'text-nz-outline shrink-0'
                                }
                              />
                              <span className="font-label truncate">
                                {tier.tierNumber}. {tier.title}
                              </span>
                            </span>
                            <span
                              dir={track.unit === 'XP' ? 'ltr' : undefined}
                              className="font-mono text-[10.5px] tabular-nums shrink-0 text-nz-on-surface-variant"
                            >
                              {tier.target.toLocaleString()} {track.unit}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Special & Mastery Badges */}
        {visibleSpecials.length > 0 && (
          <div className="flex flex-col gap-2.5 pt-2">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-label text-[12.5px] font-semibold uppercase tracking-wide text-nz-on-surface-variant">
                {isAr ? 'أوسمة خاصة' : 'Special Badges'}
              </h3>
              <span className="font-mono text-[11px] text-gold tabular-nums">
                {badgeSummary.uniqueUnlockedCount}/{badgeSummary.specialBadges.length}{' '}
                {isAr ? 'مفتوح' : 'unlocked'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {visibleSpecials.map((badge) => {
                const isMastery = badge.rarity === 'mastery';
                return (
                  <div
                    key={badge.id}
                    className={`relative overflow-hidden p-4 rounded-[var(--nz-radius-md)] border flex flex-col gap-2.5 transition-all ${
                      badge.unlocked
                        ? isMastery
                          ? 'nz-card-glow-gold bg-gradient-to-br from-gold/[0.12] via-nz-surface-low to-nz-surface-low border-gold/70 shadow-[0_10px_28px_-14px_rgba(var(--nz-gold-rgb),0.55)]'
                          : 'nz-card-glow bg-gradient-to-br from-nz-primary/[0.08] to-nz-surface-low border-nz-primary/50'
                        : isMastery
                          ? 'bg-nz-surface-low/60 border-gold/30'
                          : 'bg-nz-surface/50 border-nz-outline-variant/65'
                    }`}
                  >
                    {isMastery && (
                      <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-gold/40 via-gold to-gold/40" />
                    )}

                    <div className="flex items-start gap-3">
                      <span
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          badge.unlocked
                            ? isMastery
                              ? 'bg-gold/20 border border-gold/60 text-gold'
                              : 'bg-nz-primary/15 border border-nz-primary/45 text-nz-primary'
                            : isMastery
                              ? 'bg-gold/10 border border-gold/25 text-gold/70'
                              : 'bg-nz-surface-high text-nz-outline'
                        }`}
                      >
                        <Icon name={badge.icon} size={17} />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-[13px] font-semibold text-nz-on-surface truncate">
                            {badge.title}
                          </span>
                          <span
                            className={`font-mono text-[10px] font-semibold uppercase tracking-wide shrink-0 ${
                              isMastery
                                ? badge.unlocked
                                  ? 'text-gold'
                                  : 'text-gold/75'
                                : badge.unlocked
                                  ? 'text-nz-primary'
                                  : 'text-nz-on-surface-variant'
                            }`}
                          >
                            {isMastery
                              ? isAr
                                ? 'إتقان'
                                : 'MASTERY'
                              : isAr
                                ? 'خاص'
                                : 'SPECIAL'}
                          </span>
                        </div>
                        <div className="font-body text-[12px] text-nz-on-surface-variant mt-0.5">
                          {badge.desc}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="flex-1 h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            isMastery ? 'bg-gold' : 'bg-nz-primary'
                          }`}
                          style={{ width: `${badge.pct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                        {badge.progressLabel}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {visibleTracks.length === 0 && visibleSpecials.length === 0 && (
          <EmptyState
            variant="compact"
            icon="award"
            title={isAr ? 'لا توجد أوسمة في هذا التصنيف بعد' : 'No badges in this filter yet'}
            description={
              isAr
                ? 'أكمل مسارات الأوسمة لتظهر هنا.'
                : 'Keep progressing through badge tracks to fill this list.'
            }
          />
        )}
      </section>

      {/* Filterable Activity History Log with +XP Tags */}
      <section className="flex flex-col gap-3 pt-2 border-t border-nz-outline-variant/75">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-baseline gap-2">
            <h2 className="font-display text-[18px] text-nz-on-surface">{isAr ? 'السجل' : 'History'}</h2>
            <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">
              ({filteredActivity.length})
            </span>
          </div>
          <div className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant">
            {activityFilterKinds.map((k) => (
              <button
                key={k}
                type="button"
                aria-pressed={activityFilter === k}
                onClick={() => {
                  setActivityFilter(k);
                  setShowAllActivity(false);
                }}
                className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] capitalize ${
                  activityFilter === k
                    ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                    : 'text-nz-on-surface-variant'
                }`}
              >
                {isAr
                  ? k === 'all'
                    ? 'الكل'
                    : k === 'task'
                      ? 'المهام'
                      : k === 'focus'
                        ? 'التركيز'
                        : k === 'habit'
                          ? 'العادات'
                          : k === 'prayer'
                            ? 'الصلوات'
                            : 'التسبيح'
                  : k}
              </button>
            ))}
          </div>
        </div>

        {filteredActivity.length === 0 ? (
          <EmptyState
            variant="compact"
            tone={activityFilter === 'all' ? 'primary' : 'neutral'}
            icon="activity"
            title={
              activityFilter === 'all'
                ? isAr
                  ? 'لا يوجد نشاط مسجل بعد'
                  : 'No activity recorded yet'
                : isAr
                  ? 'لا يوجد نشاط مسجل في هذه الفئة بعد'
                  : 'No activity recorded in this category yet'
            }
            description={
              activityFilter === 'all'
                ? isAr
                  ? 'أكمل مهمة أو جلسة تركيز أو عادة لتظهر إنجازاتك هنا.'
                  : 'Complete a task, focus session, or habit to start your log.'
                : isAr
                  ? 'اعرض كل الأنشطة لرؤية سجلك الكامل.'
                  : 'Switch back to All to view your full activity history.'
            }
            actionLabel={activityFilter !== 'all' ? (isAr ? 'عرض الكل' : 'Show all activity') : undefined}
            onAction={activityFilter !== 'all' ? () => setActivityFilter('all') : undefined}
          />
        ) : (
          <>
            <div className="divide-y divide-nz-outline-variant/55">
              {visibleActivity.map((entry) => (
                <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Icon
                      name={
                        entry.kind === 'focus'
                          ? entry.xp === 0 ? 'coffee' : 'timer'
                          : entry.kind === 'habit'
                            ? 'spa'
                            : entry.kind === 'prayer' || entry.kind === 'tasbih'
                              ? 'mosque'
                              : 'check_circle'
                      }
                      size={15}
                      className={entry.kind === 'focus' || entry.kind === 'prayer' ? 'text-gold shrink-0' : 'text-nz-primary shrink-0'}
                    />
                    <div className="min-w-0">
                      <div className="font-body text-[13px] text-nz-on-surface truncate">{entry.title}</div>
                      <div className="font-mono text-[11px] text-nz-on-surface-variant">
                        {new Date(entry.timestamp).toLocaleString(isAr ? 'ar-EG' : 'en-US', {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  </div>
                  {entry.xp > 0 ? (
                    <span className="font-mono text-[12px] font-semibold text-nz-primary tabular-nums shrink-0">
                      +{entry.xp} XP
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-nz-on-surface-variant shrink-0">
                      {isAr ? 'مسجل' : 'Logged'}
                    </span>
                  )}
                </div>
              ))}
            </div>

            {filteredActivity.length > 20 && (
              <div className="pt-1 flex justify-center">
                <button
                  type="button"
                  onClick={() => setShowAllActivity((prev) => !prev)}
                  className="nz-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] text-nz-on-surface-variant"
                >
                  <Icon name={showAllActivity ? 'chevron_up' : 'chevron_down'} size={14} />
                  <span>
                    {showAllActivity
                      ? isAr ? 'عرض أقل' : 'Show less'
                      : isAr ? `عرض الكل (${filteredActivity.length})` : `Show all (${filteredActivity.length})`}
                  </span>
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
