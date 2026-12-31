import { useMemo, useState } from 'react';
import { useNazmli } from '../../context/NazmliContext';
import { getWeekStartISO, offsetDateISO } from '../../data/defaults';
import type { ActivityEntry, PrayerKey } from '../../types/nazmli';
import { getHabitWeeklyTarget } from '../../utils/habits';
import { localizeCategory, localizePrayerName, localizePriority } from '../../utils/i18n';
import { EmptyState } from '../EmptyState';
import { Icon } from '../Icon';
import { PageContextBar } from '../PageContextBar';
import { RosetteWatermark } from '../RosetteWatermark';

const PRAYER_ORDER: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

export function AnalyticsView() {
  const { data, levelInfo, setDailyReviewOpen, setActiveView, todayISO } = useNazmli();
  const isAr = data.preferences.language === 'ar';
  const islamic = data.preferences.islamicMode;
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityEntry['kind']>('all');
  const [showAllActivity, setShowAllActivity] = useState(false);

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

  // Unlockable Rewards & Badges with real progress values
  const badges = useMemo(() => {
    const defs: Array<{
      id: string;
      title: string;
      desc: string;
      icon: string;
      current: number;
      target: number;
      islamicOnly?: boolean;
    }> = [
      {
        id: 'b-first-task',
        title: isAr ? 'الخطوة الأولى' : 'First Step',
        desc: isAr ? 'أكمل مهمتك الأولى' : 'Complete your first task',
        icon: 'check_circle',
        current: completedTasks.length,
        target: 1,
      },
      {
        id: 'b-task-finisher',
        title: isAr ? 'منجز المهام' : 'Task Finisher',
        desc: isAr ? 'أكمل ١٠ مهام بنجاح' : 'Complete 10 tasks',
        icon: 'task_alt',
        current: completedTasks.length,
        target: 10,
      },
      {
        id: 'b-deep-worker',
        title: isAr ? 'عمل عميق' : 'Deep Worker',
        desc: isAr ? 'سجل ١٠٠ دقيقة تركيز+' : 'Log 100+ focus minutes',
        icon: 'timer',
        current: totalFocusMin,
        target: 100,
      },
      {
        id: 'b-focus-ten',
        title: isAr ? 'إيقاع ثابت' : 'Rhythm Keeper',
        desc: isAr ? 'أتم ١٠ جلسات تركيز' : 'Finish 10 focus sessions',
        icon: 'flame',
        current: focusSessions.length,
        target: 10,
      },
      {
        id: 'b-habit-builder',
        title: isAr ? 'باني العادات' : 'Habit Builder',
        desc: isAr ? 'سجل ١٤ إنجازاً للعادات' : 'Log 14+ habit check-offs',
        icon: 'spa',
        current: habitSummary.totalLifetime,
        target: 14,
      },
      {
        id: 'b-streak-3',
        title: isAr ? 'سلسلة متواصلة' : 'Streak Holder',
        desc: isAr ? 'حافظ على نشاط ٣ أيام متتالية' : 'Stay active 3 days in a row',
        icon: 'trending_up',
        current: streakStats.streak,
        target: 3,
      },
      {
        id: 'b-dawn-keeper',
        title: isAr ? 'حافظ الفجر' : 'Dawn Keeper',
        desc: isAr ? 'سجل الفجر لمدة ٣ أيام+' : 'Log Fajr across 3+ days',
        icon: 'sunrise',
        current: prayerStats.fajrDays,
        target: 3,
        islamicOnly: true,
      },
      {
        id: 'b-dhikr',
        title: isAr ? 'رفيق الذكر' : 'Dhikr Companion',
        desc: isAr ? 'أتم ٩٩ تسبيحة إجمالاً' : 'Reach 99+ lifetime Tasbih',
        icon: 'mosque',
        current: data.tasbih.totalLifetime,
        target: 99,
        islamicOnly: true,
      },
      {
        id: 'b-steadfast',
        title: isAr ? 'ثابت الخطى' : 'Steadfast',
        desc: isAr ? 'صل إلى ١٬٠٠٠ نقطة XP' : 'Reach 1,000+ total XP',
        icon: 'trophy',
        current: data.xp,
        target: 1000,
      },
    ];
    return defs
      .filter((d) => islamic || !d.islamicOnly)
      .map((d) => ({
        ...d,
        unlocked: d.current >= d.target,
        pct: Math.min(100, Math.round((d.current / Math.max(1, d.target)) * 100)),
      }));
  }, [
    islamic,
    isAr,
    completedTasks.length,
    totalFocusMin,
    focusSessions.length,
    habitSummary.totalLifetime,
    streakStats.streak,
    prayerStats.fajrDays,
    data.tasbih.totalLifetime,
    data.xp,
  ]);

  const unlockedBadgesCount = badges.filter((b) => b.unlocked).length;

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
            value: isAr ? `م ${levelInfo.level}` : `Lv. ${levelInfo.level}`,
            tone: 'gold',
            progress: levelInfo.pct,
          },
          {
            label: isAr ? 'السلسلة' : 'Streak',
            value: isAr ? `${streakStats.streak}ي` : `${streakStats.streak}d`,
            tone: streakStats.streak > 0 ? 'primary' : 'default',
          },
          {
            label: isAr ? 'الأوسمة' : 'Badges',
            value: `${unlockedBadgesCount}/${badges.length}`,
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
            ? 'ملخص شامل لتقدمك في المهام، التركيز، العادات، والأوسمة.'
            : 'Your record across tasks, deep focus, habits, milestones, and activity.'}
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
                  ? `متبقي ${levelInfo.nextLevelXP - levelInfo.currentXP} XP للمستوى ${levelInfo.level + 1} · ${unlockedBadgesCount}/${badges.length} أوسمة مفتوحة`
                  : `${levelInfo.nextLevelXP - levelInfo.currentXP} XP to Level ${levelInfo.level + 1} · ${unlockedBadgesCount}/${badges.length} badges unlocked`}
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
                · {avgFocusMin}{isAr ? 'د معدل' : 'm avg'}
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
              {isAr ? 'المهام المفتوحة:' : 'Open backlog:'}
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
              {isAr ? 'التزام العادات' : 'Habit Streak'}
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

      {/* Rewards & Badges */}
      <section className="flex flex-col gap-3 pt-2 border-t border-nz-outline-variant/75">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-[18px] text-nz-on-surface">{isAr ? 'الأوسمة' : 'Badges'}</h2>
          <span className="font-mono text-[12px] text-gold tabular-nums">
            {unlockedBadgesCount}/{badges.length} {isAr ? 'مكتمل' : 'unlocked'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`p-4 rounded-[var(--nz-radius-md)] border flex flex-col gap-2.5 transition-all ${
                b.unlocked
                  ? 'nz-card-glow-gold bg-nz-surface-low border-gold/55 shadow-[0_8px_24px_-16px_rgba(var(--nz-gold-rgb),0.45)]'
                  : 'bg-nz-surface/50 border-nz-outline-variant/65'
              }`}
            >
              <div className="flex items-start gap-3">
                <span
                  className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                    b.unlocked ? 'bg-gold/15 border border-gold/40 text-gold' : 'bg-nz-surface-high text-nz-outline'
                  }`}
                >
                  <Icon name={b.icon} size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="font-label text-[13px] font-semibold text-nz-on-surface truncate">{b.title}</span>
                    {b.unlocked && <Icon name="check_circle" size={14} className="text-gold shrink-0" />}
                  </div>
                  <div className="font-body text-[12px] text-nz-on-surface-variant mt-0.5">{b.desc}</div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex-1 h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${b.unlocked ? 'bg-gold' : 'bg-nz-primary/70'}`}
                    style={{ width: `${b.pct}%` }}
                  />
                </div>
                <span className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                  {Math.min(b.current, b.target)}/{b.target}
                </span>
              </div>
            </div>
          ))}
        </div>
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
