import { useMemo, useState } from 'react';
import { HABIT_WEEKLY_MILESTONES, useNazmli } from '../../context/NazmliContext';
import { getTodayISO, getWeekStartISO, offsetDateISO } from '../../data/defaults';
import type { TaskCategory } from '../../types/nazmli';
import { CustomSelect } from '../CustomSelect';
import { Icon } from '../Icon';

export function HabitsView() {
  const {
    data,
    addHabit,
    toggleHabitDate,
    deleteHabit,
    addHabitList,
    renameHabitList,
    deleteHabitList,
    setHabitCalendarId,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const todayISO = getTodayISO();

  const [activeListId, setActiveListId] = useState<string>('all');
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [renamingListId, setRenamingListId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteListId, setConfirmDeleteListId] = useState<string | null>(null);

  // Inline new habit bar
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitTarget, setNewHabitTarget] = useState(7);

  const visibleLists = useMemo(
    () =>
      data.habitLists.filter((l) => (l.spiritual ? data.preferences.islamicMode : true)),
    [data.habitLists, data.preferences.islamicMode]
  );

  const filteredHabits = useMemo(() => {
    const allowedIds = new Set(visibleLists.map((l) => l.id));
    return data.habits.filter((h) => {
      if (!allowedIds.has(h.listId) && h.spiritual && !data.preferences.islamicMode) return false;
      if (activeListId === 'all') return true;
      return h.listId === activeListId;
    });
  }, [data.habits, activeListId, visibleLists, data.preferences.islamicMode]);

  const localizeListName = (list: { id: string; name: string }) => {
    if (!isAr) return list.name;
    const key = list.id.toLowerCase();
    const nameKey = list.name.trim().toLowerCase();
    if (key === 'islamic' || nameKey === 'islamic') return 'إسلامية';
    if (key === 'morning' || nameKey === 'morning') return 'صباحية';
    if (key === 'general' || nameKey === 'general') return 'عامة';
    return list.name;
  };

  const last7Days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const iso = offsetDateISO(i - 6);
      const [y, m, d] = iso.split('-').map(Number);
      const dateObj = new Date(y, (m || 1) - 1, d || 1);
      return {
        iso,
        short: dateObj.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { weekday: 'narrow' }),
        dayNum: d,
        isToday: iso === todayISO,
      };
    });
  }, [todayISO, isAr]);

  // 28-day consistency heatmap across visible habits
  const heatmapDays = useMemo(() => {
    return Array.from({ length: 28 }, (_, i) => {
      const iso = offsetDateISO(i - 27);
      const [y, m, d] = iso.split('-').map(Number);
      const dateLabel = new Date(y, (m || 1) - 1, d || 1).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
        month: 'short',
        day: 'numeric',
      });
      const total = Math.max(1, filteredHabits.length);
      const done = filteredHabits.filter((h) => h.completedDates.includes(iso)).length;
      const ratio = filteredHabits.length === 0 ? 0 : done / total;
      return { iso, dateLabel, done, total: filteredHabits.length, ratio };
    });
  }, [filteredHabits, isAr]);

  const totalCheckoffsThisWeek = useMemo(() => {
    const weekSet = new Set(last7Days.map((d) => d.iso));
    return filteredHabits.reduce((sum, h) => sum + h.completedDates.filter((d) => weekSet.has(d)).length, 0);
  }, [filteredHabits, last7Days]);

  const allHabitsWeeklyCheckoffs = useMemo(() => {
    const weekSet = new Set(last7Days.map((d) => d.iso));
    return data.habits.reduce((sum, h) => sum + h.completedDates.filter((d) => weekSet.has(d)).length, 0);
  }, [data.habits, last7Days]);

  const currentWeekKey = getWeekStartISO(todayISO);
  const claimedMilestones = useMemo(
    () => new Set(data.awardedMilestonesByWeek?.[currentWeekKey] ?? []),
    [data.awardedMilestonesByWeek, currentWeekKey]
  );

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newHabitName.trim();
    if (!clean) return;
    const listId = activeListId === 'all' ? visibleLists[0]?.id ?? 'general' : activeListId;
    const listObj = data.habitLists.find((l) => l.id === listId);
    const category: TaskCategory = listObj?.spiritual ? 'spiritual' : 'personal';
    addHabit(clean, clean, category, newHabitTarget, listId, Boolean(listObj?.spiritual));
    setNewHabitName('');
  };

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newListName.trim();
    if (!clean) return;
    const created = addHabitList(clean);
    setActiveListId(created.id);
    setNewListName('');
    setAddingList(false);
  };

  const activeListObj = activeListId === 'all' ? null : data.habitLists.find((l) => l.id === activeListId);

  return (
    <div className="w-full min-h-[calc(100vh-108px)] flex flex-col gap-5">
      {/* Unboxed Header */}
      <header className="pb-4 border-b border-nz-outline-variant/75 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-nz-on-surface">
            {isAr ? 'العادات' : 'Habits'}
          </h1>
          <p className="font-body text-[13px] text-nz-on-surface-variant mt-0.5">
            {isAr
              ? `${filteredHabits.length} عادات · ${totalCheckoffsThisWeek} إنجازات في آخر ٧ أيام · اضغط على أي عادة لتعديل تقويمها`
              : `${filteredHabits.length} habits · ${totalCheckoffsThisWeek} check-offs in the last 7 days · click any habit to backfill its calendar`}
          </p>
        </div>
      </header>

      {/* Custom Habit List Tabs (All, Islamic, Morning, General, + Add List) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-nz-outline-variant/55">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveListId('all');
              setConfirmDeleteListId(null);
            }}
            className={`px-3 py-1.5 rounded-[var(--nz-radius)] font-label text-[12.5px] font-medium transition-colors ${
              activeListId === 'all'
                ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                : 'text-nz-on-surface-variant hover:bg-nz-surface hover:text-nz-on-surface'
            }`}
          >
            {isAr ? 'الكل' : 'All'}
          </button>

          {visibleLists.map((list) => {
            const active = activeListId === list.id;
            if (renamingListId === list.id) {
              return (
                <form
                  key={list.id}
                  onSubmit={(e) => {
                    e.preventDefault();
                    renameHabitList(list.id, renameDraft);
                    setRenamingListId(null);
                  }}
                  className="inline-flex items-center gap-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={renameDraft}
                    onChange={(e) => setRenameDraft(e.target.value)}
                    onBlur={() => {
                      renameHabitList(list.id, renameDraft);
                      setRenamingListId(null);
                    }}
                    className="px-2 py-1 w-28 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-primary font-label text-[12px] text-nz-on-surface"
                  />
                </form>
              );
            }
            return (
              <button
                key={list.id}
                type="button"
                onClick={() => {
                  setActiveListId(list.id);
                  setConfirmDeleteListId(null);
                }}
                className={`px-3 py-1.5 rounded-[var(--nz-radius)] font-label text-[12.5px] font-medium transition-colors ${
                  active
                    ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                    : 'text-nz-on-surface-variant hover:bg-nz-surface hover:text-nz-on-surface'
                }`}
              >
                {localizeListName(list)}
              </button>
            );
          })}

          {addingList ? (
            <form onSubmit={handleCreateList} className="inline-flex items-center gap-1">
              <input
                type="text"
                autoFocus
                value={newListName}
                onChange={(e) => setNewListName(e.target.value)}
                placeholder={isAr ? 'اسم القائمة...' : 'List name...'}
                className="px-2.5 py-1 w-32 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-primary font-body text-[12px] text-nz-on-surface focus:outline-none"
              />
              <button
                type="submit"
                className="px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary text-nz-on-primary font-label text-[11.5px] font-semibold"
              >
                {isAr ? 'إضافة' : 'Add'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingList(false);
                  setNewListName('');
                }}
                className="px-1.5 py-1 text-nz-on-surface-variant hover:text-nz-on-surface"
              >
                <Icon name="close" size={13} />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingList(true)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nz-radius)] border border-dashed border-nz-outline-variant text-nz-on-surface-variant hover:border-nz-primary hover:text-nz-primary font-label text-[12px]"
            >
              <Icon name="add" size={13} />
              <span>{isAr ? 'إضافة قائمة' : 'Add List'}</span>
            </button>
          )}
        </div>

        {/* Inline rename & delete confirm for selected custom list */}
        {activeListObj && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setRenamingListId(activeListObj.id);
                setRenameDraft(activeListObj.name);
              }}
              className="font-label text-[12px] text-nz-on-surface-variant hover:text-nz-on-surface"
            >
              {isAr ? 'إعادة تسمية' : 'Rename'}
            </button>
            {confirmDeleteListId === activeListObj.id ? (
              <button
                type="button"
                onClick={() => {
                  deleteHabitList(activeListObj.id);
                  setActiveListId('all');
                  setConfirmDeleteListId(null);
                }}
                className="px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-secondary-container text-nz-on-secondary-container font-label text-[11.5px] font-semibold"
              >
                {isAr ? 'تأكيد الحذف؟' : 'Delete?'}
              </button>
            ) : (
              data.habitLists.length > 1 && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteListId(activeListObj.id)}
                  className="font-label text-[12px] text-nz-on-surface-variant hover:text-nz-secondary"
                >
                  {isAr ? 'حذف' : 'Delete'}
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* Inline New Habit Bar */}
      <form onSubmit={handleAddHabit} className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
        <input
          type="text"
          value={newHabitName}
          onChange={(e) => setNewHabitName(e.target.value)}
          placeholder={
            isAr
              ? `عادة جديدة${activeListObj ? ` في ${localizeListName(activeListObj)}` : ''}...`
              : `New habit${activeListObj ? ` in ${activeListObj.name}` : ''}...`
          }
          className="flex-1 min-w-[200px] px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[13.5px] text-nz-on-surface placeholder:text-nz-on-surface-variant focus:outline-none focus:border-nz-primary"
        />
        <CustomSelect<string>
          value={String(newHabitTarget)}
          onChange={(val) => setNewHabitTarget(Number(val))}
          ariaLabel={isAr ? 'الأيام في الأسبوع' : 'Days per week'}
          className="min-w-[138px] shrink-0"
          options={[
            { value: '7', label: isAr ? '٧ أيام/أسبوع' : '7 days/wk', badge: '7×' },
            { value: '6', label: isAr ? '٦ أيام/أسبوع' : '6 days/wk', badge: '6×' },
            { value: '5', label: isAr ? '٥ أيام/أسبوع' : '5 days/wk', badge: '5×' },
            { value: '3', label: isAr ? '٣ أيام/أسبوع' : '3 days/wk', badge: '3×' },
          ]}
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold shrink-0"
        >
          <Icon name="add" size={14} />
          <span>{isAr ? 'إضافة' : 'Add'}</span>
        </button>
      </form>

      {/* Main Split: 7-Day Dot Matrix + 28-Day Heatmap & XP Milestones */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 flex flex-col">
          {filteredHabits.length === 0 ? (
            <div className="py-16 text-center border border-dashed border-nz-outline-variant rounded-[var(--nz-radius-md)] flex flex-col items-center gap-2">
              <Icon name="spa" size={26} className="text-nz-outline" />
              <p className="font-body text-[14px] text-nz-on-surface">
                {isAr ? 'لا توجد عادات في هذه القائمة بعد' : 'No habits in this list yet'}
              </p>
              <p className="font-body text-[12.5px] text-nz-on-surface-variant">
                {isAr ? 'اكتب اسم عادة بالأعلى لبدء تتبع السلسلة.' : 'Type a habit name above to start tracking streaks.'}
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              {/* Header row */}
              <div className="grid grid-cols-[minmax(180px,1fr)_repeat(7,36px)_64px_32px] items-center gap-1.5 pb-2 border-b border-nz-outline-variant/75 text-nz-on-surface-variant font-label text-[11.5px]">
                <span>{isAr ? 'العادة' : 'Habit'}</span>
                {last7Days.map((d) => (
                  <span key={d.iso} className={`text-center ${d.isToday ? 'text-nz-primary font-semibold' : ''}`}>
                    {d.short}
                  </span>
                ))}
                <span className="text-end">{isAr ? 'الأسبوع' : 'Week'}</span>
                <span />
              </div>

              {/* Habit rows */}
              <div className="divide-y divide-nz-outline-variant/55">
                {filteredHabits.map((habit) => {
                  const doneWeek = last7Days.filter((d) => habit.completedDates.includes(d.iso)).length;
                  return (
                    <div
                      key={habit.id}
                      className="grid grid-cols-[minmax(180px,1fr)_repeat(7,36px)_64px_32px] items-center gap-1.5 py-3 hover:bg-nz-surface/30 px-1 -mx-1 rounded-[var(--nz-radius)] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => setHabitCalendarId(habit.id)}
                        className="text-start flex flex-col min-w-0 group"
                      >
                        <span className="font-body text-[13.5px] font-medium text-nz-on-surface group-hover:text-nz-primary truncate transition-colors">
                          {isAr ? habit.nameAr : habit.name}
                        </span>
                        <span className="font-mono text-[11px] text-nz-on-surface-variant">
                          {isAr
                            ? `الهدف ${habit.targetPerWeek}/أسبوع · +15 XP`
                            : `Target ${habit.targetPerWeek}/wk · +15 XP`}
                        </span>
                      </button>

                      {last7Days.map((d) => {
                        const checked = habit.completedDates.includes(d.iso);
                        return (
                          <button
                            key={d.iso}
                            type="button"
                            onClick={() => toggleHabitDate(habit.id, d.iso)}
                            aria-label={`${isAr ? habit.nameAr : habit.name} — ${d.iso}`}
                            className={`w-7 h-7 mx-auto rounded-full border flex items-center justify-center transition-all ${
                              checked
                                ? 'bg-nz-primary border-nz-primary text-nz-on-primary shadow-[0_0_8px_rgba(4,225,153,0.22)]'
                                : d.isToday
                                  ? 'bg-nz-surface border-nz-primary/50 hover:bg-nz-primary/15'
                                  : 'bg-nz-surface border-nz-outline-variant/70 hover:border-nz-outline'
                            }`}
                          >
                            {checked && <Icon name="check" size={12} strokeWidth={2.8} />}
                          </button>
                        );
                      })}

                      <span className="font-mono text-[12px] text-end tabular-nums text-nz-on-surface">
                        {doneWeek}/{habit.targetPerWeek}
                      </span>

                      <button
                        type="button"
                        onClick={() => deleteHabit(habit.id)}
                        aria-label={isAr ? `حذف ${habit.nameAr}` : `Delete ${habit.name}`}
                        className="w-7 h-7 mx-auto rounded-[var(--nz-radius-sm)] flex items-center justify-center text-nz-on-surface-variant hover:text-nz-secondary hover:bg-nz-secondary-container/30"
                      >
                        <Icon name="delete" size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: 28-Day Consistency Heatmap & XP Milestones */}
        <aside className="lg:col-span-4 flex flex-col divide-y divide-nz-outline-variant/75">
          <section className="pb-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-[11.5px] font-semibold uppercase tracking-wider text-nz-on-surface-variant">
                {isAr ? 'الالتزام خلال ٢٨ يوماً' : '28-Day Consistency'}
              </h2>
              <span className="font-mono text-[11px] text-nz-primary">{isAr ? 'آخر ٤ أسابيع' : 'Last 4 weeks'}</span>
            </div>
            <div className="grid grid-cols-7 gap-1.5">
              {heatmapDays.map((day) => {
                const bg =
                  day.ratio === 0
                    ? 'bg-nz-surface border-nz-outline-variant/50'
                    : day.ratio < 0.4
                      ? 'bg-nz-primary/25 border-nz-primary/35'
                      : day.ratio < 0.75
                        ? 'bg-nz-primary/55 border-nz-primary/60'
                        : 'bg-nz-primary border-nz-primary';
                return (
                  <div
                    key={day.iso}
                    title={
                      isAr
                        ? `${day.dateLabel}: ${day.done} من ${day.total}`
                        : `${day.dateLabel}: ${day.done}/${day.total} habits`
                    }
                    className={`aspect-square rounded-[4px] border ${bg} transition-colors`}
                  />
                );
              })}
            </div>
          </section>

          <section className="pt-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-label text-[11.5px] font-semibold uppercase tracking-wider text-nz-on-surface-variant">
                {isAr ? 'معالم النقاط' : 'XP Milestones'}
              </h2>
              <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
                {allHabitsWeeklyCheckoffs} {isAr ? 'هذا الأسبوع' : 'this week'}
              </span>
            </div>
            {HABIT_WEEKLY_MILESTONES.map((m) => {
              const done = claimedMilestones.has(m.id) || allHabitsWeeklyCheckoffs >= m.goal;
              const claimed = claimedMilestones.has(m.id);
              return (
                <div key={m.id} className="flex items-center justify-between py-2 border-b border-nz-outline-variant/45 last:border-b-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Icon
                      name={done ? 'check_circle' : 'radio_button_unchecked'}
                      size={15}
                      className={done ? 'text-nz-primary shrink-0' : 'text-nz-outline shrink-0'}
                    />
                    <span className={`font-body text-[13px] truncate ${done ? 'text-nz-on-surface font-medium' : 'text-nz-on-surface-variant'}`}>
                      {isAr ? m.labelAr : m.labelEn}
                    </span>
                  </div>
                  <span className={`font-mono text-[11.5px] tabular-nums shrink-0 ${claimed ? 'text-nz-primary' : 'text-gold'}`}>
                    {claimed ? (isAr ? `✓ +${m.xp} XP` : `✓ +${m.xp} XP`) : `+${m.xp} XP`}
                  </span>
                </div>
              );
            })}
          </section>
        </aside>
      </div>
    </div>
  );
}
