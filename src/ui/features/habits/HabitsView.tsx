import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  Flame,
  ListChecks,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Habit, HabitLog } from '@/domain/models/batchA';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';
import { HabitRepository, HabitLogRepository } from '@/infrastructure/db/batchARepositories';
import { FeatureHeading, FormField } from '@/ui/design-system/FeatureChrome';

const habitRepo = new HabitRepository(nazmliDb);
const logRepo = new HabitLogRepository(nazmliDb);
const dateKey = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function HabitsView() {
  const { t } = useTranslation();
  const [habits, setHabits] = useState<Habit[]>([]);
  const [logs, setLogs] = useState<HabitLog[]>([]);
  const [name, setName] = useState('');
  const [list, setList] = useState('Daily');
  const [anchor, setAnchor] = useState(new Date());
  const habitNameRef = useRef<HTMLInputElement>(null);
  const todayKey = dateKey(new Date());

  const refresh = async () => {
    const [nextHabits, nextLogs] = await Promise.all([habitRepo.getAll(), logRepo.getAll()]);
    setHabits(nextHabits);
    setLogs(nextLogs);
  };
  useEffect(() => {
    void refresh();
  }, []);

  const week = useMemo(() => {
    const start = new Date(anchor);
    start.setDate(anchor.getDate() - ((anchor.getDay() + 6) % 7));
    return Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [anchor]);
  const done = (habitId: string, key: string) =>
    logs.some((log) => log.habitId === habitId && log.date === key);
  const streak = (habitId: string) => {
    let count = 0;
    const date = new Date();
    for (let index = 0; index < 365; index++) {
      if (done(habitId, dateKey(date))) count++;
      else if (index > 0) break;
      date.setDate(date.getDate() - 1);
    }
    return count;
  };
  const consistency = (habitId: string) =>
    Math.round((week.filter((date) => done(habitId, dateKey(date))).length / 7) * 100);
  const lists = Array.from(new Set(habits.map((habit) => habit.listName)));
  const completedToday = habits.filter((habit) => done(habit.id, todayKey)).length;
  const bestStreak = habits.reduce((best, habit) => Math.max(best, streak(habit.id)), 0);

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    await habitRepo.put({
      id: `habit-${typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Date.now()}`,
      name: name.trim(),
      listName: list.trim() || 'Daily',
      color: 'var(--nz-accent-primary)',
      archived: false,
    });
    setName('');
    await refresh();
  };
  const shiftWeek = (delta: number) => {
    setAnchor((current) => {
      const next = new Date(current);
      next.setDate(next.getDate() + delta * 7);
      return next;
    });
  };
  const weekLabel = `${week[0]?.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} – ${week[6]?.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}`;

  return (
    <div className="nz-habits-view space-y-6">
      <FeatureHeading icon={Flame} title={t('habits.title')} description={t('habits.description')}>
        <div className="flex items-center gap-2">
          <div className="rounded-2xl bg-[var(--nz-status-success-bg)] px-4 py-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--nz-status-success-text)]">{t('habits.today')}</p>
            <p className="mt-0.5 text-lg font-bold tabular-nums text-[var(--nz-status-success-text)]">{completedToday}<span className="ms-1 text-xs font-medium">/ {habits.length}</span></p>
          </div>
          <div className="rounded-2xl bg-[var(--nz-status-warning-bg)] px-4 py-2 text-center">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[var(--nz-status-warning-text)]">{t('habits.streak')}</p>
            <p className="mt-0.5 flex items-center justify-center gap-1 text-lg font-bold tabular-nums text-[var(--nz-status-warning-text)]"><Flame className="h-4 w-4" />{bestStreak}</p>
          </div>
        </div>
      </FeatureHeading>

      <form onSubmit={(event) => void add(event)} className="nz-habit-creator relative overflow-hidden rounded-3xl border border-[var(--nz-accent-ring)] bg-[var(--nz-bg-surface)] p-5 shadow-[var(--nz-shadow-sm)] sm:p-6">
        <div className="pointer-events-none absolute -end-10 -top-14 h-44 w-44 rounded-full bg-[var(--nz-accent-soft)] blur-3xl" />
        <div className="relative">
          <div className="mb-4 flex items-center gap-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><Sparkles className="h-4 w-4" /></span>
            <div><h3 className="text-sm font-bold">{t('habits.add')}</h3><p className="text-xs text-[var(--nz-text-muted)]">{t('habits.description')}</p></div>
          </div>
          <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(12rem,.45fr)_auto]">
            <FormField label={t('habits.name')}><input ref={habitNameRef} required value={name} onChange={(event) => setName(event.target.value)} placeholder={t('habits.name')} className="w-full" /></FormField>
            <FormField label={t('habits.list')}><input value={list} onChange={(event) => setList(event.target.value)} placeholder={t('habits.list')} className="w-full" /></FormField>
            <button type="submit" className="nz-pressable nz-primary-button inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[var(--nz-accent-primary)] px-5 text-sm font-bold text-[var(--nz-on-accent)]">
              <Plus className="h-4 w-4" />{t('habits.add')}
            </button>
          </div>
        </div>
      </form>

      <section className="overflow-hidden rounded-3xl border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] shadow-[var(--nz-shadow-sm)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--nz-border-subtle)] px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><CalendarDays className="h-5 w-5" /></span>
            <div><h3 className="font-bold">{weekLabel}</h3><p className="text-xs text-[var(--nz-text-muted)]">{t('habits.consistency')}</p></div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => shiftWeek(-1)} aria-label={t('habits.previousWeek')} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--nz-border-subtle)] hover:bg-[var(--nz-bg-elevated)]"><ArrowLeft className="h-4 w-4 rtl:rotate-180" /></button>
            <button type="button" onClick={() => setAnchor(new Date())} className="rounded-xl border border-[var(--nz-border-subtle)] px-3 py-2 text-xs font-bold hover:bg-[var(--nz-bg-elevated)]">{t('habits.today')}</button>
            <button type="button" onClick={() => shiftWeek(1)} aria-label={t('habits.nextWeek')} className="flex h-9 w-9 items-center justify-center rounded-xl border border-[var(--nz-border-subtle)] hover:bg-[var(--nz-bg-elevated)]"><ArrowRight className="h-4 w-4 rtl:rotate-180" /></button>
          </div>
        </div>

        {habits.length > 0 ? (
          <div className="overflow-x-auto">
            <div key={dateKey(week[0] ?? new Date())} className="min-w-[820px]">
              <div className="grid grid-cols-[minmax(190px,1fr)_repeat(7,minmax(38px,.32fr))_76px_76px_40px] items-center gap-1 border-b border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-4 py-3 text-[10px] font-bold uppercase tracking-wide text-[var(--nz-text-muted)]">
                <span>{t('habits.habit')}</span>
                {week.map((date) =>                 <span key={dateKey(date)} className={`nz-habit-weekday text-center ${dateKey(date) === todayKey ? 'is-today' : ''}`}><span>{date.toLocaleDateString(undefined, { weekday: 'short' })}</span><span className="mt-1 block text-xs tabular-nums">{date.getDate()}</span></span>)}
                <span className="text-center">{t('habits.streak')}</span>
                <span className="text-center">{t('habits.consistency')}</span>
                <span />
              </div>
              {lists.map((listName) => (
                <Fragment key={listName}>
                  <div className="flex items-center gap-2 border-b border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)]/60 px-5 py-2.5 text-xs font-bold text-[var(--nz-text-secondary)]">
                    <ListChecks className="h-3.5 w-3.5 text-[var(--nz-accent-primary)]" />{listName}
                    <span className="rounded-full bg-[var(--nz-bg-surface)] px-2 py-0.5 text-[10px] tabular-nums">{habits.filter((habit) => habit.listName === listName).length}</span>
                  </div>
                  {habits.filter((habit) => habit.listName === listName).map((habit) => (
                    <div key={habit.id} className="nz-habit-row grid grid-cols-[minmax(190px,1fr)_repeat(7,minmax(38px,.32fr))_76px_76px_40px] items-center gap-1 border-b border-[var(--nz-border-subtle)] px-4 py-3 last:border-b-0">
                      <div className="flex min-w-0 items-center gap-3 pe-2">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><Flame className="h-4 w-4" /></span>
                        <span className="truncate text-sm font-semibold">{habit.name}</span>
                      </div>
                      {week.map((date) => {
                        const key = dateKey(date);
                        const checked = done(habit.id, key);
                        const isFuture = key > todayKey;
                        return (
                          <span key={key} className="flex justify-center">
                            <button
                              type="button"
                              aria-label={`${habit.name} ${key}`}
                              aria-pressed={checked}
                              disabled={isFuture}
                              onClick={async () => { await logRepo.toggle(habit.id, key); await refresh(); }}
                              className={`nz-habit-day flex h-8 w-8 items-center justify-center rounded-xl border transition ${checked ? 'is-complete border-[var(--nz-accent-primary)] bg-[var(--nz-accent-primary)] text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]' : 'border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] text-transparent hover:border-[var(--nz-accent-primary)] hover:text-[var(--nz-accent-primary)]'} ${isFuture ? 'cursor-not-allowed opacity-35' : ''}`}
                            >
                              <Check className="h-4 w-4" />
                            </button>
                          </span>
                        );
                      })}
                      <span className="text-center text-xs font-bold tabular-nums">{streak(habit.id)} <span className="font-normal text-[var(--nz-text-muted)]">{t('habits.days')}</span></span>
                      <span className="flex items-center justify-center gap-1.5 text-xs font-bold tabular-nums"><span className="h-1.5 w-8 overflow-hidden rounded-full bg-[var(--nz-bg-elevated)]"><span className="block h-full rounded-full bg-[var(--nz-accent-primary)]" style={{ width: `${consistency(habit.id)}%` }} /></span>{consistency(habit.id)}%</span>
                      <button type="button" aria-label={`${t('habits.delete')} ${habit.name}`} onClick={async () => { await habitRepo.delete(habit.id); await refresh(); }} className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--nz-text-muted)] hover:bg-[var(--nz-status-danger-bg)] hover:text-[var(--nz-status-danger-text)]"><Trash2 className="h-4 w-4" /></button>
                    </div>
                  ))}
                </Fragment>
              ))}
            </div>
          </div>
        ) : (
          <div className="nz-habit-empty flex min-h-48 flex-col items-center justify-center gap-4 p-6 text-center sm:flex-row sm:text-start">
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)]"><Flame className="h-5 w-5" /></span>
            <div className="max-w-md flex-1">
              <p className="font-bold text-[var(--nz-text-primary)]">{t('habits.empty')}</p>
              <p className="mt-1 text-sm text-[var(--nz-text-muted)]">{t('habits.emptyHint')}</p>
            </div>
            <button type="button" onClick={() => habitNameRef.current?.focus()} className="nz-primary-button inline-flex h-10 items-center gap-2 rounded-xl bg-[var(--nz-accent-primary)] px-4 text-sm font-bold text-[var(--nz-on-accent)]">
              <Plus className="h-4 w-4" />{t('habits.add')}
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
