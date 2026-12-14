import { useEffect, useRef, useState } from 'react';
import {
  CalendarDays,
  Check,
  CheckCircle2,
  CircleDot,
  Flag,
  Pencil,
  Plus,
  Target,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Goal } from '@/domain/models/batchB';
import type { Task } from '@/domain/models/tasks';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';
import { GoalRepository, makeBatchBId } from '@/infrastructure/db/batchBRepositories';
import { DatePicker, DialogFrame, FeatureHeading, FormField } from '@/ui/design-system/FeatureChrome';

const repo = new GoalRepository(nazmliDb);

export function GoalsView() {
  const { t } = useTranslation();
  const [goals, setGoals] = useState<Goal[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [dialog, setDialog] = useState<Goal | null | undefined>(undefined);
  const [milestoneText, setMilestoneText] = useState<Record<string, string>>({});

  const refresh = async () => {
    const [nextGoals, nextTasks] = await Promise.all([
      repo.getAll(),
      nazmliDb.tasks.toArray(),
    ]);
    setGoals(nextGoals);
    setTasks(nextTasks);
  };
  useEffect(() => {
    void refresh();
  }, []);

  const progress = (goal: Goal) =>
    goal.milestones.length
      ? Math.round((goal.milestones.filter((milestone) => milestone.completed).length / goal.milestones.length) * 100)
      : goal.completed ? 100 : 0;
  const completedCount = goals.filter((goal) => goal.completed || progress(goal) === 100).length;
  const activeCount = goals.length - completedCount;

  const addMilestone = async (goal: Goal) => {
    const title = milestoneText[goal.id]?.trim();
    if (!title) return;
    await repo.put({ ...goal, milestones: [...goal.milestones, repo.createMilestone(title)] });
    setMilestoneText((current) => ({ ...current, [goal.id]: '' }));
    await refresh();
  };

  return (
    <div className="nz-goals-view space-y-6">
      <FeatureHeading icon={Target} title={t('goals.title')} description={t('goals.description')}>
        <button
          type="button"
          onClick={() => setDialog(null)}
          className="nz-primary-button inline-flex h-12 items-center gap-2 rounded-2xl bg-[linear-gradient(135deg,var(--nz-accent-primary),var(--nz-accent-secondary))] px-5 text-sm font-bold text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]"
        >
          <Plus className="h-4 w-4" />
          {t('goals.add')}
        </button>
      </FeatureHeading>

      <section className="grid gap-3 sm:grid-cols-3">
        <GoalSummary icon={Target} label={t('goals.title')} value={goals.length} />
        <GoalSummary icon={CircleDot} label={t('goals.progress')} value={activeCount} />
        <GoalSummary icon={CheckCircle2} label={t('goals.completed')} value={completedCount} />
      </section>

      {goals.length > 0 ? (
        <div className="grid gap-4 xl:grid-cols-2">
          {goals.map((goal) => {
            const percent = progress(goal);
            return (
              <article key={goal.id} className="nz-goal-card overflow-hidden rounded-3xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] shadow-[var(--nz-shadow-sm)]">
                <div className="h-1.5 bg-[var(--nz-bg-elevated)]">
                  <div className="h-full rounded-e-full bg-[linear-gradient(90deg,var(--nz-accent-primary),var(--nz-accent-secondary))] transition-[width] duration-500" style={{ width: `${percent}%` }} />
                </div>
                <div className="p-5 sm:p-6">
                  <div className="flex items-start gap-4">
                    <ProgressRing percent={percent} />
                    <div className="min-w-0 flex-1 pt-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-[var(--nz-text-primary)]">{goal.title}</h3>
                        {goal.completed && <span className="rounded-full bg-[var(--nz-status-success-bg)] px-2.5 py-1 text-[10px] font-bold uppercase text-[var(--nz-status-success-text)]">{t('goals.completed')}</span>}
                      </div>
                      {goal.description && <p className="mt-1.5 text-sm leading-relaxed text-[var(--nz-text-muted)]">{goal.description}</p>}
                      {goal.targetDate && (
                        <span className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-[var(--nz-bg-card-muted)] px-2.5 py-1.5 text-xs font-medium text-[var(--nz-text-secondary)]">
                          <CalendarDays className="h-3.5 w-3.5 text-[var(--nz-accent-primary)]" />
                          {t('goals.target')}: {goal.targetDate}
                        </span>
                      )}
                    </div>
                    <div className="flex gap-1">
                      <IconButton label={`${t('goals.edit')} ${goal.title}`} onClick={() => setDialog(goal)}><Pencil className="h-4 w-4" /></IconButton>
                      <IconButton label={`${t('goals.delete')} ${goal.title}`} danger onClick={async () => { await repo.delete(goal.id); await refresh(); }}><Trash2 className="h-4 w-4" /></IconButton>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center justify-between text-xs">
                    <span className="font-semibold text-[var(--nz-text-secondary)]">{t('goals.progress')}</span>
                    <span className="font-bold tabular-nums text-[var(--nz-accent-primary)]">{percent}%</span>
                  </div>
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--nz-bg-elevated)]">
                    <div className="h-full rounded-full bg-[linear-gradient(90deg,var(--nz-accent-primary),var(--nz-accent-secondary))] transition-[width] duration-500" style={{ width: `${percent}%` }} />
                  </div>

                  <div className="mt-5 space-y-2">
                    {goal.milestones.map((milestone) => (
                      <label key={milestone.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${milestone.completed ? 'border-[var(--nz-status-success-bg)] bg-[var(--nz-status-success-bg)] text-[var(--nz-text-muted)]' : 'border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] text-[var(--nz-text-secondary)] hover:border-[var(--nz-accent-ring)]'}`}>
                        <input type="checkbox" checked={milestone.completed} onChange={async () => { await repo.toggleMilestone(goal, milestone.id); await refresh(); }} />
                        <span className={milestone.completed ? 'line-through' : ''}>{milestone.title}</span>
                      </label>
                    ))}
                    {goal.milestones.length === 0 && (
                      <p className="rounded-xl border border-dashed border-[var(--nz-border-strong)] px-3 py-3 text-center text-xs text-[var(--nz-text-muted)]">{t('goals.empty')}</p>
                    )}
                  </div>
                  <form className="mt-3 flex gap-2" onSubmit={(event) => { event.preventDefault(); void addMilestone(goal); }}>
                    <input
                      value={milestoneText[goal.id] ?? ''}
                      onChange={(event) => setMilestoneText((current) => ({ ...current, [goal.id]: event.target.value }))}
                      placeholder={t('goals.milestone')}
                      aria-label={t('goals.milestone')}
                      className="min-w-0 flex-1"
                    />
                    <button type="submit" aria-label={t('goals.addMilestone')} title={t('goals.addMilestone')} className="nz-pressable flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)] hover:bg-[var(--nz-accent-ring)]">
                      <Plus className="h-4 w-4" />
                    </button>
                  </form>
                  {goal.linkedTaskIds.length > 0 && (
                    <div className="mt-4 border-t border-[var(--nz-border-subtle)] pt-3">
                      <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wide text-[var(--nz-text-muted)]"><Flag className="h-3 w-3" />{t('goals.linkedTasks')}</p>
                      <div className="flex flex-wrap gap-1.5">
                        {goal.linkedTaskIds.map((id) => tasks.find((task) => task.id === id)?.title).filter((title): title is string => Boolean(title)).map((title) => <span key={title} className="rounded-lg bg-[var(--nz-bg-card-muted)] px-2.5 py-1 text-xs text-[var(--nz-text-secondary)]">{title}</span>)}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="nz-empty-state flex min-h-72 flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--nz-border-strong)] bg-[var(--nz-bg-surface)] p-8 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><Target className="h-6 w-6" /></span>
          <p className="mt-4 max-w-md text-sm text-[var(--nz-text-muted)]">{t('goals.empty')}</p>
          <button type="button" onClick={() => setDialog(null)} className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[var(--nz-accent-primary)] px-4 py-2.5 text-sm font-bold text-[var(--nz-on-accent)]"><Plus className="h-4 w-4" />{t('goals.addGoal')}</button>
        </div>
      )}

      {dialog !== undefined && (
        <GoalDialog goal={dialog} tasks={tasks} onClose={() => setDialog(undefined)} onSaved={refresh} />
      )}
    </div>
  );
}

function GoalSummary({ icon: Icon, label, value }: { icon: typeof Target; label: string; value: number }) {
  return (
    <div className="nz-goal-summary flex items-center gap-3 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-3 shadow-[var(--nz-shadow-xs)]">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><Icon className="h-4 w-4" /></span>
      <div><p className="text-xs font-medium text-[var(--nz-text-muted)]">{label}</p><p className="text-xl font-bold tabular-nums">{value}</p></div>
    </div>
  );
}

function ProgressRing({ percent }: { percent: number }) {
  const radius = 23;
  const circumference = 2 * Math.PI * radius;
  return (
    <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
      <svg viewBox="0 0 56 56" className="h-full w-full -rotate-90">
        <circle cx="28" cy="28" r={radius} fill="none" stroke="var(--nz-bg-elevated)" strokeWidth="5" />
        <circle cx="28" cy="28" r={radius} fill="none" stroke="var(--nz-accent-primary)" strokeWidth="5" strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={circumference * (1 - percent / 100)} />
      </svg>
      <span className="absolute text-[11px] font-bold tabular-nums">{percent}%</span>
    </div>
  );
}

function IconButton({ label, danger = false, onClick, children }: { label: string; danger?: boolean; onClick: () => void | Promise<void>; children: React.ReactNode }) {
  return <button type="button" aria-label={label} title={label} onClick={() => void onClick()} className={`flex h-9 w-9 items-center justify-center rounded-xl transition ${danger ? 'text-[var(--nz-status-danger-text)] hover:bg-[var(--nz-status-danger-bg)]' : 'text-[var(--nz-text-muted)] hover:bg-[var(--nz-bg-elevated)] hover:text-[var(--nz-text-primary)]'}`}>{children}</button>;
}

function GoalDialog({ goal, tasks, onClose, onSaved }: { goal: Goal | null; tasks: Task[]; onClose: () => void; onSaved: () => void | Promise<void> }) {
  const { t } = useTranslation();
  const closeDialogRef = useRef<() => void>(() => {});
  const [title, setTitle] = useState(goal?.title ?? '');
  const [description, setDescription] = useState(goal?.description ?? '');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [linkedTaskIds, setLinkedTaskIds] = useState(goal?.linkedTaskIds ?? []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!title.trim()) return;
    await repo.put({
      id: goal?.id ?? makeBatchBId('goal'),
      title: title.trim(),
      description,
      targetDate: targetDate || null,
      completed: goal?.completed ?? false,
      linkedTaskIds,
      milestones: goal?.milestones ?? [],
      createdAt: goal?.createdAt,
    });
    await onSaved();
    closeDialogRef.current();
  };

  return (
    <DialogFrame icon={goal ? Pencil : Target} title={goal ? t('goals.editGoal') : t('goals.addGoal')} description={t('goals.description')} closeLabel={t('goals.close')} onClose={onClose} closeRef={closeDialogRef}>
      <form onSubmit={(event) => void save(event)} className="nz-dialog-form">
        <div className="space-y-5 px-6 py-6 sm:px-7">
          <section className="nz-form-section space-y-4 rounded-2xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)]/55 p-4">
            <FormField label={t('goals.goalTitle')}><input autoFocus required aria-label={t('goals.goalTitle')} value={title} onChange={(event) => setTitle(event.target.value)} placeholder={t('goals.goalTitle')} className="w-full" /></FormField>
            <FormField label={t('goals.descriptionLabel')}><textarea aria-label={t('goals.descriptionLabel')} value={description} onChange={(event) => setDescription(event.target.value)} placeholder={t('goals.descriptionLabel')} rows={3} className="w-full" /></FormField>
            <FormField label={t('goals.targetDate')}><DatePicker ariaLabel={t('goals.targetDate')} value={targetDate} onChange={setTargetDate} className="w-full" /></FormField>
          </section>
          <section className="nz-form-section">
            <p className="mb-2 text-xs font-bold uppercase tracking-wide text-[var(--nz-text-muted)]">{t('goals.linkTasks')}</p>
            <div className="max-h-48 space-y-2 overflow-y-auto pe-1">
              {tasks.filter((task) => !task.archived).map((task) => (
                <label key={task.id} className={`flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition ${linkedTaskIds.includes(task.id) ? 'border-[var(--nz-accent-ring)] bg-[var(--nz-accent-soft)]' : 'border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)]'}`}>
                  <input type="checkbox" checked={linkedTaskIds.includes(task.id)} onChange={(event) => setLinkedTaskIds((current) => event.target.checked ? [...current, task.id] : current.filter((id) => id !== task.id))} />
                  <span className="min-w-0 flex-1 truncate">{task.title}</span>
                  {linkedTaskIds.includes(task.id) && <Check className="h-4 w-4 text-[var(--nz-accent-primary)]" />}
                </label>
              ))}
              {tasks.length === 0 && <p className="rounded-xl bg-[var(--nz-bg-card-muted)] p-4 text-center text-sm text-[var(--nz-text-muted)]">{t('goals.empty')}</p>}
            </div>
          </section>
        </div>
        <footer className="flex justify-end gap-3 border-t border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-6 py-4 sm:px-7">
          <button type="button" onClick={() => closeDialogRef.current()} className="nz-pressable rounded-xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-4 py-2.5 text-sm font-semibold">{t('goals.cancel')}</button>
          <button type="submit" className="nz-pressable rounded-xl bg-[var(--nz-accent-primary)] px-5 py-2.5 text-sm font-bold text-[var(--nz-on-accent)]">{t('goals.save')}</button>
        </footer>
      </form>
    </DialogFrame>
  );
}
