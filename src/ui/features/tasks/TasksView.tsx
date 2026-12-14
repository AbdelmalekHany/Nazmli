import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckSquare2,
  Clock3,
  Flag,
  Layers3,
  ListFilter,
  Pencil,
  Plus,
  Search,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Category, Subtask, Tag as TaskTag, Task, TaskPriority } from '@/domain/models/tasks';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';
import { CategoryRepository, TagRepository, TaskRepository, createId } from '@/infrastructure/db/taskRepositories';
import { CustomSelect, DatePicker, DateTimePicker, DialogFrame, FeatureHeading, FormField, TimePicker } from '@/ui/design-system/FeatureChrome';

const taskRepo = new TaskRepository(nazmliDb);
const categoryRepo = new CategoryRepository(nazmliDb);
const tagRepo = new TagRepository(nazmliDb);

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  urgent: 'border-s-[3px] border-s-[var(--nz-status-danger-text)]',
  high: 'border-s-[3px] border-s-[var(--nz-status-warning-text)]',
  normal: 'border-s-[3px] border-s-[var(--nz-accent-primary)]',
  low: 'border-s-[3px] border-s-[var(--nz-border-strong)]',
};

export function TasksView() {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<TaskTag[]>([]);
  const [dialogTask, setDialogTask] = useState<Task | null | undefined>(undefined);
  const [status, setStatus] = useState<'all' | 'active' | 'completed'>('all');
  const [priority, setPriority] = useState<'all' | TaskPriority>('all');
  const [categoryId, setCategoryId] = useState('all');
  const [tagId, setTagId] = useState('all');
  const [sort, setSort] = useState<'created' | 'priority' | 'scheduled' | 'deadline'>('created');
  const [search, setSearch] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newTag, setNewTag] = useState('');

  const refresh = async () => {
    const [nextTasks, nextCategories, nextTags] = await Promise.all([
      taskRepo.getAll(),
      categoryRepo.getAll(),
      tagRepo.getAll(),
    ]);
    setTasks(nextTasks);
    setCategories(nextCategories);
    setTags(nextTags);
  };
  useEffect(() => {
    void refresh();
  }, []);

  const visible = useMemo(() => {
    const rank: Record<TaskPriority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
    return tasks
      .filter((task) => status === 'all' || (status === 'completed' ? task.completed : !task.completed))
      .filter((task) => priority === 'all' || task.priority === priority)
      .filter((task) => categoryId === 'all' || task.categoryId === categoryId)
      .filter((task) => tagId === 'all' || task.tagIds.includes(tagId))
      .filter((task) => !search || `${task.title} ${task.description}`.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) =>
        sort === 'priority'
          ? rank[a.priority] - rank[b.priority]
          : sort === 'scheduled'
            ? (a.scheduledDate ?? '9999').localeCompare(b.scheduledDate ?? '9999')
            : sort === 'deadline'
              ? (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999')
              : b.createdAt - a.createdAt,
      );
  }, [tasks, status, priority, categoryId, tagId, sort, search]);

  const resetFilters = () => {
    setStatus('all');
    setPriority('all');
    setCategoryId('all');
    setTagId('all');
    setSort('created');
    setSearch('');
  };
  const addCategory = async () => {
    if (!newCategory.trim()) return;
    await categoryRepo.put({ id: createId('category'), name: newCategory.trim(), color: 'var(--nz-accent-primary)' });
    setNewCategory('');
    await refresh();
  };
  const addTag = async () => {
    if (!newTag.trim()) return;
    await tagRepo.put({ id: createId('tag'), name: newTag.trim(), color: 'var(--nz-text-muted)' });
    setNewTag('');
    await refresh();
  };
  const activeCount = tasks.filter((task) => !task.completed).length;
  const completedCount = tasks.length - activeCount;

  return (
    <div className="nz-tasks-view space-y-6">
      <FeatureHeading icon={CheckSquare2} title={t('tasks.title')} description={t('tasks.description')}>
        <button
          type="button"
          onClick={() => setDialogTask(null)}
          className="nz-primary-button inline-flex h-12 items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,var(--nz-accent-primary),var(--nz-accent-secondary))] px-5 text-sm font-bold text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]"
        >
          <Plus className="h-4 w-4" />
          {t('tasks.add')}
        </button>
      </FeatureHeading>

      <section className="grid gap-3 sm:grid-cols-3">
        <TaskSummary icon={Layers3} label={t('tasks.statusAll')} value={tasks.length} tone="neutral" />
        <TaskSummary icon={Clock3} label={t('tasks.active')} value={activeCount} tone="accent" />
        <TaskSummary icon={Check} label={t('tasks.completed')} value={completedCount} tone="success" />
      </section>

      <section className="nz-filter-panel rounded-[var(--nz-radius-card)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-4 shadow-[var(--nz-shadow-sm)] sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <ListFilter className="h-4 w-4 text-[var(--nz-accent-primary)]" />
          <h3 className="text-sm font-bold">{t('tasks.title')}</h3>
          <span className="ms-auto text-xs text-[var(--nz-text-muted)]">
            {visible.length} / {tasks.length}
          </span>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-7">
          <label className="relative sm:col-span-2">
            <Search className="pointer-events-none absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--nz-text-muted)]" />
            <input
              aria-label={t('tasks.search')}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder={t('tasks.search')}
              className="nz-search-input w-full ps-10"
            />
          </label>
          <CustomSelect ariaLabel={t('tasks.status')} value={status} onChange={(value) => setStatus(value as typeof status)} options={[
            { value: 'all', label: t('tasks.statusAll') },
            { value: 'active', label: t('tasks.active') },
            { value: 'completed', label: t('tasks.completed') },
          ]} />
          <CustomSelect ariaLabel={t('tasks.priority')} value={priority} onChange={(value) => setPriority(value as typeof priority)} options={[
            { value: 'all', label: t('tasks.priorityAll') },
            ...(['low', 'normal', 'high', 'urgent'] as const).map((value) => ({ value, label: t(`tasks.priorities.${value}`) })),
          ]} />
          <CustomSelect ariaLabel={t('tasks.category')} value={categoryId} onChange={setCategoryId} options={[
            { value: 'all', label: t('tasks.categoryAll') },
            ...categories.map((category) => ({ value: category.id, label: category.name })),
          ]} />
          <CustomSelect ariaLabel={t('tasks.tag')} value={tagId} onChange={setTagId} options={[
            { value: 'all', label: t('tasks.tagAll') },
            ...tags.map((tag) => ({ value: tag.id, label: tag.name })),
          ]} />
          <CustomSelect ariaLabel={t('tasks.sort')} value={sort} onChange={(value) => setSort(value as typeof sort)} options={[
            { value: 'created', label: t('tasks.sortCreated') },
            { value: 'priority', label: t('tasks.sortPriority') },
            { value: 'scheduled', label: t('tasks.sortScheduled') },
            { value: 'deadline', label: t('tasks.sortDeadline') },
          ]} />
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <section
          key={`${status}-${priority}-${categoryId}-${tagId}-${sort}-${search}`}
          className="space-y-3"
        >
          {visible.map((task) => {
            const category = categories.find((item) => item.id === task.categoryId);
            return (
              <article
                key={task.id}
                className={`nz-task-card group flex items-start gap-3 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-4 shadow-[var(--nz-shadow-xs)] transition hover:-translate-y-0.5 hover:shadow-[var(--nz-shadow-sm)] sm:gap-4 sm:p-5 ${PRIORITY_STYLES[task.priority]}`}
              >
                <button
                  type="button"
                  aria-label={task.completed ? t('tasks.markActive') : t('tasks.markComplete')}
                  onClick={async () => { await taskRepo.toggleComplete(task.id); await refresh(); }}
                  className={`nz-task-check mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border transition ${task.completed ? 'is-complete border-[var(--nz-accent-primary)] bg-[var(--nz-accent-primary)] text-[var(--nz-accent-contrast)]' : 'border-[var(--nz-border-strong)] text-transparent hover:border-[var(--nz-accent-primary)] hover:text-[var(--nz-accent-primary)]'}`}
                >
                  <Check className="h-4 w-4" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className={`font-semibold ${task.completed ? 'text-[var(--nz-text-muted)] line-through' : 'text-[var(--nz-text-primary)]'}`}>
                      {task.title}
                    </h3>
                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide ${task.priority === 'urgent' ? 'bg-[var(--nz-status-danger-bg)] text-[var(--nz-status-danger-text)]' : task.priority === 'high' ? 'bg-[var(--nz-status-warning-bg)] text-[var(--nz-status-warning-text)]' : 'bg-[var(--nz-bg-card-muted)] text-[var(--nz-text-muted)]'}`}>
                      <Flag className="me-1 inline h-3 w-3" />
                      {t(`tasks.priorities.${task.priority}`)}
                    </span>
                  </div>
                  {task.description && (
                    <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[var(--nz-text-muted)]">{task.description}</p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-[var(--nz-text-muted)]">
                    {category && <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nz-accent-soft)] px-2.5 py-1 font-medium text-[var(--nz-accent-primary)]"><i className="h-2 w-2 rounded-full" style={{ background: category.color }} />{category.name}</span>}
                    {task.scheduledDate && <span className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--nz-bg-card-muted)] px-2.5 py-1"><CalendarDays className="h-3.5 w-3.5" />{task.scheduledDate}{task.startTime ? ` · ${task.startTime}` : ''}</span>}
                    {task.tagIds.map((id) => tags.find((tag) => tag.id === id)).filter((tag): tag is TaskTag => Boolean(tag)).map((tag) => <span key={tag.id} className="rounded-lg border border-[var(--nz-border-subtle)] px-2.5 py-1">#{tag.name}</span>)}
                  </div>
                  {task.subtasks.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-[var(--nz-border-subtle)] pt-3">
                      {task.subtasks.map((subtask) => (
                        <label key={subtask.id} className="flex items-center gap-2 text-xs text-[var(--nz-text-secondary)]">
                          <input type="checkbox" checked={subtask.completed} onChange={async () => { await taskRepo.put({ ...task, subtasks: task.subtasks.map((item) => item.id === subtask.id ? { ...item, completed: !item.completed } : item) }); await refresh(); }} />
                          <span className={subtask.completed ? 'line-through text-[var(--nz-text-muted)]' : ''}>{subtask.title}</span>
                        </label>
                      ))}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <IconButton label={t('tasks.edit')} onClick={() => setDialogTask(task)}><Pencil className="h-4 w-4" /></IconButton>
                  <IconButton label={t('tasks.delete')} danger onClick={async () => { if (window.confirm(t('tasks.confirmDelete'))) { await taskRepo.delete(task.id); await refresh(); } }}><Trash2 className="h-4 w-4" /></IconButton>
                </div>
              </article>
            );
          })}
          {visible.length === 0 && (
            <div className="nz-empty-state flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--nz-border-strong)] bg-[var(--nz-bg-surface)] p-8 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><CheckSquare2 className="h-6 w-6" /></span>
              <h3 className="mt-4 font-bold">{t('tasks.empty')}</h3>
              <p className="mt-1 max-w-sm text-sm text-[var(--nz-text-muted)]">{t('tasks.emptyHint')}</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button type="button" onClick={resetFilters} className="rounded-xl border border-[var(--nz-border-subtle)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--nz-bg-elevated)]">{t('tasks.resetFilters')}</button>
                <button type="button" onClick={() => setDialogTask(null)} className="rounded-xl bg-[var(--nz-accent-primary)] px-4 py-2.5 text-sm font-bold text-[var(--nz-on-accent)]">{t('tasks.newTask')}</button>
              </div>
            </div>
          )}
        </section>

        <aside className="space-y-4">
          <CollectionPanel
            icon={Layers3}
            title={t('tasks.categories')}
            count={categories.length}
            value={newCategory}
            onChange={setNewCategory}
            placeholder={t('tasks.categoryName')}
            addLabel={t('tasks.addCategory')}
            onAdd={addCategory}
          >
            {categories.map((category) => (
              <div key={category.id} className="flex items-center justify-between rounded-xl px-2 py-2 text-sm hover:bg-[var(--nz-bg-card-muted)]">
                <span className="flex items-center gap-2"><i className="h-2.5 w-2.5 rounded-full" style={{ background: category.color }} />{category.name}</span>
                <IconButton label={`${t('tasks.delete')} ${category.name}`} danger onClick={async () => { await categoryRepo.delete(category.id); await refresh(); }}><X className="h-3.5 w-3.5" /></IconButton>
              </div>
            ))}
          </CollectionPanel>
          <CollectionPanel
            icon={Tag}
            title={t('tasks.tags')}
            count={tags.length}
            value={newTag}
            onChange={setNewTag}
            placeholder={t('tasks.tagName')}
            addLabel={t('tasks.addTag')}
            onAdd={addTag}
          >
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <span key={tag.id} className="inline-flex items-center gap-1 rounded-xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] py-1 ps-2.5 pe-1.5 text-xs font-medium">
                  #{tag.name}
                  <IconButton label={`${t('tasks.delete')} ${tag.name}`} danger onClick={async () => { await tagRepo.delete(tag.id); await refresh(); }}><X className="h-3 w-3" /></IconButton>
                </span>
              ))}
            </div>
          </CollectionPanel>
        </aside>
      </div>

      {dialogTask !== undefined && (
        <TaskDialog
          task={dialogTask}
          categories={categories}
          tags={tags}
          onClose={() => setDialogTask(undefined)}
          onSaved={refresh}
        />
      )}
    </div>
  );
}
function TaskSummary({ icon: Icon, label, value, tone }: { icon: typeof Check; label: string; value: number; tone: 'neutral' | 'accent' | 'success' }) {
  const toneClass = tone === 'accent'
    ? 'bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]'
    : tone === 'success'
      ? 'bg-[var(--nz-status-success-bg)] text-[var(--nz-status-success-text)]'
      : 'bg-[var(--nz-bg-card-muted)] text-[var(--nz-text-secondary)]';
  return (
    <div className="nz-task-summary flex items-center gap-3 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-3 shadow-[var(--nz-shadow-xs)]">
      <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${toneClass}`}><Icon className="h-4 w-4" /></span>
      <div><p className="text-xs font-medium text-[var(--nz-text-muted)]">{label}</p><p className="mt-0.5 text-xl font-bold tabular-nums text-[var(--nz-text-primary)]">{value}</p></div>
    </div>
  );
}
function IconButton({ label, danger = false, onClick, children }: { label: string; danger?: boolean; onClick: () => void | Promise<void>; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => void onClick()}
      className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${danger ? 'text-[var(--nz-status-danger-text)] hover:bg-[var(--nz-status-danger-bg)]' : 'text-[var(--nz-text-muted)] hover:bg-[var(--nz-bg-elevated)] hover:text-[var(--nz-text-primary)]'}`}
    >
      {children}
    </button>
  );
}

function CollectionPanel({
  icon: Icon,
  title,
  count,
  value,
  onChange,
  placeholder,
  addLabel,
  onAdd,
  children,
}: {
  icon: typeof Layers3;
  title: string;
  count: number;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  addLabel: string;
  onAdd: () => void | Promise<void>;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-4 shadow-[var(--nz-shadow-sm)]">
      <div className="flex items-center gap-2">
        <Icon className="h-4 w-4 text-[var(--nz-accent-primary)]" />
        <h3 className="text-sm font-bold">{title}</h3>
        <span className="ms-auto rounded-lg bg-[var(--nz-bg-card-muted)] px-2 py-0.5 text-xs font-bold tabular-nums">{count}</span>
      </div>
      <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void onAdd(); }}>
        <input value={value} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} className="min-w-0 flex-1" />
        <button type="submit" aria-label={addLabel} title={addLabel} className="nz-pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)] shadow-[var(--nz-shadow-xs)] hover:bg-[var(--nz-accent-hover)]">
          <Plus className="h-4 w-4" />
        </button>
      </form>
      <div className="mt-3 max-h-52 space-y-1 overflow-y-auto">{children}</div>
    </section>
  );
}

function TaskDialog({
  task,
  categories,
  tags,
  onClose,
  onSaved,
}: {
  task: Task | null;
  categories: Category[];
  tags: TaskTag[];
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const { t } = useTranslation();
  const closeDialogRef = useRef<() => void>(() => {});
  const [title, setTitle] = useState(task?.title ?? '');
  const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'normal');
  const [scheduledDate, setScheduledDate] = useState(task?.scheduledDate ?? '');
  const [startTime, setStartTime] = useState(task?.startTime ?? '');
  const [deadline, setDeadline] = useState(task?.deadline ?? '');
  const [estimatedMinutes, setEstimatedMinutes] = useState(task?.estimatedMinutes ?? 30);
  const [categoryId, setCategoryId] = useState(task?.categoryId ?? '');
  const [tagIds, setTagIds] = useState(task?.tagIds ?? []);
  const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []);
  const [subtaskText, setSubtaskText] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    await taskRepo.put({
      id: task?.id ?? createId('task'),
      title: title.trim(),
      description,
      priority,
      completed: task?.completed ?? false,
      completedAt: task?.completedAt ?? null,
      scheduledDate: scheduledDate || null,
      startTime: startTime || null,
      deadline: deadline || null,
      estimatedMinutes,
      categoryId: categoryId || null,
      tagIds,
      subtasks,
      parentTaskId: task?.parentTaskId ?? null,
      archived: task?.archived ?? false,
      createdAt: task?.createdAt,
    });
    await onSaved();
    closeDialogRef.current();
  };
  const addSubtask = () => {
    if (!subtaskText.trim()) return;
    setSubtasks((current) => [...current, { id: createId('task'), title: subtaskText.trim(), completed: false }]);
    setSubtaskText('');
  };

  return (
    <DialogFrame
      icon={task ? Pencil : Plus}
      title={task ? t('tasks.editTask') : t('tasks.newTask')}
      description={t('tasks.description')}
      closeLabel={t('tasks.close')}
      onClose={onClose}
      closeRef={closeDialogRef}
      size="max-w-2xl"
    >
      <form onSubmit={(event) => void submit(event)} className="nz-dialog-form">
        <div className="space-y-5 px-6 py-6 sm:px-7">
          <section className="nz-form-section space-y-4 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)]/55 p-4">
            <FormField label={t('tasks.titleLabel')}>
              <input autoFocus required aria-label={t('tasks.titleLabel')} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t('tasks.titleLabel')} className="w-full" />
            </FormField>
            <FormField label={t('tasks.descriptionLabel')}>
              <textarea aria-label={t('tasks.descriptionLabel')} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t('tasks.descriptionLabel')} rows={3} className="w-full" />
            </FormField>
          </section>
          <div className="nz-form-section grid gap-4 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)]/55 p-4 sm:grid-cols-2">
            <FormField label={t('tasks.priority')}><CustomSelect ariaLabel={t('tasks.priority')} value={priority} onChange={(value) => setPriority(value as TaskPriority)} className="w-full" options={(['low', 'normal', 'high', 'urgent'] as const).map((value) => ({ value, label: t(`tasks.priorities.${value}`) }))} /></FormField>
            <FormField label={t('tasks.estimated')}><input aria-label={t('tasks.estimated')} type="number" min="0" value={estimatedMinutes} onChange={(event) => setEstimatedMinutes(Number(event.target.value))} className="w-full" /></FormField>
            <FormField label={t('tasks.scheduledDate')}><DatePicker ariaLabel={t('tasks.scheduledDate')} value={scheduledDate} onChange={setScheduledDate} className="w-full" /></FormField>
            <FormField label={t('tasks.startTime')}><TimePicker ariaLabel={t('tasks.startTime')} value={startTime} onChange={setStartTime} className="w-full" /></FormField>
            <FormField label={t('tasks.deadline')}><DateTimePicker ariaLabel={t('tasks.deadline')} value={deadline} onChange={setDeadline} /></FormField>
            <FormField label={t('tasks.category')}><CustomSelect ariaLabel={t('tasks.category')} value={categoryId} onChange={setCategoryId} className="w-full" options={[{ value: '', label: t('tasks.noCategory') }, ...categories.map((category) => ({ value: category.id, label: category.name }))]} /></FormField>
          </div>
          <section className="nz-form-section">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--nz-text-muted)]">{t('tasks.tags')}</p>
            <div className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <label key={tag.id} className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-sm transition ${tagIds.includes(tag.id) ? 'border-[var(--nz-accent-ring)] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]' : 'border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] text-[var(--nz-text-secondary)]'}`}>
                  <input type="checkbox" checked={tagIds.includes(tag.id)} onChange={(event) => setTagIds(event.target.checked ? [...tagIds, tag.id] : tagIds.filter((id) => id !== tag.id))} />
                  {tag.name}
                </label>
              ))}
              {tags.length === 0 && <p className="text-sm text-[var(--nz-text-muted)]">{t('tasks.tags')}</p>}
            </div>
          </section>
          <section className="nz-form-section rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-wide text-[var(--nz-text-muted)]">{t('tasks.subtasks')}</p>
            <div className="flex gap-2">
              <input value={subtaskText} onChange={(event) => setSubtaskText(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); addSubtask(); } }} placeholder={t('tasks.subtaskPlaceholder')} className="min-w-0 flex-1 bg-[var(--nz-bg-surface)]" />
              <button type="button" onClick={addSubtask} aria-label={t('tasks.subtasks')} className="nz-pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] text-[var(--nz-accent-primary)] hover:bg-[var(--nz-accent-soft)]"><Plus className="h-4 w-4" /></button>
            </div>
            {subtasks.length > 0 && (
              <ul className="mt-3 space-y-2">
                {subtasks.map((subtask) => (
                  <li key={subtask.id} className="flex items-center justify-between gap-3 rounded-xl bg-[var(--nz-bg-surface)] px-3 py-2 text-sm">
                    <span>{subtask.title}</span>
                    <button type="button" aria-label={`${t('tasks.delete')} ${subtask.title}`} onClick={() => setSubtasks((current) => current.filter((item) => item.id !== subtask.id))} className="text-[var(--nz-status-danger-text)]"><X className="h-4 w-4" /></button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
        <footer className="flex justify-end gap-3 border-t border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-6 py-4 sm:px-7">
          <button type="button" onClick={() => closeDialogRef.current()} className="nz-pressable rounded-xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-2.5 text-sm font-semibold hover:bg-[var(--nz-bg-elevated)]">{t('tasks.cancel')}</button>
          <button type="submit" className="nz-pressable rounded-xl bg-[var(--nz-accent-primary)] px-5 py-2.5 text-sm font-bold text-[var(--nz-on-accent)] shadow-[var(--nz-shadow-xs)] hover:bg-[var(--nz-accent-hover)]">{t('tasks.save')}</button>
        </footer>
      </form>
    </DialogFrame>
  );
}
