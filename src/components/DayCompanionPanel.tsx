import { useNazmli } from '../context/NazmliContext';
import { Icon } from './Icon';

export function DayCompanionPanel() {
  const {
    data,
    prayers,
    todayISO,
    dayCompanion,
    dayOrganizationPlan,
    proactiveMutedToday,
    organizeDayWithPlan,
    triggerProactiveCheckInNow,
    muteProactiveNudgesToday,
    unmuteProactiveNudgesToday,
    updateTask,
    toggleTask,
    toggleHabitDate,
    setTimerTaskId,
    startFocusSession,
    setActiveView,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';

  const hasAnyWorkspaceContent = data.tasks.length > 0 || data.habits.length > 0;
  if (!hasAnyWorkspaceContent) return null;

  const {
    missedTimedTasks,
    overdueTasks,
    unscheduledTodayTasks,
    pendingDueHabits,
    nextFreeMinutesBeforePrayer,
    nextOpenSlotHHMM,
  } = dayCompanion;

  const totalActionable =
    missedTimedTasks.length +
    overdueTasks.length +
    unscheduledTodayTasks.length +
    pendingDueHabits.length;

  const hasPlanPlacements = dayOrganizationPlan.placements.length > 0;
  const hasOverflow = dayOrganizationPlan.overflowToTomorrow.length > 0;
  const hasUrgentMissed = missedTimedTasks.length > 0 || overdueTasks.length > 0;

  if (proactiveMutedToday && totalActionable > 0) {
    return (
      <section
        aria-label={isAr ? 'منظّم اليوم' : 'Day Companion'}
        className="rounded-[var(--nz-radius-md)] bg-nz-surface-low/65 border border-nz-outline-variant/80 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon name="notifications_off" size={16} className="text-nz-on-surface-variant shrink-0" />
          <span className="font-body text-[13px] text-nz-on-surface-variant">
            {isAr
              ? 'تم إيقاف التذكيرات لبقية اليوم.'
              : 'Smart check-ins paused for the rest of today.'}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {hasPlanPlacements && (
            <button
              type="button"
              onClick={() => organizeDayWithPlan()}
              className="nz-btn-secondary px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-primary/35 font-label text-[12px] font-medium text-nz-primary"
            >
              {isAr
                ? `ترتيب ${dayOrganizationPlan.placements.length}`
                : `Organize ${dayOrganizationPlan.placements.length}`}
            </button>
          )}
          <button
            type="button"
            onClick={unmuteProactiveNudgesToday}
            className="nz-link-pill px-2.5 py-1 font-label text-[12px] font-medium text-nz-on-surface hover:text-nz-primary"
          >
            {isAr ? 'إعادة التفعيل' : 'Resume check-ins'}
          </button>
        </div>
      </section>
    );
  }

  if (totalActionable === 0) {
    const calmSummary =
      data.preferences.islamicMode && nextFreeMinutesBeforePrayer !== null && nextFreeMinutesBeforePrayer > 0
        ? isAr
          ? `جدولك مرتب · ${nextFreeMinutesBeforePrayer}د متاحة قبل ${prayers.nextPrayer.labelAr}`
          : `Day structured · ${nextFreeMinutesBeforePrayer}m clear before ${prayers.nextPrayer.label}`
        : isAr
          ? 'كل المهام والعادات المستحقة اليوم على المسار الصحيح.'
          : 'Your schedule and due habits are all on track today.';

    return (
      <section
        aria-label={isAr ? 'منظّم اليوم' : 'Day Companion'}
        className="rounded-[var(--nz-radius-md)] bg-nz-surface-low/55 border border-nz-outline-variant/75 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5"
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon name="check_circle" size={16} className="text-nz-primary shrink-0" />
          <span className="font-body text-[13px] text-nz-on-surface-variant truncate">{calmSummary}</span>
        </div>
        <button
          type="button"
          onClick={() => void triggerProactiveCheckInNow()}
          className="nz-link-pill px-2 py-0.5 font-label text-[12px] text-nz-on-surface-variant hover:text-nz-primary shrink-0"
        >
          {isAr ? 'مراجعة سريعة' : 'Check in'}
        </button>
      </section>
    );
  }

  const summaryParts: string[] = [];
  if (missedTimedTasks.length > 0) {
    summaryParts.push(
      isAr
        ? `${missedTimedTasks.length} فائتة`
        : `${missedTimedTasks.length} missed`
    );
  }
  if (overdueTasks.length > 0) {
    summaryParts.push(
      isAr
        ? `${overdueTasks.length} متأخرة`
        : `${overdueTasks.length} overdue`
    );
  }
  if (unscheduledTodayTasks.length > 0) {
    summaryParts.push(
      isAr
        ? `${unscheduledTodayTasks.length} بلا وقت`
        : `${unscheduledTodayTasks.length} unscheduled`
    );
  }
  if (pendingDueHabits.length > 0) {
    summaryParts.push(
      isAr
        ? `${pendingDueHabits.length} عادات متبقية`
        : `${pendingDueHabits.length} due habits`
    );
  }

  const windowHint =
    data.preferences.islamicMode && nextFreeMinutesBeforePrayer !== null && nextFreeMinutesBeforePrayer >= 20
      ? isAr
        ? `${nextFreeMinutesBeforePrayer}د قبل ${prayers.nextPrayer.labelAr}`
        : `${nextFreeMinutesBeforePrayer}m open before ${prayers.nextPrayer.label}`
      : nextOpenSlotHHMM
        ? isAr
          ? `أول وقت متاح ${nextOpenSlotHHMM}`
          : `Next open slot ${nextOpenSlotHHMM}`
        : null;

  return (
    <section
      aria-label={isAr ? 'منظّم اليوم' : 'Day Companion & Organizer'}
      data-testid="day-companion-panel"
      className={`rounded-[var(--nz-radius-md)] bg-nz-surface-low/70 border p-4 flex flex-col gap-3 ${
        hasUrgentMissed ? 'border-nz-secondary/40' : 'border-nz-primary/35'
      }`}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5 min-w-0">
          <span
            aria-hidden="true"
            className={`w-8 h-8 rounded-[var(--nz-radius)] border flex items-center justify-center shrink-0 ${
              hasUrgentMissed
                ? 'bg-nz-secondary-container/40 border-nz-secondary/40 text-nz-secondary'
                : 'bg-nz-primary/14 border-nz-primary/35 text-nz-primary'
            }`}
          >
            <Icon name={hasUrgentMissed ? 'clock' : 'auto_awesome'} size={16} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-[15.5px] font-semibold text-nz-on-surface">
                {isAr ? 'منظّم اليوم' : 'Day Companion'}
              </h2>
              {windowHint && (
                <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
                  · {windowHint}
                </span>
              )}
            </div>
            <p className="font-body text-[12.5px] text-nz-on-surface-variant mt-0.5">
              {summaryParts.join(' · ')}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasPlanPlacements && (
            <button
              type="button"
              data-testid="organize-day-btn"
              onClick={() => organizeDayWithPlan({ includeOverflowTomorrow: false })}
              className="nz-btn-glow inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
            >
              <Icon name="calendar_check" size={14} />
              <span>
                {isAr
                  ? `نظّم يومي (${dayOrganizationPlan.placements.length})`
                  : `Organize My Day (${dayOrganizationPlan.placements.length})`}
              </span>
            </button>
          )}
          {hasOverflow && (
            <button
              type="button"
              onClick={() => organizeDayWithPlan({ includeOverflowTomorrow: true })}
              className="nz-btn-secondary px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] text-nz-on-surface"
            >
              {isAr
                ? `نقل ${dayOrganizationPlan.overflowToTomorrow.length} للغد`
                : `Move ${dayOrganizationPlan.overflowToTomorrow.length} to tomorrow`}
            </button>
          )}
          <button
            type="button"
            onClick={() => void triggerProactiveCheckInNow()}
            title={isAr ? 'عرض مراجعة سريعة ليومك' : 'Send smart check-in now'}
            className="nz-btn-secondary px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12px] text-nz-on-surface-variant hover:text-nz-primary"
          >
            {isAr ? 'مراجعة سريعة' : 'Check in'}
          </button>
          <button
            type="button"
            onClick={muteProactiveNudgesToday}
            className="nz-link-pill px-2 py-1 font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-on-surface"
          >
            {isAr ? 'إيقاف لليوم' : 'Quiet today'}
          </button>
        </div>
      </div>

      {/* Actionable Follow-up Rows */}
      <div className="flex flex-col divide-y divide-nz-outline-variant/65 border-t border-nz-outline-variant/65 pt-2">
        {missedTimedTasks.slice(0, 2).map(({ task, lateByMin, suggestedSlot }) => (
          <div
            key={task.id}
            className="py-2 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <Icon name="clock" size={14} className="text-nz-secondary shrink-0" />
                <span className="font-body text-[13px] font-medium text-nz-on-surface truncate">
                  {task.title}
                </span>
                <span className="font-mono text-[11px] text-nz-secondary tabular-nums shrink-0">
                  {isAr ? `فات ${lateByMin}د (${task.startTime})` : `${lateByMin}m past ${task.startTime}`}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {suggestedSlot ? (
                <button
                  type="button"
                  onClick={() => {
                    updateTask(task.id, { dueDate: todayISO, startTime: suggestedSlot, failed: false });
                    showToast(
                      isAr ? `تم نقل "${task.title}" إلى ${suggestedSlot}` : `Moved "${task.title}" to ${suggestedSlot}`,
                      'success'
                    );
                  }}
                  className="nz-btn-secondary px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-primary/40 font-label text-[11.5px] font-semibold text-nz-primary"
                >
                  {isAr ? `نقل إلى ${suggestedSlot}` : `Move to ${suggestedSlot}`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    updateTask(task.id, {
                      dueDate: dayOrganizationPlan.tomorrowISO,
                      startTime: undefined,
                      failed: false,
                    });
                    showToast(
                      isAr ? `تم نقل "${task.title}" للغد` : `Moved "${task.title}" to tomorrow`,
                      'info'
                    );
                  }}
                  className="nz-btn-secondary px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-label text-[11.5px] text-nz-on-surface-variant"
                >
                  {isAr ? 'للغد' : 'Tomorrow'}
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setTimerTaskId(task.id);
                  startFocusSession();
                  setActiveView('pomodoro');
                }}
                className="nz-btn-secondary inline-flex items-center gap-1 px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-label text-[11.5px] text-nz-on-surface"
              >
                <Icon name="play_arrow" size={12} />
                <span>{isAr ? 'تركيز' : 'Focus'}</span>
              </button>
              <button
                type="button"
                onClick={() => toggleTask(task.id)}
                className="nz-btn-secondary px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary"
              >
                {isAr ? 'تمت' : 'Done'}
              </button>
            </div>
          </div>
        ))}

        {overdueTasks.length > 0 && (
          <div className="py-2 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="warning" size={14} className="text-nz-secondary shrink-0" />
              <span className="font-body text-[13px] text-nz-on-surface">
                {isAr
                  ? `${overdueTasks.length} ${overdueTasks.length === 1 ? 'مهمة متأخرة' : 'مهام متأخرة'} من أيام سابقة`
                  : `${overdueTasks.length} overdue task${overdueTasks.length === 1 ? '' : 's'} carried over`}
              </span>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveView('tasks')}
                className="nz-link-pill px-2 py-1 font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-on-surface"
              >
                {isAr ? 'مراجعة' : 'Review'}
              </button>
              <button
                type="button"
                onClick={() => organizeDayWithPlan()}
                className="nz-btn-secondary px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-secondary/45 font-label text-[11.5px] font-semibold text-nz-secondary"
              >
                {isAr ? 'جدولة لليوم' : 'Slot into today'}
              </button>
            </div>
          </div>
        )}

        {missedTimedTasks.length === 0 && overdueTasks.length === 0 && unscheduledTodayTasks.length > 0 && (
          <div className="py-2 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2 min-w-0">
              <Icon name="calendar_check" size={14} className="text-nz-primary shrink-0" />
              <span className="font-body text-[13px] text-nz-on-surface">
                {isAr
                  ? `لديك ${unscheduledTodayTasks.length === 1 ? 'مهمة واحدة' : `${unscheduledTodayTasks.length} مهام`} اليوم بدون وقت محدد${nextOpenSlotHHMM ? ` (متاح من ${nextOpenSlotHHMM})` : ''}`
                  : `${unscheduledTodayTasks.length} open task${unscheduledTodayTasks.length === 1 ? '' : 's'} ready for time blocks${nextOpenSlotHHMM ? ` starting at ${nextOpenSlotHHMM}` : ''}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveView('today')}
              className="nz-link-pill px-2 py-1 font-label text-[11.5px] text-nz-primary shrink-0"
            >
              {isAr ? 'عرض اليوم' : 'Open Today'}
            </button>
          </div>
        )}

        {pendingDueHabits.length > 0 && (
          <div className="pt-2 pb-0.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
              <span className="inline-flex items-center gap-1.5 font-label text-[12px] text-nz-on-surface-variant me-1">
                <Icon name="spa" size={13} className="text-gold shrink-0" />
                <span>{isAr ? 'عادات اليوم:' : 'Habits due:'}</span>
              </span>
              {pendingDueHabits.slice(0, 3).map(({ habit, streak }) => {
                const name = isAr ? habit.nameAr || habit.name : habit.name;
                return (
                  <button
                    key={habit.id}
                    type="button"
                    onClick={() => toggleHabitDate(habit.id, todayISO)}
                    className="nz-choice-btn inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant hover:border-nz-primary/50 hover:text-nz-primary font-body text-[12px] text-nz-on-surface"
                  >
                    <Icon name="check" size={11} className="text-nz-primary/80" />
                    <span className="truncate max-w-[160px]">{name}</span>
                    {streak > 0 && (
                      <span className="font-mono text-[10.5px] text-gold tabular-nums">
                        {streak}d
                      </span>
                    )}
                  </button>
                );
              })}
              {pendingDueHabits.length > 3 && (
                <button
                  type="button"
                  onClick={() => setActiveView('habits')}
                  className="nz-link-pill px-2 py-0.5 font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary"
                >
                  +{pendingDueHabits.length - 3} {isAr ? 'المزيد' : 'more'}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
