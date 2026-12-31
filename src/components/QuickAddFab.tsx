import { useEffect, useRef, useState } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { offsetDateISO } from '../data/defaults';
import type { PrayerKey, TaskCategory, TaskPriority } from '../types/nazmli';
import { localizeCategory, localizePrayerName, localizePriority } from '../utils/i18n';
import { addQuickNoteItem } from '../utils/quickNotes';
import { Icon } from './Icon';

type QuickAddMode = 'menu' | 'task' | 'habit' | 'note' | 'prayer';

const PRAYER_ORDER: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const DURATION_OPTIONS = [15, 25, 45, 60] as const;

interface QuickAddFabProps {
  compactNavVisible?: boolean;
}

export function QuickAddFab({ compactNavVisible = false }: QuickAddFabProps) {
  const {
    data,
    todayISO,
    activeNotification,
    popupPhase,
    trayMinimized,
    setupModalOpen,
    timerRunning,
    toggleTimerRunning,
    addTask,
    openAddTaskModal,
    addHabit,
    addHabitList,
    togglePrayerLogged,
    tapTasbih,
    allDhikrPhrases,
    setQuickNotesOpen,
    setDailyReviewOpen,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const islamic = data.preferences.islamicMode;
  const hasBottomToast = Boolean(activeNotification && popupPhase);

  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<QuickAddMode>('menu');

  // Task inline state
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDuration, setTaskDuration] = useState<number>(25);
  const [taskPriority, setTaskPriority] = useState<TaskPriority>('medium');
  const [taskDay, setTaskDay] = useState<'today' | 'tomorrow'>('today');

  // Habit inline state
  const [habitName, setHabitName] = useState('');
  const [habitFreq, setHabitFreq] = useState<number>(7);
  const [habitCategory, setHabitCategory] = useState<TaskCategory>('personal');

  // Note inline state
  const [noteText, setNoteText] = useState('');

  const inputRef = useRef<HTMLInputElement>(null);
  const noteInputRef = useRef<HTMLTextAreaElement>(null);

  const closeAll = () => {
    setOpen(false);
    setMode('menu');
  };

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        if (mode !== 'menu') {
          setMode('menu');
        } else {
          setOpen(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, mode]);

  useEffect(() => {
    if (!open) return;
    const t = window.setTimeout(() => {
      if (mode === 'task' || mode === 'habit') {
        inputRef.current?.focus();
      } else if (mode === 'note') {
        noteInputRef.current?.focus();
      }
    }, 60);
    return () => window.clearTimeout(t);
  }, [open, mode]);

  if (trayMinimized || setupModalOpen) {
    return null;
  }

  const todayPrayed = new Set(data.prayedByDate[todayISO] ?? []);
  const activePhrase = allDhikrPhrases[data.tasbih.phraseIndex] ?? allDhikrPhrases[0];
  const tasbihLabel = activePhrase ? (isAr ? activePhrase.ar : activePhrase.en) : isAr ? 'تسبيح' : 'Tasbih';

  const handleSaveTask = (e?: React.FormEvent) => {
    e?.preventDefault();
    const title = taskTitle.trim();
    if (!title) return;
    const dueDate = taskDay === 'tomorrow' ? offsetDateISO(1) : todayISO;
    addTask({
      title,
      priority: taskPriority,
      category: 'personal',
      dueDate,
      durationMin: taskDuration,
      notes: '',
    });
    setTaskTitle('');
    setTaskDuration(25);
    setTaskPriority('medium');
    setTaskDay('today');
    closeAll();
  };

  const handleSaveHabit = (e?: React.FormEvent) => {
    e?.preventDefault();
    const name = habitName.trim();
    if (!name) return;
    const listId =
      data.habitLists[0]?.id ?? addHabitList(isAr ? 'عام' : 'General').id;
    addHabit(name, isAr ? name : '', habitCategory, habitFreq, listId, habitCategory === 'spiritual');
    setHabitName('');
    setHabitFreq(7);
    setHabitCategory('personal');
    showToast(isAr ? `تمت إضافة العادة: ${name}` : `Habit added: ${name}`);
    closeAll();
  };

  const handleSaveNote = (e?: React.FormEvent) => {
    e?.preventDefault();
    const created = addQuickNoteItem(noteText);
    if (!created) return;
    setNoteText('');
    showToast(isAr ? 'تم حفظ الملاحظة السريعة' : 'Quick note saved');
    closeAll();
  };

  const bottomClass = compactNavVisible
    ? hasBottomToast
      ? 'bottom-[198px]'
      : 'bottom-[78px]'
    : hasBottomToast
      ? 'bottom-[148px]'
      : 'bottom-5';

  const panelBottomClass = compactNavVisible
    ? hasBottomToast
      ? 'bottom-[252px]'
      : 'bottom-[132px]'
    : hasBottomToast
      ? 'bottom-[202px]'
      : 'bottom-[72px]';

  const categoryChoices: TaskCategory[] = islamic
    ? ['personal', 'work', 'study', 'spiritual']
    : ['personal', 'work', 'study'];

  const actionItems: Array<{
    id: string;
    icon: string;
    label: string;
    meta?: string;
    tone?: 'primary' | 'gold';
    onClick: () => void;
  }> = [
    {
      id: 'task',
      icon: 'add_task',
      label: isAr ? 'مهمة جديدة' : 'Task',
      tone: 'primary',
      onClick: () => setMode('task'),
    },
    {
      id: 'habit',
      icon: 'spa',
      label: isAr ? 'عادة جديدة' : 'Habit',
      onClick: () => setMode('habit'),
    },
    {
      id: 'note',
      icon: 'edit',
      label: isAr ? 'ملاحظة سريعة' : 'Quick note',
      onClick: () => setMode('note'),
    },
    {
      id: 'focus',
      icon: timerRunning ? 'pause' : 'play_arrow',
      label: timerRunning
        ? isAr
          ? 'إيقاف التركيز مؤقتاً'
          : 'Pause focus'
        : isAr
          ? 'بدء التركيز'
          : 'Start focus',
      meta: `${data.pomodoroFocusMin}m`,
      onClick: () => {
        toggleTimerRunning();
        closeAll();
      },
    },
    ...(islamic
      ? [
          {
            id: 'prayer',
            icon: 'mosque',
            label: isAr ? 'تسجيل صلاة' : 'Log prayer',
            meta: `${todayPrayed.size}/5`,
            tone: 'gold' as const,
            onClick: () => setMode('prayer'),
          },
          {
            id: 'tasbih',
            icon: 'bolt',
            label: tasbihLabel,
            meta: `${data.tasbih.count}/${data.tasbih.target}`,
            tone: 'gold' as const,
            onClick: () => tapTasbih(),
          },
        ]
      : []),
    {
      id: 'review',
      icon: 'calendar_check',
      label: isAr ? 'المراجعة اليومية' : 'Daily review',
      onClick: () => {
        closeAll();
        setDailyReviewOpen(true);
      },
    },
  ];

  return (
    <>
      {open && (
        <div
          aria-hidden="true"
          onClick={closeAll}
          className="nz-fab-backdrop fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px]"
        />
      )}

      {open && (
        <div
          role="dialog"
          aria-label={isAr ? 'إضافة سريعة' : 'Quick add'}
          className={`nz-fab-panel fixed end-5 z-50 ${panelBottomClass} w-[290px] max-w-[calc(100vw-2.5rem)] rounded-[var(--nz-radius-md)] border border-nz-outline-variant/85 bg-nz-surface-low/98 backdrop-blur-md shadow-[0_18px_46px_-14px_rgba(0,0,0,0.55),0_0_0_1px_rgba(var(--nz-accent-rgb),0.1)] overflow-hidden`}
        >
          <div className="absolute inset-x-0 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-nz-primary/65 to-transparent pointer-events-none" />

          {mode === 'menu' && (
            <div className="p-2 flex flex-col gap-0.5">
              {actionItems.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  style={{ '--fab-i': idx } as React.CSSProperties}
                  onClick={item.onClick}
                  className="nz-fab-item w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-[var(--nz-radius)] hover:bg-nz-surface-high/90 active:scale-[0.985] transition-colors text-start group"
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-[var(--nz-radius-sm)] flex items-center justify-center shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                        item.tone === 'gold'
                          ? 'bg-gold/14 text-gold border border-gold/30'
                          : item.tone === 'primary'
                            ? 'bg-nz-primary/14 text-nz-primary border border-nz-primary/30'
                            : 'bg-nz-surface text-nz-on-surface-variant border border-nz-outline-variant/75'
                      }`}
                    >
                      <Icon name={item.icon} size={15} />
                    </span>
                    <span className="font-label text-[13px] font-medium text-nz-on-surface truncate">
                      {item.label}
                    </span>
                  </span>
                  {item.meta && (
                    <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums shrink-0">
                      {item.meta}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {mode === 'task' && (
            <form onSubmit={handleSaveTask} className="p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMode('menu')}
                  className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-nz-on-surface-variant hover:text-nz-on-surface"
                >
                  <Icon name={isAr ? 'chevron_right' : 'chevron_left'} size={14} />
                  <span>{isAr ? 'رجوع' : 'Back'}</span>
                </button>
                <span className="font-label text-[12.5px] font-semibold text-nz-on-surface">
                  {isAr ? 'مهمة جديدة' : 'New task'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    closeAll();
                    openAddTaskModal(taskDay === 'tomorrow' ? offsetDateISO(1) : todayISO);
                  }}
                  className="font-label text-[11px] text-nz-primary hover:underline"
                >
                  {isAr ? 'المزيد' : 'More'}
                </button>
              </div>

              <input
                ref={inputRef}
                type="text"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder={isAr ? 'اسم المهمة...' : 'Task title...'}
                className="nz-input-field w-full h-9 px-3 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/85 font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none"
              />

              <div className="flex items-center justify-between gap-1.5">
                <div className="inline-flex p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/75">
                  {(['today', 'tomorrow'] as const).map((d) => (
                    <button
                      key={d}
                      type="button"
                      aria-pressed={taskDay === d}
                      onClick={() => setTaskDay(d)}
                      className={`px-2 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] transition-colors ${
                        taskDay === d
                          ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                          : 'text-nz-on-surface-variant'
                      }`}
                    >
                      {d === 'today' ? (isAr ? 'اليوم' : 'Today') : isAr ? 'غداً' : 'Tomorrow'}
                    </button>
                  ))}
                </div>

                <div className="inline-flex items-center gap-0.5">
                  {DURATION_OPTIONS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={taskDuration === m}
                      onClick={() => setTaskDuration(m)}
                      className={`px-1.5 py-1 rounded-[var(--nz-radius-sm)] font-mono text-[10.5px] transition-colors ${
                        taskDuration === m
                          ? 'bg-nz-primary/15 text-nz-primary font-semibold'
                          : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                      }`}
                    >
                      {m}m
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/75">
                  {(['low', 'medium', 'high'] as TaskPriority[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={taskPriority === p}
                      onClick={() => setTaskPriority(p)}
                      className={`px-2 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] transition-colors ${
                        taskPriority === p
                          ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                          : 'text-nz-on-surface-variant'
                      }`}
                    >
                      {localizePriority(p, isAr)}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!taskTitle.trim()}
                  className="nz-btn-glow px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12px] font-semibold disabled:opacity-45"
                >
                  {isAr ? 'إضافة' : 'Add'}
                </button>
              </div>
            </form>
          )}

          {mode === 'habit' && (
            <form onSubmit={handleSaveHabit} className="p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMode('menu')}
                  className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-nz-on-surface-variant hover:text-nz-on-surface"
                >
                  <Icon name={isAr ? 'chevron_right' : 'chevron_left'} size={14} />
                  <span>{isAr ? 'رجوع' : 'Back'}</span>
                </button>
                <span className="font-label text-[12.5px] font-semibold text-nz-on-surface">
                  {isAr ? 'عادة جديدة' : 'New habit'}
                </span>
                <span className="w-8" aria-hidden="true" />
              </div>

              <input
                ref={inputRef}
                type="text"
                value={habitName}
                onChange={(e) => setHabitName(e.target.value)}
                placeholder={isAr ? 'اسم العادة...' : 'Habit name...'}
                className="nz-input-field w-full h-9 px-3 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/85 font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none"
              />

              <div className="flex flex-wrap gap-1">
                {categoryChoices.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={habitCategory === cat}
                    onClick={() => setHabitCategory(cat)}
                    className={`px-2 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] border transition-colors ${
                      habitCategory === cat
                        ? 'bg-nz-primary/14 border-nz-primary/45 text-nz-primary font-semibold'
                        : 'bg-nz-surface border-nz-outline-variant/75 text-nz-on-surface-variant'
                    }`}
                  >
                    {localizeCategory(cat, isAr)}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="inline-flex p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/75">
                  {[
                    { value: 7, label: isAr ? 'يومياً' : 'Daily' },
                    { value: 5, label: isAr ? '٥×' : '5×' },
                    { value: 3, label: isAr ? '٣×' : '3×' },
                  ].map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={habitFreq === opt.value}
                      onClick={() => setHabitFreq(opt.value)}
                      className={`px-2 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11px] transition-colors ${
                        habitFreq === opt.value
                          ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                          : 'text-nz-on-surface-variant'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={!habitName.trim()}
                  className="nz-btn-glow px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12px] font-semibold disabled:opacity-45"
                >
                  {isAr ? 'إضافة' : 'Add'}
                </button>
              </div>
            </form>
          )}

          {mode === 'note' && (
            <form onSubmit={handleSaveNote} className="p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMode('menu')}
                  className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-nz-on-surface-variant hover:text-nz-on-surface"
                >
                  <Icon name={isAr ? 'chevron_right' : 'chevron_left'} size={14} />
                  <span>{isAr ? 'رجوع' : 'Back'}</span>
                </button>
                <span className="font-label text-[12.5px] font-semibold text-nz-on-surface">
                  {isAr ? 'ملاحظة سريعة' : 'Quick note'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    closeAll();
                    setQuickNotesOpen(true);
                  }}
                  className="font-label text-[11px] text-nz-primary hover:underline"
                >
                  {isAr ? 'الكل' : 'All'}
                </button>
              </div>

              <textarea
                ref={noteInputRef}
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
                onKeyDown={(e) => {
                  if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                    handleSaveNote();
                  }
                }}
                rows={3}
                placeholder={isAr ? 'اكتب ملاحظة أو فكرة...' : 'Write a note or link...'}
                className="nz-input-field w-full p-2.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/85 font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none resize-none"
              />

              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10.5px] text-nz-on-surface-variant">
                  Ctrl+Enter
                </span>
                <button
                  type="submit"
                  disabled={!noteText.trim()}
                  className="nz-btn-glow px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12px] font-semibold disabled:opacity-45"
                >
                  {isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>
          )}

          {mode === 'prayer' && (
            <div className="p-3.5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setMode('menu')}
                  className="inline-flex items-center gap-1 font-label text-[12px] font-medium text-nz-on-surface-variant hover:text-nz-on-surface"
                >
                  <Icon name={isAr ? 'chevron_right' : 'chevron_left'} size={14} />
                  <span>{isAr ? 'رجوع' : 'Back'}</span>
                </button>
                <span className="font-label text-[12.5px] font-semibold text-nz-on-surface">
                  {isAr ? 'صلوات اليوم' : "Today's prayers"}
                </span>
                <span className="font-mono text-[11px] text-gold tabular-nums">
                  {todayPrayed.size}/5
                </span>
              </div>

              <div className="flex flex-col gap-1.5">
                {PRAYER_ORDER.map((key) => {
                  const done = todayPrayed.has(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-pressed={done}
                      onClick={() => togglePrayerLogged(key)}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-[var(--nz-radius)] border transition-colors ${
                        done
                          ? 'bg-gold/12 border-gold/45 text-gold'
                          : 'bg-nz-surface border-nz-outline-variant/75 text-nz-on-surface hover:bg-nz-surface-high'
                      }`}
                    >
                      <span className="font-label text-[13px] font-medium">
                        {localizePrayerName(key, isAr)}
                      </span>
                      <Icon
                        name={done ? 'check_circle' : 'radio_button_unchecked'}
                        size={16}
                        className={done ? 'text-gold' : 'text-nz-outline'}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        data-tour="quick-add-fab"
        aria-label={open ? (isAr ? 'إغلاق الإضافة السريعة' : 'Close quick add') : isAr ? 'إضافة سريعة' : 'Quick add'}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={isAr ? 'إضافة سريعة' : 'Quick add'}
        onClick={() => {
          if (open) {
            closeAll();
          } else {
            setMode('menu');
            setOpen(true);
          }
        }}
        className={`nz-fab-trigger fixed end-5 z-50 ${bottomClass} w-11 h-11 rounded-full bg-nz-primary text-nz-on-primary shadow-[0_8px_24px_-6px_rgba(var(--nz-accent-rgb),0.55),0_2px_6px_rgba(0,0,0,0.3)] hover:shadow-[0_12px_30px_-6px_rgba(var(--nz-accent-rgb),0.68),0_4px_10px_rgba(0,0,0,0.35)] flex items-center justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary focus-visible:ring-offset-2 focus-visible:ring-offset-nz-bg`}
      >
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          className="nz-fab-icon"
          aria-hidden="true"
        >
          <path d="M12 5v14M5 12h14" />
        </svg>
      </button>
    </>
  );
}
