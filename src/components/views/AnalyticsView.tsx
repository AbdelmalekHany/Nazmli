import { useMemo, useState } from 'react';
import { useNazmli } from '../../context/NazmliContext';
import { offsetDateISO } from '../../data/defaults';
import type { ActivityEntry } from '../../types/nazmli';
import { localizeCategory } from '../../utils/i18n';
import { Icon } from '../Icon';

export function AnalyticsView() {
  const { data, levelInfo, setDailyReviewOpen } = useNazmli();
  const isAr = data.preferences.language === 'ar';
  const [activityFilter, setActivityFilter] = useState<'all' | ActivityEntry['kind']>('all');

  const completedTasks = data.tasks.filter((t) => t.completed);
  const focusSessions = data.sessions.filter((s) => s.mode === 'focus');
  const totalFocusMin = focusSessions.reduce((a, s) => a + s.durationMin, 0);

  // XP source breakdown
  const xpSources = useMemo(() => {
    const sums = { task: 0, focus: 0, habit: 0, prayer: 0 };
    data.activityLog.forEach((a) => {
      if (a.kind === 'task') sums.task += a.xp;
      else if (a.kind === 'focus') sums.focus += a.xp;
      else if (a.kind === 'habit') sums.habit += a.xp;
      else if (a.kind === 'prayer' || a.kind === 'tasbih') sums.prayer += a.xp;
    });
    const total = Math.max(1, sums.task + sums.focus + sums.habit + sums.prayer);
    return [
      { label: isAr ? 'المهام' : 'Tasks', xp: sums.task, pct: Math.round((sums.task / total) * 100), color: 'bg-nz-primary' },
      { label: isAr ? 'التركيز' : 'Focus', xp: sums.focus, pct: Math.round((sums.focus / total) * 100), color: 'bg-gold' },
      { label: isAr ? 'العادات' : 'Habits', xp: sums.habit, pct: Math.round((sums.habit / total) * 100), color: 'bg-nz-primary/65' },
      { label: isAr ? 'الصلوات والذكر' : 'Prayers & Dhikr', xp: sums.prayer, pct: Math.round((sums.prayer / total) * 100), color: 'bg-gold/70' },
    ];
  }, [data.activityLog, isAr]);

  // 7-day focus bar chart
  const weeklyFocusBars = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = offsetDateISO(i - 6);
      const mins = data.sessions.filter((s) => s.date === iso && s.mode === 'focus').reduce((a, s) => a + s.durationMin, 0);
      const [y, m, d] = iso.split('-').map(Number);
      const label = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'short' });
      return { iso, label, mins };
    });
  }, [data.sessions, isAr]);

  const maxBar = Math.max(60, ...weeklyFocusBars.map((b) => b.mins));
  const bestDay = weeklyFocusBars.reduce((best, cur) => (cur.mins > best.mins ? cur : best), weeklyFocusBars[0]);

  const fajrLoggedDays = useMemo(
    () => Object.values(data.prayedByDate).filter((list) => list.includes('fajr')).length,
    [data.prayedByDate]
  );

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

  // Category breakdown
  const categoryBreakdown = useMemo(() => {
    const counts: Record<string, number> = { work: 0, personal: 0, spiritual: 0, study: 0 };
    data.tasks.forEach((t) => {
      counts[t.category] = (counts[t.category] ?? 0) + 1;
    });
    const total = Math.max(1, data.tasks.length);
    return Object.entries(counts).map(([cat, count]) => ({
      cat,
      count,
      pct: Math.round((count / total) * 100),
    }));
  }, [data.tasks]);

  // Rewards & Badges
  const badges = [
    { id: 'b-1', title: isAr ? 'الخطوة الأولى' : 'First Step', desc: isAr ? 'أكمل مهمتك الأولى' : 'Complete your first task', icon: 'check_circle', unlocked: completedTasks.length >= 1 },
    { id: 'b-2', title: isAr ? 'عمل عميق' : 'Deep Worker', desc: isAr ? 'سجل أكثر من ١٠٠ دقيقة تركيز' : 'Log 100+ focus minutes', icon: 'timer', unlocked: totalFocusMin >= 100 },
    { id: 'b-3', title: isAr ? 'حافظ الفجر' : 'Dawn Keeper', desc: isAr ? 'سجل الفجر لمدة ٣ أيام+' : 'Log Fajr across 3+ days', icon: 'sunrise', unlocked: fajrLoggedDays >= 3 },
    { id: 'b-4', title: isAr ? 'ثابت الخطى' : 'Steadfast', desc: isAr ? 'صل إلى ١٬٠٠٠ نقطة XP' : 'Reach 1,000+ total XP', icon: 'trophy', unlocked: data.xp >= 1000 },
  ];

  const filteredActivity = useMemo(
    () =>
      activityFilter === 'all'
        ? data.activityLog
        : data.activityLog.filter((a) => a.kind === activityFilter),
    [data.activityLog, activityFilter]
  );

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Header with Daily Review Action */}
      <header className="pb-4 border-b border-nz-outline-variant/75 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-nz-on-surface">
            {isAr ? 'التحليلات' : 'Analytics'}
          </h1>
          <p className="font-body text-[13px] text-nz-on-surface-variant mt-0.5">
            {isAr
              ? 'تقدم النقاط، إيقاع التركيز، الأوسمة، وسجل النشاط الأخير.'
              : 'XP progress, focus rhythm, badges, and your recent activity log.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setDailyReviewOpen(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold hover:opacity-90 shrink-0"
        >
          <Icon name="calendar_check" size={15} />
          <span>{isAr ? 'المراجعة اليومية' : 'Daily Review'}</span>
        </button>
      </header>

      {/* Level Progression & XP Source Breakdown */}
      <section className="rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant/80 p-5 flex flex-col gap-4 relative overflow-hidden">
        <div className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-gold to-nz-primary" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-full bg-gold/15 border border-gold/45 flex items-center justify-center">
              <Icon name="award" size={16} className="text-gold" />
            </span>
            <div>
              <h2 className="font-display text-[20px] text-nz-on-surface leading-tight">
                {isAr
                  ? `المستوى ${levelInfo.level} · ${levelInfo.titleAr}`
                  : `Level ${levelInfo.level} · ${levelInfo.title}`}
              </h2>
              <p className="font-body text-[12.5px] text-nz-on-surface-variant">
                {isAr
                  ? `متبقي ${levelInfo.nextLevelXP - levelInfo.currentXP} XP للمستوى ${levelInfo.level + 1}`
                  : `${levelInfo.nextLevelXP - levelInfo.currentXP} XP to Level ${levelInfo.level + 1}`}
              </p>
            </div>
          </div>
          <span className="font-mono text-[16px] font-semibold text-gold tabular-nums">
            {data.xp.toLocaleString()} XP
          </span>
        </div>

        <div className="w-full h-2.5 rounded-full bg-nz-surface-highest overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-nz-primary to-gold transition-all"
            style={{ width: `${levelInfo.pct}%` }}
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
          {xpSources.map((src) => (
            <div key={src.label} className="p-3 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/60 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="font-label text-[12px] text-nz-on-surface-variant">{src.label}</span>
                <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">{src.pct}%</span>
              </div>
              <span className="font-display text-[20px] text-nz-on-surface tabular-nums leading-none">
                +{src.xp} XP
              </span>
              <div className="h-1 rounded-full bg-nz-surface-highest overflow-hidden">
                <div className={`h-full ${src.color}`} style={{ width: `${src.pct}%` }} />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Focus & Prayer Rhythm Hairline KPI Strip */}
      <section className="grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-nz-outline-variant/75 border-y border-nz-outline-variant/75 py-4">
        <div className="px-4 py-2">
          <span className="font-label text-[11.5px] uppercase tracking-wider text-nz-on-surface-variant">
            {isAr ? 'أفضل وقت للتركيز' : 'Peak Focus Window'}
          </span>
          <div className="font-display text-[22px] text-nz-on-surface mt-1">{peakFocusWindow}</div>
        </div>
        <div className="px-4 py-2">
          <span className="font-label text-[11.5px] uppercase tracking-wider text-nz-on-surface-variant">
            {isAr ? 'أفضل يوم' : 'Best Day'}
          </span>
          <div className="font-display text-[22px] text-nz-primary mt-1">
            {bestDay?.mins > 0 ? `${bestDay.label} · ${bestDay.mins}${isAr ? 'د' : 'm'}` : isAr ? 'لا بيانات بعد' : 'No data yet'}
          </div>
        </div>
        <div className="px-4 py-2">
          <span className="font-label text-[11.5px] uppercase tracking-wider text-nz-on-surface-variant">
            {isAr ? 'جلسات التركيز' : 'Focus Sessions'}
          </span>
          <div className="font-display text-[22px] text-nz-on-surface mt-1 tabular-nums">{focusSessions.length}</div>
        </div>
        <div className="px-4 py-2">
          <span className="font-label text-[11.5px] uppercase tracking-wider text-nz-on-surface-variant">
            {isAr ? 'أيام الفجر' : 'Fajr On-Time'}
          </span>
          <div className="font-display text-[22px] text-gold mt-1 tabular-nums">
            {fajrLoggedDays} {isAr ? 'أيام' : 'days'}
          </div>
        </div>
      </section>

      {/* Daily Focus Chart & Category Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-[17px] text-nz-on-surface">
              {isAr ? 'دقائق التركيز اليومية' : 'Daily Focus Minutes'}
            </h2>
            <span className="font-mono text-[12px] text-nz-primary tabular-nums">
              {totalFocusMin}{isAr ? 'د إجمالاً' : 'm total'}
            </span>
          </div>
          <div className="h-44 flex items-end justify-between gap-2.5 pt-4 border-b border-nz-outline-variant/65 pb-2">
            {weeklyFocusBars.map((bar) => (
              <div key={bar.iso} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums">
                  {bar.mins > 0 ? `${bar.mins}` : '0'}
                </span>
                <div
                  className={`w-full max-w-[76px] rounded-t-[4px] transition-all ${bar.mins > 0 ? 'bg-nz-primary/80' : 'bg-nz-outline-variant/40'}`}
                  style={{ height: bar.mins > 0 ? `${Math.max(8, Math.round((bar.mins / maxBar) * 100))}%` : '2px' }}
                />
                <span className="font-label text-[11px] text-nz-on-surface-variant">{bar.label}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 flex flex-col gap-3">
          <h2 className="font-display text-[17px] text-nz-on-surface">
            {isAr ? 'توزيع فئات المهام' : 'Task Category Breakdown'}
          </h2>
          <div className="flex flex-col gap-3 pt-2">
            {categoryBreakdown.map((item) => (
              <div key={item.cat} className="flex flex-col gap-1">
                <div className="flex items-center justify-between text-[12.5px]">
                  <span className="font-label capitalize text-nz-on-surface">{localizeCategory(item.cat, isAr)}</span>
                  <span className="font-mono text-nz-on-surface-variant tabular-nums">
                    {item.count} ({item.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-nz-surface-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full ${item.cat === 'spiritual' ? 'bg-gold' : 'bg-nz-primary'}`}
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Rewards & Badges */}
      <section className="flex flex-col gap-3 pt-2 border-t border-nz-outline-variant/75">
        <h2 className="font-display text-[18px] text-nz-on-surface">{isAr ? 'المكافآت والأوسمة' : 'Rewards & Badges'}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {badges.map((b) => (
            <div
              key={b.id}
              className={`p-4 rounded-[var(--nz-radius-md)] border flex items-start gap-3 ${
                b.unlocked
                  ? 'bg-nz-surface-low border-gold/45'
                  : 'bg-nz-surface/45 border-nz-outline-variant/60 opacity-60'
              }`}
            >
              <span
                className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                  b.unlocked ? 'bg-gold/15 text-gold' : 'bg-nz-surface-high text-nz-outline'
                }`}
              >
                <Icon name={b.icon} size={17} />
              </span>
              <div className="min-w-0">
                <div className="font-label text-[13px] font-semibold text-nz-on-surface">{b.title}</div>
                <div className="font-body text-[12px] text-nz-on-surface-variant mt-0.5">{b.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Filterable Activity History Log with +XP Tags */}
      <section className="flex flex-col gap-3 pt-2 border-t border-nz-outline-variant/75">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-[18px] text-nz-on-surface">{isAr ? 'سجل النشاط' : 'Activity History'}</h2>
          <div className="inline-flex flex-wrap items-center gap-1 p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant">
            {(['all', 'task', 'focus', 'habit', 'prayer', 'tasbih'] as const).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setActivityFilter(k)}
                className={`px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] capitalize transition-colors ${
                  activityFilter === k
                    ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                    : 'text-nz-on-surface-variant hover:text-nz-on-surface'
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
          <div className="py-10 text-center border border-dashed border-nz-outline-variant rounded-[var(--nz-radius)] font-body text-[13px] text-nz-on-surface-variant">
            {isAr ? 'لا يوجد نشاط مسجل في هذه الفئة بعد.' : 'No activity recorded yet in this category.'}
          </div>
        ) : (
          <div className="divide-y divide-nz-outline-variant/55">
            {filteredActivity.slice(0, 20).map((entry) => (
              <div key={entry.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Icon
                    name={
                      entry.kind === 'focus'
                        ? 'timer'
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
                      {new Date(entry.timestamp).toLocaleString(isAr ? 'ar-EG' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                    </div>
                  </div>
                </div>
                <span className="font-mono text-[12px] font-semibold text-nz-primary tabular-nums shrink-0">
                  +{entry.xp} XP
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
