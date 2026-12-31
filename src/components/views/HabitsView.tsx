import { useMemo, useRef, useState } from 'react';
import { HABIT_WEEKLY_MILESTONES, useNazmli } from '../../context/NazmliContext';
import { getWeekStartISO, offsetDateISO } from '../../data/defaults';
import { HABIT_PRESET_GROUPS, HABIT_PRESETS, type HabitPreset, type HabitPresetGroupId } from '../../data/habitPresets';
import type { TaskCategory } from '../../types/nazmli';
import {
  computeHabitStreak,
  formatHabitSchedule,
  getHabitWeeklyTarget,
  getWeekdayFullLabel,
  getWeekdayOrder,
  getWeekdayShortLabel,
  isHabitScheduledOnDate,
} from '../../utils/habits';
import { CustomSelect } from '../CustomSelect';
import { EmptyState } from '../EmptyState';
import { Icon } from '../Icon';
import { PageContextBar } from '../PageContextBar';

export function HabitsView() {
  const {
    data,
    todayISO,
    addHabit,
    addHabitPresets,
    toggleHabitDate,
    deleteHabit,
    addHabitList,
    renameHabitList,
    deleteHabitList,
    setHabitCalendarId,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';

  const [activeListId, setActiveListId] = useState<string>('all');
  const [addingList, setAddingList] = useState(false);
  const [newListName, setNewListName] = useState('');
  const [renamingListId, setRenamingListId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeleteListId, setConfirmDeleteListId] = useState<string | null>(null);

  // Inline new habit bar
  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitScheduleMode, setNewHabitScheduleMode] = useState<'weekly' | 'specific'>('weekly');
  const [newHabitTarget, setNewHabitTarget] = useState(7);
  const [newHabitDays, setNewHabitDays] = useState<number[]>([1, 3, 5]); // Mon, Wed, Fri default when switching to specific days
  const [targetListId, setTargetListId] = useState<string>('general');
  const [habitNameError, setHabitNameError] = useState(false);
  const newHabitInputRef = useRef<HTMLInputElement>(null);

  const weekdayOrder = useMemo(
    () => getWeekdayOrder(data.preferences.weekStartsOn),
    [data.preferences.weekStartsOn]
  );

  const toggleNewHabitDay = (day: number) => {
    setNewHabitDays((prev) => {
      if (prev.includes(day)) {
        if (prev.length <= 1) return prev;
        return prev.filter((d) => d !== day);
      }
      return [...prev, day].sort((a, b) => a - b);
    });
  };

  // Curated habit presets drawer
  const [presetsOpen, setPresetsOpen] = useState(false);
  const [presetGroup, setPresetGroup] = useState<HabitPresetGroupId>(
    data.preferences.islamicMode ? 'islamic' : 'morning'
  );

  const visibleLists = useMemo(
    () =>
      data.habitLists.filter((l) => (l.spiritual ? data.preferences.islamicMode : true)),
    [data.habitLists, data.preferences.islamicMode]
  );

  const effectiveTargetListId = useMemo(
    () =>
      visibleLists.some((l) => l.id === targetListId)
        ? targetListId
        : visibleLists[0]?.id ?? 'general',
    [visibleLists, targetListId]
  );

  const filteredHabits = useMemo(() => {
    const allowedIds = new Set(visibleLists.map((l) => l.id));
    return data.habits.filter((h) => {
      if (h.spiritual && !data.preferences.islamicMode) return false;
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
      const dueHabits = filteredHabits.filter((h) => isHabitScheduledOnDate(h, iso));
      const dueDone = dueHabits.filter((h) => h.completedDates.includes(iso)).length;
      const anyDone = filteredHabits.filter((h) => h.completedDates.includes(iso)).length;
      const total = dueHabits.length;
      const done = total > 0 ? dueDone : anyDone;
      const ratio = total > 0 ? done / total : anyDone > 0 ? 1 : 0;
      return { iso, dateLabel, done, total, ratio };
    });
  }, [filteredHabits, isAr]);

  const totalCheckoffsThisWeek = useMemo(() => {
    const weekSet = new Set(last7Days.map((d) => d.iso));
    return filteredHabits.reduce((sum, h) => sum + h.completedDates.filter((d) => weekSet.has(d)).length, 0);
  }, [filteredHabits, last7Days]);

  const uncheckedToday = useMemo(
    () =>
      filteredHabits.filter(
        (h) => isHabitScheduledOnDate(h, todayISO) && !h.completedDates.includes(todayISO)
      ),
    [filteredHabits, todayISO]
  );

  const heatmapOverallPct = useMemo(() => {
    if (filteredHabits.length === 0) return 0;
    const totalSlots = heatmapDays.reduce((sum, day) => sum + day.total, 0);
    if (totalSlots === 0) return 0;
    const totalDone = heatmapDays.reduce((sum, day) => sum + (day.total > 0 ? day.done : 0), 0);
    return Math.round((totalDone / totalSlots) * 100);
  }, [heatmapDays, filteredHabits.length]);

  const markAllToday = () => {
    uncheckedToday.forEach((h) => toggleHabitDate(h.id, todayISO));
  };

  const allHabitsWeeklyCheckoffs = useMemo(() => {
    const weekSet = new Set(last7Days.map((d) => d.iso));
    return data.habits
      .filter((h) => data.preferences.islamicMode || !h.spiritual)
      .reduce((sum, h) => sum + h.completedDates.filter((d) => weekSet.has(d)).length, 0);
  }, [data.habits, data.preferences.islamicMode, last7Days]);

  const currentWeekKey = getWeekStartISO(todayISO);
  const claimedMilestones = useMemo(
    () => new Set(data.awardedMilestonesByWeek?.[currentWeekKey] ?? []),
    [data.awardedMilestonesByWeek, currentWeekKey]
  );

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newHabitName.trim();
    if (!clean) {
      setHabitNameError(true);
      showToast(isAr ? 'اكتب اسم العادة أولاً' : 'Enter a habit name first', 'warning');
      newHabitInputRef.current?.focus();
      return;
    }
    setHabitNameError(false);
    const listId = activeListId === 'all' ? effectiveTargetListId : activeListId;
    const listObj = data.habitLists.find((l) => l.id === listId);
    const category: TaskCategory = listObj?.spiritual ? 'spiritual' : 'personal';
    const scheduledDays = newHabitScheduleMode === 'specific' ? newHabitDays : undefined;
    const targetPerWeek = scheduledDays ? scheduledDays.length : newHabitTarget;
    addHabit(clean, clean, category, targetPerWeek, listId, Boolean(listObj?.spiritual), scheduledDays);
    setNewHabitName('');
  };

  const handleCreateList = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newListName.trim();
    if (!clean) {
      showToast(isAr ? 'اكتب اسم القائمة أولاً' : 'Enter a list name first', 'warning');
      return;
    }
    const created = addHabitList(clean);
    setActiveListId(created.id);
    setNewListName('');
    setAddingList(false);
  };

  const activeListObj = activeListId === 'all' ? null : data.habitLists.find((l) => l.id === activeListId);

  const visiblePresetGroups = useMemo(
    () => HABIT_PRESET_GROUPS.filter((g) => (g.spiritual ? data.preferences.islamicMode : true)),
    [data.preferences.islamicMode]
  );

  const effectivePresetGroup: HabitPresetGroupId = visiblePresetGroups.some((g) => g.id === presetGroup)
    ? presetGroup
    : visiblePresetGroups[0]?.id ?? 'morning';

  const activePresets = useMemo(
    () => HABIT_PRESETS.filter((p) => p.group === effectivePresetGroup),
    [effectivePresetGroup]
  );

  const existingHabitKeys = useMemo(
    () =>
      new Set(data.habits.flatMap((h) => [h.name.trim().toLowerCase(), h.nameAr.trim().toLowerCase()])),
    [data.habits]
  );

  const isPresetAdded = (preset: HabitPreset) =>
    existingHabitKeys.has(preset.name.trim().toLowerCase()) ||
    existingHabitKeys.has(preset.nameAr.trim().toLowerCase());

  const remainingPresets = useMemo(
    () => activePresets.filter((p) => !isPresetAdded(p)),
    [activePresets, existingHabitKeys]
  );

  const resolvePresetTargetListId = (group: HabitPresetGroupId): string => {
    const exact = visibleLists.find((l) => l.id === group);
    if (exact) return exact.id;
    if (activeListObj) return activeListObj.id;
    return visibleLists[0]?.id ?? 'general';
  };

  const handleOpenPresetsForActiveList = () => {
    const match = visiblePresetGroups.find((g) => g.id === activeListId);
    if (match) setPresetGroup(match.id);
    setPresetsOpen((prev) => !prev);
  };

  const handleAddSinglePreset = (preset: HabitPreset) => {
    const targetListId = resolvePresetTargetListId(preset.group);
    addHabitPresets([preset], targetListId);
  };

  const handleAddAllRemainingPresets = () => {
    if (remainingPresets.length === 0) return;
    const targetListId = resolvePresetTargetListId(effectivePresetGroup);
    addHabitPresets(remainingPresets, targetListId);
  };

  return (
    <div className="w-full min-h-full flex flex-col gap-3.5">
      {/* Unified Page Header */}
      <PageContextBar
        title={isAr ? 'العادات' : 'Habits'}
        icon="habits"
        stats={[
          {
            label: isAr ? 'مجدولة اليوم' : 'Due today',
            value: (() => {
              const due = filteredHabits.filter((h) => isHabitScheduledOnDate(h, todayISO));
              const done = due.filter((h) => h.completedDates.includes(todayISO)).length;
              return `${done}/${due.length}`;
            })(),
            tone: 'primary',
            progress: (() => {
              const due = filteredHabits.filter((h) => isHabitScheduledOnDate(h, todayISO));
              if (due.length === 0) return 0;
              const done = due.filter((h) => h.completedDates.includes(todayISO)).length;
              return (done / due.length) * 100;
            })(),
          },
          {
            label: isAr ? 'إنجازات ٧ أيام' : '7-day logs',
            value: totalCheckoffsThisWeek,
          },
          {
            label: isAr ? 'آخر ٢٨ يوماً' : '28-day rate',
            value: `${heatmapOverallPct}%`,
            tone: heatmapOverallPct >= 75 ? 'gold' : 'default',
            progress: heatmapOverallPct,
          },
        ]}
        actions={
          <>
            {uncheckedToday.length > 0 && (
              <button
                type="button"
                onClick={markAllToday}
                className="nz-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:text-nz-primary font-label text-[12.5px] font-medium whitespace-nowrap shrink-0"
              >
                <Icon name="check" size={14} />
                <span className="hidden sm:inline">
                  {isAr ? `إنجاز اليوم (${uncheckedToday.length})` : `Check all (${uncheckedToday.length})`}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenPresetsForActiveList}
              aria-expanded={presetsOpen}
              className={`nz-glow-chip inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] border font-label text-[12.5px] font-medium whitespace-nowrap shrink-0 ${
                presetsOpen
                  ? 'bg-nz-primary/15 border-nz-primary/45 text-nz-primary nz-active-glow'
                  : 'bg-nz-surface border-nz-outline-variant text-nz-on-surface hover:border-nz-primary hover:text-nz-primary'
              }`}
            >
              <Icon name="star" size={14} />
              <span>{isAr ? 'قوالب جاهزة' : 'Presets'}</span>
            </button>
          </>
        }
      >
        <span className="text-nz-on-surface font-medium">
          {activeListObj ? localizeListName(activeListObj) : isAr ? 'كل القوائم' : 'All lists'}
        </span>
        <span className="text-nz-outline/65" aria-hidden="true">·</span>
        <span className="tabular-nums">
          {filteredHabits.length} {isAr ? 'عادات' : `habit${filteredHabits.length === 1 ? '' : 's'}`}
        </span>
        <span className="hidden md:inline text-nz-outline/65" aria-hidden="true">·</span>
        <span className="hidden md:inline text-nz-on-surface-variant/85">
          {isAr ? 'اضغط على أي عادة لتعديل تقويمها' : 'Click any habit to edit its calendar'}
        </span>
      </PageContextBar>

      {/* Custom Habit List Tabs (All, Islamic, Morning, General, + Add List) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setActiveListId('all');
              setConfirmDeleteListId(null);
            }}
            className={`nz-glow-chip px-3 py-1.5 rounded-[var(--nz-radius)] font-label text-[12.5px] font-medium ${
              activeListId === 'all'
                ? 'bg-nz-surface-highest text-nz-primary font-semibold nz-active-glow border border-nz-primary/25'
                : 'border border-transparent text-nz-on-surface-variant hover:bg-nz-surface hover:text-nz-on-surface'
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
                    className="nz-input-field px-2 py-1 w-28 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-primary font-label text-[12px] text-nz-on-surface focus:outline-none"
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
                  const matchedGroup = visiblePresetGroups.find((g) => g.id === list.id);
                  if (matchedGroup) setPresetGroup(matchedGroup.id);
                }}
                className={`nz-glow-chip px-3 py-1.5 rounded-[var(--nz-radius)] font-label text-[12.5px] font-medium ${
                  active
                    ? 'bg-nz-surface-highest text-nz-primary font-semibold nz-active-glow border border-nz-primary/25'
                    : 'border border-transparent text-nz-on-surface-variant hover:bg-nz-surface hover:text-nz-on-surface'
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
                className="nz-input-field px-2.5 py-1 w-32 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-primary font-body text-[12px] text-nz-on-surface focus:outline-none"
              />
              <button
                type="submit"
                className="nz-btn-glow px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary text-nz-on-primary font-label text-[11.5px] font-semibold"
              >
                {isAr ? 'إضافة' : 'Add'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAddingList(false);
                  setNewListName('');
                }}
                aria-label={isAr ? 'إلغاء' : 'Cancel'}
                className="nz-icon-btn nz-icon-spin w-6 h-6 rounded-[var(--nz-radius-sm)] border border-transparent inline-flex items-center justify-center text-nz-on-surface-variant"
              >
                <Icon name="close" size={13} />
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setAddingList(true)}
              className="nz-glow-chip inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nz-radius)] border border-dashed border-nz-outline-variant text-nz-on-surface-variant hover:border-nz-primary hover:text-nz-primary font-label text-[12px]"
            >
              <Icon name="add" size={13} />
              <span>{isAr ? 'إضافة قائمة' : 'Add List'}</span>
            </button>
          )}
        </div>

        {/* Inline rename & delete confirm for selected custom list */}
        {activeListObj && (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setRenamingListId(activeListObj.id);
                setRenameDraft(activeListObj.name);
              }}
              className="nz-link-pill px-2 py-1 font-label text-[12px] text-nz-on-surface-variant hover:text-nz-primary"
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
                className="nz-btn-danger-solid px-2.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-secondary text-nz-on-secondary font-label text-[11.5px] font-semibold"
              >
                {isAr ? 'تأكيد الحذف؟' : 'Delete?'}
              </button>
            ) : (
              data.habitLists.length > 1 && (
                <button
                  type="button"
                  onClick={() => setConfirmDeleteListId(activeListObj.id)}
                  className="nz-btn-danger px-2 py-1 rounded-[var(--nz-radius-sm)] border border-transparent font-label text-[12px] text-nz-on-surface-variant"
                >
                  {isAr ? 'حذف' : 'Delete'}
                </button>
              )
            )}
          </div>
        )}
      </div>

      {/* Inline New Habit Bar */}
      <form onSubmit={handleAddHabit} className="flex flex-col gap-1.5">
        <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5">
          <input
            ref={newHabitInputRef}
            type="text"
            value={newHabitName}
            aria-invalid={habitNameError}
            onChange={(e) => {
              setNewHabitName(e.target.value);
              if (habitNameError && e.target.value.trim()) setHabitNameError(false);
            }}
            placeholder={
              isAr
                ? `عادة جديدة${activeListObj ? ` في ${localizeListName(activeListObj)}` : ''}...`
                : `New habit${activeListObj ? ` in ${activeListObj.name}` : ''}...`
            }
            className={`nz-input-field flex-1 min-w-[200px] px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-surface border font-body text-[13.5px] text-nz-on-surface placeholder:text-nz-on-surface-variant focus:outline-none ${
              habitNameError
                ? 'border-nz-secondary focus:border-nz-secondary focus-visible:ring-2 focus-visible:ring-nz-secondary/25'
                : 'border-nz-outline-variant'
            }`}
          />
          {activeListId === 'all' && visibleLists.length > 1 && (
            <CustomSelect<string>
              value={effectiveTargetListId}
              onChange={setTargetListId}
              ariaLabel={isAr ? 'القائمة المستهدفة' : 'Target list'}
              className="min-w-[132px] shrink-0"
              options={visibleLists.map((list) => ({
                value: list.id,
                label: localizeListName(list),
                icon: list.spiritual ? 'mosque' : 'spa',
              }))}
            />
          )}
          <CustomSelect<string>
            value={newHabitScheduleMode === 'specific' ? 'specific' : String(newHabitTarget)}
            onChange={(val) => {
              if (val === 'specific') {
                setNewHabitScheduleMode('specific');
              } else {
                setNewHabitScheduleMode('weekly');
                setNewHabitTarget(Number(val));
              }
            }}
            ariaLabel={isAr ? 'جدول العادة' : 'Habit schedule'}
            className="min-w-[148px] shrink-0"
            options={[
              { value: '7', label: isAr ? '٧ أيام/أسبوع' : '7 days/wk', badge: '7×' },
              { value: '6', label: isAr ? '٦ أيام/أسبوع' : '6 days/wk', badge: '6×' },
              { value: '5', label: isAr ? '٥ أيام/أسبوع' : '5 days/wk', badge: '5×' },
              { value: '4', label: isAr ? '٤ أيام/أسبوع' : '4 days/wk', badge: '4×' },
              { value: '3', label: isAr ? '٣ أيام/أسبوع' : '3 days/wk', badge: '3×' },
              { value: '2', label: isAr ? 'يومان/أسبوع' : '2 days/wk', badge: '2×' },
              { value: '1', label: isAr ? 'يوم/أسبوع' : '1 day/wk', badge: '1×' },
              { value: 'specific', label: isAr ? 'أيام محددة...' : 'Specific days…', icon: 'calendar_check' },
            ]}
          />
          <button
            type="submit"
            className="nz-btn-glow inline-flex items-center gap-1.5 px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold shrink-0"
          >
            <Icon name="add" size={14} />
            <span>{isAr ? 'إضافة' : 'Add'}</span>
          </button>
        </div>
        {newHabitScheduleMode === 'specific' && (
          <div className="nz-dropdown-in flex flex-wrap items-center gap-1.5 pt-0.5 px-0.5">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant me-1">
              {isAr ? 'أيام التكرار:' : 'Repeat on:'}
            </span>
            {weekdayOrder.map((day) => {
              const active = newHabitDays.includes(day);
              return (
                <button
                  key={day}
                  type="button"
                  aria-pressed={active}
                  title={getWeekdayFullLabel(day, isAr)}
                  onClick={() => toggleNewHabitDay(day)}
                  className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] border font-label text-[11.5px] transition-colors ${
                    active
                      ? 'bg-nz-primary border-nz-primary text-nz-on-primary font-semibold'
                      : 'bg-nz-surface border-nz-outline-variant/80 text-nz-on-surface-variant hover:border-nz-primary/50 hover:text-nz-on-surface'
                  }`}
                >
                  {getWeekdayShortLabel(day, isAr)}
                </button>
              );
            })}
            <span className="font-mono text-[11px] text-nz-on-surface-variant/85 ms-auto tabular-nums">
              {isAr ? `${newHabitDays.length} أيام/أسبوع` : `${newHabitDays.length}× / week`}
            </span>
          </div>
        )}
        {habitNameError && (
          <p role="alert" className="font-body text-[12px] text-nz-secondary px-1">
            {isAr ? 'يرجى كتابة اسم للعادة قبل الإضافة.' : 'Please enter a habit name before adding.'}
          </p>
        )}
      </form>

      {/* Collapsible Habit Presets Panel */}
      {presetsOpen && (
        <section
          aria-label={isAr ? 'قوالب العادات الجاهزة' : 'Habit Presets'}
          className="nz-dropdown-in rounded-[var(--nz-radius-md)] bg-gradient-to-br from-nz-primary/[0.06] via-nz-surface-low to-nz-surface-low border border-nz-primary/30 p-4 flex flex-col gap-3.5 shadow-[0_8px_32px_-16px_rgba(var(--nz-accent-rgb),0.28)]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {visiblePresetGroups.map((g) => {
                const active = effectivePresetGroup === g.id;
                const isIslamic = g.id === 'islamic';
                return (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setPresetGroup(g.id)}
                    className={`nz-glow-chip inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--nz-radius)] border font-label text-[12px] font-medium ${
                      active
                        ? isIslamic
                          ? 'bg-gold/15 border-gold/50 text-gold font-semibold'
                          : 'bg-nz-primary/15 border-nz-primary/45 text-nz-primary font-semibold nz-active-glow'
                        : 'bg-nz-surface border-nz-outline-variant/80 text-nz-on-surface-variant hover:text-nz-on-surface'
                    }`}
                  >
                    <Icon
                      name={g.id === 'islamic' ? 'star' : g.id === 'morning' ? 'sunrise' : 'spa'}
                      size={12}
                    />
                    <span>{isAr ? g.labelAr : g.labelEn}</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center gap-2">
              {remainingPresets.length > 0 && (
                <button
                  type="button"
                  onClick={handleAddAllRemainingPresets}
                  className="nz-btn-glow inline-flex items-center gap-1.5 px-3 py-1 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12px] font-semibold"
                >
                  <Icon name="add" size={13} />
                  <span>
                    {isAr
                      ? `إضافة الكل (${remainingPresets.length})`
                      : `Add all (${remainingPresets.length})`}
                  </span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setPresetsOpen(false)}
                aria-label={isAr ? 'إغلاق القوالب' : 'Close presets'}
                className="nz-icon-btn nz-icon-spin w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent inline-flex items-center justify-center text-nz-on-surface-variant"
              >
                <Icon name="close" size={14} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-2">
            {activePresets.map((preset) => {
              const added = isPresetAdded(preset);
              const isIslamic = preset.group === 'islamic';
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={added}
                  onClick={() => handleAddSinglePreset(preset)}
                  className={`text-start px-3 py-2.5 rounded-[var(--nz-radius)] border flex items-center justify-between gap-2 ${
                    added
                      ? 'bg-nz-surface/50 border-nz-primary/25 text-nz-on-surface-variant/80 cursor-default'
                      : isIslamic
                        ? 'nz-card-glow-gold bg-nz-surface border-gold/25 hover:bg-nz-surface-high text-nz-on-surface'
                        : 'nz-card-glow bg-nz-surface border-nz-outline-variant/80 hover:bg-nz-surface-high text-nz-on-surface'
                  }`}
                >
                  <div className="min-w-0 flex flex-col gap-0.5">
                    <span className="font-body text-[13px] font-medium truncate">
                      {isAr ? preset.nameAr : preset.name}
                    </span>
                    <span className="font-mono text-[10.5px] text-nz-on-surface-variant tabular-nums">
                      {isAr ? `${preset.targetPerWeek} أيام/أسبوع` : `${preset.targetPerWeek}× / week`}
                    </span>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                      added
                        ? 'bg-nz-primary/20 text-nz-primary'
                        : isIslamic
                          ? 'bg-gold/15 text-gold'
                          : 'bg-nz-primary/15 text-nz-primary'
                    }`}
                  >
                    <Icon name={added ? 'check' : 'add'} size={13} strokeWidth={2.4} />
                  </span>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Split: 7-Day Dot Matrix + 28-Day Heatmap & XP Milestones */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-8 flex flex-col">
          {filteredHabits.length === 0 ? (
            <EmptyState
              icon="spa"
              title={isAr ? 'لا توجد عادات في هذه القائمة بعد' : 'No habits in this list yet'}
              description={
                isAr
                  ? 'اكتب اسم عادة بالأعلى أو اختر من القوالب الجاهزة.'
                  : 'Type a habit name above or pick from ready-made presets.'
              }
              actionLabel={
                activeListObj && activeListObj.id === 'islamic'
                  ? isAr ? 'استعراض العادات الإسلامية الجاهزة' : 'Browse Islamic presets'
                  : isAr ? 'استعراض القوالب الجاهزة' : 'Browse presets'
              }
              actionIcon="star"
              onAction={() => {
                const match = visiblePresetGroups.find((g) => g.id === activeListId);
                if (match) setPresetGroup(match.id);
                setPresetsOpen(true);
              }}
              secondaryActionLabel={isAr ? 'كتابة عادة' : 'Type a habit'}
              onSecondaryAction={() => newHabitInputRef.current?.focus()}
            />
          ) : (
            <div className="overflow-x-auto">
              {/* Header row with weekday + day number so columns are unmistakable */}
              <div className="relative grid grid-cols-[minmax(180px,1fr)_repeat(7,36px)_76px_32px] items-end gap-1.5 pb-2 border-b border-nz-outline-variant/75 text-nz-on-surface-variant font-label text-[11px]">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 -bottom-px h-px nz-line-flow-subtle nz-flow-d1"
                />
                <div className="flex items-center justify-between gap-2 pe-2">
                  <span>{isAr ? 'العادة' : 'Habit'}</span>
                  {uncheckedToday.length > 0 && (
                    <button
                      type="button"
                      onClick={markAllToday}
                      className="nz-link-pill px-2 py-0.5 font-label text-[11px] font-medium text-nz-primary whitespace-nowrap"
                    >
                      {isAr ? `إنجاز الكل اليوم (${uncheckedToday.length})` : `Mark all today (${uncheckedToday.length})`}
                    </button>
                  )}
                </div>
                {last7Days.map((d) => (
                  <span
                    key={d.iso}
                    className={`flex flex-col items-center gap-0.5 py-1 rounded-[var(--nz-radius-sm)] ${
                      d.isToday
                        ? 'bg-nz-primary/[0.1] text-nz-primary font-semibold'
                        : ''
                    }`}
                  >
                    <span className="leading-none">{d.short}</span>
                    <span className={`font-mono text-[10px] leading-none tabular-nums ${d.isToday ? 'text-nz-primary' : 'text-nz-on-surface-variant/70'}`}>
                      {d.dayNum}
                    </span>
                  </span>
                ))}
                <span className="text-end pb-1">{isAr ? 'الأسبوع' : 'Week'}</span>
                <span />
              </div>

              {/* Habit rows */}
              <div className="divide-y divide-nz-outline-variant/55">
                {filteredHabits.map((habit, idx) => {
                  const target = getHabitWeeklyTarget(habit);
                  const doneWeek = last7Days.filter((d) => habit.completedDates.includes(d.iso)).length;
                  const weekPct = Math.min(100, Math.round((doneWeek / target) * 100));
                  const streak = computeHabitStreak(habit);
                  const habitListObj = data.habitLists.find((l) => l.id === habit.listId);
                  const scheduleLabel = formatHabitSchedule(habit, isAr, data.preferences.weekStartsOn);
                  return (
                    <div
                      key={habit.id}
                      style={{ '--stagger-i': Math.min(idx, 10) } as React.CSSProperties}
                      className="nz-row-glow nz-stagger-in grid grid-cols-[minmax(180px,1fr)_repeat(7,36px)_76px_32px] items-center gap-1.5 py-3 px-1.5 -mx-1.5 rounded-[var(--nz-radius)]"
                    >
                      <button
                        type="button"
                        onClick={() => setHabitCalendarId(habit.id)}
                        className="nz-link-pill px-1.5 py-1 -mx-1.5 text-start flex flex-col min-w-0 group"
                      >
                        <span className="font-body text-[13.5px] font-medium text-nz-on-surface group-hover:text-nz-primary truncate transition-colors">
                          {isAr ? habit.nameAr : habit.name}
                        </span>
                        <span className="font-mono text-[11px] text-nz-on-surface-variant truncate tabular-nums">
                          {scheduleLabel}
                          {activeListId === 'all' && habitListObj ? ` · ${localizeListName(habitListObj)}` : ''}
                          {streak > 0 && (
                            <span className="text-gold">
                              {isAr
                                ? ` · سلسلة ${streak} ${streak === 1 ? 'يوم' : streak === 2 ? 'يومان' : streak <= 10 ? 'أيام' : 'يوماً'}`
                                : ` · ${streak}d streak`}
                            </span>
                          )}
                          <span> · +15 XP</span>
                        </span>
                      </button>

                      {last7Days.map((d) => {
                        const checked = habit.completedDates.includes(d.iso);
                        const scheduled = isHabitScheduledOnDate(habit, d.iso);
                        const restTitle = !scheduled
                          ? isAr
                            ? 'يوم راحة (غير مجدول — اضغط للتسجيل)'
                            : 'Rest day (not scheduled — click to log anyway)'
                          : undefined;
                        return (
                          <div
                            key={d.iso}
                            className={`flex items-center justify-center py-1 -my-1 rounded-[var(--nz-radius-sm)] ${
                              d.isToday ? 'bg-nz-primary/[0.045]' : ''
                            }`}
                          >
                            <button
                              type="button"
                              aria-pressed={checked}
                              title={restTitle}
                              onClick={() => toggleHabitDate(habit.id, d.iso)}
                              aria-label={`${isAr ? habit.nameAr : habit.name} — ${d.iso}${!scheduled ? (isAr ? ' (يوم راحة)' : ' (rest day)') : ''}`}
                              className={`nz-dot-glow w-7 h-7 rounded-full border flex items-center justify-center ${
                                checked
                                  ? 'bg-nz-primary border-nz-primary text-nz-on-primary nz-dot-checked-glow nz-check-pop'
                                  : !scheduled
                                    ? 'bg-transparent border-dashed border-nz-outline-variant/55 text-nz-outline/60 opacity-60 hover:opacity-100 hover:border-nz-primary/45'
                                    : d.isToday
                                      ? 'bg-nz-surface border-nz-primary/55 hover:bg-nz-primary/15'
                                      : 'bg-nz-surface border-nz-outline-variant/70 hover:border-nz-primary/45'
                              }`}
                            >
                              {checked ? (
                                <Icon name="check" size={12} strokeWidth={2.8} />
                              ) : !scheduled ? (
                                <span className="w-1 h-1 rounded-full bg-nz-outline/50" aria-hidden="true" />
                              ) : null}
                            </button>
                          </div>
                        );
                      })}

                      <div className="flex flex-col items-end gap-1">
                        <span className={`font-mono text-[12px] tabular-nums leading-none ${weekPct >= 100 ? 'text-gold font-semibold' : 'text-nz-on-surface'}`}>
                          {doneWeek}/{target}
                        </span>
                        <div className="w-12 h-[3px] rounded-full bg-nz-surface-highest overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-300 ${
                              weekPct >= 100 ? 'bg-gold' : 'bg-nz-primary'
                            }`}
                            style={{ width: `${weekPct}%` }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => deleteHabit(habit.id)}
                        aria-label={isAr ? `حذف ${habit.nameAr}` : `Delete ${habit.name}`}
                        className="nz-icon-btn-danger w-7 h-7 mx-auto rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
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
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-label text-[12.5px] font-semibold text-nz-on-surface-variant">
                {isAr ? 'آخر ٢٨ يوماً' : 'Last 28 Days'}
              </h2>
              <span className="font-mono text-[12px] font-semibold text-nz-primary tabular-nums">
                {heatmapOverallPct}%
              </span>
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
                    className={`aspect-square rounded-[var(--nz-radius-sm)] border ${bg} transition-transform duration-150 hover:scale-110 hover:z-10 hover:shadow-[0_0_12px_rgba(var(--nz-accent-rgb),0.45)]`}
                  />
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[11px] font-label text-nz-on-surface-variant">
              <span>{isAr ? 'آخر ٤ أسابيع' : 'Last 4 weeks'}</span>
              <span className="inline-flex items-center gap-1" aria-hidden="true">
                <span>{isAr ? 'أقل' : 'Less'}</span>
                <span className="w-2.5 h-2.5 rounded-[2px] bg-nz-surface border border-nz-outline-variant/50" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-nz-primary/25 border border-nz-primary/35" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-nz-primary/55 border border-nz-primary/60" />
                <span className="w-2.5 h-2.5 rounded-[2px] bg-nz-primary border border-nz-primary" />
                <span>{isAr ? 'أكثر' : 'More'}</span>
              </span>
            </div>
          </section>

          <section className="pt-5 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-label text-[12.5px] font-semibold text-nz-on-surface-variant">
                {isAr ? 'الإنجازات' : 'Milestones'}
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
                    <span className={`rounded-full flex items-center justify-center shrink-0 ${done ? 'nz-check-pop' : ''}`}>
                      <Icon
                        name={done ? 'check_circle' : 'radio_button_unchecked'}
                        size={15}
                        className={done ? 'text-nz-primary' : 'text-nz-outline'}
                      />
                    </span>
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
