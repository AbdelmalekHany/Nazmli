import { useEffect, useMemo, useRef, useState } from 'react';
import { useNazmli } from '../../context/NazmliContext';
import type { RepeatRule, TaskCategory, TaskPriority } from '../../types/nazmli';
import { localizeCategory, localizePriority, localizeRepeat } from '../../utils/i18n';
import { CustomSelect } from '../CustomSelect';
import { EmptyState } from '../EmptyState';
import { Icon } from '../Icon';
import { PageContextBar } from '../PageContextBar';

type SortOption = 'due' | 'priority' | 'duration' | 'title';

function daysOverdue(dueDate: string, todayISO: string): number {
  const diff = Math.round(
    (new Date(`${todayISO}T12:00:00`).getTime() - new Date(`${dueDate}T12:00:00`).getTime()) / 86400000
  );
  return Math.max(0, diff);
}

export function TasksView() {
  const {
    data,
    todayISO,
    addTask,
    toggleTask,
    toggleTaskSubtask,
    duplicateTask,
    deleteTask,
    clearCompletedTasks,
    batchCompleteTasks,
    batchMoveTasksToToday,
    batchClearFailedTasks,
    batchDeleteTasks,
    updateTask,
    setTaskDetailsId,
    openAddTaskModal,
    setTimerTaskId,
    setActiveView,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';

  const [filterText, setFilterText] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'overdue' | 'completed'>('all');
  const [priorityFilter, setPriorityFilter] = useState<'all' | TaskPriority>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | TaskCategory>('all');
  const [sortBy, setSortBy] = useState<SortOption>('due');

  // Inline Quick Add state
  const [quickTitle, setQuickTitle] = useState('');
  const [quickTitleError, setQuickTitleError] = useState(false);
  const [confirmClearCompleted, setConfirmClearCompleted] = useState(false);
  const quickInputRef = useRef<HTMLInputElement>(null);

  // Expandable inline subtasks per task row
  const [expandedTaskIds, setExpandedTaskIds] = useState<Set<string>>(() => new Set());

  // Toggleable batch selection state
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(() => new Set());

  // Auto-prune stale selected IDs when tasks change
  useEffect(() => {
    const validIds = new Set(data.tasks.map((t) => t.id));
    setSelectedIds((prev) => {
      let changed = false;
      const next = new Set<string>();
      prev.forEach((id) => {
        if (validIds.has(id)) {
          next.add(id);
        } else {
          changed = true;
        }
      });
      return changed ? next : prev;
    });
  }, [data.tasks]);

  const overdueTasks = useMemo(
    () => data.tasks.filter((t) => !t.completed && !t.failed && t.dueDate < todayISO),
    [data.tasks, todayISO]
  );

  const filteredTasks = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const prioRank = (p: TaskPriority) => (p === 'high' ? 0 : p === 'medium' ? 1 : 2);
    return data.tasks
      .filter((t) => {
        if (statusFilter === 'active' && (t.completed || t.failed)) return false;
        if (statusFilter === 'overdue' && (t.completed || t.failed || t.dueDate >= todayISO)) return false;
        if (statusFilter === 'completed' && !t.completed) return false;
        if (priorityFilter !== 'all' && t.priority !== priorityFilter) return false;
        if (categoryFilter !== 'all' && t.category !== categoryFilter) return false;
        if (q && !t.title.toLowerCase().includes(q) && !(t.notes ?? '').toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const doneDiff = Number(a.completed) - Number(b.completed);
        if (doneDiff !== 0) return doneDiff;
        if (sortBy === 'priority') return prioRank(a.priority) - prioRank(b.priority) || a.dueDate.localeCompare(b.dueDate);
        if (sortBy === 'duration') return b.durationMin - a.durationMin || a.dueDate.localeCompare(b.dueDate);
        if (sortBy === 'title') return a.title.localeCompare(b.title);
        return a.dueDate.localeCompare(b.dueDate) || (a.startTime ?? '23:59').localeCompare(b.startTime ?? '23:59');
      });
  }, [data.tasks, filterText, statusFilter, priorityFilter, categoryFilter, sortBy, todayISO]);

  const moveOverdueToToday = () => {
    if (overdueTasks.length === 0) return;
    batchMoveTasksToToday(overdueTasks.map((t) => t.id));
    if (statusFilter === 'overdue') setStatusFilter('active');
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = quickTitle.trim();
    if (!clean) {
      setQuickTitleError(true);
      showToast(isAr ? 'اكتب اسم المهمة أولاً' : 'Enter a task name first', 'warning');
      quickInputRef.current?.focus();
      return;
    }
    setQuickTitleError(false);
    addTask({
      title: clean,
      dueDate: todayISO,
      durationMin: 30,
      priority: priorityFilter === 'all' ? 'medium' : priorityFilter,
      category: categoryFilter === 'all' ? 'work' : categoryFilter,
    });
    setQuickTitle('');
  };

  const toggleExpandedTask = (id: string) => {
    setExpandedTaskIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleSelectId = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectedArray = useMemo(() => Array.from(selectedIds), [selectedIds]);
  const selectedTasks = useMemo(
    () => data.tasks.filter((t) => selectedIds.has(t.id)),
    [data.tasks, selectedIds]
  );
  const selectedIncompleteCount = selectedTasks.filter((t) => !t.completed).length;
  const selectedMovableCount = selectedTasks.filter((t) => t.dueDate !== todayISO || t.failed).length;
  const selectedFailedCount = selectedTasks.filter((t) => t.failed).length;

  const repeatingTasks = useMemo(
    () => data.tasks.filter((t) => t.repeat && t.repeat !== 'none'),
    [data.tasks]
  );

  const activeCount = data.tasks.filter((t) => !t.completed && !t.failed).length;
  const completedCount = data.tasks.filter((t) => t.completed).length;
  const highCount = data.tasks.filter((t) => !t.completed && !t.failed && t.priority === 'high').length;
  const totalEstMin = data.tasks
    .filter((t) => !t.completed && !t.failed)
    .reduce((acc, t) => acc + t.durationMin, 0);

  const resetAllFilters = () => {
    setFilterText('');
    setStatusFilter('all');
    setPriorityFilter('all');
    setCategoryFilter('all');
  };

  return (
    <div className="w-full flex-1 flex flex-col">
      {/* Unified Page Header */}
      <PageContextBar
        title={isAr ? 'المهام' : 'Tasks'}
        icon="tasks"
        stats={[
          {
            label: isAr ? 'النشطة' : 'Active',
            value: activeCount,
          },
          {
            label: isAr ? 'عالية' : 'High priority',
            value: highCount,
            tone: highCount > 0 ? 'danger' : 'default',
          },
          ...(overdueTasks.length > 0
            ? [
                {
                  label: isAr ? 'متأخرة' : 'Overdue',
                  value: overdueTasks.length,
                  tone: 'danger' as const,
                },
              ]
            : []),
          {
            label: isAr ? 'المكتملة' : 'Completed',
            value: completedCount,
            tone: 'primary',
            progress: data.tasks.length > 0 ? (completedCount / data.tasks.length) * 100 : 0,
          },
        ]}
        actions={
          <>
            {overdueTasks.length > 0 && (
              <button
                type="button"
                onClick={moveOverdueToToday}
                className="nz-btn-danger inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-secondary/45 font-label text-[12.5px] text-nz-secondary whitespace-nowrap shrink-0"
              >
                <Icon name="today" size={14} />
                <span>{isAr ? `نقل المتأخرة لليوم (${overdueTasks.length})` : `Move overdue (${overdueTasks.length})`}</span>
              </button>
            )}
            {completedCount > 0 && (
              confirmClearCompleted ? (
                <div className="inline-flex items-center gap-1.5 px-1.5 py-1 rounded-[var(--nz-radius)] border border-nz-secondary/40 bg-nz-secondary-container/20 shrink-0">
                  <span className="font-label text-[11.5px] text-nz-on-surface-variant px-1">
                    {isAr ? `مسح ${completedCount}؟` : `Clear ${completedCount}?`}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      clearCompletedTasks();
                      setConfirmClearCompleted(false);
                    }}
                    className="nz-btn-danger-solid px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-secondary text-nz-on-secondary font-label text-[11.5px] font-semibold"
                  >
                    {isAr ? 'مسح' : 'Clear'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearCompleted(false)}
                    className="nz-btn-ghost px-2 py-0.5 rounded-[var(--nz-radius-sm)] text-nz-on-surface-variant font-label text-[11.5px]"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearCompleted(true)}
                  className="nz-btn-danger px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12.5px] text-nz-on-surface-variant whitespace-nowrap shrink-0"
                >
                  {isAr ? `مسح المكتملة (${completedCount})` : `Clear completed (${completedCount})`}
                </button>
              )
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
        <span className="tabular-nums">
          {filteredTasks.length !== data.tasks.length
            ? isAr
              ? `عرض ${filteredTasks.length} من ${data.tasks.length} مهمة`
              : `Showing ${filteredTasks.length} of ${data.tasks.length} tasks`
            : isAr
              ? `${data.tasks.length} مهمة إجمالاً`
              : `${data.tasks.length} total task${data.tasks.length === 1 ? '' : 's'}`}
        </span>
        <span className="text-nz-outline/65" aria-hidden="true">·</span>
        <span className="tabular-nums">
          {(totalEstMin / 60).toFixed(1)}{isAr ? 'س مخطط' : 'h estimated'}
        </span>
        <span className="hidden sm:inline text-nz-outline/65" aria-hidden="true">·</span>
        <span className="hidden sm:inline text-nz-on-surface-variant/85 tabular-nums">
          {isAr ? '+25 XP لكل مهمة مكتملة' : '+25 XP per completed task'}
        </span>
      </PageContextBar>

      {/* Unboxed Full-Height Split Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT: Quick Add, Filters, Batch Bar, Hairline Task List */}
        <section className="relative lg:col-span-8 lg:pe-6 py-4 flex flex-col gap-3.5 lg:border-e border-nz-outline-variant/75">
          <span
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute inset-y-4 end-0 w-px nz-spine-flow-subtle nz-flow-d1"
          />
          {/* Quick Add Bar */}
          <form onSubmit={handleQuickAdd} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <input
                ref={quickInputRef}
                type="text"
                value={quickTitle}
                aria-invalid={quickTitleError}
                onChange={(e) => {
                  setQuickTitle(e.target.value);
                  if (quickTitleError && e.target.value.trim()) setQuickTitleError(false);
                }}
                placeholder={
                  isAr
                    ? 'إضافة سريعة لليوم...'
                    : 'Quick add a task for today...'
                }
                className={`nz-input-field flex-1 min-w-0 px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-surface border font-body text-[13.5px] text-nz-on-surface placeholder:text-nz-on-surface-variant/80 focus:outline-none ${
                  quickTitleError
                    ? 'border-nz-secondary focus:border-nz-secondary focus-visible:ring-2 focus-visible:ring-nz-secondary/25'
                    : 'border-nz-outline-variant'
                }`}
              />
              <button
                type="submit"
                className="nz-btn-secondary inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[13px] font-semibold text-nz-primary hover:text-nz-primary whitespace-nowrap shrink-0"
              >
                <Icon name="add" size={14} />
                <span>{isAr ? 'إضافة' : 'Add'}</span>
              </button>
            </div>
            {quickTitleError && (
              <p role="alert" className="font-body text-[12px] text-nz-secondary px-1">
                {isAr ? 'يرجى كتابة اسم المهمة قبل الإضافة.' : 'Please enter a task name before adding.'}
              </p>
            )}
          </form>

          {/* Search, Filters & Select Mode Toggle */}
          <div className="flex flex-col gap-2 pb-2.5 border-b border-nz-outline-variant/55">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant">
                {(['all', 'active', 'overdue', 'completed'] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    aria-pressed={statusFilter === s}
                    onClick={() => setStatusFilter(s)}
                    className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[12px] capitalize inline-flex items-center gap-1 ${
                      statusFilter === s
                        ? s === 'overdue'
                          ? 'bg-nz-surface-highest text-nz-secondary font-semibold'
                          : 'bg-nz-surface-highest text-nz-primary font-semibold'
                        : 'text-nz-on-surface-variant'
                    }`}
                  >
                    <span>
                      {isAr
                        ? s === 'all'
                          ? 'الكل'
                          : s === 'active'
                            ? 'النشطة'
                            : s === 'overdue'
                              ? 'متأخرة'
                              : 'المكتملة'
                        : s}
                    </span>
                    {s === 'overdue' && overdueTasks.length > 0 && (
                      <span className="font-mono text-[10px] text-nz-secondary tabular-nums">
                        {overdueTasks.length}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {(filterText.trim() !== '' || statusFilter !== 'all' || priorityFilter !== 'all' || categoryFilter !== 'all') && (
                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="nz-btn-danger inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] border border-transparent font-label text-[12px] text-nz-on-surface-variant whitespace-nowrap shrink-0"
                  >
                    <Icon name="close" size={13} />
                    <span>{isAr ? 'مسح' : 'Clear'}</span>
                  </button>
                )}

                {data.tasks.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setSelectMode((prev) => {
                        if (prev) setSelectedIds(new Set());
                        return !prev;
                      });
                    }}
                    aria-pressed={selectMode}
                    className={`nz-glow-chip inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[var(--nz-radius)] border font-label text-[12px] font-medium whitespace-nowrap shrink-0 ${
                      selectMode
                        ? 'bg-nz-primary/14 border-nz-primary/45 text-nz-primary font-semibold nz-active-glow'
                        : 'bg-nz-surface border-nz-outline-variant text-nz-on-surface-variant hover:text-nz-on-surface'
                    }`}
                  >
                    <Icon name="list_checks" size={13} />
                    <span>{selectMode ? (isAr ? 'إنهاء التحديد' : 'Done') : (isAr ? 'تحديد' : 'Select')}</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-start gap-2 w-full">
              <CustomSelect<'all' | TaskCategory>
                value={categoryFilter}
                onChange={setCategoryFilter}
                ariaLabel={isAr ? 'تصفية حسب الفئة' : 'Filter by category'}
                size="sm"
                className="min-w-[124px]"
                options={[
                  { value: 'all', label: isAr ? 'كل الفئات' : 'All categories', icon: 'layers' },
                  { value: 'work', label: isAr ? 'عمل' : 'Work', icon: 'layers' },
                  { value: 'personal', label: isAr ? 'شخصي' : 'Personal', icon: 'home' },
                  { value: 'spiritual', label: isAr ? 'إيماني' : 'Spiritual', icon: 'mosque' },
                  { value: 'study', label: isAr ? 'دراسة' : 'Study', icon: 'menu_book' },
                ]}
              />

              <CustomSelect<'all' | TaskPriority>
                value={priorityFilter}
                onChange={setPriorityFilter}
                ariaLabel={isAr ? 'تصفية حسب الأولوية' : 'Filter by priority'}
                size="sm"
                className="min-w-[124px]"
                options={[
                  { value: 'all', label: isAr ? 'كل الأولويات' : 'All priorities', icon: 'filter' },
                  { value: 'high', label: isAr ? 'عالية' : 'High', dotColor: 'var(--nz-secondary)' },
                  { value: 'medium', label: isAr ? 'متوسطة' : 'Medium', dotColor: 'var(--nz-gold)' },
                  { value: 'low', label: isAr ? 'منخفضة' : 'Low', dotColor: 'var(--nz-outline)' },
                ]}
              />

              <CustomSelect<SortOption>
                value={sortBy}
                onChange={setSortBy}
                ariaLabel={isAr ? 'ترتيب المهام' : 'Sort tasks'}
                size="sm"
                className="min-w-[116px]"
                options={[
                  { value: 'due', label: isAr ? 'الموعد' : 'Due date', icon: 'calendar_month' },
                  { value: 'priority', label: isAr ? 'الأولوية' : 'Priority', icon: 'flame' },
                  { value: 'duration', label: isAr ? 'المدة' : 'Duration', icon: 'clock' },
                  { value: 'title', label: isAr ? 'الاسم' : 'Title', icon: 'layers' },
                ]}
              />

              <label className="relative flex items-center flex-1 min-w-[160px]">
                <Icon name="search" size={14} className="text-nz-on-surface-variant absolute start-2.5 pointer-events-none" />
                <input
                  type="search"
                  value={filterText}
                  onChange={(e) => setFilterText(e.target.value)}
                  placeholder={isAr ? 'تصفية المهام...' : 'Filter tasks...'}
                  className="nz-input-field ps-8 pe-3 py-1.5 w-full rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[12.5px] text-nz-on-surface placeholder:text-nz-on-surface-variant focus:outline-none"
                />
              </label>
            </div>
          </div>

          {/* Contextual Batch Action Bar */}
          {selectMode && (
            <div className="nz-dropdown-in px-3 py-2.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-primary/35 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2.5">
                <span className="font-mono text-[12px] font-semibold text-nz-primary tabular-nums">
                  {isAr ? `${selectedIds.size} محدد` : `${selectedIds.size} selected`}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedIds(new Set(filteredTasks.map((t) => t.id)))}
                  disabled={filteredTasks.length === 0}
                  className="nz-link-pill px-2 py-0.5 font-label text-[12px] text-nz-on-surface-variant hover:text-nz-primary disabled:opacity-45 disabled:pointer-events-none"
                >
                  {isAr ? 'تحديد الكل' : 'Select all'}
                </button>
                {selectedIds.size > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedIds(new Set())}
                    className="nz-btn-danger px-2 py-0.5 rounded-[var(--nz-radius-sm)] border border-transparent font-label text-[12px] text-nz-on-surface-variant"
                  >
                    {isAr ? 'مسح التحديد' : 'Clear'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  disabled={selectedIncompleteCount === 0}
                  onClick={() => {
                    batchCompleteTasks(selectedArray);
                    setSelectedIds(new Set());
                  }}
                  className="nz-glow-chip inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary/15 border border-nz-primary/35 font-label text-[11.5px] font-semibold text-nz-primary hover:bg-nz-primary hover:text-nz-on-primary disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
                >
                  <Icon name="check" size={12} />
                  <span>{isAr ? 'إكمال المحدد' : 'Complete selected'}</span>
                </button>

                <button
                  type="button"
                  disabled={selectedMovableCount === 0}
                  onClick={() => {
                    batchMoveTasksToToday(selectedArray);
                    setSelectedIds(new Set());
                  }}
                  className="nz-btn-secondary inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-outline-variant font-label text-[11.5px] font-medium text-nz-on-surface hover:text-nz-primary disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
                >
                  <Icon name="today" size={12} />
                  <span>{isAr ? 'نقل لليوم' : 'Move to today'}</span>
                </button>

                <button
                  type="button"
                  disabled={selectedFailedCount === 0}
                  onClick={() => {
                    batchClearFailedTasks(selectedArray);
                    setSelectedIds(new Set());
                  }}
                  className="nz-btn-danger inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-outline-variant font-label text-[11.5px] font-medium text-nz-on-surface-variant disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
                >
                  <Icon name="restart_alt" size={12} />
                  <span>{isAr ? 'إلغاء وسم فائتة' : 'Clear missed'}</span>
                </button>

                <button
                  type="button"
                  disabled={selectedIds.size === 0}
                  onClick={() => {
                    batchDeleteTasks(selectedArray);
                    setSelectedIds(new Set());
                  }}
                  className="nz-btn-danger inline-flex items-center gap-1 px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-outline-variant font-label text-[11.5px] font-medium text-nz-secondary disabled:opacity-40 disabled:pointer-events-none whitespace-nowrap"
                >
                  <Icon name="delete" size={12} />
                  <span>{isAr ? 'حذف المحدد' : 'Delete selected'}</span>
                </button>
              </div>
            </div>
          )}

          {/* Hairline Rows */}
          {filteredTasks.length === 0 ? (
            data.tasks.length === 0 ? (
              <EmptyState
                icon="check_circle"
                title={isAr ? 'قائمة المهام فارغة حالياً' : 'Your task list is empty'}
                description={
                  isAr
                    ? 'اكتب مهمة في الإضافة السريعة بالأعلى أو أضف مهمة مجدولة كاملة.'
                    : 'Type a task in the quick-add bar above or open the full task form.'
                }
                actionLabel={isAr ? 'إضافة مهمة' : 'Add task'}
                actionIcon="add"
                onAction={() => openAddTaskModal(todayISO)}
              />
            ) : (
              <EmptyState
                tone="neutral"
                icon="filter"
                title={isAr ? 'لا توجد مهام مطابقة للتصفية' : 'No tasks match your filters'}
                description={
                  isAr
                    ? 'أعد ضبط البحث أو الفئات لعرض جميع المهام.'
                    : 'Reset your active filters or search query to view all tasks.'
                }
                actionLabel={isAr ? 'إعادة ضبط التصفية' : 'Reset filters'}
                actionTone="danger"
                onAction={resetAllFilters}
                secondaryActionLabel={isAr ? 'إضافة مهمة' : 'Add task'}
                onSecondaryAction={() => openAddTaskModal(todayISO)}
              />
            )
          ) : (
            <div className="divide-y divide-nz-outline-variant/60">
              {filteredTasks.map((task, idx) => {
                const subTotal = task.subtasks?.length ?? 0;
                const subDone = task.subtasks?.filter((s) => s.done).length ?? 0;
                const isExpanded = expandedTaskIds.has(task.id);
                const isSelected = selectedIds.has(task.id);
                const isOverdue = !task.completed && !task.failed && task.dueDate < todayISO;

                return (
                  <div
                    key={task.id}
                    style={{ '--stagger-i': Math.min(idx, 10) } as React.CSSProperties}
                    className={`nz-row-glow nz-stagger-in py-3 px-2 -mx-2 rounded-[var(--nz-radius)] flex flex-col gap-2 ${
                      isSelected ? 'bg-nz-primary/[0.06]' : ''
                    } ${task.completed ? 'nz-complete-sweep' : ''}`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        {selectMode && (
                          <button
                            type="button"
                            onClick={() => toggleSelectId(task.id)}
                            aria-label={isSelected ? (isAr ? 'إلغاء التحديد' : 'Deselect task') : (isAr ? 'تحديد المهمة' : 'Select task')}
                            aria-pressed={isSelected}
                            className={`nz-choice-btn mt-0.5 w-4 h-4 rounded-[var(--nz-radius-sm)] border shrink-0 flex items-center justify-center ${
                              isSelected
                                ? 'bg-nz-primary border-nz-primary text-nz-on-primary'
                                : 'bg-nz-surface border-nz-outline hover:border-nz-primary'
                            }`}
                          >
                            {isSelected && <Icon name="check" size={11} strokeWidth={3} />}
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => toggleTask(task.id)}
                          aria-label={
                            task.completed
                              ? isAr ? 'إلغاء الإتمام' : 'Mark incomplete'
                              : isAr ? 'إتمام المهمة' : 'Mark complete'
                          }
                          className={`nz-dot-glow mt-0.5 w-4.5 h-4.5 rounded-full border shrink-0 flex items-center justify-center ${
                            task.completed
                              ? 'bg-nz-primary border-nz-primary text-nz-on-primary nz-dot-checked-glow nz-check-pop'
                              : task.failed
                                ? 'border-nz-secondary bg-nz-secondary-container text-nz-on-secondary-container'
                                : 'border-nz-outline hover:border-nz-primary'
                          }`}
                        >
                          {task.completed && <Icon name="check" size={11} strokeWidth={2.8} />}
                        </button>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setTaskDetailsId(task.id)}
                              className={`nz-link-pill px-1.5 py-0.5 -mx-1.5 font-body text-[14px] font-medium text-start hover:text-nz-primary truncate ${
                                task.completed ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'
                              }`}
                            >
                              {task.title}
                            </button>
                            {task.repeat && task.repeat !== 'none' && (
                              <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-nz-primary">
                                <Icon name="repeat" size={11} />
                                {localizeRepeat(task.repeat, isAr)}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 font-mono text-[11.5px] text-nz-on-surface-variant flex-wrap tabular-nums">
                            <span className={isOverdue ? 'text-nz-secondary font-medium' : ''}>
                              {task.dueDate === todayISO
                                ? isAr ? 'اليوم' : 'Today'
                                : isOverdue
                                  ? isAr
                                    ? (() => {
                                        const lateDays = daysOverdue(task.dueDate, todayISO);
                                        return `${task.dueDate} (متأخرة ${lateDays === 1 ? 'يوم' : lateDays === 2 ? 'يومان' : lateDays <= 10 ? `${lateDays} أيام` : `${lateDays} يوماً`})`;
                                      })()
                                    : `${task.dueDate} (${daysOverdue(task.dueDate, todayISO)}d late)`
                                  : task.dueDate}
                            </span>
                            <span>· {localizeCategory(task.category, isAr)}</span>
                            {task.startTime && <span>· {task.startTime}</span>}
                            <span>· {task.durationMin}{isAr ? 'د' : 'm'}</span>
                            {subTotal > 0 && (
                              <button
                                type="button"
                                onClick={() => toggleExpandedTask(task.id)}
                                className="nz-link-pill px-1.5 py-0.5 inline-flex items-center gap-1 text-nz-primary font-medium"
                              >
                                <span>· {subDone}/{subTotal} {isAr ? 'خطوات' : 'steps'}</span>
                                <Icon name={isExpanded ? 'chevron_up' : 'chevron_down'} size={12} />
                              </button>
                            )}
                            <span className="text-gold">· +25 XP</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 ps-7 sm:ps-0">
                        {isOverdue && (
                          <button
                            type="button"
                            onClick={() => batchMoveTasksToToday([task.id])}
                            className="nz-btn-danger px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-secondary/40 font-label text-[11.5px] font-medium text-nz-secondary whitespace-nowrap shrink-0"
                          >
                            {isAr ? 'نقل لليوم' : 'Move to today'}
                          </button>
                        )}
                        <span
                          className={`w-2 h-2 rounded-full me-1 ${
                            task.priority === 'high' ? 'bg-nz-secondary' : task.priority === 'medium' ? 'bg-gold' : 'bg-nz-outline'
                          }`}
                          title={isAr ? `أولوية ${localizePriority(task.priority, true)}` : `${task.priority} priority`}
                        />
                        <button
                          type="button"
                          onClick={() => setTaskDetailsId(task.id)}
                          className="nz-link-pill px-2 py-1 font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-primary"
                        >
                          {isAr ? 'التفاصيل' : 'Details'}
                        </button>
                        {!task.completed && !task.failed && (
                          <button
                            type="button"
                            onClick={() => {
                              setTimerTaskId(task.id);
                              setActiveView('pomodoro');
                            }}
                            title={isAr ? 'بدء جلسة تركيز' : 'Start focus session'}
                            className="nz-icon-btn w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
                          >
                            <Icon name="play_arrow" size={14} />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => duplicateTask(task.id)}
                          title={isAr ? 'نسخ المهمة' : 'Duplicate task'}
                          aria-label={isAr ? 'نسخ المهمة' : 'Duplicate task'}
                          className="nz-icon-btn w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
                        >
                          <Icon name="copy" size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTask(task.id)}
                          aria-label={isAr ? 'حذف المهمة' : 'Delete task'}
                          className="nz-icon-btn-danger w-7 h-7 rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
                        >
                          <Icon name="delete" size={14} />
                        </button>
                      </div>
                    </div>

                    {/* Inline Expandable Subtasks */}
                    {subTotal > 0 && isExpanded && task.subtasks && (
                      <div className="ps-8 pe-2 pt-1 flex flex-col gap-1.5">
                        <div className="h-[2px] w-full max-w-xs rounded-full bg-nz-surface-highest overflow-hidden">
                          <div
                            className="h-full rounded-full bg-nz-primary transition-all duration-300"
                            style={{ width: `${Math.round((subDone / subTotal) * 100)}%` }}
                          />
                        </div>
                        <div className="flex flex-col gap-1 pt-0.5">
                          {task.subtasks.map((st) => (
                            <button
                              key={st.id}
                              type="button"
                              onClick={() => toggleTaskSubtask(task.id, st.id)}
                              className="flex items-center gap-2 py-1 px-1.5 -mx-1.5 rounded-[var(--nz-radius-sm)] hover:bg-nz-surface/65 text-start group transition-colors"
                            >
                              <span
                                className={`w-3.5 h-3.5 rounded-[var(--nz-radius-sm)] border flex items-center justify-center shrink-0 transition-colors ${
                                  st.done
                                    ? 'bg-nz-primary border-nz-primary text-nz-on-primary'
                                    : 'border-nz-outline-variant group-hover:border-nz-primary'
                                }`}
                              >
                                {st.done && <Icon name="check" size={10} strokeWidth={3} />}
                              </span>
                              <span
                                className={`font-body text-[12.5px] truncate ${
                                  st.done ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'
                                }`}
                              >
                                {st.title}
                              </span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* RIGHT: Repeating Tasks Manager & Workload Summary */}
        <aside className="lg:col-span-4 lg:ps-6 py-4 flex flex-col divide-y divide-nz-outline-variant/75">
          {/* Workload Summary */}
          <section className="relative pb-5 flex flex-col gap-3.5">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-1 inset-x-0 h-24 bg-[radial-gradient(ellipse_46%_42%_at_50%_48%,rgba(var(--nz-accent-rgb),0.095)_0%,rgba(var(--nz-accent-rgb),0.03)_55%,transparent_100%)]"
            />
            <h2 className="relative font-label text-[12.5px] font-semibold text-nz-on-surface-variant">
              {isAr ? 'نظرة عامة' : 'Overview'}
            </h2>
            <div className="relative grid grid-cols-3 divide-x rtl:divide-x-reverse divide-nz-outline-variant/65 py-1">
              <div className="pe-3">
                <div className="font-display text-[26px] font-bold text-nz-on-surface tabular-nums leading-none">{activeCount}</div>
                <div className="font-label text-[11.5px] text-nz-on-surface-variant mt-1.5">{isAr ? 'مفتوحة' : 'Open'}</div>
              </div>
              <div className="px-3">
                <div className="font-display text-[26px] font-bold text-nz-secondary tabular-nums leading-none">{highCount}</div>
                <div className="font-label text-[11.5px] text-nz-on-surface-variant mt-1.5">{isAr ? 'عالية' : 'High'}</div>
              </div>
              <div className="ps-3">
                <div className="font-display text-[26px] font-bold text-nz-primary tabular-nums leading-none">
                  {(totalEstMin / 60).toFixed(1)}{isAr ? 'س' : 'h'}
                </div>
                <div className="font-label text-[11.5px] text-nz-on-surface-variant mt-1.5">{isAr ? 'مخطط' : 'Planned'}</div>
              </div>
            </div>
            {data.tasks.length > 0 && (
              <div className="relative flex flex-col gap-1.5 pt-1">
                <div className="flex items-center justify-between text-[11.5px] font-body text-nz-on-surface-variant">
                  <span>{isAr ? 'نسبة الإنجاز الكلية' : 'Overall completion'}</span>
                  <span className="font-mono text-nz-on-surface font-medium tabular-nums">
                    {completedCount}/{data.tasks.length} · {Math.round((completedCount / data.tasks.length) * 100)}%
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-nz-surface-highest overflow-hidden">
                  <div
                    className="h-full rounded-full bg-nz-primary transition-all duration-300"
                    style={{ width: `${Math.round((completedCount / data.tasks.length) * 100)}%` }}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Repeating Tasks */}
          <section className="pt-5 flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-label text-[12.5px] font-semibold text-nz-on-surface-variant">
                {isAr ? 'الروتين' : 'Routines'}
              </h2>
              <span className="font-mono text-[11.5px] text-nz-primary tabular-nums">{repeatingTasks.length}</span>
            </div>

            {repeatingTasks.length === 0 ? (
              <EmptyState
                variant="compact"
                tone="neutral"
                icon="repeat"
                title={isAr ? 'لا توجد مهام متكررة بعد' : 'No repeating tasks yet'}
                description={
                  isAr
                    ? 'افتح تفاصيل أي مهمة لتعيين تكرار يومي أو أسبوعي.'
                    : 'Open any task’s Details to set it to repeat daily, weekdays, or weekly.'
                }
              />
            ) : (
              <div className="divide-y divide-nz-outline-variant/55">
                {repeatingTasks.map((t) => (
                  <div key={t.id} className="py-2.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => setTaskDetailsId(t.id)}
                        className="nz-link-pill px-1.5 py-0.5 -mx-1.5 font-body text-[13px] font-medium text-nz-on-surface hover:text-nz-primary truncate block text-start"
                      >
                        {t.title}
                      </button>
                      <span className="font-mono text-[11px] text-nz-on-surface-variant capitalize tabular-nums">
                        {localizeRepeat(t.repeat ?? 'none', isAr)} · {t.durationMin}{isAr ? 'د' : 'm'}
                      </span>
                    </div>
                    <CustomSelect<RepeatRule>
                      value={t.repeat ?? 'none'}
                      onChange={(val) => updateTask(t.id, { repeat: val })}
                      ariaLabel={isAr ? 'تغيير التكرار' : 'Change repeat rule'}
                      size="sm"
                      className="min-w-[106px] shrink-0"
                      options={[
                        { value: 'daily', label: isAr ? 'يومياً' : 'Daily', icon: 'repeat' },
                        { value: 'weekdays', label: isAr ? 'أيام العمل' : 'Weekdays', icon: 'calendar_month' },
                        { value: 'weekly', label: isAr ? 'أسبوعياً' : 'Weekly', icon: 'calendar_check' },
                        { value: 'none', label: isAr ? 'إيقاف' : 'Off', icon: 'close' },
                      ]}
                    />
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </div>
    </div>
  );
}
