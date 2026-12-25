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
import { Icon } from '../Icon';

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
      window.setTimeout(() => assistantInputRef.current?.focus(), 60);
    }
  }, [plannerAssistantFocusTick]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [assistantLog.length]);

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

  const selectedAgenda = useMemo(
    () =>
      data.tasks
        .filter((t) => t.dueDate === selectedDate)
        .sort((a, b) => (a.startTime ?? '23:59').localeCompare(b.startTime ?? '23:59')),
    [data.tasks, selectedDate]
  );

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
    <div className="w-full min-h-[calc(100vh-108px)] flex flex-col">
      {/* Header */}
      <header className="pb-4 border-b border-nz-outline-variant/75 flex items-end justify-between gap-3">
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

      {/* Split Unboxed Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT COLUMN: 3 distinct sections with tight spacing & clear surface/border contrast */}
        <div className="lg:col-span-5 lg:pe-6 py-4 flex flex-col gap-3.5 lg:border-e border-nz-outline-variant/75">
          {/* 1. Nazmli Assistant (AI intent interpreter with local execution) */}
          <section className="p-4 rounded-[var(--nz-radius-md)] bg-nz-surface border border-nz-primary/35 flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Icon name="bolt" size={15} className="text-nz-primary" />
                <h2 className="font-display text-[15.5px] text-nz-on-surface">
                  {isAr ? 'مساعد نظملي' : 'Nazmli Assistant'}
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                {assistantCanUndo && (
                  <button
                    type="button"
                    onClick={handleAssistantUndo}
                    disabled={assistantThinking}
                    title={isAr ? 'تراجع عن آخر إجراء' : 'Undo last assistant action'}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-outline-variant font-label text-[11px] text-nz-primary hover:bg-nz-primary/10 transition-colors"
                  >
                    <Icon name="undo" size={11} />
                    <span>{isAr ? 'تراجع' : 'Undo'}</span>
                  </button>
                )}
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
              </div>
            </div>

            {/* Scrollable local chat transcript */}
            <div className="max-h-[210px] min-h-[84px] overflow-y-auto flex flex-col gap-2 pe-1">
              {assistantLog.map((entry, idx) => (
                <div
                  key={`${entry.at}-${idx}`}
                  className={`flex ${entry.who === 'me' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[92%] px-3 py-2 rounded-[var(--nz-radius)] font-body text-[12px] leading-relaxed whitespace-pre-line ${
                      entry.who === 'me'
                        ? 'bg-nz-primary/18 border border-nz-primary/30 text-nz-on-surface'
                        : 'bg-nz-surface-lowest border border-nz-outline-variant/65 text-nz-on-surface-variant'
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
                  className="px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-outline-variant/75 font-label text-[11px] text-nz-on-surface-variant hover:border-nz-primary/50 hover:text-nz-primary transition-colors"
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
                className="flex-1 min-w-0 px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/80 focus:outline-none focus:border-nz-primary"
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
            <p className="font-body text-[10px] leading-relaxed text-nz-on-surface-variant">
              {assistantThinking
                ? 'Understanding your request...'
                : 'English AI understanding sends your prompt to Gemini when configured; your task data stays local. Otherwise, local command matching is used.'}
            </p>
          </section>

          {/* 2. Add a Task (clean 3-step form starting with Step 1: Task name, Priority, Next) */}
          <section className="p-4 rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[15.5px] text-nz-on-surface">
                {isAr ? 'إضافة مهمة' : 'Add a Task'}
              </h2>
              <span className="font-mono text-[11px] text-nz-on-surface-variant">
                {isAr ? `الخطوة ${formStep} من ٣` : `Step ${formStep} of 3`}
              </span>
            </div>

            {formStep === 1 && (
              <div className="flex flex-col gap-2.5">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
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
                    className="px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
                  >
                    {isAr ? 'التالي' : 'Next'}
                  </button>
                </div>
              </div>
            )}

            {formStep === 2 && (
              <div className="flex flex-col gap-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'التاريخ' : 'Date'}</span>
                    <DatePickerField
                      value={draftDate}
                      onChange={setDraftDate}
                      isAr={isAr}
                      className="px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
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
                  <div className="flex flex-col gap-1">
                    <span className="font-label text-[11px] text-nz-on-surface-variant">{isAr ? 'المدة (د)' : 'Duration (min)'}</span>
                    <input
                      type="number"
                      min={5}
                      max={240}
                      step={5}
                      value={draftDuration}
                      onChange={(e) => setDraftDuration(Number(e.target.value) || 25)}
                      className="px-2.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-mono text-[12px] text-nz-on-surface"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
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

          {/* 3. My Available Time (compact summary + Edit hours inline + working-day toggles) */}
          <section className="p-4 rounded-[var(--nz-radius-md)] bg-nz-surface border border-nz-outline-variant flex flex-col gap-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-baseline gap-2">
                <h2 className="font-display text-[15.5px] text-nz-on-surface">
                  {isAr ? 'أوقاتي المتاحة' : 'My Available Time'}
                </h2>
                <span className="font-mono text-[12px] text-nz-primary tabular-nums">
                  {data.workingHours.start}–{data.workingHours.end}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingHours((prev) => !prev)}
                className="font-label text-[11.5px] font-medium text-nz-primary hover:underline"
              >
                {editingHours ? (isAr ? 'تم' : 'Done') : (isAr ? 'تعديل الساعات' : 'Edit hours')}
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
                        ? 'bg-nz-primary/15 border-nz-primary/50 text-nz-primary'
                        : 'bg-nz-surface-lowest border-nz-outline-variant/60 text-nz-on-surface-variant'
                    }`}
                  >
                    {isAr ? d.labelAr : d.label}
                  </button>
                );
              })}
            </div>
          </section>
        </div>

        {/* RIGHT COLUMN: Compact Square-Cell Monthly Calendar + Selected Day Agenda */}
        <div className="lg:col-span-7 lg:ps-6 py-4 flex flex-col gap-5">
          {/* Monthly Calendar (light hairline grid, compact square cells, dot indicators — NOT stretched tall) */}
          <section className="flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-[19px] text-nz-on-surface">{calendarData.monthLabel}</h2>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMonthOffset((m) => m - 1)}
                  aria-label="Previous month"
                  className="w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant flex items-center justify-center text-nz-on-surface-variant hover:text-nz-on-surface"
                >
                  <Icon name="chevron_left" size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMonthOffset(0);
                    setSelectedDate(todayISO);
                  }}
                  className="px-2.5 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant font-label text-[11.5px] text-nz-on-surface-variant hover:text-nz-on-surface"
                >
                  {isAr ? 'اليوم' : 'Today'}
                </button>
                <button
                  type="button"
                  onClick={() => setMonthOffset((m) => m + 1)}
                  aria-label="Next month"
                  className="w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant flex items-center justify-center text-nz-on-surface-variant hover:text-nz-on-surface"
                >
                  <Icon name="chevron_right" size={14} />
                </button>
              </div>
            </div>

            <div className="w-full">
              <div className="grid grid-cols-7 border-b border-nz-outline-variant/60 pb-1.5 mb-1">
                {calendarData.orderedHeaders.map((h) => (
                  <div key={h} className="text-center font-label text-[11px] font-medium text-nz-on-surface-variant">
                    {h}
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-7 border-s border-t border-nz-outline-variant/45">
                {calendarData.cells.map((cell) => {
                  const tasksOnDay = data.tasks.filter((t) => t.dueDate === cell.iso);
                  const hasOpen = tasksOnDay.some((t) => !t.completed);
                  const hasDone = tasksOnDay.some((t) => t.completed);
                  const isToday = cell.iso === todayISO;
                  const isSelected = cell.iso === selectedDate;
                  const isDropTarget = dropDateIso === cell.iso;
                  return (
                    <button
                      key={cell.iso}
                      type="button"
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
                      className={`h-[56px] sm:h-[64px] xl:h-[74px] 2xl:h-[84px] w-full flex flex-col items-center justify-center gap-1 border-e border-b transition-colors relative ${
                        isDropTarget
                          ? 'bg-nz-primary/25 border-nz-primary ring-2 ring-inset ring-nz-primary text-nz-primary font-semibold'
                          : isSelected
                            ? 'bg-nz-primary/15 border-nz-outline-variant/45 text-nz-primary font-semibold'
                            : isToday
                              ? 'bg-nz-surface-high border-nz-outline-variant/45 text-nz-on-surface font-semibold'
                              : cell.inMonth
                                ? 'border-nz-outline-variant/45 text-nz-on-surface hover:bg-nz-surface/55'
                                : 'border-nz-outline-variant/45 text-nz-outline/60 hover:bg-nz-surface/30'
                      }`}
                    >
                      <span className={`font-mono text-[12.5px] tabular-nums ${isToday && !isSelected ? 'text-nz-primary' : ''}`}>
                        {cell.day}
                      </span>
                      <div className="flex items-center gap-1 h-1.5">
                        {hasOpen && <span className="w-1.5 h-1.5 rounded-full bg-nz-primary" />}
                        {hasDone && <span className="w-1.5 h-1.5 rounded-full bg-nz-outline" />}
                        {cell.isFriday && data.preferences.islamicMode && !hasOpen && !hasDone && (
                          <span className="w-1 h-1 rounded-full bg-gold/70" title={isAr ? 'يوم الجمعة' : "Jumu'ah"} />
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Selected Day Agenda & Open Time Window */}
          <section className="flex-1 pt-4 border-t border-nz-outline-variant/70 flex flex-col gap-3">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-2.5 flex-wrap">
                <h3 className="font-display text-[17px] text-nz-on-surface">
                  {isAr ? `جدول ${selectedDateLabel}` : `${selectedDateLabel} Agenda`}
                </h3>
                {selectedAgenda.length > 0 && (
                  <span className="font-body text-[11.5px] text-nz-on-surface-variant">
                    {isAr ? 'اسحب المهمة لأي يوم بالتقويم لنقلها' : 'Drag any task onto a calendar day to move it'}
                  </span>
                )}
              </div>
              <span className="font-mono text-[12px] text-nz-primary tabular-nums">
                {isAr
                  ? `${(openMinutes / 60).toFixed(1)} س متاحة`
                  : `${(openMinutes / 60).toFixed(1)}h open window`}
              </span>
            </div>

            {selectedAgenda.length === 0 ? (
              <div className="py-6 text-center border border-dashed border-nz-outline-variant/80 rounded-[var(--nz-radius)] font-body text-[13px] text-nz-on-surface-variant">
                {isAr
                  ? `لا توجد مهام مجدولة ليوم ${selectedDateLabel}.`
                  : `No tasks scheduled for ${selectedDateLabel}.`}
              </div>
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
                    className={`py-2.5 px-2 -mx-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-3 cursor-grab active:cursor-grabbing transition-opacity ${
                      dragTaskId === t.id ? 'opacity-50 bg-nz-surface' : 'hover:bg-nz-surface/40'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon name="grip_vertical" size={13} className="text-nz-outline shrink-0" />
                      <button
                        type="button"
                        onClick={() => toggleTask(t.id)}
                        className={`w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                          t.completed ? 'bg-nz-primary border-nz-primary text-nz-on-primary' : 'border-nz-outline'
                        }`}
                      >
                        {t.completed && <Icon name="check" size={10} />}
                      </button>
                      <span className="font-mono text-[12px] text-nz-on-surface-variant tabular-nums w-12 shrink-0">
                        {t.startTime ?? (isAr ? 'مرنة' : 'Flex')}
                      </span>
                      <button
                        type="button"
                        onClick={() => setTaskDetailsId(t.id)}
                        className={`font-body text-[13.5px] truncate hover:underline text-start ${
                          t.completed ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface'
                        }`}
                      >
                        {t.title}
                      </button>
                    </div>
                    <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                      {t.durationMin}{isAr ? 'د' : 'm'}
                    </span>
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
