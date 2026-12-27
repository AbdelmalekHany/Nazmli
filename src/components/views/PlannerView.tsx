import { useEffect, useMemo, useRef, useState } from 'react';
import { useNazmli } from '../../context/NazmliContext';
import { getTodayISO } from '../../data/defaults';
import type { TaskCategory, TaskPriority } from '../../types/nazmli';
import {
  type AssistantChatMessage,
  NazmliAssistantEngine,
  loadAssistantTranscript,
} from '../../utils/assistantEngine';
import {
  interpretAssistantRequest,
  isAssistantAIConfigured,
} from '../../utils/assistantInterpreter';
import { CustomSelect } from '../CustomSelect';
import { DatePickerField, TimePickerField } from '../DateTimePickers';
import { EmptyState } from '../EmptyState';
import { Icon } from '../Icon';
import { NumberStepper } from '../NumberStepper';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_SHORT_AR = ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
const DAY_TOGGLE_LABELS = [
  { idx: 6, label: 'Sa', labelAr: 'س' },
  { idx: 0, label: 'Su', labelAr: 'ح' },
  { idx: 1, label: 'Mo', labelAr: 'ن' },
  { idx: 2, label: 'Tu', labelAr: 'ث' },
  { idx: 3, label: 'We', labelAr: 'ر' },
  { idx: 4, label: 'Th', labelAr: 'خ' },
  { idx: 5, label: 'Fr', labelAr: 'ج' },
];

function toISODate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function PlannerView() {
  const {
    data,
    prayers,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    replaceTasks,
    restoreDataSnapshot,
    addHabit,
    startFocusSession,
    pauseFocusSession,
    setActiveView,
    setTaskDetailsId,
    openAddTaskModal,
    updateWorkingHours,
    plannerAssistantFocusTick,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const todayISO = getTodayISO();
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [monthOffset, setMonthOffset] = useState(0);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dropDateIso, setDropDateIso] = useState<string | null>(null);

  // Gemini translates English requests into commands; the local engine validates and executes them.
  const assistantInputRef = useRef<HTMLInputElement>(null);
  const chatEndRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef(data);
  const prayersRef = useRef(prayers);
  const selectedDateRef = useRef(selectedDate);
  dataRef.current = data;
  prayersRef.current = prayers;
  selectedDateRef.current = selectedDate;

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantLog, setAssistantLog] = useState<AssistantChatMessage[]>(() => {
    const saved = loadAssistantTranscript();
    if (saved.length) return saved;
    return [
      {
        who: 'bot',
        message: isAr
          ? 'مرحباً — أنا مساعد نظملي. أستطيع تنظيم مهامك، ومراجعة مواقيت الصلاة وضغط العمل، ومساعدتك في تخطيط يومك. اكتب «مساعدة» لعرض الأوامر.'
          : "Hi — I'm Nazmli Assistant. Ask in everyday English to add, finish, move, rename, or prioritize tasks, plan your day, or check prayer times. Type “help” for examples.",
        at: Date.now(),
      },
    ];
  });
  const [assistantCanUndo, setAssistantCanUndo] = useState(false);
  const [assistantThinking, setAssistantThinking] = useState(false);

  const engineRef = useRef<NazmliAssistantEngine | null>(null);
  const makeDeps = () => ({
    getData: () => dataRef.current,
    getPrayers: () => prayersRef.current,
    getSelectedDate: () => selectedDateRef.current,
    onSelectDate: (iso: string) => setSelectedDate(iso),
    restoreDataSnapshot: (snap: typeof data) => {
      dataRef.current = snap;
      restoreDataSnapshot(snap);
    },
    replaceTasks: (tasks: typeof data.tasks) => {
      dataRef.current = { ...dataRef.current, tasks };
      replaceTasks(tasks);
    },
    addTask: (task: Parameters<typeof addTask>[0]) => {
      const created = addTask(task);
      dataRef.current = { ...dataRef.current, tasks: [created, ...dataRef.current.tasks] };
      return created;
    },
    updateTask: (id: string, patch: Parameters<typeof updateTask>[1]) => {
      dataRef.current = {
        ...dataRef.current,
        tasks: dataRef.current.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      };
      updateTask(id, patch);
    },
    toggleTask: (id: string) => {
      dataRef.current = {
        ...dataRef.current,
        tasks: dataRef.current.tasks.map((t) =>
          t.id === id ? { ...t, completed: !t.completed, failed: false } : t
        ),
      };
      toggleTask(id);
    },
    deleteTask: (id: string) => {
      dataRef.current = {
        ...dataRef.current,
        tasks: dataRef.current.tasks.filter((t) => t.id !== id),
      };
      deleteTask(id);
    },
    addHabit,
    startFocusSession,
    pauseFocusSession,
    goToFocusView: () => setActiveView('pomodoro'),
    emitMessages: (messages: AssistantChatMessage[]) => {
      setAssistantLog((prev) => [...prev, ...messages].slice(-60));
    },
  });

  if (!engineRef.current) {
    engineRef.current = new NazmliAssistantEngine(makeDeps());
  } else {
    engineRef.current.updateDeps(makeDeps());
  }

  useEffect(() => {
    if (plannerAssistantFocusTick > 0) {
      setAssistantOpen(true);
      window.setTimeout(() => assistantInputRef.current?.focus(), 60);
    }
  }, [plannerAssistantFocusTick]);

  useEffect(() => {
    if (assistantOpen) {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [assistantLog.length, assistantOpen]);

  // 3-step Add a Task form (starts clean on Step 1: Task name, Priority, Next)
  const [formStep, setFormStep] = useState<1 | 2 | 3>(1);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftPriority, setDraftPriority] = useState<TaskPriority>('medium');
  const [draftDate, setDraftDate] = useState(todayISO);
  const [draftTime, setDraftTime] = useState('15:00');
  const [draftDuration, setDraftDuration] = useState(30);
  const [draftCategory, setDraftCategory] = useState<TaskCategory>('work');

  // Available time inline editor
  const [editingHours, setEditingHours] = useState(false);

  const runAssistantPrompt = async (prompt: string) => {
    const raw = prompt.trim();
    if (!raw || !engineRef.current || assistantThinking) return;
    setAssistantInput('');
    setAssistantThinking(true);
    try {
      let interpretedInput: string | undefined;
      if (isAssistantAIConfigured()) {
        try {
          interpretedInput = await interpretAssistantRequest(raw);
        } catch {
          showToast('AI understanding is unavailable. Used local command matching instead.', 'warning');
        }
      }
      engineRef.current.submit(raw, interpretedInput);
    } finally {
      setAssistantCanUndo(engineRef.current.canUndo());
      setAssistantThinking(false);
    }
  };

  const handleAssistantSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runAssistantPrompt(assistantInput);
  };

  const handleAssistantUndo = () => {
    if (!engineRef.current) return;
    engineRef.current.triggerUndo();
    setAssistantCanUndo(engineRef.current.canUndo());
  };

  const handleAssistantReset = () => {
    if (!engineRef.current) return;
    const welcome = engineRef.current.resetChat();
    setAssistantLog([welcome]);
    setAssistantCanUndo(engineRef.current.canUndo());
  };

  const handleSaveTask = () => {
    const clean = draftTitle.trim();
    if (!clean) return;
    addTask({
      title: clean,
      dueDate: draftDate,
      startTime: draftTime || undefined,
      durationMin: draftDuration,
      priority: draftPriority,
      category: draftCategory,
    });
    setSelectedDate(draftDate);
    setDraftTitle('');
    setFormStep(1);
  };

  // Monthly Calendar computation (compact square cells, light hairline grid, subtle dot indicators)
  const calendarData = useMemo(() => {
    const base = new Date();
    const viewDate = new Date(base.getFullYear(), base.getMonth() + monthOffset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const monthLabel = viewDate.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', { month: 'long', year: 'numeric' });
    const firstDayIdx = new Date(year, month, 1).getDay();
    const startOffset = data.preferences.weekStartsOn === 'saturday' ? (firstDayIdx + 1) % 7 : data.preferences.weekStartsOn === 'monday' ? (firstDayIdx + 6) % 7 : firstDayIdx;
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const dayNames = isAr ? WEEKDAY_SHORT_AR : WEEKDAY_SHORT;
    const orderedHeaders =
      data.preferences.weekStartsOn === 'saturday'
        ? [6, 0, 1, 2, 3, 4, 5].map((i) => dayNames[i])
        : data.preferences.weekStartsOn === 'monday'
          ? [1, 2, 3, 4, 5, 6, 0].map((i) => dayNames[i])
          : dayNames;

    const cells: Array<{ iso: string; day: number; inMonth: boolean; isFriday: boolean }> = [];
    for (let i = startOffset - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      cells.push({ iso: toISODate(d), day: d.getDate(), inMonth: false, isFriday: d.getDay() === 5 });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const d = new Date(year, month, day);
      cells.push({ iso: toISODate(d), day, inMonth: true, isFriday: d.getDay() === 5 });
    }
    while (cells.length % 7 !== 0) {
      const nextDay = cells.length - (startOffset + daysInMonth) + 1;
      const d = new Date(year, month + 1, nextDay);
      cells.push({ iso: toISODate(d), day: d.getDate(), inMonth: false, isFriday: d.getDay() === 5 });
    }

    return { monthLabel, orderedHeaders, cells };
  }, [monthOffset, data.preferences.weekStartsOn, isAr]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, { openCount: number; doneCount: number; hasHigh: boolean }>();
    for (const task of data.tasks) {
      const current = map.get(task.dueDate) ?? { openCount: 0, doneCount: 0, hasHigh: false };
      if (task.completed) {
        current.doneCount += 1;
      } else {
        current.openCount += 1;
        if (task.priority === 'high') current.hasHigh = true;
      }
      map.set(task.dueDate, current);
    }
    return map;
  }, [data.tasks]);

  const selectedAgenda = useMemo(
    () =>
      data.tasks
        .filter((t) => t.dueDate === selectedDate)
        .sort((a, b) => (a.startTime ?? '23:59').localeCompare(b.startTime ?? '23:59')),
    [data.tasks, selectedDate]
  );

  const unscheduledTasks = useMemo(() => {
    const openUnscheduled = data.tasks.filter((t) => !t.completed && !t.startTime);
    const onSelected = openUnscheduled.filter((t) => t.dueDate === selectedDate);
    const others = openUnscheduled
      .filter((t) => t.dueDate !== selectedDate)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
    return {
      onSelectedCount: onSelected.length,
      totalCount: openUnscheduled.length,
      items: [...onSelected, ...others].slice(0, 4),
    };
  }, [data.tasks, selectedDate]);

  const selectedDateLabel = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y, (m || 1) - 1, d || 1).toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }, [selectedDate, isAr]);

  const openMinutes = useMemo(() => {
    const [sh, sm] = data.workingHours.start.split(':').map(Number);
    const [eh, em] = data.workingHours.end.split(':').map(Number);
    const total = Math.max(0, eh * 60 + em - (sh * 60 + sm));
    const used = selectedAgenda.filter((t) => !t.completed).reduce((acc, t) => acc + t.durationMin, 0);
    return Math.max(0, total - used);
  }, [data.workingHours, selectedAgenda]);

  const toggleWorkDay = (dayIdx: number) => {
    const exists = data.workingHours.days.includes(dayIdx);
    const nextDays = exists
      ? data.workingHours.days.filter((d) => d !== dayIdx)
      : [...data.workingHours.days, dayIdx];
    updateWorkingHours({ days: nextDays });
  };

  return (
    <div className="w-full min-h-full flex flex-col">
      {/* Header */}
      <header className="pb-3 border-b border-nz-outline-variant/75 flex items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-[26px] leading-tight text-nz-on-surface">
            {isAr ? 'المخطط' : 'Planner'}
          </h1>
          <p className="font-body text-[13px] text-nz-on-surface-variant mt-0.5">
            {isAr
              ? 'جدوِل المهام، راجع ساعاتك المتاحة، واسحب المهام لأي يوم لإعادة جدولتها.'
              : 'Schedule tasks, check open hours, and drag any task onto a calendar day to reschedule.'}
          </p>
        </div>
      </header>

      {/* Split Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT COLUMN: Add a Task (primary), Available Time (hairline), Assistant (collapsible), Unscheduled Tasks (calm anchor) */}
        <div className="lg:col-span-5 lg:pe-6 py-3.5 flex flex-col gap-4 lg:border-e border-nz-outline-variant/75 min-w-0">
          {/* 1. Add a Task (primary action panel) */}
          <section className="p-4 rounded-[var(--nz-radius-md)] bg-nz-surface-low/95 border border-nz-outline-variant/85 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Icon name="add_task" size={15} className="text-nz-primary shrink-0" />
                <h2 className="font-display text-[16px] text-nz-on-surface truncate">
                  {isAr ? 'إضافة مهمة' : 'Add a Task'}
                </h2>
              </div>
              <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums shrink-0">
                {isAr ? `${formStep} / ٣` : `Step ${formStep} of 3`}
              </span>
            </div>

            {formStep === 1 && (
              <div className="flex flex-col gap-2.5">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      if (!draftTitle.trim()) {
                        showToast(isAr ? 'اكتب اسم المهمة أولاً' : 'Enter a task name first', 'warning');
                        return;
                      }
                      setFormStep(2);
                    }
                  }}
                  placeholder={isAr ? 'اسم المهمة...' : 'Task name...'}
                  className="w-full px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/80 focus:outline-none focus:border-nz-primary"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant">
                    {(['low', 'medium', 'high'] as TaskPriority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setDraftPriority(p)}
                        className={`px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] capitalize transition-colors ${
                          draftPriority === p
                            ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                            : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                        }`}
                      >
                        {isAr ? (p === 'low' ? 'منخفضة' : p === 'medium' ? 'متوسطة' : 'عالية') : p}
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      if (!draftTitle.trim()) {
                        showToast(isAr ? 'اكتب اسم المهمة أولاً' : 'Enter a task name first', 'warning');
                        return;
                      }
                      setFormStep(2);
                    }}
                    className="px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold shrink-0"
                  >
                    {isAr ? 'التالي' : 'Next'}
                  </button>
                </div>
              </div>
            )}

            {formStep === 2 && (
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'التاريخ' : 'Date'}</span>
                    <DatePickerField
                      value={draftDate}
                      onChange={setDraftDate}
                      isAr={isAr}
                      className="px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
                    />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'وقت البدء' : 'Start time'}</span>
                    <TimePickerField
                      value={draftTime}
                      onChange={setDraftTime}
                      isAr={isAr}
                      allowClear
                      className="px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setFormStep(1)}
                    className="font-label text-[12px] text-nz-on-surface-variant hover:text-nz-on-surface"
                  >
                    {isAr ? 'رجوع' : 'Back'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormStep(3)}
                    className="px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
                  >
                    {isAr ? 'التالي' : 'Next'}
                  </button>
                </div>
              </div>
            )}

            {formStep === 3 && (
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'المدة (د)' : 'Duration (min)'}</span>
                    <NumberStepper
                      min={5}
                      max={240}
                      step={5}
                      size="sm"
                      ariaLabel={isAr ? 'المدة (د)' : 'Duration (min)'}
                      value={draftDuration}
                      onChange={setDraftDuration}
                      className="w-full"
                    />
                  </div>
                  <div className="flex flex-col gap-1 min-w-0">
                    <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'الفئة' : 'Category'}</span>
                    <CustomSelect<TaskCategory>
                      value={draftCategory}
                      onChange={setDraftCategory}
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
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setFormStep(2)}
                    className="font-label text-[12px] text-nz-on-surface-variant hover:text-nz-on-surface"
                  >
                    {isAr ? 'رجوع' : 'Back'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveTask}
                    className="px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
                  >
                    {isAr ? 'حفظ المهمة' : 'Save Task'}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* 2. My Available Time (unboxed hairline section for visual calm) */}
          <section className="pt-4 border-t border-nz-outline-variant/65 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
                <h2 className="font-display text-[15px] text-nz-on-surface">
                  {isAr ? 'أوقاتي المتاحة' : 'Available Time'}
                </h2>
                <span className="font-mono text-[12px] text-nz-primary tabular-nums">
                  {data.workingHours.start}–{data.workingHours.end}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingHours((prev) => !prev)}
                className="font-label text-[11.5px] font-medium text-nz-primary hover:underline shrink-0"
              >
                {editingHours ? (isAr ? 'تم' : 'Done') : (isAr ? 'تعديل' : 'Edit hours')}
              </button>
            </div>

            {editingHours && (
              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'البداية' : 'Start'}</span>
                  <TimePickerField
                    value={data.workingHours.start}
                    onChange={(value) => updateWorkingHours({ start: value })}
                    isAr={isAr}
                    className="px-2.5 py-1 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'النهاية' : 'End'}</span>
                  <TimePickerField
                    value={data.workingHours.end}
                    onChange={(value) => updateWorkingHours({ end: value })}
                    isAr={isAr}
                    className="px-2.5 py-1 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-7 gap-1.5">
              {DAY_TOGGLE_LABELS.map((d) => {
                const active = data.workingHours.days.includes(d.idx);
                return (
                  <button
                    key={d.idx}
                    type="button"
                    onClick={() => toggleWorkDay(d.idx)}
                    className={`py-1.5 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] font-medium border transition-colors ${
                      active
                        ? 'bg-nz-primary/14 border-nz-primary/45 text-nz-primary'
                        : 'bg-nz-surface-low/65 border-nz-outline-variant/60 text-nz-on-surface-variant hover:text-nz-on-surface'
                    }`}
                  >
                    {isAr ? d.labelAr : d.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Nazmli Assistant (collapsible secondary utility) */}
          <section className="rounded-[var(--nz-radius-md)] border border-nz-outline-variant/65 bg-nz-surface-low/60 flex flex-col">
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => setAssistantOpen((prev) => !prev)}
                aria-expanded={assistantOpen}
                className="flex-1 min-w-0 flex items-center gap-2 text-start group"
              >
                <Icon name="bolt" size={14} className="text-nz-primary shrink-0" />
                <span className="font-display text-[14.5px] text-nz-on-surface truncate">
                  {isAr ? 'مساعد نظملي' : 'Nazmli Assistant'}
                </span>
                {!assistantOpen && (
                  <span className="font-body text-[11.5px] text-nz-on-surface-variant/80 truncate hidden sm:inline">
                    {isAr ? '· أوامر سريعة' : '· Quick commands'}
                  </span>
                )}
              </button>
              <div className="flex items-center gap-1 shrink-0">
                {assistantOpen && assistantCanUndo && (
                  <button
                    type="button"
                    onClick={handleAssistantUndo}
                    disabled={assistantThinking}
                    title={isAr ? 'تراجع عن آخر إجراء' : 'Undo last assistant action'}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-outline-variant/75 font-label text-[11px] text-nz-primary hover:bg-nz-primary/10 transition-colors"
                  >
                    <Icon name="undo" size={11} />
                    <span>{isAr ? 'تراجع' : 'Undo'}</span>
                  </button>
                )}
                {assistantOpen && (
                  <button
                    type="button"
                    onClick={handleAssistantReset}
                    disabled={assistantThinking}
                    title={isAr ? 'مسح المحادثة' : 'Clear chat history'}
                    aria-label={isAr ? 'مسح المحادثة' : 'Clear chat history'}
                    className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--nz-radius-sm)] text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface-high transition-colors"
                  >
                    <Icon name="delete" size={12} />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAssistantOpen((prev) => !prev)}
                  aria-label={
                    assistantOpen
                      ? (isAr ? 'طي المساعد' : 'Collapse assistant')
                      : (isAr ? 'فتح المساعد' : 'Expand assistant')
                  }
                  className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--nz-radius-sm)] text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface-high transition-colors"
                >
                  <Icon name={assistantOpen ? 'chevron_up' : 'chevron_down'} size={14} />
                </button>
              </div>
            </div>

            {assistantOpen && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-nz-outline-variant/50 flex flex-col gap-2.5">
                {/* Scrollable local chat transcript */}
                <div className="max-h-[180px] min-h-[72px] overflow-y-auto flex flex-col gap-2 pe-1">
                  {assistantLog.map((entry, idx) => (
                    <div
                      key={`${entry.at}-${idx}`}
                      className={`flex ${entry.who === 'me' ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[92%] px-3 py-2 rounded-[var(--nz-radius)] font-body text-[12px] leading-relaxed whitespace-pre-line ${
                          entry.who === 'me'
                            ? 'bg-nz-primary/16 border border-nz-primary/25 text-nz-on-surface'
                            : 'bg-nz-surface-lowest/90 border border-nz-outline-variant/60 text-nz-on-surface-variant'
                        }`}
                      >
                        {entry.message}
                      </div>
                    </div>
                  ))}
                  <div ref={chatEndRef} />
                </div>

                {/* Quick command chips */}
                <div className="flex flex-wrap gap-1.5">
                  {(isAr
                    ? [
                        { label: 'رتب يومي', cmd: 'رتب يومي' },
                        { label: 'مهمتي القادمة', cmd: 'ما مهمتي القادمة؟' },
                        { label: 'مهامي', cmd: 'اعرض مهامي' },
                        { label: 'مساعدة', cmd: 'مساعدة' },
                      ]
                    : [
                        { label: 'Plan my day', cmd: 'Plan my day' },
                        { label: "What's next?", cmd: "What's my next task?" },
                        { label: 'My tasks', cmd: 'Show my tasks' },
                        { label: 'Help', cmd: 'Help' },
                      ]
                  ).map((chip) => (
                    <button
                      key={chip.label}
                      type="button"
                      onClick={() => void runAssistantPrompt(chip.cmd)}
                      disabled={assistantThinking}
                      className="px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest/80 border border-nz-outline-variant/60 font-label text-[11px] text-nz-on-surface-variant hover:border-nz-primary/45 hover:text-nz-primary transition-colors"
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <form onSubmit={handleAssistantSubmit} className="flex items-center gap-2">
                  <input
                    ref={assistantInputRef}
                    type="text"
                    value={assistantInput}
                    onChange={(e) => setAssistantInput(e.target.value)}
                    disabled={assistantThinking}
                    placeholder={
                      isAr
                        ? 'مثال: «أضف مذاكرة أحياء 90 دقيقة بكرة الساعة 5»'
                        : 'e.g. “Add study biology 90m tomorrow at 5pm”'
                    }
                    className="flex-1 min-w-0 px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none focus:border-nz-primary"
                  />
                  <button
                    type="submit"
                    aria-label={isAr ? 'إرسال' : 'Send prompt'}
                    disabled={assistantThinking}
                    className="w-9 h-9 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary flex items-center justify-center shrink-0 hover:opacity-90"
                  >
                    {assistantThinking ? <span className="text-xs">...</span> : <Icon name="send" size={14} />}
                  </button>
                </form>
                <p className="font-body text-[10.5px] leading-snug text-nz-on-surface-variant/75">
                  {assistantThinking
                    ? (isAr ? 'جاري فهم طلبك...' : 'Understanding request...')
                    : isAssistantAIConfigured()
                      ? (isAr ? 'الأوامر تستخدم الذكاء المُعد · تبقى بيانات مهامك محلية.' : 'Prompts use configured AI · task data stays local.')
                      : (isAr ? 'مطابقة أوامر محلية · تبقى بياناتك على جهازك.' : 'Local command matching · task data stays local.')}
                </p>
              </div>
            )}
          </section>

          {/* 4. Unscheduled Tasks (calm, unboxed hairline anchor balancing the left column baseline) */}
          <section className="pt-3.5 border-t border-nz-outline-variant/65 flex-1 flex flex-col gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <h2 className="font-display text-[15px] text-nz-on-surface truncate">
                  {isAr ? 'مهام بدون وقت' : 'Unscheduled Tasks'}
                </h2>
                {unscheduledTasks.totalCount > 0 && (
                  <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                    {unscheduledTasks.totalCount}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => openAddTaskModal(selectedDate)}
                className="inline-flex items-center gap-1 font-label text-[11.5px] font-medium text-nz-primary hover:underline shrink-0"
              >
                <Icon name="add" size={12} />
                <span>{isAr ? 'مرنة' : 'Add'}</span>
              </button>
            </div>

            {unscheduledTasks.items.length === 0 ? (
              <p className="font-body text-[12px] text-nz-on-surface-variant/80 leading-relaxed py-1">
                {isAr
                  ? `كل المهام المفتوحة ليوم ${selectedDateLabel} مجدولة بأوقات محددة.`
                  : 'All open tasks have scheduled start times.'}
              </p>
            ) : (
              <div className="divide-y divide-nz-outline-variant/45">
                {unscheduledTasks.items.map((t) => {
                  const isForSelected = t.dueDate === selectedDate;
                  return (
                    <div
                      key={t.id}
                      draggable
                      onDragStart={(e) => {
                        setDragTaskId(t.id);
                        e.dataTransfer.setData('text/plain', t.id);
                        e.dataTransfer.effectAllowed = 'move';
                      }}
                      onDragEnd={() => {
                        setDragTaskId(null);
                        setDropDateIso(null);
                      }}
                      className={`py-2 px-1.5 -mx-1.5 rounded-[var(--nz-radius)] flex items-center justify-between gap-2 min-w-0 cursor-grab active:cursor-grabbing transition-colors ${
                        dragTaskId === t.id ? 'opacity-50 bg-nz-surface' : 'hover:bg-nz-surface/45'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          aria-label={isAr ? 'إتمام المهمة' : 'Complete task'}
                          className="w-3.5 h-3.5 rounded-full border border-nz-outline hover:border-nz-primary shrink-0 flex items-center justify-center transition-colors"
                        />
                        <button
                          type="button"
                          onClick={() => setTaskDetailsId(t.id)}
                          className="min-w-0 flex-1 font-body text-[12.5px] text-nz-on-surface truncate hover:underline text-start"
                        >
                          {t.title}
                        </button>
                      </div>
                      <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums shrink-0">
                        {isForSelected ? (isAr ? 'مرنة' : 'Flex') : t.dueDate.slice(5)}
                        {' · '}
                        {t.durationMin}{isAr ? 'د' : 'm'}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Crisp Monthly Calendar + Selected Day Agenda */}
        <div className="lg:col-span-7 lg:ps-6 py-3.5 flex flex-col gap-3.5 min-w-0">
          {/* Monthly Calendar (compact vertical rhythm so agenda sits closer to the fold) */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[19px] text-nz-on-surface truncate">{calendarData.monthLabel}</h2>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setMonthOffset((m) => m - 1)}
                  aria-label={isAr ? 'الشهر السابق' : 'Previous month'}
                  className="w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant/80 flex items-center justify-center text-nz-on-surface-variant hover:text-nz-on-surface transition-colors"
                >
                  <Icon name="chevron_left" size={14} className="rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMonthOffset(0);
                    setSelectedDate(todayISO);
                  }}
                  className="px-2.5 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant/80 font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-on-surface transition-colors"
                >
                  {isAr ? 'اليوم' : 'Today'}
                </button>
                <button
                  type="button"
                  onClick={() => setMonthOffset((m) => m + 1)}
                  aria-label={isAr ? 'الشهر التالي' : 'Next month'}
                  className="w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant/80 flex items-center justify-center text-nz-on-surface-variant hover:text-nz-on-surface transition-colors"
                >
                  <Icon name="chevron_right" size={14} className="rtl:rotate-180" />
                </button>
              </div>
            </div>

            <div className="w-full rounded-[var(--nz-radius-md)] border border-nz-outline-variant/70 bg-nz-surface-low/95 backdrop-blur-[2px] overflow-hidden">
              <div className="grid grid-cols-7 bg-nz-surface/75 border-b border-nz-outline-variant/60">
                {calendarData.orderedHeaders.map((h) => (
                  <div key={h} className="py-1.5 text-center font-label text-[11px] font-medium text-nz-on-surface-variant tracking-wide">
                    {h}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-px bg-nz-outline-variant/35">
                {calendarData.cells.map((cell) => {
                  const stats = tasksByDate.get(cell.iso);
                  const openCount = stats?.openCount ?? 0;
                  const doneCount = stats?.doneCount ?? 0;
                  const hasHigh = stats?.hasHigh ?? false;
                  const isToday = cell.iso === todayISO;
                  const isSelected = cell.iso === selectedDate;
                  const isDropTarget = dropDateIso === cell.iso;
                  const summaryParts: string[] = [];
                  if (openCount > 0) summaryParts.push(isAr ? `${openCount} مفتوحة` : `${openCount} open`);
                  if (doneCount > 0) summaryParts.push(isAr ? `${doneCount} منجزة` : `${doneCount} done`);
                  if (cell.isFriday && data.preferences.islamicMode) summaryParts.push(isAr ? 'الجمعة' : "Jumu'ah");

                  return (
                    <button
                      key={cell.iso}
                      type="button"
                      title={summaryParts.length > 0 ? `${cell.iso} · ${summaryParts.join(' · ')}` : cell.iso}
                      onClick={() => {
                        setSelectedDate(cell.iso);
                        setDraftDate(cell.iso);
                      }}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dropDateIso !== cell.iso) setDropDateIso(cell.iso);
                      }}
                      onDragLeave={() => {
                        if (dropDateIso === cell.iso) setDropDateIso(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        const taskId = e.dataTransfer.getData('text/plain') || dragTaskId;
                        setDropDateIso(null);
                        setDragTaskId(null);
                        if (!taskId) return;
                        const task = data.tasks.find((item) => item.id === taskId);
                        if (!task || task.dueDate === cell.iso) return;
                        updateTask(taskId, { dueDate: cell.iso });
                        setSelectedDate(cell.iso);
                        showToast(
                          isAr
                            ? `تم نقل "${task.title}" إلى ${cell.iso}`
                            : `Moved "${task.title}" to ${cell.iso}`,
                          'success'
                        );
                      }}
                      className={`h-[46px] sm:h-[52px] xl:h-[56px] 2xl:h-[62px] w-full flex flex-col items-center justify-center gap-1 transition-colors relative focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-nz-primary ${
                        isDropTarget
                          ? 'bg-nz-primary/20 ring-2 ring-inset ring-nz-primary'
                          : isSelected
                            ? 'bg-nz-primary/14 ring-1 ring-inset ring-nz-primary/70'
                            : isToday
                              ? 'bg-nz-surface-high/90 hover:bg-nz-surface-high'
                              : cell.inMonth
                                ? 'bg-nz-surface-low hover:bg-nz-surface/90'
                                : 'bg-nz-surface-lowest/75 hover:bg-nz-surface-low/80'
                      }`}
                    >
                      <span
                        className={`font-mono text-[13px] tabular-nums leading-none pb-0.5 ${
                          isToday
                            ? 'border-b-2 border-nz-primary text-nz-primary font-semibold'
                            : isSelected
                              ? 'text-nz-primary font-semibold'
                              : cell.inMonth
                                ? 'text-nz-on-surface font-medium'
                                : 'text-nz-outline/65'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <div className="flex items-center justify-center gap-1 h-2.5">
                        {openCount > 0 && (
                          <span className="inline-flex items-center gap-0.5 font-mono text-[10px] leading-none text-nz-primary tabular-nums">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                hasHigh ? 'bg-nz-secondary' : 'bg-nz-primary'
                              }`}
                            />
                            {openCount > 1 ? <span>{openCount}</span> : null}
                          </span>
                        )}
                        {doneCount > 0 && (
                          <span className="w-1.5 h-1.5 rounded-full bg-nz-outline/75" />
                        )}
                        {cell.isFriday && data.preferences.islamicMode && openCount === 0 && doneCount === 0 && (
                          <span className="w-1.5 h-1.5 rounded-full bg-gold/75" />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Selected Day Agenda & Open Time Window */}
          <section className="flex-1 pt-3 border-t border-nz-outline-variant/70 flex flex-col gap-2.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
                <h3 className="font-display text-[17px] text-nz-on-surface truncate">
                  {isAr ? `جدول ${selectedDateLabel}` : `${selectedDateLabel} Agenda`}
                </h3>
                {selectedAgenda.length > 0 && (
                  <span className="font-body text-[11.5px] text-nz-on-surface-variant truncate hidden sm:inline">
                    {isAr ? '· اسحب المهمة لأي يوم بالتقويم' : '· Drag onto a day to reschedule'}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono text-[12px] text-nz-primary tabular-nums">
                  {isAr
                    ? `${(openMinutes / 60).toFixed(1)} س متاحة`
                    : `${(openMinutes / 60).toFixed(1)}h open`}
                </span>
                {selectedAgenda.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openAddTaskModal(selectedDate)}
                    className="inline-flex items-center gap-1 font-label text-[11.5px] font-medium text-nz-on-surface-variant hover:text-nz-primary transition-colors"
                  >
                    <Icon name="add" size={13} />
                    <span>{isAr ? 'جدولة' : 'Schedule'}</span>
                  </button>
                )}
              </div>
            </div>

            {selectedAgenda.length === 0 ? (
              <EmptyState
                variant="compact"
                icon="calendar_month"
                title={
                  isAr
                    ? `لا توجد مهام مجدولة ليوم ${selectedDateLabel}`
                    : `No tasks scheduled for ${selectedDateLabel}`
                }
                description={
                  isAr
                    ? 'جدوِل مهمة لهذا اليوم أو اسحب مهمة من يوم آخر على التقويم.'
                    : 'Schedule a task for this date or drag one onto any calendar day.'
                }
                actionLabel={isAr ? 'جدولة مهمة' : 'Schedule task'}
                actionIcon="add"
                onAction={() => openAddTaskModal(selectedDate)}
              />
            ) : (
              <div className="divide-y divide-nz-outline-variant/55">
                {selectedAgenda.map((t) => (
                  <div
                    key={t.id}
                    draggable
                    onDragStart={(e) => {
                      setDragTaskId(t.id);
                      e.dataTransfer.setData('text/plain', t.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragEnd={() => {
                      setDragTaskId(null);
                      setDropDateIso(null);
                    }}
                    className={`py-2.5 px-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-2.5 min-w-0 cursor-grab active:cursor-grabbing transition-colors ${
                      dragTaskId === t.id ? 'opacity-50 bg-nz-surface' : 'hover:bg-nz-surface/55'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <Icon name="grip_vertical" size={13} className="text-nz-outline shrink-0 hidden sm:block" />
                      <button
                        type="button"
                        onClick={() => toggleTask(t.id)}
                        aria-label={t.completed ? (isAr ? 'إلغاء الإتمام' : 'Mark incomplete') : (isAr ? 'إتمام المهمة' : 'Complete task')}
                        className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center transition-colors ${
                          t.completed ? 'bg-nz-primary border-nz-primary text-nz-on-primary' : 'border-nz-outline hover:border-nz-primary'
                        }`}
                      >
                        {t.completed && <Icon name="check" size={10} />}
                      </button>
                      <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums w-11 shrink-0">
                        {t.startTime ?? (isAr ? 'مرنة' : 'Flex')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTaskDetailsId(t.id)}
                        className={`min-w-0 flex-1 font-body text-[13.5px] truncate hover:underline text-start ${
                          t.completed ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'
                        }`}
                      >
                        {t.title}
                      </button>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">
                      {t.priority === 'high' && !t.completed && (
                        <span className="w-1.5 h-1.5 rounded-full bg-nz-secondary shrink-0" title={isAr ? 'أولوية عالية' : 'High priority'} />
                      )}
                      <span>{t.durationMin}{isAr ? 'د' : 'm'}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
