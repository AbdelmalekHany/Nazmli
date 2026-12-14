import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  Link2,
  NotebookPen,
  Pencil,
  Plus,
  Search,
  Sparkles,
  StickyNote,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Note, Goal } from '@/domain/models/batchB';
import type { Task } from '@/domain/models/tasks';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';
import { makeBatchBId, NoteRepository } from '@/infrastructure/db/batchBRepositories';
import { CustomSelect, DialogFrame, FeatureHeading, FormField } from '@/ui/design-system/FeatureChrome';

const repo = new NoteRepository(nazmliDb);

export function NotesView() {
  const { t, i18n } = useTranslation();
  const [notes, setNotes] = useState<Note[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [search, setSearch] = useState('');
  const [dialog, setDialog] = useState<Note | null | undefined>(undefined);

  const refresh = async () => {
    const [nextNotes, nextTasks, nextGoals] = await Promise.all([
      repo.getAll(),
      nazmliDb.tasks.toArray(),
      nazmliDb.goals.toArray(),
    ]);
    setNotes(nextNotes);
    setTasks(nextTasks);
    setGoals(nextGoals);
  };
  useEffect(() => {
    void refresh();
  }, []);

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase();
    return notes.filter((note) =>
      `${note.title} ${note.body} ${note.category} ${note.tags.join(' ')}`.toLowerCase().includes(query),
    );
  }, [notes, search]);
  const linkedCount = notes.filter((note) => note.linkedTaskId || note.linkedGoalId).length;
  const formatDate = (timestamp: number) =>
    new Intl.DateTimeFormat(i18n.language === 'ar' ? 'ar' : 'en', { month: 'short', day: 'numeric' }).format(new Date(timestamp));

  return (
    <div className="nz-notes-view space-y-6">
      <FeatureHeading icon={NotebookPen} title={t('notes.title')} description={t('notes.description')}>
        <button
          type="button"
          onClick={() => setDialog(null)}
          className="nz-primary-button inline-flex h-12 items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,var(--nz-accent-primary),var(--nz-accent-secondary))] px-5 text-sm font-bold text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]"
        >
          <Plus className="h-4 w-4" />{t('notes.add')}
        </button>
      </FeatureHeading>

      <section className="nz-notes-toolbar flex flex-wrap items-center gap-3 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] p-3 shadow-[var(--nz-shadow-xs)] sm:p-4">
        <label className="relative min-w-[min(100%,16rem)] flex-1">
          <Search className="pointer-events-none absolute start-3 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[var(--nz-text-muted)]" />
          <input aria-label={t('notes.search')} value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('notes.search')} className="nz-search-input w-full ps-10" />
        </label>
        <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--nz-bg-card-muted)] px-3 py-2 text-xs font-semibold text-[var(--nz-text-secondary)]">
          <StickyNote className="h-4 w-4 text-[var(--nz-accent-primary)]" />{visible.length} / {notes.length}
        </span>
        <span className="inline-flex items-center gap-2 rounded-xl bg-[var(--nz-accent-soft)] px-3 py-2 text-xs font-semibold text-[var(--nz-accent-primary)]">
          <Link2 className="h-4 w-4" />{linkedCount} {t('notes.linked')}
        </span>
      </section>

      {visible.length > 0 ? (
        <div key={search} className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {visible.map((note, index) => {
            const linkedTask = tasks.find((task) => task.id === note.linkedTaskId);
            const linkedGoal = goals.find((goal) => goal.id === note.linkedGoalId);
            return (
              <article
                key={note.id}
                className={`nz-note-card group flex min-h-64 flex-col overflow-hidden rounded-3xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] shadow-[var(--nz-shadow-sm)] transition hover:-translate-y-1 hover:shadow-[var(--nz-shadow-md)] ${index % 4 === 1 ? 'md:translate-y-3' : ''}`}
              >
                <div className={`h-1.5 ${index % 3 === 0 ? 'bg-[linear-gradient(90deg,var(--nz-accent-primary),var(--nz-accent-secondary))]' : index % 3 === 1 ? 'bg-[linear-gradient(90deg,var(--nz-sun),var(--nz-coral))]' : 'bg-[linear-gradient(90deg,var(--nz-mint),var(--nz-accent-primary))]'}`} />
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--nz-bg-card-muted)] text-[var(--nz-accent-primary)]"><FileText className="h-5 w-5" /></span>
                    <div className="flex items-center gap-1">
                      <button type="button" aria-label={`${t('notes.edit')} ${note.title}`} title={t('notes.edit')} onClick={() => setDialog(note)} className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--nz-text-muted)] hover:bg-[var(--nz-bg-elevated)] hover:text-[var(--nz-text-primary)]"><Pencil className="h-4 w-4" /></button>
                      <button type="button" aria-label={`${t('notes.delete')} ${note.title}`} title={t('notes.delete')} onClick={async () => { await repo.delete(note.id); await refresh(); }} className="flex h-9 w-9 items-center justify-center rounded-xl text-[var(--nz-text-muted)] hover:bg-[var(--nz-status-danger-bg)] hover:text-[var(--nz-status-danger-text)]"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  </div>
                  <button type="button" onClick={() => setDialog(note)} className="mt-4 text-start">
                    <h3 className="text-lg font-bold leading-snug text-[var(--nz-text-primary)] group-hover:text-[var(--nz-accent-primary)]">{note.title}</h3>
                    <p className="mt-2 line-clamp-4 whitespace-pre-wrap text-sm leading-relaxed text-[var(--nz-text-secondary)]">{note.body || t('notes.emptyBody')}</p>
                  </button>
                  <div className="mt-auto pt-5">
                    {(note.category || note.tags.length > 0) && (
                      <div className="flex flex-wrap gap-1.5">
                        {note.category && <span className="rounded-lg bg-[var(--nz-accent-soft)] px-2.5 py-1 text-[11px] font-semibold text-[var(--nz-accent-primary)]">{note.category}</span>}
                        {note.tags.map((tag) => <span key={tag} className="rounded-lg border border-[var(--nz-border-subtle)] px-2.5 py-1 text-[11px] text-[var(--nz-text-muted)]">#{tag}</span>)}
                      </div>
                    )}
                    {(linkedTask || linkedGoal) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {linkedTask && <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[var(--nz-bg-card-muted)] px-2.5 py-1.5 text-xs text-[var(--nz-text-secondary)]"><Link2 className="h-3 w-3 shrink-0 text-[var(--nz-accent-primary)]" /><span className="truncate">{linkedTask.title}</span></span>}
                        {linkedGoal && <span className="inline-flex max-w-full items-center gap-1.5 rounded-lg bg-[var(--nz-bg-card-muted)] px-2.5 py-1.5 text-xs text-[var(--nz-text-secondary)]"><Sparkles className="h-3 w-3 shrink-0 text-[var(--nz-accent-primary)]" /><span className="truncate">{linkedGoal.title}</span></span>}
                      </div>
                    )}
                    <p className="mt-4 border-t border-[var(--nz-border-subtle)] pt-3 text-[10px] font-semibold uppercase tracking-wide text-[var(--nz-text-muted)]">{formatDate(note.updatedAt || note.createdAt)}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="nz-empty-state flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--nz-border-strong)] bg-[var(--nz-bg-surface)] p-8 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><NotebookPen className="h-6 w-6" /></span>
          <p className="mt-4 max-w-md text-sm text-[var(--nz-text-muted)]">{notes.length === 0 ? t('notes.emptyAll') : t('notes.empty')}</p>
          {!search && <button type="button" onClick={() => setDialog(null)} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--nz-accent-primary)] px-4 py-2.5 text-sm font-bold text-[var(--nz-on-accent)]"><Plus className="h-4 w-4" />{t('notes.newNote')}</button>}
        </div>
      )}

      {dialog !== undefined && (
        <NoteDialog note={dialog} tasks={tasks} goals={goals} onClose={() => setDialog(undefined)} onSaved={refresh} />
      )}
    </div>
  );
}

function NoteDialog({ note, tasks, goals, onClose, onSaved }: { note: Note | null; tasks: Task[]; goals: Goal[]; onClose: () => void; onSaved: () => void | Promise<void> }) {
  const { t } = useTranslation();
  const closeDialogRef = useRef<() => void>(() => {});
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [category, setCategory] = useState(note?.category ?? '');
  const [tags, setTags] = useState(note?.tags.join(', ') ?? '');
  const [taskId, setTaskId] = useState(note?.linkedTaskId ?? '');
  const [goalId, setGoalId] = useState(note?.linkedGoalId ?? '');
  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    await repo.put({
      id: note?.id ?? makeBatchBId('note'),
      title: title.trim(),
      body,
      category: category.trim(),
      tags: tags.split(',').map((tag) => tag.trim()).filter(Boolean),
      linkedTaskId: taskId || null,
      linkedGoalId: goalId || null,
      createdAt: note?.createdAt,
    });
    await onSaved();
    closeDialogRef.current();
  };

  return (
    <DialogFrame icon={note ? Pencil : NotebookPen} title={note ? t('notes.edit') : t('notes.add')} description={t('notes.description')} closeLabel={t('notes.close')} onClose={onClose} closeRef={closeDialogRef} size="max-w-2xl">
      <form onSubmit={(event) => void save(event)} className="nz-dialog-form">
        <div className="space-y-5 px-6 py-6 sm:px-7">
          <section className="nz-form-section space-y-4 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)]/55 p-4">
            <FormField label={t('notes.noteTitle')}><input autoFocus required aria-label={t('notes.noteTitle')} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t('notes.noteTitle')} className="w-full" /></FormField>
            <FormField label={t('notes.body')}><textarea aria-label={t('notes.body')} value={body} onChange={(event) => setBody(event.target.value)} rows={7} placeholder={t('notes.body')} className="w-full" /></FormField>
          </section>
          <div className="nz-form-section grid gap-4 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)]/55 p-4 sm:grid-cols-2">
            <FormField label={t('notes.category')}><input aria-label={t('notes.category')} value={category} onChange={(event) => setCategory(event.target.value)} placeholder={t('notes.category')} className="w-full" /></FormField>
            <FormField label={t('notes.tags')}><input aria-label={t('notes.tags')} value={tags} onChange={(event) => setTags(event.target.value)} placeholder={t('notes.tagsComma')} className="w-full" /></FormField>
          </div>
          <div className="rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] p-4">
            <p className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-[var(--nz-text-muted)]"><Link2 className="h-3.5 w-3.5 text-[var(--nz-accent-primary)]" />{t('notes.linked')}</p>
            <div className="grid gap-4 sm:grid-cols-2">
              <FormField label={t('notes.linkTask')}><CustomSelect ariaLabel={t('notes.linkTask')} value={taskId} onChange={setTaskId} className="w-full" options={[{ value: '', label: t('notes.noLink') }, ...tasks.map((task) => ({ value: task.id, label: task.title }))]} /></FormField>
              <FormField label={t('notes.linkGoal')}><CustomSelect ariaLabel={t('notes.linkGoal')} value={goalId} onChange={setGoalId} className="w-full" options={[{ value: '', label: t('notes.noLink') }, ...goals.map((goal) => ({ value: goal.id, label: goal.title }))]} /></FormField>
            </div>
          </div>
        </div>
        <footer className="flex justify-end gap-3 border-t border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-6 py-4 sm:px-7">
          <button type="button" onClick={() => closeDialogRef.current()} className="nz-pressable rounded-xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-2.5 text-sm font-semibold">{t('notes.cancel')}</button>
          <button type="submit" className="nz-pressable rounded-xl bg-[var(--nz-accent-primary)] px-5 py-2.5 text-sm font-bold text-[var(--nz-on-accent)]">{t('notes.save')}</button>
        </footer>
      </form>
    </DialogFrame>
  );
}
