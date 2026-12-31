import { useEffect, useMemo, useRef, useState } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { getTodayISO } from '../data/defaults';
import type { RepeatRule, TaskCategory, TaskPriority } from '../types/nazmli';
import {
  formatHabitSchedule,
  getHabitWeeklyTarget,
  getWeekdayFullLabel,
  getWeekdayOrder,
  getWeekdayShortLabel,
  isHabitScheduledOnDate,
  normalizeScheduledDays,
} from '../utils/habits';
import { CustomSelect } from './CustomSelect';
import { DatePickerField, TimePickerField } from './DateTimePickers';
import { Icon } from './Icon';
import { NumberStepper } from './NumberStepper';

function ModalBackdrop({ onClose, children, label, maxWidth = 'max-w-lg' }: { onClose: () => void; children: React.ReactNode; label: string; maxWidth?: string }) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    if (!dialog) return;

    const focusableSelector =
      'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [href], [tabindex]:not([tabindex="-1"])';
    const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector));
    const activeInside =
      document.activeElement instanceof HTMLElement && dialog.contains(document.activeElement)
        ? document.activeElement
        : null;
    (activeInside ?? dialog.querySelector<HTMLElement>('[autofocus]') ?? focusable[0] ?? dialog).focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onCloseRef.current();
        return;
      }
      if (event.key !== 'Tab') return;

      const currentFocusable = Array.from(dialog.querySelectorAll<HTMLElement>(focusableSelector))
        .filter((element) => !element.hasAttribute('disabled') && element.offsetParent !== null);
      if (currentFocusable.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = currentFocusable[0];
      const last = currentFocusable[currentFocusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocused?.focus();
    };
  }, []);

  return (
    <div
      className="nz-backdrop-in fixed inset-0 z-50 bg-black/72 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={label}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={`nz-modal-in w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant shadow-2xl`}
      >
        {children}
      </div>
    </div>
  );
}

/* 1. Add Task Modal */
export function AddTaskModal() {
  const { data, addTaskModalOpen, setAddTaskModalOpen, addTaskDefaultDate, addTaskDefaultStartTime, addTask } = useNazmli();
  const isAr = data.preferences.language === 'ar';
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [dueDate, setDueDate] = useState(getTodayISO());
  const [startTime, setStartTime] = useState('');
  const [durationMin, setDurationMin] = useState(30);
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [category, setCategory] = useState<TaskCategory>('work');
  const [repeat, setRepeat] = useState<RepeatRule>('none');

  useEffect(() => {
    if (addTaskModalOpen) {
      setTitle('');
      setNotes('');
      setDueDate(addTaskDefaultDate ?? getTodayISO());
      setStartTime(addTaskDefaultStartTime ?? '');
      setDurationMin(30);
      setPriority('medium');
      setCategory('work');
      setRepeat('none');
    }
  }, [addTaskModalOpen, addTaskDefaultDate, addTaskDefaultStartTime]);

  if (!addTaskModalOpen) return null;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = title.trim();
    if (!clean) return;
    addTask({
      title: clean,
      notes: notes.trim() || undefined,
      dueDate,
      startTime: startTime || undefined,
      durationMin,
      priority,
      category,
      repeat,
    });
    setAddTaskModalOpen(false);
  };

  return (
    <ModalBackdrop onClose={() => setAddTaskModalOpen(false)} label={isAr ? 'إضافة مهمة' : 'Add Task'}>
      <form onSubmit={submit} className="p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-nz-outline-variant/75">
          <h2 className="font-display text-[19px] text-nz-on-surface">{isAr ? 'إضافة مهمة' : 'Add Task'}</h2>
          <button
            type="button"
            onClick={() => setAddTaskModalOpen(false)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="nz-icon-btn nz-icon-spin w-8 h-8 rounded-[var(--nz-radius)] border border-transparent flex items-center justify-center text-nz-on-surface-variant shrink-0"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-[12px] text-nz-on-surface-variant">{isAr ? 'اسم المهمة' : 'Task name'}</span>
          <input
            type="text"
            autoFocus
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={isAr ? 'ما الذي تريد إنجازه؟' : 'What needs to get done?'}
            className="nz-input-field px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[14px] text-nz-on-surface"
          />
        </label>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'التاريخ' : 'Date'}</span>
            <DatePickerField
              value={dueDate}
              onChange={setDueDate}
              isAr={isAr}
              className="px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'وقت البدء' : 'Start time'}</span>
            <TimePickerField
              value={startTime}
              onChange={setStartTime}
              isAr={isAr}
              allowClear
              className="px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
            />
          </div>
          <div className="flex flex-col gap-1 col-span-2 sm:col-span-1">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'المدة (د)' : 'Duration (min)'}</span>
            <NumberStepper
              min={5}
              max={240}
              step={5}
              size="sm"
              ariaLabel={isAr ? 'المدة (د)' : 'Duration (min)'}
              value={durationMin}
              onChange={setDurationMin}
              className="w-full"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'الأولوية' : 'Priority'}</span>
            <CustomSelect<TaskPriority>
              value={priority}
              onChange={setPriority}
              ariaLabel={isAr ? 'الأولوية' : 'Priority'}
              size="sm"
              className="w-full bg-nz-surface-lowest"
              options={[
                { value: 'high', label: isAr ? 'عالية' : 'High', dotColor: 'var(--nz-secondary)' },
                { value: 'medium', label: isAr ? 'متوسطة' : 'Medium', dotColor: 'var(--nz-gold)' },
                { value: 'low', label: isAr ? 'منخفضة' : 'Low', dotColor: 'var(--nz-outline)' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'الفئة' : 'Category'}</span>
            <CustomSelect<TaskCategory>
              value={category}
              onChange={setCategory}
              ariaLabel={isAr ? 'الفئة' : 'Category'}
              size="sm"
              className="w-full bg-nz-surface-lowest"
              options={[
                { value: 'work', label: isAr ? 'عمل' : 'Work', icon: 'layers' },
                { value: 'personal', label: isAr ? 'شخصي' : 'Personal', icon: 'home' },
                { value: 'spiritual', label: isAr ? 'إيماني' : 'Spiritual', icon: 'mosque' },
                { value: 'study', label: isAr ? 'دراسة' : 'Study', icon: 'menu_book' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'التكرار' : 'Repeat'}</span>
            <CustomSelect<RepeatRule>
              value={repeat}
              onChange={setRepeat}
              ariaLabel={isAr ? 'التكرار' : 'Repeat'}
              size="sm"
              className="w-full bg-nz-surface-lowest"
              options={[
                { value: 'none', label: isAr ? 'بدون' : 'None', icon: 'close' },
                { value: 'daily', label: isAr ? 'يومياً' : 'Daily', icon: 'repeat' },
                { value: 'weekdays', label: isAr ? 'أيام العمل' : 'Weekdays', icon: 'calendar_month' },
                { value: 'weekly', label: isAr ? 'أسبوعياً' : 'Weekly', icon: 'calendar_check' },
              ]}
            />
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'ملاحظات (اختياري)' : 'Notes (optional)'}</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder={isAr ? 'تفاصيل أو روابط إضافية...' : 'Extra context or links...'}
            className="nz-input-field px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface resize-none"
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-nz-outline-variant/65">
          <button
            type="button"
            onClick={() => setAddTaskModalOpen(false)}
            className="nz-btn-secondary px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12.5px] text-nz-on-surface-variant"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="nz-btn-glow px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
          >
            {isAr ? 'حفظ المهمة' : 'Save Task'}
          </button>
        </div>
      </form>
    </ModalBackdrop>
  );
}

/* 2. Task Details Modal */
export function TaskDetailsModal() {
  const {
    data,
    taskDetailsId,
    setTaskDetailsId,
    updateTask,
    toggleTask,
    snoozeTask,
    deleteTask,
    toggleTaskSubtask,
    addTaskSubtask,
    deleteTaskSubtask,
    setTimerTaskId,
    setActiveView,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const [newStep, setNewStep] = useState('');
  const task = useMemo(() => data.tasks.find((t) => t.id === taskDetailsId) ?? null, [data.tasks, taskDetailsId]);

  useEffect(() => {
    setNewStep('');
  }, [taskDetailsId]);

  if (!task) return null;

  const handleAddStep = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStep.trim()) return;
    addTaskSubtask(task.id, newStep);
    setNewStep('');
  };

  return (
    <ModalBackdrop onClose={() => setTaskDetailsId(null)} label={isAr ? 'تفاصيل المهمة' : 'Task Details'} maxWidth="max-w-xl">
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-nz-outline-variant/75">
          <div className="flex-1 min-w-0">
            <input
              type="text"
              value={task.title}
              onChange={(e) => updateTask(task.id, { title: e.target.value })}
              aria-label={isAr ? 'عنوان المهمة' : 'Task title'}
              className="w-full bg-transparent font-display text-[20px] text-nz-on-surface border-b border-transparent hover:border-nz-outline-variant/65 focus:outline-none focus:border-nz-primary transition-colors"
            />
            <div className="flex items-center gap-2 mt-1 font-mono text-[11.5px] text-nz-on-surface-variant">
              <span>
                {task.completed
                  ? isAr ? 'مكتملة' : 'Completed'
                  : task.failed
                    ? isAr ? 'فائتة' : 'Missed'
                    : isAr ? 'مفتوحة' : 'Open'}
              </span>
              <span>·</span>
              <span className="text-gold">+25 XP</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setTaskDetailsId(null)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="nz-icon-btn nz-icon-spin w-8 h-8 rounded-[var(--nz-radius)] border border-transparent flex items-center justify-center text-nz-on-surface-variant shrink-0"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'التاريخ' : 'Date'}</span>
            <DatePickerField
              value={task.dueDate}
              onChange={(value) => updateTask(task.id, { dueDate: value })}
              isAr={isAr}
              className="px-2 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'الوقت' : 'Time'}</span>
            <TimePickerField
              value={task.startTime ?? ''}
              onChange={(value) => updateTask(task.id, { startTime: value || undefined })}
              isAr={isAr}
              allowClear
              className="px-2 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'المدة (د)' : 'Duration (min)'}</span>
            <NumberStepper
              min={5}
              max={240}
              step={5}
              size="sm"
              ariaLabel={isAr ? 'المدة (د)' : 'Duration (min)'}
              value={task.durationMin}
              onChange={(val) => updateTask(task.id, { durationMin: val })}
              className="w-full"
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'التكرار' : 'Repeat'}</span>
            <CustomSelect<RepeatRule>
              value={task.repeat ?? 'none'}
              onChange={(val) => updateTask(task.id, { repeat: val, repeatSpawned: false })}
              ariaLabel={isAr ? 'التكرار' : 'Repeat'}
              size="sm"
              className="w-full"
              options={[
                { value: 'none', label: isAr ? 'بدون' : 'None', icon: 'close' },
                { value: 'daily', label: isAr ? 'يومياً' : 'Daily', icon: 'repeat' },
                { value: 'weekdays', label: isAr ? 'أيام العمل' : 'Weekdays', icon: 'calendar_month' },
                { value: 'weekly', label: isAr ? 'أسبوعياً' : 'Weekly', icon: 'calendar_check' },
              ]}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'الأولوية' : 'Priority'}</span>
            <CustomSelect<TaskPriority>
              value={task.priority}
              onChange={(val) => updateTask(task.id, { priority: val })}
              ariaLabel={isAr ? 'الأولوية' : 'Priority'}
              size="sm"
              className="w-full"
              options={[
                { value: 'high', label: isAr ? 'عالية' : 'High', dotColor: 'var(--nz-secondary)' },
                { value: 'medium', label: isAr ? 'متوسطة' : 'Medium', dotColor: 'var(--nz-gold)' },
                { value: 'low', label: isAr ? 'منخفضة' : 'Low', dotColor: 'var(--nz-outline)' },
              ]}
            />
          </div>
          <div className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'الفئة' : 'Category'}</span>
            <CustomSelect<TaskCategory>
              value={task.category}
              onChange={(val) => updateTask(task.id, { category: val })}
              ariaLabel={isAr ? 'الفئة' : 'Category'}
              size="sm"
              className="w-full"
              options={[
                { value: 'work', label: isAr ? 'عمل' : 'Work', icon: 'layers' },
                { value: 'personal', label: isAr ? 'شخصي' : 'Personal', icon: 'home' },
                { value: 'spiritual', label: isAr ? 'إيماني' : 'Spiritual', icon: 'mosque' },
                { value: 'study', label: isAr ? 'دراسة' : 'Study', icon: 'menu_book' },
              ]}
            />
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'الملاحظات' : 'Notes'}</span>
          <textarea
            value={task.notes ?? ''}
            onChange={(e) => updateTask(task.id, { notes: e.target.value })}
            rows={2}
            placeholder={isAr ? 'أضف ملاحظات أو تفاصيل...' : 'Add notes or context...'}
            className="nz-input-field px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[13px] text-nz-on-surface resize-none"
          />
        </label>

        {/* Subtasks checklist */}
        <div className="flex flex-col gap-2 pt-2 border-t border-nz-outline-variant/65">
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-nz-on-surface">
              {isAr ? 'الخطوات الفرعية' : 'Checklist Steps'}
            </span>
            <span className="font-mono text-[11px] text-nz-on-surface-variant">
              {(task.subtasks ?? []).filter((s) => s.done).length}/{(task.subtasks ?? []).length}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            {(task.subtasks ?? []).map((st) => (
              <div key={st.id} className="flex items-center justify-between gap-2 py-0.5">
                <button
                  type="button"
                  onClick={() => toggleTaskSubtask(task.id, st.id)}
                  className="nz-row-glow group flex items-center gap-2.5 text-start flex-1 min-w-0 py-1 px-1.5 -mx-1.5 rounded-[var(--nz-radius-sm)] transition-colors"
                >
                  <span
                    className={`nz-dot-glow w-4 h-4 rounded-[var(--nz-radius-sm)] border shrink-0 flex items-center justify-center transition-colors ${
                      st.done ? 'nz-dot-checked-glow bg-nz-primary border-nz-primary text-nz-on-primary' : 'border-nz-outline group-hover:border-nz-primary'
                    }`}
                  >
                    {st.done && <Icon name="check" size={11} strokeWidth={2.8} />}
                  </span>
                  <span className={`font-body text-[13px] truncate transition-colors ${st.done ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface group-hover:text-nz-primary'}`}>
                    {st.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteTaskSubtask(task.id, st.id)}
                  aria-label={isAr ? 'إزالة الخطوة' : 'Remove step'}
                  className="nz-icon-btn-danger nz-icon-spin w-6 h-6 rounded-[var(--nz-radius-sm)] border border-transparent flex items-center justify-center text-nz-on-surface-variant shrink-0"
                >
                  <Icon name="close" size={13} />
                </button>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddStep} className="flex items-center gap-2">
            <input
              type="text"
              value={newStep}
              onChange={(e) => setNewStep(e.target.value)}
              placeholder={isAr ? 'إضافة خطوة...' : 'Add a step...'}
              className="nz-input-field flex-1 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[12.5px] text-nz-on-surface"
            />
            <button
              type="submit"
              className="nz-btn-secondary px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-high border border-nz-outline-variant font-label text-[12px] text-nz-primary"
            >
              {isAr ? 'إضافة' : 'Add'}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-nz-outline-variant/65">
          <button
            type="button"
            onClick={() => deleteTask(task.id)}
            className="nz-btn-danger inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] border border-nz-outline-variant text-nz-secondary font-label text-[12.5px]"
          >
            <Icon name="delete" size={14} />
            <span>{isAr ? 'حذف' : 'Delete'}</span>
          </button>

          <div className="flex items-center gap-2">
            {!task.completed && (
              <button
                type="button"
                onClick={() => snoozeTask(task.id, 1)}
                className="nz-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant font-label text-[12.5px]"
              >
                <Icon name="schedule" size={13} />
                <span>{isAr ? 'تأجيل للغد' : 'Snooze 1 day'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setTimerTaskId(task.id);
                setTaskDetailsId(null);
                setActiveView('pomodoro');
              }}
              className="nz-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface font-label text-[12.5px]"
            >
              <Icon name="play_arrow" size={13} />
              <span>{isAr ? 'تركيز' : 'Focus'}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleTask(task.id)}
              className="nz-btn-glow px-4 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
            >
              {task.completed ? (isAr ? 'إعادة فتح' : 'Mark Open') : (isAr ? 'إكمال' : 'Complete')}
            </button>
          </div>
        </div>
      </div>
    </ModalBackdrop>
  );
}

/* 3. Daily Review Modal (9:00 PM check-in) */
export function DailyReviewModal() {
  const { data, dailyReviewOpen, setDailyReviewOpen, carryOverTasksToTomorrow, setEveningReviewNote } = useNazmli();
  if (!dailyReviewOpen) return null;

  const isAr = data.preferences.language === 'ar';
  const todayISO = getTodayISO();
  const todayTasks = data.tasks.filter((t) => t.dueDate === todayISO);
  const doneTasks = todayTasks.filter((t) => t.completed);
  const openTasks = todayTasks.filter((t) => !t.completed && !t.failed);

  return (
    <ModalBackdrop onClose={() => setDailyReviewOpen(false)} label={isAr ? 'المراجعة اليومية' : 'Daily Review'} maxWidth="max-w-lg">
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-nz-outline-variant/75">
          <div>
            <h2 className="font-display text-[20px] text-nz-on-surface">{isAr ? 'المراجعة اليومية' : 'Daily Review'}</h2>
            <p className="font-body text-[12.5px] text-nz-on-surface-variant">
              {isAr
                ? `مراجعة المساء (${data.preferences.eveningReviewTime}) · ${doneTasks.length} مكتملة، ${openTasks.length} متبقية`
                : `${data.preferences.eveningReviewTime} check-in · ${doneTasks.length} completed, ${openTasks.length} open`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDailyReviewOpen(false)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="nz-icon-btn nz-icon-spin w-8 h-8 rounded-[var(--nz-radius)] border border-transparent flex items-center justify-center text-nz-on-surface-variant shrink-0"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-primary/35">
            <div className="font-label text-[11.5px] font-semibold text-nz-primary mb-2">
              {isAr ? `منجز اليوم (${doneTasks.length})` : `Done Today (${doneTasks.length})`}
            </div>
            {doneTasks.length === 0 ? (
              <p className="font-body text-[12px] text-nz-on-surface-variant">
                {isAr ? 'لا توجد مهام مكتملة بعد.' : 'None completed yet.'}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {doneTasks.map((t) => (
                  <li key={t.id} className="font-body text-[12.5px] text-nz-on-surface flex items-center gap-2">
                    <Icon name="check_circle" size={13} className="text-nz-primary shrink-0" />
                    <span className="truncate">{t.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="p-3 rounded-[var(--nz-radius)] bg-nz-surface border border-gold/35">
            <div className="font-label text-[11.5px] font-semibold text-gold mb-2">
              {isAr ? `المهام المفتوحة (${openTasks.length})` : `Open Tasks (${openTasks.length})`}
            </div>
            {openTasks.length === 0 ? (
              <p className="font-body text-[12px] text-nz-on-surface-variant">
                {isAr ? 'تم إنجاز كل شيء!' : 'Everything finished!'}
              </p>
            ) : (
              <ul className="flex flex-col gap-1.5">
                {openTasks.map((t) => (
                  <li key={t.id} className="font-body text-[12.5px] text-nz-on-surface flex items-center gap-2">
                    <Icon name="clock" size={13} className="text-gold shrink-0" />
                    <span className="truncate">{t.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-[12px] text-nz-on-surface-variant">{isAr ? 'ملاحظات المساء' : 'Reflection note'}</span>
          <textarea
            value={data.eveningReviewNote}
            onChange={(e) => setEveningReviewNote(e.target.value)}
            rows={3}
            placeholder={
              isAr
                ? 'ما الذي سار بشكل جيد اليوم؟ وما الأهم ليوم غد؟'
                : 'What went well today? What matters most tomorrow?'
            }
            className="nz-input-field px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface resize-none"
          />
        </label>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-nz-outline-variant/65">
          {openTasks.length > 0 ? (
            <button
              type="button"
              onClick={() => {
                carryOverTasksToTomorrow(openTasks.map((t) => t.id));
                setDailyReviewOpen(false);
              }}
              className="nz-btn-gold px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-gold/50 text-gold font-label text-[12.5px] font-medium"
            >
              {isAr ? `نقل ${openTasks.length} مهمة للغد` : `Move ${openTasks.length} open to tomorrow`}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => setDailyReviewOpen(false)}
            className="nz-btn-glow px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
          >
            {isAr ? 'تم' : 'Done'}
          </button>
        </div>
      </div>
    </ModalBackdrop>
  );
}

/* 4. Habit Monthly Calendar Modal */
export function HabitCalendarModal() {
  const { data, habitCalendarId, setHabitCalendarId, toggleHabitDate, updateHabitSchedule } = useNazmli();
  const isAr = data.preferences.language === 'ar';
  const [monthOffset, setMonthOffset] = useState(0);
  useEffect(() => {
    setMonthOffset(0);
  }, [habitCalendarId]);
  const habit = useMemo(() => data.habits.find((h) => h.id === habitCalendarId) ?? null, [data.habits, habitCalendarId]);
  const weekdayOrder = useMemo(
    () => getWeekdayOrder(data.preferences.weekStartsOn),
    [data.preferences.weekStartsOn]
  );

  if (!habit) return null;

  const base = new Date();
  const viewDate = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const monthLabel = viewDate.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDay = viewDate.getDay();
  const todayISO = getTodayISO();

  const days = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return {
      day,
      iso,
      done: habit.completedDates.includes(iso),
      isToday: iso === todayISO,
      scheduled: isHabitScheduledOnDate(habit, iso),
    };
  });

  const completedInMonth = days.filter((d) => d.done).length;
  const weekdayLetters = isAr ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const scheduledDays = normalizeScheduledDays(habit.scheduledDays);
  const isSpecificDays = Boolean(scheduledDays);
  const weeklyTarget = getHabitWeeklyTarget(habit);

  const handleToggleDay = (day: number) => {
    const current = scheduledDays ?? [0, 1, 2, 3, 4, 5, 6];
    if (current.includes(day)) {
      if (current.length <= 1) return;
      updateHabitSchedule(habit.id, { scheduledDays: current.filter((d) => d !== day) });
    } else {
      updateHabitSchedule(habit.id, { scheduledDays: [...current, day] });
    }
  };

  return (
    <ModalBackdrop onClose={() => setHabitCalendarId(null)} label={isAr ? 'تقويم العادة' : 'Habit Calendar'} maxWidth="max-w-md">
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between pb-3 border-b border-nz-outline-variant/75">
          <div>
            <h2 className="font-display text-[19px] text-nz-on-surface">{isAr ? habit.nameAr : habit.name}</h2>
            <p className="font-body text-[12.5px] text-nz-on-surface-variant">
              {formatHabitSchedule(habit, isAr, data.preferences.weekStartsOn)} ·{' '}
              {isAr
                ? `${completedInMonth} من ${daysInMonth} يوماً مكتملاً في ${monthLabel}`
                : `${completedInMonth}/${daysInMonth} done in ${monthLabel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHabitCalendarId(null)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="nz-icon-btn nz-icon-spin w-8 h-8 rounded-[var(--nz-radius)] border border-transparent flex items-center justify-center text-nz-on-surface-variant shrink-0"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        {/* Schedule Settings: Flexible days/week OR Specific weekdays */}
        <div className="rounded-[var(--nz-radius)] bg-nz-surface/75 border border-nz-outline-variant/70 p-3 flex flex-col gap-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-[12px] font-semibold text-nz-on-surface-variant">
              {isAr ? 'جدول العادة' : 'Schedule'}
            </span>
            <div className="inline-flex items-center p-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant/80 gap-0.5">
              <button
                type="button"
                aria-pressed={!isSpecificDays}
                onClick={() => updateHabitSchedule(habit.id, { scheduledDays: null, targetPerWeek: weeklyTarget })}
                className={`nz-choice-btn px-2.5 py-1 rounded-[calc(var(--nz-radius-sm)-2px)] font-label text-[11px] ${
                  !isSpecificDays
                    ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                    : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                }`}
              >
                {isAr ? 'عدد/أسبوع' : 'Per week'}
              </button>
              <button
                type="button"
                aria-pressed={isSpecificDays}
                onClick={() => {
                  const defaultDays =
                    scheduledDays ??
                    (weeklyTarget >= 7
                      ? [0, 1, 2, 3, 4, 5, 6]
                      : weekdayOrder.slice(0, Math.max(1, weeklyTarget)));
                  updateHabitSchedule(habit.id, { scheduledDays: defaultDays });
                }}
                className={`nz-choice-btn px-2.5 py-1 rounded-[calc(var(--nz-radius-sm)-2px)] font-label text-[11px] ${
                  isSpecificDays
                    ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                    : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                }`}
              >
                {isAr ? 'أيام محددة' : 'Specific days'}
              </button>
            </div>
          </div>

          {isSpecificDays ? (
            <div className="grid grid-cols-7 gap-1">
              {weekdayOrder.map((day) => {
                const active = Boolean(scheduledDays?.includes(day));
                return (
                  <button
                    key={day}
                    type="button"
                    aria-pressed={active}
                    title={getWeekdayFullLabel(day, isAr)}
                    onClick={() => handleToggleDay(day)}
                    className={`nz-choice-btn py-1.5 rounded-[var(--nz-radius-sm)] border font-label text-[11px] text-center transition-colors ${
                      active
                        ? 'bg-nz-primary border-nz-primary text-nz-on-primary font-semibold'
                        : 'bg-nz-surface-low border-nz-outline-variant/75 text-nz-on-surface-variant hover:border-nz-primary/50 hover:text-nz-on-surface'
                    }`}
                  >
                    {getWeekdayShortLabel(day, isAr)}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex items-center justify-between gap-2">
              <span className="font-body text-[12px] text-nz-on-surface-variant">
                {isAr ? 'الهدف الأسبوعي' : 'Weekly target'}
              </span>
              <div className="inline-flex items-center gap-1">
                {[1, 2, 3, 4, 5, 6, 7].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-pressed={weeklyTarget === n}
                    onClick={() => updateHabitSchedule(habit.id, { targetPerWeek: n, scheduledDays: null })}
                    className={`nz-choice-btn w-7 h-7 rounded-[var(--nz-radius-sm)] border font-mono text-[11.5px] tabular-nums ${
                      weeklyTarget === n
                        ? 'bg-nz-primary border-nz-primary text-nz-on-primary font-semibold'
                        : 'bg-nz-surface-low border-nz-outline-variant/75 text-nz-on-surface-variant hover:border-nz-primary/50 hover:text-nz-on-surface'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m - 1)}
            aria-label={isAr ? 'الشهر السابق' : 'Previous month'}
            className="nz-icon-btn nz-icon-nudge-start w-8 h-8 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant flex items-center justify-center text-nz-on-surface-variant"
          >
            <Icon name="chevron_left" size={15} />
          </button>
          <span className="font-display text-[15px] text-nz-on-surface">{monthLabel}</span>
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m + 1)}
            aria-label={isAr ? 'الشهر التالي' : 'Next month'}
            className="nz-icon-btn nz-icon-nudge-end w-8 h-8 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant flex items-center justify-center text-nz-on-surface-variant"
          >
            <Icon name="chevron_right" size={15} />
          </button>
        </div>

        <div className="grid grid-cols-7 gap-1.5 text-center">
          {weekdayLetters.map((l, i) => (
            <span key={i} className="font-label text-[11px] text-nz-on-surface-variant py-1">{l}</span>
          ))}
          {Array.from({ length: firstDay }).map((_, i) => (
            <span key={`empty-${i}`} />
          ))}
          {days.map((d) => (
            <button
              key={d.iso}
              type="button"
              aria-pressed={d.done}
              title={!d.scheduled ? (isAr ? 'يوم راحة (غير مجدول)' : 'Rest day (not scheduled)') : undefined}
              onClick={() => toggleHabitDate(habit.id, d.iso)}
              className={`nz-choice-btn aspect-square rounded-[var(--nz-radius)] font-mono text-[12px] flex items-center justify-center border ${
                d.done
                  ? 'bg-nz-primary border-nz-primary text-nz-on-primary font-semibold'
                  : !d.scheduled
                    ? 'bg-transparent border-dashed border-nz-outline-variant/45 text-nz-on-surface-variant/55'
                    : d.isToday
                      ? 'bg-nz-surface-high border-nz-primary/60 text-nz-primary'
                      : 'bg-nz-surface border-nz-outline-variant/60 text-nz-on-surface'
              }`}
            >
              {d.day}
            </button>
          ))}
        </div>

        <p className="font-body text-[12px] text-nz-on-surface-variant text-center">
          {isAr ? 'اضغط على أي يوم لتحديده كمكتمل أو التراجع عنه.' : 'Tap any day to mark it done or undo it.'}
        </p>
      </div>
    </ModalBackdrop>
  );
}

/* 5. First-Run Setup Modal (re-exported from dedicated module) */
export { FirstRunSetupModal } from './FirstRunSetupModal';
