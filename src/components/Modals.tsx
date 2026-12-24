import { useEffect, useMemo, useState } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { CITY_COORDS, getTodayISO } from '../data/defaults';
import type { CalculationMethod, CityPreset, Language, RepeatRule, TaskCategory, TaskPriority } from '../types/nazmli';
import { CustomSelect } from './CustomSelect';
import { DatePickerField, TimePickerField } from './DateTimePickers';
import { Icon } from './Icon';

function ModalBackdrop({ onClose, children, label, maxWidth = 'max-w-lg' }: { onClose: () => void; children: React.ReactNode; label: string; maxWidth?: string }) {
  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={label}
        onClick={(e) => e.stopPropagation()}
        className={`w-full ${maxWidth} max-h-[90vh] overflow-y-auto rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant shadow-2xl`}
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
            className="text-nz-on-surface-variant hover:text-nz-on-surface"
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
            className="px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[14px] text-nz-on-surface focus:outline-none focus:border-nz-primary"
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
          <label className="flex flex-col gap-1 col-span-2 sm:col-span-1">
            <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'المدة (د)' : 'Duration (min)'}</span>
            <input
              type="number"
              min={5}
              max={240}
              step={5}
              value={durationMin}
              onChange={(e) => {
                const raw = Number(e.target.value);
                setDurationMin(Number.isFinite(raw) ? Math.max(5, Math.min(240, raw)) : 25);
              }}
              className="px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
            />
          </label>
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
                { value: 'medium', label: isAr ? 'متوسطة' : 'Medium', dotColor: '#e5b85c' },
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
          <label className="flex flex-col gap-1">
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
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'ملاحظات (اختياري)' : 'Notes (optional)'}</span>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={2}
            placeholder={isAr ? 'تفاصيل أو روابط إضافية...' : 'Extra context or links...'}
            className="px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface focus:outline-none focus:border-nz-primary resize-none"
          />
        </label>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-nz-outline-variant/65">
          <button
            type="button"
            onClick={() => setAddTaskModalOpen(false)}
            className="px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-label text-[12.5px] text-nz-on-surface-variant hover:text-nz-on-surface"
          >
            {isAr ? 'إلغاء' : 'Cancel'}
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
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
              className="w-full bg-transparent font-display text-[20px] text-nz-on-surface focus:outline-none focus:border-b focus:border-nz-primary"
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
            className="text-nz-on-surface-variant hover:text-nz-on-surface shrink-0"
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
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'المدة (د)' : 'Duration'}</span>
            <input
              type="number"
              min={5}
              max={240}
              step={5}
              value={task.durationMin}
              onChange={(e) => {
                const raw = Number(e.target.value);
                updateTask(task.id, {
                  durationMin: Number.isFinite(raw) ? Math.max(5, Math.min(240, raw)) : 25,
                });
              }}
              className="px-2 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
            />
          </label>
          <label className="flex flex-col gap-1">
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
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <label className="flex flex-col gap-1">
            <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'الأولوية' : 'Priority'}</span>
            <CustomSelect<TaskPriority>
              value={task.priority}
              onChange={(val) => updateTask(task.id, { priority: val })}
              ariaLabel={isAr ? 'الأولوية' : 'Priority'}
              size="sm"
              className="w-full"
              options={[
                { value: 'high', label: isAr ? 'عالية' : 'High', dotColor: 'var(--nz-secondary)' },
                { value: 'medium', label: isAr ? 'متوسطة' : 'Medium', dotColor: '#e5b85c' },
                { value: 'low', label: isAr ? 'منخفضة' : 'Low', dotColor: 'var(--nz-outline)' },
              ]}
            />
          </label>
          <label className="flex flex-col gap-1">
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
          </label>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'الملاحظات' : 'Notes'}</span>
          <textarea
            value={task.notes ?? ''}
            onChange={(e) => updateTask(task.id, { notes: e.target.value })}
            rows={2}
            placeholder={isAr ? 'أضف ملاحظات أو تفاصيل...' : 'Add notes or context...'}
            className="px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[13px] text-nz-on-surface focus:outline-none focus:border-nz-primary resize-none"
          />
        </label>

        {/* Subtasks checklist */}
        <div className="flex flex-col gap-2 pt-2 border-t border-nz-outline-variant/65">
          <div className="flex items-center justify-between">
            <span className="font-label text-[12px] font-semibold text-nz-on-surface">
              {isAr ? 'خطوات القائمة الفرعية' : 'Checklist Steps'}
            </span>
            <span className="font-mono text-[11px] text-nz-on-surface-variant">
              {(task.subtasks ?? []).filter((s) => s.done).length}/{(task.subtasks ?? []).length}
            </span>
          </div>

          <div className="flex flex-col gap-1">
            {(task.subtasks ?? []).map((st) => (
              <div key={st.id} className="flex items-center justify-between gap-2 py-1">
                <button
                  type="button"
                  onClick={() => toggleTaskSubtask(task.id, st.id)}
                  className="flex items-center gap-2.5 text-start flex-1 min-w-0"
                >
                  <span
                    className={`w-4 h-4 rounded-[4px] border shrink-0 flex items-center justify-center ${
                      st.done ? 'bg-nz-primary border-nz-primary text-nz-on-primary' : 'border-nz-outline'
                    }`}
                  >
                    {st.done && <Icon name="check" size={11} strokeWidth={2.8} />}
                  </span>
                  <span className={`font-body text-[13px] truncate ${st.done ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'}`}>
                    {st.title}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => deleteTaskSubtask(task.id, st.id)}
                  aria-label={isAr ? 'إزالة الخطوة' : 'Remove step'}
                  className="text-nz-on-surface-variant hover:text-nz-secondary"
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
              className="flex-1 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[12.5px] text-nz-on-surface focus:outline-none focus:border-nz-primary"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-high border border-nz-outline-variant font-label text-[12px] text-nz-primary hover:border-nz-primary"
            >
              {isAr ? 'إضافة' : 'Add'}
            </button>
          </form>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-nz-outline-variant/65">
          <button
            type="button"
            onClick={() => deleteTask(task.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] border border-nz-outline-variant text-nz-secondary hover:bg-nz-secondary-container/30 font-label text-[12.5px]"
          >
            <Icon name="delete" size={14} />
            <span>{isAr ? 'حذف' : 'Delete'}</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setTimerTaskId(task.id);
                setTaskDetailsId(null);
                setActiveView('pomodoro');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface font-label text-[12.5px] hover:border-nz-primary"
            >
              <Icon name="play_arrow" size={13} />
              <span>{isAr ? 'تركيز' : 'Focus'}</span>
            </button>
            <button
              type="button"
              onClick={() => toggleTask(task.id)}
              className="px-4 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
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
  const openTasks = todayTasks.filter((t) => !t.completed);

  return (
    <ModalBackdrop onClose={() => setDailyReviewOpen(false)} label={isAr ? 'المراجعة اليومية' : 'Daily Review'} maxWidth="max-w-lg">
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-center justify-between pb-3 border-b border-nz-outline-variant/75">
          <div>
            <h2 className="font-display text-[20px] text-nz-on-surface">{isAr ? 'المراجعة اليومية' : 'Daily Review'}</h2>
            <p className="font-body text-[12.5px] text-nz-on-surface-variant">
              {isAr
                ? `مراجعة المساء · ${doneTasks.length} مكتملة، ${openTasks.length} متبقية`
                : `9:00 PM check-in · ${doneTasks.length} completed, ${openTasks.length} still open`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDailyReviewOpen(false)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="text-nz-on-surface-variant hover:text-nz-on-surface"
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
          <span className="font-label text-[12px] text-nz-on-surface-variant">{isAr ? 'ملاحظة التأمل' : 'Reflection note'}</span>
          <textarea
            value={data.eveningReviewNote}
            onChange={(e) => setEveningReviewNote(e.target.value)}
            rows={3}
            placeholder={
              isAr
                ? 'ما الذي سار بشكل جيد اليوم؟ وما الأهم ليوم غد؟'
                : 'What went well today? What matters most tomorrow?'
            }
            className="px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface focus:outline-none focus:border-nz-primary resize-none"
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
              className="px-3.5 py-2 rounded-[var(--nz-radius)] bg-nz-surface border border-gold/50 text-gold font-label text-[12.5px] font-medium hover:bg-gold/10"
            >
              {isAr ? `نقل ${openTasks.length} مهمة للغد` : `Move ${openTasks.length} open to tomorrow`}
            </button>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={() => setDailyReviewOpen(false)}
            className="px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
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
  const { data, habitCalendarId, setHabitCalendarId, toggleHabitDate } = useNazmli();
  const isAr = data.preferences.language === 'ar';
  const [monthOffset, setMonthOffset] = useState(0);
  const habit = useMemo(() => data.habits.find((h) => h.id === habitCalendarId) ?? null, [data.habits, habitCalendarId]);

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
    return { day, iso, done: habit.completedDates.includes(iso), isToday: iso === todayISO };
  });

  const completedInMonth = days.filter((d) => d.done).length;
  const weekdayLetters = isAr ? ['ح', 'ن', 'ث', 'ر', 'خ', 'ج', 'س'] : ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

  return (
    <ModalBackdrop onClose={() => setHabitCalendarId(null)} label={isAr ? 'تقويم العادة' : 'Habit Calendar'} maxWidth="max-w-md">
      <div className="p-5 flex flex-col gap-4">
        <div className="flex items-start justify-between pb-3 border-b border-nz-outline-variant/75">
          <div>
            <h2 className="font-display text-[19px] text-nz-on-surface">{isAr ? habit.nameAr : habit.name}</h2>
            <p className="font-body text-[12.5px] text-nz-on-surface-variant">
              {isAr
                ? `${completedInMonth} من ${daysInMonth} يوماً مكتملاً في ${monthLabel}`
                : `${completedInMonth} of ${daysInMonth} days completed in ${monthLabel}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setHabitCalendarId(null)}
            aria-label={isAr ? 'إغلاق' : 'Close'}
            className="text-nz-on-surface-variant hover:text-nz-on-surface"
          >
            <Icon name="close" size={18} />
          </button>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m - 1)}
            aria-label={isAr ? 'الشهر السابق' : 'Previous month'}
            className="w-8 h-8 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant flex items-center justify-center text-nz-on-surface-variant hover:text-nz-on-surface"
          >
            <Icon name="chevron_left" size={15} />
          </button>
          <span className="font-display text-[15px] text-nz-on-surface">{monthLabel}</span>
          <button
            type="button"
            onClick={() => setMonthOffset((m) => m + 1)}
            aria-label={isAr ? 'الشهر التالي' : 'Next month'}
            className="w-8 h-8 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant flex items-center justify-center text-nz-on-surface-variant hover:text-nz-on-surface"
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
              onClick={() => toggleHabitDate(habit.id, d.iso)}
              className={`aspect-square rounded-[var(--nz-radius)] font-mono text-[12px] flex items-center justify-center border transition-colors ${
                d.done
                  ? 'bg-nz-primary border-nz-primary text-nz-on-primary font-semibold'
                  : d.isToday
                    ? 'bg-nz-surface-high border-nz-primary/60 text-nz-primary'
                    : 'bg-nz-surface border-nz-outline-variant/60 text-nz-on-surface hover:border-nz-outline'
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

/* 5. First-Run Setup Modal (3 steps + Skip setup) */
export function FirstRunSetupModal() {
  const { data, setupModalOpen, setSetupModalOpen, completeOnboarding } = useNazmli();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [lang, setLang] = useState<Language>(data.preferences.language);
  const [islamic, setIslamic] = useState(data.preferences.islamicMode);
  const [city, setCity] = useState<CityPreset>(data.preferences.city);
  const [method, setMethod] = useState<CalculationMethod>(data.preferences.calculationMethod);
  const [name, setName] = useState(data.preferences.userName);

  useEffect(() => {
    if (setupModalOpen) {
      setStep(1);
      setLang(data.preferences.language);
      setIslamic(data.preferences.islamicMode);
      setCity(data.preferences.city);
      setMethod(data.preferences.calculationMethod);
      setName(data.preferences.userName);
    }
  }, [setupModalOpen, data.preferences]);

  if (!setupModalOpen) return null;

  const isAr = lang === 'ar';

  return (
    <ModalBackdrop onClose={() => setSetupModalOpen(false)} label={isAr ? 'الإعداد الأولي' : 'First-Run Setup'} maxWidth="max-w-md">
      <div className="p-6 flex flex-col gap-5" dir={isAr ? 'rtl' : 'ltr'}>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11.5px] text-nz-primary">
            {isAr ? `الخطوة ${step} من ٣` : `Step ${step} of 3`}
          </span>
          <button
            type="button"
            onClick={() => setSetupModalOpen(false)}
            className="font-label text-[12px] text-nz-on-surface-variant hover:text-nz-on-surface"
          >
            {isAr ? 'تخطي الإعداد' : 'Skip setup'}
          </button>
        </div>

        {step === 1 && (
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-[22px] text-nz-on-surface">
                {isAr ? 'مرحباً بك في نظملي' : 'Welcome to Nazmli'}
              </h2>
              <p className="font-body text-[13px] text-nz-on-surface-variant mt-1">
                {isAr ? 'اختر لغتك واسمك لتخصيص التحية اليومية.' : 'Pick your language and name to personalize greetings.'}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`p-3 rounded-[var(--nz-radius)] border text-center font-label text-[13.5px] font-semibold ${
                  lang === 'en' ? 'bg-nz-primary/15 border-nz-primary text-nz-primary' : 'bg-nz-surface border-nz-outline-variant text-nz-on-surface'
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLang('ar')}
                className={`p-3 rounded-[var(--nz-radius)] border text-center font-arabic text-[18px] font-bold ${
                  lang === 'ar' ? 'bg-nz-primary/15 border-nz-primary text-nz-primary' : 'bg-nz-surface border-nz-outline-variant text-nz-on-surface'
                }`}
              >
                العربية
              </button>
            </div>
            <label className="flex flex-col gap-1">
              <span className="font-label text-[12px] text-nz-on-surface-variant">{isAr ? 'اسمك' : 'Your name'}</span>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[14px] text-nz-on-surface"
              />
            </label>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="font-display text-[22px] text-nz-on-surface">
                {isAr ? 'إظهار مواقيت الصلاة؟' : 'Show prayer times?'}
              </h2>
              <p className="font-body text-[13px] text-nz-on-surface-variant mt-1">
                {isAr
                  ? 'فعّل الوضع الإسلامي واختر مدينتك لحساب دقيق للمواقيت.'
                  : 'Toggle Islamic Mode and choose your city for accurate schedules.'}
              </p>
            </div>

            <button
              type="button"
              role="switch"
              aria-checked={islamic}
              onClick={() => setIslamic((v) => !v)}
              className="flex items-center justify-between p-3 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant"
            >
              <span className="font-label text-[13px] text-nz-on-surface">
                {isAr ? 'تفعيل الوضع الإسلامي' : 'Enable Islamic Mode'}
              </span>
              <span
                className={`w-9 h-5 rounded-full p-0.5 flex items-center transition-colors ${
                  islamic ? 'bg-nz-primary justify-end' : 'bg-nz-surface-highest border border-nz-outline-variant justify-start'
                }`}
              >
                <span className={`w-4 h-4 rounded-full ${islamic ? 'bg-nz-on-primary' : 'bg-nz-on-surface-variant'}`} />
              </span>
            </button>

            {islamic && (
              <div className="grid grid-cols-1 gap-2.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'المدينة' : 'City'}</span>
                  <CustomSelect<CityPreset>
                    value={city}
                    onChange={setCity}
                    ariaLabel={isAr ? 'المدينة' : 'City'}
                    searchable
                    searchPlaceholder={isAr ? 'ابحث عن مدينة…' : 'Search city…'}
                    className="w-full bg-nz-surface-lowest"
                    options={Object.entries(CITY_COORDS).map(([k, v]) => ({
                      value: k as CityPreset,
                      label: isAr ? v.labelAr : v.label,
                      icon: 'location',
                    }))}
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="font-label text-[11.5px] text-nz-on-surface-variant">{isAr ? 'طريقة الحساب' : 'Calculation method'}</span>
                  <CustomSelect<CalculationMethod>
                    value={method}
                    onChange={setMethod}
                    ariaLabel={isAr ? 'طريقة الحساب' : 'Calculation method'}
                    className="w-full bg-nz-surface-lowest"
                    options={[
                      { value: 'egypt', label: isAr ? 'الهيئة المصرية العامة للمساحة' : 'Egyptian General Authority' },
                      { value: 'umm-al-qura', label: isAr ? 'أم القرى' : 'Umm al-Qura' },
                      { value: 'mwl', label: isAr ? 'رابطة العالم الإسلامي' : 'Muslim World League' },
                      { value: 'isna', label: isAr ? 'ISNA (أمريكا الشمالية)' : 'ISNA' },
                    ]}
                  />
                </label>
              </div>
            )}
          </div>
        )}

        {step === 3 && (
          <div className="flex flex-col items-center text-center gap-3 py-3">
            <span className="w-12 h-12 rounded-full bg-nz-primary/15 border border-nz-primary/50 flex items-center justify-center">
              <Icon name="check_circle" size={24} className="text-nz-primary" />
            </span>
            <h2 className="font-display text-[22px] text-nz-on-surface">
              {isAr ? 'كل شيء جاهز' : "You're all set"}
            </h2>
            <p className="font-body text-[13px] text-nz-on-surface-variant max-w-xs">
              {isAr
                ? 'تُحفظ بياناتك محلياً على جهازك ويمكنك تعديل أي إعداد في أي وقت.'
                : 'Everything is saved locally on your device and you can change any preference at any time.'}
            </p>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-nz-outline-variant/65">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
              className="font-label text-[12.5px] text-nz-on-surface-variant hover:text-nz-on-surface"
            >
              {isAr ? 'رجوع' : 'Back'}
            </button>
          ) : (
            <span />
          )}
          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
              className="px-4 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
            >
              {isAr ? 'متابعة' : 'Continue'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                completeOnboarding({
                  language: lang,
                  userName: name.trim() || (isAr ? 'زياد' : 'Ziad'),
                  islamicMode: islamic,
                  city,
                  calculationMethod: method,
                })
              }
              className="px-5 py-2 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[13px] font-semibold"
            >
              {isAr ? 'ابدأ استخدام نظملي' : 'Start using Nazmli'}
            </button>
          )}
        </div>
      </div>
    </ModalBackdrop>
  );
}
