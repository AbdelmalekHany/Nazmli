import { useMemo, useState } from 'react';
import { timeStringToMinutes, useNazmli } from '../../context/NazmliContext';
import type { PrayerKey, TaskItem } from '../../types/nazmli';
import { formatHabitSchedule, isHabitScheduledOnDate } from '../../utils/habits';
import { formatCountdown, formatHijriDate } from '../../utils/prayerTimes';
import { localizeCategory } from '../../utils/i18n';
import { EmptyState } from '../EmptyState';
import { Icon } from '../Icon';
import { PageContextBar } from '../PageContextBar';

type TimelineRow =
  | { kind: 'prayer'; id: string; key: PrayerKey; label: string; time: string; min: number }
  | { kind: 'task'; id: string; task: TaskItem; min: number; endMin: number; overlapsPrayer: boolean; overlapsTask: boolean }
  | { kind: 'now'; id: 'now-line'; min: number; time: string }
  | { kind: 'gap'; id: string; startMin: number; endMin: number; durationMin: number; labelTime: string };

function minutesToHHMM(totalMin: number): string {
  const clamped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function formatDuration(mins: number, isAr: boolean): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return isAr ? `${m}د` : `${m}m`;
  if (m === 0) return isAr ? `${h}س` : `${h}h`;
  return isAr ? `${h}س ${m}د` : `${h}h ${m}m`;
}

export function TodayView() {
  const {
    data,
    prayers,
    nowMinutes,
    todayISO,
    toggleTask,
    updateTask,
    markTaskFailed,
    togglePrayerLogged,
    toggleTaskSubtask,
    addTaskSubtask,
    toggleHabitDate,
    setHabitCalendarId,
    setTaskDetailsId,
    openAddTaskModal,
    setTimerTaskId,
    setActiveView,
    dayCompanion,
    dayOrganizationPlan,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dropTargetKey, setDropTargetKey] = useState<string | null>(null);
  const [quickSubtask, setQuickSubtask] = useState('');
  const prayedToday = data.prayedByDate[todayISO] ?? [];
  const visibleHabits = useMemo(
    () =>
      data.habits.filter((h) => (h.spiritual && !data.preferences.islamicMode ? false : true)),
    [data.habits, data.preferences.islamicMode]
  );
  const todayHabits = useMemo(
    () => visibleHabits.filter((h) => isHabitScheduledOnDate(h, todayISO)),
    [visibleHabits, todayISO]
  );
  const todayHabitsDone = useMemo(
    () => todayHabits.filter((h) => h.completedDates.includes(todayISO)).length,
    [todayHabits, todayISO]
  );
  const todayHabitsPct =
    todayHabits.length > 0 ? Math.round((todayHabitsDone / todayHabits.length) * 100) : 0;
  const todayLabel = new Date().toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });
  const hijri = formatHijriDate(data.preferences.language);

  const todayTasks = useMemo(
    () =>
      data.tasks
        .filter((t) => t.dueDate === todayISO)
        .sort((a, b) => (a.startTime ?? '23:59').localeCompare(b.startTime ?? '23:59')),
    [data.tasks, todayISO]
  );

  const timedTasks = useMemo(() => todayTasks.filter((t) => Boolean(t.startTime)), [todayTasks]);
  const flexibleTasks = useMemo(() => todayTasks.filter((t) => !t.startTime), [todayTasks]);

  const activeTask = useMemo(() => {
    if (selectedTaskId) {
      const found = todayTasks.find((t) => t.id === selectedTaskId);
      if (found) return found;
    }
    return todayTasks.find((t) => !t.completed && !t.failed) ?? todayTasks[0] ?? null;
  }, [todayTasks, selectedTaskId]);

  const doneCount = todayTasks.filter((t) => t.completed).length;
  const totalScheduledMin = useMemo(
    () => todayTasks.reduce((acc, t) => acc + Math.max(0, Number(t.durationMin) || 0), 0),
    [todayTasks]
  );
  const donePct = todayTasks.length ? Math.round((doneCount / todayTasks.length) * 100) : 0;

  const timelineRows = useMemo<TimelineRow[]>(() => {
    const prayerSlots: Array<{ kind: 'prayer'; id: string; key: PrayerKey; label: string; time: string; min: number }> = [];
    if (data.preferences.islamicMode) {
      const defs: Array<{ key: PrayerKey; label: string; time: string }> = [
        { key: 'fajr', label: isAr ? 'الفجر' : 'Fajr', time: prayers.fajr },
        { key: 'dhuhr', label: isAr ? 'الظهر' : 'Dhuhr', time: prayers.dhuhr },
        { key: 'asr', label: isAr ? 'العصر' : 'Asr', time: prayers.asr },
        { key: 'maghrib', label: isAr ? 'المغرب' : 'Maghrib', time: prayers.maghrib },
        { key: 'isha', label: isAr ? 'العشاء' : 'Isha', time: prayers.isha },
      ];
      defs.forEach((s) => {
        prayerSlots.push({
          kind: 'prayer',
          id: `p-${s.key}`,
          key: s.key,
          label: s.label,
          time: s.time,
          min: timeStringToMinutes(s.time),
        });
      });
    }

    const taskEntries = timedTasks.map((t) => {
      const min = timeStringToMinutes(t.startTime!);
      const endMin = min + Math.max(5, Number(t.durationMin) || 30);
      return { task: t, min, endMin };
    });

    const base: Array<Exclude<TimelineRow, { kind: 'gap' }>> = [];

    prayerSlots.forEach((p) => base.push(p));

    taskEntries.forEach((entry, idx) => {
      const overlapsPrayer =
        !entry.task.completed &&
        !entry.task.failed &&
        prayerSlots.some((p) => entry.min < p.min + 15 && entry.endMin > p.min);
      const overlapsTask =
        !entry.task.completed &&
        !entry.task.failed &&
        taskEntries.some(
          (other, oIdx) =>
            oIdx !== idx &&
            !other.task.completed &&
            !other.task.failed &&
            entry.min < other.endMin &&
            entry.endMin > other.min
        );

      base.push({
        kind: 'task',
        id: entry.task.id,
        task: entry.task,
        min: entry.min,
        endMin: entry.endMin,
        overlapsPrayer,
        overlapsTask,
      });
    });

    if (base.length > 0) {
      base.push({
        kind: 'now',
        id: 'now-line',
        min: nowMinutes,
        time: minutesToHHMM(nowMinutes),
      });
    }

    base.sort((a, b) => {
      if (a.min !== b.min) return a.min - b.min;
      const order = { prayer: 0, now: 1, task: 2, gap: 3 };
      return order[a.kind] - order[b.kind];
    });

    // Inject interactive open-window gap slots when >= 40m free (including immediately after Now)
    const withGaps: TimelineRow[] = [];
    for (let i = 0; i < base.length; i++) {
      const curr = base[i];
      withGaps.push(curr);
      const next = base[i + 1];
      if (!next) continue;

      const currEnd =
        curr.kind === 'task'
          ? curr.endMin
          : curr.kind === 'prayer'
            ? curr.min + 15
            : Math.ceil(curr.min / 5) * 5;
      const gapMin = next.min - currEnd;

      const isUsefulGap =
        gapMin >= 40 &&
        next.kind !== 'now' &&
        currEnd >= 6 * 60 &&
        next.min <= 23 * 60 + 30;

      if (isUsefulGap) {
        withGaps.push({
          kind: 'gap',
          id: `gap-${currEnd}-${next.min}`,
          startMin: currEnd,
          endMin: next.min,
          durationMin: gapMin,
          labelTime: minutesToHHMM(currEnd),
        });
      }
    }

    return withGaps;
  }, [data.preferences.islamicMode, prayers, timedTasks, isAr, nowMinutes]);

  const scheduleToTime = (taskId: string, timeStr: string, contextLabel: string) => {
    updateTask(taskId, { startTime: timeStr });
    setSelectedTaskId(taskId);
    showToast(
      isAr ? `تمت الجدولة ${contextLabel} (${timeStr})` : `Scheduled ${contextLabel} (${timeStr})`,
      'success'
    );
  };

  // Busy blocks helper (prayers + fixed tasks) for conflict resolution & auto-scheduling
  const getBusyIntervals = (excludeTaskId?: string) => {
    const busy: Array<{ start: number; end: number }> = [];
    if (data.preferences.islamicMode) {
      [prayers.fajr, prayers.dhuhr, prayers.asr, prayers.maghrib, prayers.isha].forEach((t) => {
        const start = timeStringToMinutes(t);
        busy.push({ start, end: start + 20 });
      });
    }
    timedTasks.forEach((task) => {
      if (task.completed || task.failed || task.id === excludeTaskId || !task.startTime) return;
      const start = timeStringToMinutes(task.startTime);
      busy.push({ start, end: start + Math.max(5, Number(task.durationMin) || 30) });
    });
    return busy.sort((a, b) => a.start - b.start);
  };

  const findEarliestSlot = (
    durationMin: number,
    earliestStart: number,
    busy: Array<{ start: number; end: number }>,
    latestEnd = 23 * 60 + 30
  ): number | null => {
    let cursor = Math.ceil(earliestStart / 5) * 5;
    for (const block of busy) {
      if (block.end <= cursor) continue;
      if (cursor + durationMin <= block.start) return cursor;
      cursor = Math.max(cursor, Math.ceil(block.end / 5) * 5);
    }
    return cursor + durationMin <= latestEnd ? cursor : null;
  };

  const freeMinBeforeNextPrayer = useMemo(() => {
    if (!data.preferences.islamicMode) return null;
    const nextPrayerMin = timeStringToMinutes(prayers.nextPrayer.time);
    if (nextPrayerMin <= nowMinutes) return null;
    const busyTasks = timedTasks
      .filter((t) => !t.completed && !t.failed && t.startTime)
      .map((t) => {
        const start = Math.max(nowMinutes, timeStringToMinutes(t.startTime!));
        const end = Math.min(nextPrayerMin, timeStringToMinutes(t.startTime!) + Math.max(5, t.durationMin));
        return { start, end };
      })
      .filter((b) => b.end > b.start)
      .sort((a, b) => a.start - b.start);
    let occupied = 0;
    let lastEnd = nowMinutes;
    for (const b of busyTasks) {
      if (b.start >= lastEnd) {
        occupied += b.end - b.start;
        lastEnd = b.end;
      } else if (b.end > lastEnd) {
        occupied += b.end - lastEnd;
        lastEnd = b.end;
      }
    }
    return Math.max(0, nextPrayerMin - nowMinutes - occupied);
  }, [data.preferences.islamicMode, prayers.nextPrayer.time, nowMinutes, timedTasks]);

  const resolveTaskConflict = (task: TaskItem) => {
    const prevTime = task.startTime;
    const currentStart = task.startTime ? timeStringToMinutes(task.startTime) : nowMinutes;
    const dur = Math.max(5, Number(task.durationMin) || 30);
    const busy = getBusyIntervals(task.id);
    const slot =
      findEarliestSlot(dur, currentStart + 5, busy) ??
      findEarliestSlot(dur, nowMinutes, busy);
    if (slot === null) {
      showToast(
        isAr ? 'لا توجد فترة فارغة كافية اليوم.' : 'No free window left today for this task.',
        'warning'
      );
      return;
    }
    const nextTime = minutesToHHMM(slot);
    updateTask(task.id, { startTime: nextTime });
    showToast(
      isAr ? `تم نقل "${task.title}" إلى ${nextTime}` : `Shifted "${task.title}" to ${nextTime}`,
      'success',
      {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        onUndo: () => updateTask(task.id, { startTime: prevTime }),
      }
    );
  };

  const pendingFlexibleTasks = useMemo(
    () =>
      flexibleTasks
        .filter((t) => !t.completed && !t.failed)
        .sort((a, b) => {
          const score = (p: TaskItem['priority']) => (p === 'high' ? 3 : p === 'medium' ? 2 : 1);
          return score(b.priority) - score(a.priority);
        }),
    [flexibleTasks]
  );

  const autoScheduleFlexible = () => {
    if (pendingFlexibleTasks.length === 0) return;
    const workStart = timeStringToMinutes(data.workingHours.start || '09:00');
    const earliest = Math.max(workStart, nowMinutes + 5);
    const busy = getBusyIntervals();
    const placed: Array<{ id: string; time: string }> = [];

    for (const task of pendingFlexibleTasks) {
      const dur = Math.max(5, Number(task.durationMin) || 30);
      const slot = findEarliestSlot(dur, earliest, busy);
      if (slot === null) continue;
      placed.push({ id: task.id, time: minutesToHHMM(slot) });
      busy.push({ start: slot, end: slot + dur + 5 });
      busy.sort((a, b) => a.start - b.start);
    }

    if (placed.length === 0) {
      showToast(
        isAr ? 'لا توجد مساحات فارغة متبقية اليوم.' : 'No open slots left today to place flexible tasks.',
        'warning'
      );
      return;
    }

    placed.forEach((p) => updateTask(p.id, { startTime: p.time }));
    showToast(
      isAr
        ? `تمت جدولة ${placed.length} مهمة تلقائياً حول الصلوات والمهام الثابتة`
        : `Auto-scheduled ${placed.length} task${placed.length === 1 ? '' : 's'} around prayers & fixed blocks`,
      'success',
      {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        onUndo: () => placed.forEach((p) => updateTask(p.id, { startTime: undefined })),
      }
    );
  };

  return (
    <div className="w-full h-full min-h-0 flex flex-col overflow-y-auto lg:overflow-hidden">
      {/* Unified Page Header */}
      <PageContextBar
        title={isAr ? 'اليوم' : 'Today'}
        icon="today"
        stats={[
          {
            label: isAr ? 'الإنجاز' : 'Done',
            value: `${doneCount}/${todayTasks.length}`,
            tone: todayTasks.length > 0 && doneCount === todayTasks.length ? 'gold' : 'primary',
            progress: donePct,
          },
          {
            label: isAr ? 'الوقت المخطط' : 'Planned',
            value: totalScheduledMin > 0 ? formatDuration(totalScheduledMin, isAr) : isAr ? '0د' : '0m',
          },
          ...(todayHabits.length > 0
            ? [
                {
                  label: isAr ? 'العادات' : 'Habits',
                  value: `${todayHabitsDone}/${todayHabits.length}`,
                  tone: todayHabitsPct >= 100 ? ('gold' as const) : ('default' as const),
                  progress: todayHabitsPct,
                },
              ]
            : []),
          ...(data.preferences.islamicMode
            ? [
                {
                  label: isAr ? prayers.nextPrayer.labelAr : prayers.nextPrayer.label,
                  value: isAr
                    ? `بعد ${formatCountdown(prayers.nextPrayer.minutesUntil, true)}`
                    : `in ${formatCountdown(prayers.nextPrayer.minutesUntil, false)}`,
                  tone: 'gold' as const,
                },
              ]
            : []),
        ]}
        actions={
          <>
            {activeTask && !activeTask.completed && !activeTask.failed && (
              <button
                type="button"
                onClick={() => {
                  setTimerTaskId(activeTask.id);
                  setActiveView('pomodoro');
                }}
                className="nz-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:text-nz-primary font-label text-[12.5px] font-medium whitespace-nowrap shrink-0"
              >
                <Icon name="play_arrow" size={14} />
                <span className="hidden sm:inline">{isAr ? 'بدء التركيز' : 'Start Focus'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => openAddTaskModal(todayISO)}
              className="nz-btn-glow inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold whitespace-nowrap shrink-0"
            >
              <Icon name="add" size={15} />
              <span>{isAr ? 'إضافة مهمة' : 'Add Task'}</span>
            </button>
          </>
        }
      >
        <span className="text-nz-on-surface font-medium">{todayLabel}</span>
        {data.preferences.islamicMode && (
          <>
            <span className="text-nz-outline/65" aria-hidden="true">·</span>
            <span>{hijri}</span>
          </>
        )}
        <span className="xl:hidden text-nz-outline/65" aria-hidden="true">·</span>
        <span className="xl:hidden tabular-nums">
          <span className="text-nz-on-surface font-medium">{doneCount}</span>/{todayTasks.length}{' '}
          {isAr ? 'مكتملة' : 'done'} ({donePct}%)
        </span>
        {todayTasks.length > 0 && doneCount === todayTasks.length && (
          <>
            <span className="text-nz-outline/65" aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-gold">
              <Icon name="check_circle" size={13} />
              {isAr ? 'أنجزت مهام اليوم' : 'All done'}
            </span>
          </>
        )}
      </PageContextBar>

      {/* Full-Width Split Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 lg:min-h-0 lg:overflow-hidden">
        {/* LEFT: Spatial Day Timeline */}
        <section className="lg:col-span-7 xl:col-span-8 flex flex-col min-w-0 lg:min-h-0 lg:overflow-hidden lg:pe-6 py-4 lg:border-e border-nz-outline-variant/75">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 mb-3">
            <span className="font-label text-[12.5px] font-semibold text-nz-on-surface-variant">
              {isAr ? 'الجدول' : 'Schedule'}
            </span>
            <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">
              {freeMinBeforeNextPrayer !== null && (
                <span className="text-gold me-2">
                  {isAr
                    ? `${formatDuration(freeMinBeforeNextPrayer, true)} متاحة قبل ${prayers.nextPrayer.labelAr} ·`
                    : `${formatDuration(freeMinBeforeNextPrayer, false)} free before ${prayers.nextPrayer.label} ·`}
                </span>
              )}
              {isAr
                ? `${timedTasks.length} مهام مجدولة`
                : `${timedTasks.length} timed`}
            </span>
          </div>

          {timelineRows.length === 0 ? (
            <EmptyState
              icon="today"
              title={isAr ? 'لا توجد مهام مجدولة اليوم بعد' : 'Nothing scheduled yet today'}
              description={isAr ? 'أضف مهمة بوقت محدد لبناء خطة يومك.' : 'Add a timed task to build your day plan.'}
              actionLabel={isAr ? 'إضافة أول مهمة' : 'Add first task'}
              actionIcon="add"
              onAction={() => openAddTaskModal(todayISO)}
              className="flex-1"
            />
          ) : (
            <div className="flex-1 lg:min-h-0 lg:overflow-y-auto pe-1 -me-1">
              <div className="relative min-h-full flex flex-col justify-between gap-0">
                {/* Soft gradient vertical spine with gentle traveling shimmer (8px px-2 + 50px time + 16px gap + 7px half-dot = 81px) */}
                <div
                  className="absolute start-[81px] top-4 bottom-4 w-px bg-gradient-to-b from-nz-primary/40 via-nz-outline-variant/55 to-nz-outline-variant/25 nz-spine-flow"
                  aria-hidden="true"
                />

              {timelineRows.map((row) => {
                if (row.kind === 'now') {
                  return (
                    <div
                      key={row.id}
                      className="relative shrink-0 flex items-center gap-4 py-2 px-2 select-none"
                      aria-label={isAr ? `الوقت الآن ${row.time}` : `Current time ${row.time}`}
                    >
                      <span className="w-[50px] text-end font-mono text-[11.5px] font-semibold text-nz-primary tabular-nums shrink-0">
                        {row.time}
                      </span>
                      <span className="relative z-10 w-3.5 h-3.5 rounded-full bg-nz-primary nz-now-pulse shrink-0" />
                      <div className="flex-1 flex items-center gap-2.5">
                        <div className="h-px flex-1 bg-gradient-to-r from-nz-primary/65 via-nz-primary/25 to-transparent rtl:bg-gradient-to-l nz-now-beam" />
                        <span className="font-label text-[10.5px] font-semibold uppercase tracking-[0.12em] text-nz-primary/90 shrink-0">
                          {isAr ? 'الآن' : 'Now'}
                        </span>
                      </div>
                    </div>
                  );
                }

                if (row.kind === 'gap') {
                  const isDrop = dropTargetKey === row.id;
                  return (
                    <div
                      key={row.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropTargetKey !== row.id) setDropTargetKey(row.id);
                      }}
                      onDragLeave={() => {
                        if (dropTargetKey === row.id) setDropTargetKey(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const taskId = e.dataTransfer.getData('text/plain') || dragTaskId;
                        setDropTargetKey(null);
                        setDragTaskId(null);
                        if (!taskId) return;
                        scheduleToTime(taskId, row.labelTime, isAr ? 'في هذا الوقت' : 'into open window');
                      }}
                      className={`group relative flex-1 min-h-[38px] flex items-center gap-4 py-1.5 px-2 rounded-[var(--nz-radius)] transition-all duration-200 ${
                        isDrop ? 'bg-nz-primary/12 ring-1 ring-inset ring-nz-primary/50' : 'hover:bg-nz-surface/20'
                      }`}
                    >
                      <span className="w-[50px] shrink-0" aria-hidden="true" />
                      <span className="w-3.5 flex items-center justify-center shrink-0" aria-hidden="true">
                        <span className={`w-1 h-1 rounded-full transition-colors ${isDrop ? 'bg-nz-primary' : 'bg-nz-outline-variant/65'}`} />
                      </span>
                      <div className="flex-1 flex items-center gap-3 min-w-0">
                        <span className={`font-mono text-[11px] tabular-nums transition-colors ${isDrop ? 'text-nz-primary font-semibold' : 'text-nz-outline/75 group-hover:text-nz-on-surface-variant'}`}>
                          {isDrop
                            ? isAr
                              ? `إفلات عند الساعة ${row.labelTime}`
                              : `Drop to place at ${row.labelTime}`
                            : isAr
                              ? `${formatDuration(row.durationMin, true)} متاح`
                              : `${formatDuration(row.durationMin, false)} open`}
                        </span>
                        <div className="h-px flex-1 border-b border-dotted border-nz-outline-variant/35 group-hover:border-nz-outline-variant/65 transition-colors" />
                        <button
                          type="button"
                          onClick={() => openAddTaskModal(todayISO, row.labelTime)}
                          className="nz-link-pill opacity-0 group-hover:opacity-100 focus:opacity-100 px-2 py-0.5 text-[11px] font-label text-nz-on-surface-variant hover:text-nz-primary transition-all duration-150 shrink-0"
                        >
                          {isAr ? `+ إضافة ${row.labelTime}` : `+ Schedule ${row.labelTime}`}
                        </button>
                      </div>
                    </div>
                  );
                }

                if (row.kind === 'prayer') {
                  const isPrayed = prayedToday.includes(row.key);
                  const isPast = nowMinutes >= row.min;
                  const isNext = prayers.nextPrayer.key === row.key;
                  const isDrop = dropTargetKey === row.id;
                  return (
                    <div
                      key={row.id}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropTargetKey !== row.id) setDropTargetKey(row.id);
                      }}
                      onDragLeave={() => {
                        if (dropTargetKey === row.id) setDropTargetKey(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const taskId = e.dataTransfer.getData('text/plain') || dragTaskId;
                        setDropTargetKey(null);
                        setDragTaskId(null);
                        if (!taskId) return;
                        const targetTime = minutesToHHMM(row.min + 20);
                        scheduleToTime(taskId, targetTime, isAr ? `بعد ${row.label}` : `after ${row.label}`);
                      }}
                      className={`relative shrink-0 flex items-center gap-4 py-3 px-2 rounded-[var(--nz-radius-md)] transition-all duration-200 ${
                        isDrop
                          ? 'bg-nz-primary/14 ring-1 ring-inset ring-nz-primary/60'
                          : isNext
                            ? 'bg-gold/[0.06] ring-1 ring-inset ring-gold/25'
                            : isPast && isPrayed
                              ? 'opacity-65 hover:opacity-100 hover:bg-nz-surface/25'
                              : 'hover:bg-nz-surface/25'
                      }`}
                    >
                      <span
                        className={`w-[50px] text-end font-mono text-[12px] tabular-nums shrink-0 ${
                          isNext ? 'text-gold font-semibold' : 'text-nz-on-surface-variant/85'
                        }`}
                      >
                        {row.time}
                      </span>
                      <span
                        className={`relative z-10 w-3.5 h-3.5 rounded-full flex items-center justify-center shrink-0 border transition-all duration-200 ${
                          isPrayed
                            ? 'bg-nz-primary border-nz-primary nz-check-pop'
                            : isNext
                              ? 'bg-gold border-gold'
                              : 'bg-nz-bg border-nz-outline-variant/80'
                        }`}
                      >
                        {isPrayed && <Icon name="check" size={8} strokeWidth={3.2} className="text-nz-on-primary" />}
                      </span>
                      <div className="flex-1 min-w-0 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <Icon
                            name="mosque"
                            size={14}
                            className={isPrayed ? 'text-nz-primary/90' : isNext ? 'text-gold' : 'text-nz-outline/80'}
                          />
                          <span
                            className={`font-label text-[13.5px] font-medium ${
                              isNext ? 'text-gold' : isPrayed ? 'text-nz-primary/90' : 'text-nz-on-surface'
                            }`}
                          >
                            {row.label}
                          </span>
                          {isNext && (
                            <span className="font-mono text-[11.5px] text-gold/90 tabular-nums">
                              ·{' '}
                              {isAr
                                ? `بعد ${formatCountdown(prayers.nextPrayer.minutesUntil, true)}`
                                : `in ${formatCountdown(prayers.nextPrayer.minutesUntil, false)}`}
                            </span>
                          )}
                        </div>

                        {isPast ? (
                          <button
                            type="button"
                            aria-pressed={isPrayed}
                            onClick={() => togglePrayerLogged(row.key)}
                            className={`nz-choice-btn px-2.5 py-1 rounded-full font-label text-[11.5px] font-medium shrink-0 inline-flex items-center gap-1 ${
                              isPrayed
                                ? 'nz-prayer-pop bg-nz-primary/14 text-nz-primary border border-nz-primary/35'
                                : 'bg-nz-surface/70 border border-transparent text-nz-on-surface-variant hover:bg-nz-primary/14 hover:text-nz-primary hover:border-nz-primary/35'
                            }`}
                          >
                            {isPrayed && <Icon name="check" size={11} strokeWidth={2.6} className="nz-check-pop" />}
                            <span>{isPrayed ? (isAr ? 'تمت الصلاة' : 'Prayed') : isAr ? 'تسجيل الصلاة' : 'Mark prayed'}</span>
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-nz-outline/80 shrink-0">
                            {isAr ? 'إيقاف ١٥د' : 'Pause 15m'}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                }

                const t = row.task;
                const isSelected = activeTask?.id === t.id;
                const isDrop = dropTargetKey === row.id && dragTaskId !== t.id;
                const hasConflict = row.overlapsPrayer || row.overlapsTask;
                const missedInsight = dayCompanion.missedTimedTasks.find((m) => m.task.id === t.id);
                const endLabel = minutesToHHMM(row.endMin);
                const accentBarColor = t.completed
                  ? 'bg-nz-outline-variant/50'
                  : t.failed || missedInsight
                    ? 'bg-nz-secondary'
                    : t.priority === 'high'
                      ? 'bg-nz-secondary'
                      : t.priority === 'medium'
                        ? 'bg-nz-primary'
                        : 'bg-nz-outline';

                return (
                  <div
                    key={row.id}
                    draggable
                    onClick={() => setSelectedTaskId(t.id)}
                    onDragStart={(e) => {
                      setDragTaskId(t.id);
                      e.dataTransfer.setData('text/plain', t.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDragTaskId(null);
                      setDropTargetKey(null);
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dropTargetKey !== row.id) setDropTargetKey(row.id);
                    }}
                    onDragLeave={() => {
                      if (dropTargetKey === row.id) setDropTargetKey(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      const draggedId = e.dataTransfer.getData('text/plain') || dragTaskId;
                      setDropTargetKey(null);
                      setDragTaskId(null);
                      if (!draggedId || draggedId === t.id) return;
                      scheduleToTime(draggedId, t.startTime!, isAr ? `الساعة ${t.startTime}` : `to ${t.startTime}`);
                    }}
                    className={`group relative shrink-0 flex items-center gap-4 py-3 px-2 rounded-[var(--nz-radius-md)] transition-all duration-200 cursor-pointer active:cursor-grabbing ${
                      isDrop
                        ? 'bg-nz-primary/14 ring-1 ring-inset ring-nz-primary/65'
                        : isSelected
                          ? 'bg-nz-surface/90 ring-1 ring-inset ring-nz-primary/35'
                          : t.completed
                            ? 'opacity-55 hover:opacity-95 hover:bg-nz-surface/25'
                            : 'hover:bg-nz-surface/45'
                    }`}
                  >
                    {/* Start / end time stack */}
                    <div className="w-[50px] flex flex-col items-end shrink-0 tabular-nums leading-tight">
                      <span className="font-mono text-[12px] font-medium text-nz-on-surface/90">
                        {t.startTime}
                      </span>
                      <span className="font-mono text-[10.5px] text-nz-outline/70">
                        {endLabel}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleTask(t.id);
                      }}
                      aria-label={
                        t.completed
                          ? isAr ? 'إلغاء الإتمام' : 'Mark incomplete'
                          : isAr ? 'إتمام المهمة' : 'Mark complete'
                      }
                      className={`nz-dot-glow relative z-10 w-3.5 h-3.5 rounded-full shrink-0 border flex items-center justify-center ${
                        t.completed
                          ? 'nz-dot-checked-glow bg-nz-primary border-nz-primary text-nz-on-primary nz-check-pop'
                          : t.failed
                            ? 'bg-nz-secondary-container border-nz-secondary'
                            : 'bg-nz-bg border-nz-primary/65 hover:border-nz-primary hover:bg-nz-primary/18'
                      }`}
                    >
                      {t.completed && <Icon name="check" size={9} strokeWidth={3} />}
                    </button>

                    <div className="flex-1 min-w-0 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${accentBarColor}`} aria-hidden="true" />
                        <div className="flex flex-col min-w-0">
                          <span
                            className={`font-body text-[13.5px] font-medium truncate transition-colors ${
                              t.completed
                                ? 'line-through text-nz-on-surface-variant'
                                : t.failed
                                  ? 'text-nz-secondary line-through'
                                  : 'text-nz-on-surface'
                            }`}
                          >
                            {t.title}
                          </span>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-nz-on-surface-variant/80">
                            <span>
                              {formatDuration(t.durationMin, isAr)} · {localizeCategory(t.category, isAr)}
                            </span>
                            {t.failed && <span className="text-nz-secondary">· {isAr ? 'فائتة' : 'missed'}</span>}
                            {missedInsight && !t.failed && (
                              <span className="text-nz-secondary font-medium">
                                · {isAr ? `فات موعدها منذ ${missedInsight.lateByMin}د` : `${missedInsight.lateByMin}m overdue`}
                              </span>
                            )}
                            {hasConflict && (
                              <span className="inline-flex items-center gap-1 text-gold/90">
                                ·{' '}
                                <Icon name="warning" size={11} />
                                {row.overlapsPrayer
                                  ? isAr
                                    ? 'يتقاطع مع الصلاة'
                                    : 'Overlaps prayer'
                                  : isAr
                                    ? 'تعارض زمني'
                                    : 'Overlaps task'}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {missedInsight && !t.completed && !t.failed && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (missedInsight.suggestedSlot) {
                                updateTask(t.id, {
                                  dueDate: todayISO,
                                  startTime: missedInsight.suggestedSlot,
                                  failed: false,
                                });
                                showToast(
                                  isAr
                                    ? `تم نقل المهمة إلى ${missedInsight.suggestedSlot}`
                                    : `Moved task to ${missedInsight.suggestedSlot}`,
                                  'success'
                                );
                              } else {
                                updateTask(t.id, {
                                  dueDate: dayOrganizationPlan.tomorrowISO,
                                  startTime: undefined,
                                  failed: false,
                                });
                                showToast(
                                  isAr ? 'تم تأجيل المهمة للغد' : 'Moved task to tomorrow',
                                  'info'
                                );
                              }
                            }}
                            className="nz-btn-secondary px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-secondary/45 font-label text-[11px] font-semibold text-nz-secondary"
                          >
                            {missedInsight.suggestedSlot
                              ? isAr
                                ? `نقل إلى ${missedInsight.suggestedSlot}`
                                : `Move to ${missedInsight.suggestedSlot}`
                              : isAr
                                ? 'للغد'
                                : 'Tomorrow'}
                          </button>
                        )}
                        {hasConflict && !t.completed && !t.failed && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              resolveTaskConflict(t);
                            }}
                            className="nz-btn-gold px-2 py-1 rounded-[var(--nz-radius-sm)] bg-gold/15 border border-gold/40 font-label text-[11px] font-semibold text-gold"
                          >
                            {isAr ? 'إصلاح الوقت' : 'Resolve'}
                          </button>
                        )}
                        {!t.completed && !t.failed && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setTimerTaskId(t.id);
                              setActiveView('pomodoro');
                            }}
                            title={isAr ? 'بدء التركيز على هذه المهمة' : 'Focus on this task'}
                            aria-label={isAr ? 'بدء التركيز على هذه المهمة' : 'Focus on this task'}
                            className="nz-icon-btn opacity-0 group-hover:opacity-100 focus:opacity-100 w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-primary/15 border border-transparent text-nz-primary flex items-center justify-center"
                          >
                            <Icon name="play_arrow" size={13} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setTaskDetailsId(t.id);
                          }}
                          className="nz-link-pill font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary px-2 py-1"
                        >
                          {isAr ? 'التفاصيل' : 'Details'}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: Inspector Panel (Active Task, Flexible Queue, Today's Habits) */}
        <aside className="lg:col-span-5 xl:col-span-4 lg:ps-6 py-4 flex flex-col min-w-0 lg:min-h-0 lg:overflow-y-auto divide-y divide-nz-outline-variant/75 border-t lg:border-t-0 border-nz-outline-variant/75">
          {/* Active Task */}
          <section className="relative pb-3.5 flex flex-col gap-2">
            {activeTask && !activeTask.completed && !activeTask.failed && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-2 inset-x-0 h-24 bg-[radial-gradient(ellipse_44%_40%_at_50%_46%,rgba(var(--nz-accent-rgb),0.1)_0%,rgba(var(--nz-accent-rgb),0.03)_55%,transparent_100%)]"
              />
            )}
            <div className="relative flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-label text-[12.5px] font-semibold text-nz-primary">
                {activeTask && !activeTask.completed && !activeTask.failed && (
                  <span className="w-1.5 h-1.5 rounded-full bg-nz-primary nz-focus-dot-live" aria-hidden="true" />
                )}
                {isAr ? 'المهمة المحددة' : 'Active Task'}
              </span>
              {activeTask && (
                <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">
                  {activeTask.startTime ?? (isAr ? 'مرنة' : 'Flexible')} · {formatDuration(activeTask.durationMin, isAr)}
                </span>
              )}
            </div>

            {!activeTask ? (
              <EmptyState
                variant="compact"
                icon="check_circle"
                title={isAr ? 'لا توجد مهمة نشطة لليوم' : 'No active task for today'}
                description={
                  isAr
                    ? 'اختر مهمة من الجدول أو أضف مهمة جديدة.'
                    : 'Select a task from the schedule or add one.'
                }
                actionLabel={isAr ? 'إضافة مهمة' : 'Add task'}
                actionIcon="add"
                onAction={() => openAddTaskModal(todayISO)}
                className="!py-4"
              />
            ) : (
              <>
                <h2 className="font-display text-[20px] leading-snug text-nz-on-surface">
                  {activeTask.title}
                </h2>
                {activeTask.notes && (
                  <p className="font-body text-[13px] text-nz-on-surface-variant leading-relaxed">
                    {activeTask.notes}
                  </p>
                )}

                {activeTask.subtasks && activeTask.subtasks.length > 0 && (
                  <div className="flex flex-col gap-1.5 pt-1">
                    {activeTask.subtasks.map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => toggleTaskSubtask(activeTask.id, st.id)}
                        className="nz-row-glow flex items-center gap-2.5 py-1 px-1.5 -mx-1.5 rounded-[var(--nz-radius-sm)] hover:bg-nz-surface/65 text-start group transition-colors"
                      >
                        <span
                          className={`nz-dot-glow w-4 h-4 rounded-[var(--nz-radius-sm)] border flex items-center justify-center shrink-0 ${
                            st.done
                              ? 'bg-nz-primary border-nz-primary text-nz-on-primary'
                              : 'border-nz-outline-variant group-hover:border-nz-primary'
                          }`}
                        >
                          {st.done && <Icon name="check" size={11} strokeWidth={2.8} />}
                        </span>
                        <span
                          className={`font-body text-[13px] ${
                            st.done ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'
                          }`}
                        >
                          {st.title}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {!activeTask.completed && !activeTask.failed && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = quickSubtask.trim();
                      if (!clean) return;
                      addTaskSubtask(activeTask.id, clean);
                      setQuickSubtask('');
                    }}
                    className="flex items-center gap-2 pt-1"
                  >
                    <input
                      type="text"
                      value={quickSubtask}
                      onChange={(e) => setQuickSubtask(e.target.value)}
                      placeholder={isAr ? '+ أضف خطوة فرعية...' : '+ Add a quick step...'}
                      className="nz-input-field flex-1 min-w-0 px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/80 font-body text-[12.5px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none"
                    />
                    {quickSubtask.trim() && (
                      <button
                        type="submit"
                        className="nz-glow-chip px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] bg-nz-primary/15 border border-nz-primary/35 text-nz-primary font-label text-[11.5px] font-semibold hover:bg-nz-primary hover:text-nz-on-primary"
                      >
                        {isAr ? 'إضافة' : 'Add'}
                      </button>
                    )}
                  </form>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTimerTaskId(activeTask.id);
                      setActiveView('pomodoro');
                    }}
                    className="nz-btn-glow inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
                  >
                    <Icon name="play_arrow" size={13} />
                    <span>{isAr ? 'تركيز' : 'Focus'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleTask(activeTask.id)}
                    className="nz-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:text-nz-primary font-label text-[12.5px] font-medium"
                  >
                    <Icon name="check" size={13} />
                    <span>{activeTask.completed ? (isAr ? 'تراجع' : 'Undo') : isAr ? 'إكمال' : 'Complete'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => markTaskFailed(activeTask.id)}
                    className="nz-btn-danger inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant font-label text-[12.5px]"
                  >
                    <Icon name="x_circle" size={13} />
                    <span>{activeTask.failed ? (isAr ? 'إعادة' : 'Reset') : isAr ? 'فائتة' : 'Missed'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTaskDetailsId(activeTask.id)}
                    className="nz-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-transparent border border-nz-outline-variant text-nz-on-surface-variant font-label text-[12.5px]"
                  >
                    <span>{isAr ? 'التفاصيل' : 'Details'}</span>
                  </button>
                </div>
              </>
            )}
          </section>

          {/* Flexible Queue */}
          <section
            onDragOver={(e) => {
              e.preventDefault();
              if (dropTargetKey !== 'flex-zone') setDropTargetKey('flex-zone');
            }}
            onDragLeave={() => {
              if (dropTargetKey === 'flex-zone') setDropTargetKey(null);
            }}
            onDrop={(e) => {
              e.preventDefault();
              const draggedId = e.dataTransfer.getData('text/plain') || dragTaskId;
              setDropTargetKey(null);
              setDragTaskId(null);
              if (!draggedId) return;
              const task = data.tasks.find((item) => item.id === draggedId);
              if (!task || !task.startTime) return;
              updateTask(draggedId, { startTime: undefined });
              showToast(
                isAr ? `أصبحت "${task.title}" مرنة بدون وقت محدد` : `"${task.title}" moved to Flexible queue`,
                'info'
              );
            }}
            className={`py-3.5 flex flex-col gap-2 rounded-[var(--nz-radius)] transition-colors ${
              dropTargetKey === 'flex-zone' ? 'bg-nz-primary/10 px-2 -mx-2 ring-1 ring-inset ring-nz-primary' : ''
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="font-label text-[12.5px] font-semibold text-nz-on-surface-variant">
                  {isAr ? 'التالي' : 'Up Next'}
                </span>
                <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
                  {flexibleTasks.length}
                </span>
              </div>
              {pendingFlexibleTasks.length > 0 && (
                <button
                  type="button"
                  onClick={autoScheduleFlexible}
                  className="nz-glow-chip inline-flex items-center gap-1 px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary/12 border border-nz-primary/35 font-label text-[11px] font-semibold text-nz-primary hover:bg-nz-primary/20"
                >
                  <Icon name="bolt" size={11} />
                  <span>{isAr ? 'جدولة تلقائية' : 'Auto-schedule'}</span>
                </button>
              )}
            </div>
            {flexibleTasks.length === 0 ? (
              <EmptyState
                variant="compact"
                tone="neutral"
                icon="layers"
                title={isAr ? 'لا توجد مهام مرنة في القائمة' : 'No flexible tasks queued'}
                description={
                  isAr
                    ? 'اسحب أي مهمة هنا لإضافتها بدون وقت محدد.'
                    : 'Drop a task here to queue it without a fixed time.'
                }
                className="!py-4"
              />
            ) : (
              <div className="divide-y divide-nz-outline-variant/50">
                {flexibleTasks.map((t) => (
                  <div
                    key={t.id}
                    draggable
                    onClick={() => setSelectedTaskId(t.id)}
                    onDragStart={(e) => {
                      setDragTaskId(t.id);
                      e.dataTransfer.setData('text/plain', t.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDragTaskId(null);
                      setDropTargetKey(null);
                    }}
                    className={`nz-row-glow py-1.5 px-1.5 -mx-1.5 rounded-[var(--nz-radius-sm)] flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing ${
                      activeTask?.id === t.id ? 'bg-nz-surface' : 'hover:bg-nz-surface/40'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon name="grip_vertical" size={12} className="text-nz-outline shrink-0" />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleTask(t.id);
                        }}
                        aria-label={
                          t.completed
                            ? isAr ? 'إلغاء الإتمام' : 'Mark incomplete'
                            : isAr ? 'إتمام المهمة' : 'Mark complete'
                        }
                        className={`nz-dot-glow w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                          t.completed
                            ? 'nz-dot-checked-glow bg-nz-primary border-nz-primary text-nz-on-primary'
                            : 'border-nz-outline hover:border-nz-primary hover:bg-nz-primary/15'
                        }`}
                      >
                        {t.completed && <Icon name="check" size={10} />}
                      </button>
                      <span
                        className={`font-body text-[13px] truncate ${
                          t.completed ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'
                        }`}
                      >
                        {t.title}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setTaskDetailsId(t.id);
                      }}
                      className="nz-link-pill px-1.5 py-0.5 font-mono text-[11px] text-nz-on-surface-variant hover:text-nz-primary shrink-0"
                    >
                      {formatDuration(t.durationMin, isAr)}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Today's Habits */}
          <section className="py-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-label text-[12.5px] font-semibold text-nz-on-surface-variant truncate">
                  {isAr ? 'عادات اليوم' : "Today's Habits"}
                </span>
                {todayHabits.length > 0 && (
                  <span
                    className={`font-mono text-[11px] tabular-nums ${
                      todayHabitsDone === todayHabits.length ? 'text-gold font-semibold' : 'text-nz-on-surface-variant'
                    }`}
                  >
                    {todayHabitsDone}/{todayHabits.length}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setActiveView('habits')}
                className="nz-link-pill px-2 py-0.5 font-label text-[12px] font-medium text-nz-primary shrink-0"
              >
                {isAr ? 'إدارة' : 'Manage'}
              </button>
            </div>

            {todayHabits.length > 0 && (
              <div className="w-full h-1 rounded-full bg-nz-surface-highest overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    todayHabitsPct >= 100 ? 'bg-gold' : 'bg-nz-primary'
                  }`}
                  style={{ width: `${todayHabitsPct}%` }}
                />
              </div>
            )}

            {visibleHabits.length === 0 ? (
              <EmptyState
                variant="compact"
                tone="neutral"
                icon="spa"
                title={isAr ? 'لا توجد عادات مضافة بعد' : 'No habits added yet'}
                description={
                  isAr
                    ? 'أضف عاداتك اليومية لمتابعتها مباشرة من عرض اليوم.'
                    : 'Add daily habits to check them off right from Today.'
                }
                actionLabel={isAr ? 'فتح العادات' : 'Open habits'}
                actionIcon="add"
                onAction={() => setActiveView('habits')}
                className="!py-4"
              />
            ) : todayHabits.length === 0 ? (
              <EmptyState
                variant="compact"
                tone="neutral"
                icon="spa"
                title={isAr ? 'يوم راحة من العادات' : 'Rest day for habits'}
                description={
                  isAr
                    ? 'لا توجد عادات مجدولة لليوم. يمكنك تعديل أيامها من صفحة العادات.'
                    : 'No habits are scheduled for today. Adjust days anytime in Habits.'
                }
                className="!py-4"
              />
            ) : (
              <div className="divide-y divide-nz-outline-variant/50">
                {todayHabits.map((h) => {
                  const checked = h.completedDates.includes(todayISO);
                  const displayName = isAr ? h.nameAr || h.name : h.name;
                  return (
                    <div
                      key={h.id}
                      className="nz-row-glow py-1.5 px-1.5 -mx-1.5 rounded-[var(--nz-radius-sm)] flex items-center justify-between gap-2 hover:bg-nz-surface/40"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          aria-pressed={checked}
                          onClick={() => toggleHabitDate(h.id, todayISO)}
                          aria-label={
                            checked
                              ? isAr ? `إلغاء تسجيل ${displayName}` : `Uncheck ${displayName}`
                              : isAr ? `تسجيل ${displayName}` : `Complete ${displayName}`
                          }
                          className={`nz-dot-glow w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                            checked
                              ? 'nz-dot-checked-glow nz-check-pop bg-nz-primary border-nz-primary text-nz-on-primary'
                              : 'border-nz-outline hover:border-nz-primary hover:bg-nz-primary/15'
                          }`}
                        >
                          {checked && <Icon name="check" size={10} strokeWidth={2.8} />}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHabitCalendarId(h.id)}
                          className="min-w-0 text-start group focus:outline-none"
                        >
                          <span
                            className={`block font-body text-[13px] truncate transition-colors ${
                              checked
                                ? 'line-through text-nz-on-surface-variant'
                                : 'text-nz-on-surface group-hover:text-nz-primary'
                            }`}
                          >
                            {displayName}
                          </span>
                        </button>
                      </div>
                      <span className="font-mono text-[10.5px] text-nz-on-surface-variant shrink-0 tabular-nums">
                        {formatHabitSchedule(h, isAr, data.preferences.weekStartsOn)}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
