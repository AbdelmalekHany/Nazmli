import { useEffect, useMemo, useState } from 'react';
import { Check, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Category, Subtask, Tag, Task, TaskPriority } from '@/domain/models/tasks';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';
import { CategoryRepository, TagRepository, TaskRepository, createId } from '@/infrastructure/db/taskRepositories';

const taskRepo = new TaskRepository(nazmliDb);
const categoryRepo = new CategoryRepository(nazmliDb);
const tagRepo = new TagRepository(nazmliDb);

export function TasksView() {
  const { t } = useTranslation();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [tags, setTags] = useState<Tag[]>([]);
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
    setTasks(await taskRepo.getAll()); setCategories(await categoryRepo.getAll()); setTags(await tagRepo.getAll());
  };
  useEffect(() => { void refresh(); }, []);

  const visible = useMemo(() => {
    const rank: Record<TaskPriority, number> = { urgent: 0, high: 1, normal: 2, low: 3 };
    return tasks.filter(task => status === 'all' || (status === 'completed' ? task.completed : !task.completed))
      .filter(task => priority === 'all' || task.priority === priority)
      .filter(task => categoryId === 'all' || task.categoryId === categoryId)
      .filter(task => tagId === 'all' || task.tagIds.includes(tagId))
      .filter(task => !search || `${task.title} ${task.description}`.toLowerCase().includes(search.toLowerCase()))
      .sort((a, b) => sort === 'priority' ? rank[a.priority] - rank[b.priority] : sort === 'scheduled' ? (a.scheduledDate ?? '9999').localeCompare(b.scheduledDate ?? '9999') : sort === 'deadline' ? (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999') : b.createdAt - a.createdAt);
  }, [tasks, status, priority, categoryId, tagId, sort, search]);

  const resetFilters = () => {
    setStatus('all');
    setPriority('all');
    setCategoryId('all');
    setTagId('all');
    setSort('created');
    setSearch('');
  };

  const addCategory = async () => { if (!newCategory.trim()) return; await categoryRepo.put({ id: createId('category'), name: newCategory.trim(), color: 'var(--nz-accent-primary)' }); setNewCategory(''); await refresh(); };
  const addTag = async () => { if (!newTag.trim()) return; await tagRepo.put({ id: createId('tag'), name: newTag.trim(), color: 'var(--nz-text-muted)' }); setNewTag(''); await refresh(); };

  return <div className="nz-tasks-view space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-lg font-semibold">{t('tasks.title')}</h2><p className="mt-1 text-sm text-[var(--nz-text-muted)]">{t('tasks.description')}</p></div><button type="button" onClick={() => setDialogTask(null)} className="nz-pressable inline-flex h-11 items-center gap-2 rounded-[var(--nz-radius-control)] bg-[linear-gradient(135deg,var(--nz-accent-primary),var(--nz-accent-secondary))] px-4 text-sm font-semibold text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]"><Plus className="h-4 w-4" />{t('tasks.add')}</button></div>
    <div className="nz-card grid gap-3 p-3 sm:grid-cols-2 lg:grid-cols-6">
      <input aria-label={t('tasks.search')} value={search} onChange={e => setSearch(e.target.value)} placeholder={t('tasks.search')} className="h-11 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-3 text-sm lg:col-span-2" />
      <select aria-label={t('tasks.status')} value={status} onChange={e => setStatus(e.target.value as typeof status)} className="h-11 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-3 text-sm"><option value="all">{t('tasks.statusAll')}</option><option value="active">{t('tasks.active')}</option><option value="completed">{t('tasks.completed')}</option></select>
      <select aria-label={t('tasks.priority')} value={priority} onChange={e => setPriority(e.target.value as typeof priority)} className="h-11 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-3 text-sm"><option value="all">{t('tasks.priorityAll')}</option>{(['low','normal','high','urgent'] as const).map(v => <option key={v} value={v}>{t(`tasks.priorities.${v}`)}</option>)}</select>
      <select aria-label={t('tasks.category')} value={categoryId} onChange={e => setCategoryId(e.target.value)} className="rounded border px-3 py-2 text-sm"><option value="all">{t('tasks.categoryAll')}</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      <select aria-label={t('tasks.tag')} value={tagId} onChange={e => setTagId(e.target.value)} className="h-11 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-3 text-sm"><option value="all">{t('tasks.tagAll')}</option>{tags.map(tag => <option key={tag.id} value={tag.id}>{tag.name}</option>)}</select>
      <select aria-label={t('tasks.sort')} value={sort} onChange={e => setSort(e.target.value as typeof sort)} className="h-11 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-3 text-sm"><option value="created">{t('tasks.sortCreated')}</option><option value="priority">{t('tasks.sortPriority')}</option><option value="scheduled">{t('tasks.sortScheduled')}</option><option value="deadline">{t('tasks.sortDeadline')}</option></select>
    </div>

    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_18rem]"><section className="space-y-2">{visible.map(task => {
      const category = categories.find(c => c.id === task.categoryId);
      return <article key={task.id} className="nz-card flex items-start gap-3 p-4 transition-[border-color,transform] hover:-translate-y-0.5">
        <button type="button" aria-label={task.completed ? t('tasks.markActive') : t('tasks.markComplete')} onClick={async () => { await taskRepo.toggleComplete(task.id); await refresh(); }} className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${task.completed ? 'border-[var(--nz-accent-primary)] bg-[var(--nz-accent-primary)] text-[var(--nz-accent-contrast)]' : 'border-[var(--nz-border-strong)]'}`}>{task.completed && <Check className="h-3 w-3" />}</button>
        <div className="min-w-0 flex-1"><div className={`text-sm font-semibold ${task.completed ? 'line-through text-[var(--nz-text-muted)]' : ''}`}>{task.title}</div>{task.description && <p className="mt-1 text-xs text-[var(--nz-text-muted)]">{task.description}</p>}<div className="mt-2 flex flex-wrap gap-1.5 text-[11px]"><span className="rounded-full bg-[var(--nz-bg-card-muted)] px-2 py-0.5">{t(`tasks.priorities.${task.priority}`)}</span>{category && <span className="rounded-full px-2 py-0.5 text-white" style={{background: category.color}}>{category.name}</span>}{task.scheduledDate && <span className="rounded-full bg-[var(--nz-bg-card-muted)] px-2 py-0.5">{task.scheduledDate}{task.startTime ? ` ${task.startTime}` : ''}</span>}{task.tagIds.map(id => tags.find(tag => tag.id === id)).filter(Boolean).map(tag => <span key={tag!.id} className="rounded-full border px-2 py-0.5">#{tag!.name}</span>)}</div>{task.subtasks.length > 0 && <div className="mt-2 space-y-1">{task.subtasks.map(sub => <label key={sub.id} className="flex items-center gap-2 text-xs"><input type="checkbox" checked={sub.completed} onChange={async () => { await taskRepo.put({ ...task, subtasks: task.subtasks.map(s => s.id === sub.id ? { ...s, completed: !s.completed } : s) }); await refresh(); }} /><span className={sub.completed ? 'line-through text-[var(--nz-text-muted)]' : ''}>{sub.title}</span></label>)}</div>}</div>
        <button type="button" aria-label={t('tasks.edit')} onClick={() => setDialogTask(task)} className="rounded-full p-2 text-[var(--nz-text-muted)] hover:bg-[var(--nz-bg-elevated)]"><Pencil className="h-4 w-4" /></button>
        <button type="button" aria-label={t('tasks.delete')} onClick={async () => { if (window.confirm(t('tasks.confirmDelete'))) { await taskRepo.delete(task.id); await refresh(); } }} className="rounded-full p-2 text-[var(--nz-status-danger-text)] hover:bg-[var(--nz-bg-elevated)]"><Trash2 className="h-4 w-4" /></button>
      </article>;
    })}{visible.length === 0 && <div className="nz-card flex min-h-64 flex-col items-center justify-center border border-dashed p-8 text-center"><div className="mb-4 flex h-12 w-12 items-center justify-center rounded-[16px] bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><Plus className="h-5 w-5" /></div><p className="text-sm font-semibold text-[var(--nz-text-primary)]">{t('tasks.empty')}</p><p className="mt-1 max-w-sm text-xs text-[var(--nz-text-muted)]">{t('tasks.emptyHint')}</p><div className="mt-5 flex flex-wrap justify-center gap-2"><button type="button" onClick={resetFilters} className="h-10 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] px-4 text-xs font-semibold hover:bg-[var(--nz-bg-elevated)]">{t('tasks.resetFilters')}</button><button type="button" onClick={() => setDialogTask(null)} className="h-10 rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-primary)] px-4 text-xs font-semibold text-[var(--nz-on-accent)]">{t('tasks.add')}</button></div></div>}</section>
    <aside className="space-y-4"><section className="nz-card p-5"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{t('tasks.categories')}</h3><span className="rounded-full bg-[var(--nz-accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--nz-accent-primary)]">{categories.length}</span></div><div className="mt-3 flex gap-2"><input value={newCategory} onChange={e => setNewCategory(e.target.value)} placeholder={t('tasks.categoryName')} className="h-10 min-w-0 flex-1 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-3 text-sm" /><button type="button" aria-label={t('tasks.addCategory')} onClick={addCategory} className="nz-pressable flex h-10 w-10 items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)]"><Plus className="h-4 w-4" /></button></div><div className="mt-3 space-y-1">{categories.map(c => <div key={c.id} className="flex items-center justify-between text-sm"><span><i className="me-2 inline-block h-2.5 w-2.5 rounded-full" style={{background:c.color}} />{c.name}</span><button type="button" aria-label={`${t('tasks.delete')} ${c.name}`} onClick={async () => { await categoryRepo.delete(c.id); await refresh(); }}><X className="h-3.5 w-3.5" /></button></div>)}</div></section>
    <section className="nz-card p-5"><div className="flex items-center justify-between"><h3 className="text-sm font-semibold">{t('tasks.tags')}</h3><span className="rounded-full bg-[var(--nz-accent-soft)] px-2 py-0.5 text-[11px] font-bold text-[var(--nz-accent-primary)]">{tags.length}</span></div><div className="mt-3 flex gap-2"><input value={newTag} onChange={e => setNewTag(e.target.value)} placeholder={t('tasks.tagName')} className="h-10 min-w-0 flex-1 rounded-[var(--nz-radius-control)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-elevated)] px-3 text-sm" /><button type="button" aria-label={t('tasks.addTag')} onClick={addTag} className="nz-pressable flex h-10 w-10 items-center justify-center rounded-[var(--nz-radius-control)] bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)]"><Plus className="h-4 w-4" /></button></div><div className="mt-3 flex flex-wrap gap-1.5">{tags.map(tag => <span key={tag.id} className="inline-flex items-center gap-1 rounded-full border px-2 py-1 text-xs">#{tag.name}<button type="button" aria-label={`${t('tasks.delete')} ${tag.name}`} onClick={async () => { await tagRepo.delete(tag.id); await refresh(); }}><X className="h-3 w-3" /></button></span>)}</div></section></aside></div>
    {dialogTask !== undefined && <TaskDialog task={dialogTask} categories={categories} tags={tags} onClose={() => setDialogTask(undefined)} onSaved={async () => { setDialogTask(undefined); await refresh(); }} />}
  </div>;
}

function TaskDialog({ task, categories, tags, onClose, onSaved }: { task: Task | null; categories: Category[]; tags: Tag[]; onClose: () => void; onSaved: () => void }) {
  const { t } = useTranslation();
  const [title, setTitle] = useState(task?.title ?? ''); const [description, setDescription] = useState(task?.description ?? '');
  const [priority, setPriority] = useState<TaskPriority>(task?.priority ?? 'normal'); const [scheduledDate, setScheduledDate] = useState(task?.scheduledDate ?? '');
  const [startTime, setStartTime] = useState(task?.startTime ?? ''); const [deadline, setDeadline] = useState(task?.deadline ?? '');
  const [estimatedMinutes, setEstimatedMinutes] = useState(task?.estimatedMinutes ?? 30); const [categoryId, setCategoryId] = useState(task?.categoryId ?? '');
  const [tagIds, setTagIds] = useState(task?.tagIds ?? []); const [subtasks, setSubtasks] = useState<Subtask[]>(task?.subtasks ?? []); const [subtaskText, setSubtaskText] = useState('');
  const submit = async (event: React.FormEvent) => { event.preventDefault(); if (!title.trim()) return; await taskRepo.put({ id: task?.id ?? createId('task'), title: title.trim(), description, priority, completed: task?.completed ?? false, completedAt: task?.completedAt ?? null, scheduledDate: scheduledDate || null, startTime: startTime || null, deadline: deadline || null, estimatedMinutes, categoryId: categoryId || null, tagIds, subtasks, parentTaskId: task?.parentTaskId ?? null, archived: task?.archived ?? false, createdAt: task?.createdAt }); onSaved(); };
  return <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label={task ? t('tasks.editTask') : t('tasks.newTask')}><form onSubmit={submit} className="max-h-[90vh] w-full max-w-xl overflow-auto rounded border bg-[var(--nz-bg-surface)] p-5 shadow-xl"><div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{task ? t('tasks.editTask') : t('tasks.newTask')}</h2><button type="button" aria-label={t('tasks.close')} onClick={onClose}><X className="h-5 w-5" /></button></div><div className="mt-4 space-y-3">
    <input autoFocus aria-label={t('tasks.titleLabel')} value={title} onChange={e => setTitle(e.target.value)} placeholder={t('tasks.titleLabel')} className="w-full rounded border px-3 py-2 text-sm" /><textarea aria-label={t('tasks.descriptionLabel')} value={description} onChange={e => setDescription(e.target.value)} placeholder={t('tasks.descriptionLabel')} rows={3} className="w-full rounded border px-3 py-2 text-sm" />
    <div className="grid gap-3 sm:grid-cols-2"><select aria-label={t('tasks.priority')} value={priority} onChange={e => setPriority(e.target.value as TaskPriority)} className="rounded border px-3 py-2 text-sm">{(['low','normal','high','urgent'] as const).map(v => <option key={v} value={v}>{t(`tasks.priorities.${v}`)}</option>)}</select><input aria-label={t('tasks.estimated')} type="number" min="0" value={estimatedMinutes} onChange={e => setEstimatedMinutes(Number(e.target.value))} className="rounded border px-3 py-2 text-sm" /><input aria-label={t('tasks.scheduledDate')} type="date" value={scheduledDate} onChange={e => setScheduledDate(e.target.value)} className="rounded border px-3 py-2 text-sm" /><input aria-label={t('tasks.startTime')} type="time" value={startTime} onChange={e => setStartTime(e.target.value)} className="rounded border px-3 py-2 text-sm" /><input aria-label={t('tasks.deadline')} type="datetime-local" value={deadline} onChange={e => setDeadline(e.target.value)} className="rounded border px-3 py-2 text-sm sm:col-span-2" /><select aria-label={t('tasks.category')} value={categoryId} onChange={e => setCategoryId(e.target.value)} className="rounded border px-3 py-2 text-sm"><option value="">{t('tasks.noCategory')}</option>{categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></div>
    <div><div className="mb-1 text-xs font-medium">{t('tasks.tags')}</div><div className="flex flex-wrap gap-2">{tags.map(tag => <label key={tag.id} className="inline-flex items-center gap-1 text-xs"><input type="checkbox" checked={tagIds.includes(tag.id)} onChange={e => setTagIds(e.target.checked ? [...tagIds, tag.id] : tagIds.filter(id => id !== tag.id))} />{tag.name}</label>)}</div></div>
    <div><div className="mb-1 text-xs font-medium">{t('tasks.subtasks')}</div><div className="flex gap-2"><input value={subtaskText} onChange={e => setSubtaskText(e.target.value)} placeholder={t('tasks.subtaskPlaceholder')} className="min-w-0 flex-1 rounded border px-3 py-2 text-sm" /><button type="button" onClick={() => { if (subtaskText.trim()) { setSubtasks([...subtasks, { id: createId('task'), title: subtaskText.trim(), completed: false }]); setSubtaskText(''); } }} className="rounded border px-3"><Plus className="h-4 w-4" /></button></div><div className="mt-2 space-y-1">{subtasks.map(sub => <div key={sub.id} className="flex items-center justify-between rounded border px-2 py-1 text-sm"><span>{sub.title}</span><button type="button" aria-label={t('tasks.delete')} onClick={() => setSubtasks(subtasks.filter(s => s.id !== sub.id))}><X className="h-3.5 w-3.5" /></button></div>)}</div></div>
  </div><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded border px-4 py-2 text-sm">{t('tasks.cancel')}</button><button type="submit" className="rounded bg-[var(--nz-accent-primary)] px-4 py-2 text-sm font-semibold text-[var(--nz-accent-contrast)]">{t('tasks.save')}</button></div></form></div>;
}
