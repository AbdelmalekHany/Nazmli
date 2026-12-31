import { useEffect, useMemo, useRef, useState } from 'react';
import { timeStringToMinutes, useNazmli } from '../../context/NazmliContext';
import type { PrayerKey, TaskCategory, TaskItem, TaskPriority } from '../../types/nazmli';
import {
  type AssistantAction,
  type AssistantChatMessage,
  NazmliAssistantEngine,
  loadAssistantTranscript,
} from '../../utils/assistantEngine';
import {
  AssistantRateLimitError,
  interpretAssistantRequest,
  shouldAttemptAssistantAI,
} from '../../utils/assistantInterpreter';
import { calculatePrayerTimes, formatHijriDate } from '../../utils/prayerTimes';
import { CustomSelect } from '../CustomSelect';
import { DatePickerField, TimePickerField } from '../DateTimePickers';
import { EmptyState } from '../EmptyState';
import { Icon } from '../Icon';
import { NumberStepper } from '../NumberStepper';
import { PageContextBar } from '../PageContextBar';
import { RosetteWatermark } from '../RosetteWatermark';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_SHORT_AR = ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'];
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

function minutesToHHMM(totalMin: number): string {
  const clamped = ((Math.round(totalMin) % 1440) + 1440) % 1440;
  const h = Math.floor(clamped / 60);
  const m = clamped % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

function findEarliestClearSlot(
  durationMin: number,
  earliestStart: number,
  busy: Array<{ start: number; end: number }>,
  latestEnd = 23 * 60 + 30
): number | null {
  let cursor = Math.ceil(earliestStart / 5) * 5;
  for (const block of busy) {
    if (block.end <= cursor) continue;
    if (cursor + durationMin <= block.start) return cursor;
    cursor = Math.max(cursor, Math.ceil(block.end / 5) * 5);
  }
  return cursor + durationMin <= latestEnd ? cursor : null;
}

export function PlannerView() {
  const {
    data,
    prayers,
    todayISO,
    addTask,
    updateTask,
    toggleTask,
    deleteTask,
    replaceTasks,
    restoreDataSnapshot,
    clearCompletedTasks,
    carryOverTasksToTomorrow,
    addHabit,
    toggleHabitDate,
    togglePrayerLogged,
    startFocusSession,
    pauseFocusSession,
    setActiveView,
    setTaskDetailsId,
    setTimerTaskId,
    setQuickNotesOpen,
    openAddTaskModal,
    updateWorkingHours,
    plannerAssistantFocusTick,
    showToast,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const [selectedDate, setSelectedDate] = useState(todayISO);
  const [monthOffset, setMonthOffset] = useState(0);
  const [dragTaskId, setDragTaskId] = useState<string | null>(null);
  const [dropDateIso, setDropDateIso] = useState<string | null>(null);
  const [dropPrayerKey, setDropPrayerKey] = useState<PrayerKey | null>(null);

  // Gemini translates English requests into commands; the local engine validates and executes them.
  const assistantSectionRef = useRef<HTMLElement>(null);
  const assistantInputRef = useRef<HTMLInputElement>(null);
  const chatScrollRef = useRef<HTMLDivElement>(null);
  const dataRef = useRef(data);
  const prayersRef = useRef(prayers);
  const selectedDateRef = useRef(selectedDate);
  dataRef.current = data;
  prayersRef.current = prayers;
  selectedDateRef.current = selectedDate;

  const [assistantOpen, setAssistantOpen] = useState(false);
  const [assistantInput, setAssistantInput] = useState('');
  const [assistantCmdHistory, setAssistantCmdHistory] = useState<string[]>([]);
  const [assistantHistoryIdx, setAssistantHistoryIdx] = useState<number>(-1);
  const buildDefaultGreeting = (ar: boolean, islamic: boolean): AssistantChatMessage => ({
    who: 'bot',
    message: islamic
      ? ar
        ? 'اطلب إضافة أو إكمال أو نقل المهام، أو متابعة عاداتك وصلواتك، أو حفظ ملاحظات سريعة، أو تخطيط يومك، أو عرض مواقيت الصلاة. اكتب «مساعدة» للأمثلة.'
        : 'Ask to add, complete, move, or prioritize tasks, log habits or prayers, take quick notes, plan your day, or check prayer times. Type “help” for examples.'
      : ar
        ? 'اطلب إضافة أو إكمال أو نقل المهام، أو متابعة عاداتك، أو حفظ ملاحظات سريعة، أو مراجعة تقدمك، أو تخطيط يومك. اكتب «مساعدة» للأمثلة.'
        : 'Ask to add, complete, move, or prioritize tasks, track habits, take quick notes, check your progress, or plan your day. Type “help” for examples.',
    at: Date.now(),
  });
  const [assistantLog, setAssistantLog] = useState<AssistantChatMessage[]>(() => {
    const saved = loadAssistantTranscript();
    if (saved.length) return saved;
    return [buildDefaultGreeting(isAr, data.preferences.islamicMode)];
  });
  const [assistantCanUndo, setAssistantCanUndo] = useState(false);
  const [assistantThinking, setAssistantThinking] = useState(false);

  const autoScheduleDayForISO = (dateISO: string) => {
    const current = dataRef.current;
    const targetTasks = current.tasks
      .filter((t) => !t.completed && !t.failed && t.dueDate === dateISO && !t.startTime)
      .sort((a, b) => {
        const score = (p: TaskPriority) => (p === 'high' ? 3 : p === 'medium' ? 2 : 1);
        return score(b.priority) - score(a.priority);
      });
    if (!targetTasks.length) return { placed: [] as Array<{ id: string; title: string; time: string }>, skipped: 0 };

    const [y, m, d] = dateISO.split('-').map(Number);
    const dateObj = new Date(y || new Date().getFullYear(), (m || 1) - 1, d || 1, 12, 0, 0);
    const busy: Array<{ start: number; end: number }> = [];
    if (current.preferences.islamicMode) {
      const dayPrayers = calculatePrayerTimes({
        date: dateObj,
        city: current.preferences.city,
        customLat: current.preferences.customLat,
        customLng: current.preferences.customLng,
        customTimezone: current.preferences.customTimezone,
        method: current.preferences.calculationMethod,
        asrMethod: current.preferences.asrMethod,
      });
      ([dayPrayers.fajr, dayPrayers.dhuhr, dayPrayers.asr, dayPrayers.maghrib, dayPrayers.isha] as string[]).forEach(
        (time) => {
          const min = timeStringToMinutes(time);
          busy.push({ start: min, end: min + 20 });
        }
      );
    }
    current.tasks.forEach((t) => {
      if (t.completed || t.failed || t.dueDate !== dateISO || !t.startTime) return;
      const start = timeStringToMinutes(t.startTime);
      busy.push({ start, end: start + Math.max(5, Number(t.durationMin) || 30) });
    });
    busy.sort((a, b) => a.start - b.start);

    const workStart = timeStringToMinutes(current.workingHours.start || '09:00');
    const placed: Array<{ id: string; title: string; time: string }> = [];
    let skipped = 0;

    for (const task of targetTasks) {
      const dur = Math.max(5, Number(task.durationMin) || 30);
      const slot = findEarliestClearSlot(dur, workStart, busy);
      if (slot === null) {
        skipped += 1;
        continue;
      }
      const time = minutesToHHMM(slot);
      placed.push({ id: task.id, title: task.title, time });
      busy.push({ start: slot, end: slot + dur + 5 });
      busy.sort((a, b) => a.start - b.start);
    }

    if (placed.length) {
      const map = new Map(placed.map((p) => [p.id, p.time]));
      dataRef.current = {
        ...dataRef.current,
        tasks: dataRef.current.tasks.map((t) =>
          map.has(t.id) ? { ...t, startTime: map.get(t.id) } : t
        ),
      };
      placed.forEach((p) => updateTask(p.id, { startTime: p.time }));
    }
    return { placed, skipped };
  };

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
      const created = addTask(task, { silent: true });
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
      toggleTask(id, { silent: true });
    },
    deleteTask: (id: string) => {
      dataRef.current = {
        ...dataRef.current,
        tasks: dataRef.current.tasks.filter((t) => t.id !== id),
      };
      deleteTask(id, { silent: true });
    },
    addHabit: (
      name: Parameters<typeof addHabit>[0],
      nameAr: Parameters<typeof addHabit>[1],
      category: Parameters<typeof addHabit>[2],
      targetPerWeek: Parameters<typeof addHabit>[3],
      listId: Parameters<typeof addHabit>[4],
      spiritual?: Parameters<typeof addHabit>[5],
      scheduledDays?: Parameters<typeof addHabit>[6]
    ) => addHabit(name, nameAr, category, targetPerWeek, listId, spiritual, scheduledDays, { silent: true }),
    toggleHabitDate: (habitId: string, dateISO: string) => {
      dataRef.current = {
        ...dataRef.current,
        habits: dataRef.current.habits.map((h) => {
          if (h.id !== habitId) return h;
          const has = h.completedDates.includes(dateISO);
          return {
            ...h,
            completedDates: has
              ? h.completedDates.filter((d) => d !== dateISO)
              : [...h.completedDates, dateISO],
          };
        }),
      };
      toggleHabitDate(habitId, dateISO, { silent: true });
    },
    togglePrayerLogged: (dateISO: string, key: PrayerKey) => {
      const currentList = dataRef.current.prayedByDate[dateISO] ?? [];
      const has = currentList.includes(key);
      dataRef.current = {
        ...dataRef.current,
        prayedByDate: {
          ...dataRef.current.prayedByDate,
          [dateISO]: has ? currentList.filter((k) => k !== key) : [...currentList, key],
        },
      };
      togglePrayerLogged(key, { silent: true });
    },
    clearCompletedTasks: () => {
      dataRef.current = {
        ...dataRef.current,
        tasks: dataRef.current.tasks.filter((t) => !t.completed),
      };
      clearCompletedTasks({ silent: true });
    },
    carryOverTasksToTomorrow: () => {
      const pendingToday = dataRef.current.tasks.filter(
        (t) => !t.completed && !t.failed && t.dueDate === todayISO
      );
      const tomorrowDate = new Date();
      tomorrowDate.setHours(12, 0, 0, 0);
      tomorrowDate.setDate(tomorrowDate.getDate() + 1);
      const tomorrowISO = toISODate(tomorrowDate);
      const ids = new Set(pendingToday.map((t) => t.id));
      dataRef.current = {
        ...dataRef.current,
        tasks: dataRef.current.tasks.map((t) => (ids.has(t.id) ? { ...t, dueDate: tomorrowISO } : t)),
      };
      carryOverTasksToTomorrow(undefined, { silent: true });
      return pendingToday.length;
    },
    autoScheduleDay: autoScheduleDayForISO,
    startFocusSession,
    pauseFocusSession,
    startFocusOnTask: (taskId: string) => {
      setTimerTaskId(taskId);
      startFocusSession();
      setActiveView('pomodoro');
    },
    openTaskDetails: (taskId: string) => setTaskDetailsId(taskId),
    goToFocusView: () => setActiveView('pomodoro'),
    goToView: (view: Parameters<typeof setActiveView>[0]) => setActiveView(view),
    openQuickNotes: () => setQuickNotesOpen(true),
    emitMessages: (messages: AssistantChatMessage[]) => {
      setAssistantLog((prev) => [...prev, ...messages].slice(-60));
    },
  });

  if (!engineRef.current) {
    engineRef.current = new NazmliAssistantEngine(makeDeps());
  } else {
    engineRef.current.updateDeps(makeDeps());
  }

  // Keep greeting localized when switching language or Islamic mode on a fresh chat
  useEffect(() => {
    setAssistantLog((prev) => {
      if (prev.length === 1 && prev[0].who === 'bot' && !prev[0].actions?.length) {
        return [buildDefaultGreeting(isAr, data.preferences.islamicMode)];
      }
      return prev;
    });
  }, [isAr, data.preferences.islamicMode]);

  useEffect(() => {
    if (plannerAssistantFocusTick > 0) {
      setAssistantOpen(true);
      window.setTimeout(() => {
        assistantSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        assistantInputRef.current?.focus({ preventScroll: true });
      }, 60);
    }
  }, [plannerAssistantFocusTick]);

  useEffect(() => {
    if (assistantOpen && chatScrollRef.current) {
      const container = chatScrollRef.current;
      container.scrollTo({ top: container.scrollHeight, behavior: 'smooth' });
    }
  }, [assistantLog.length, assistantOpen, assistantThinking]);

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
    setAssistantHistoryIdx(-1);
    setAssistantCmdHistory((prev) => (prev[prev.length - 1] === raw ? prev : [...prev.slice(-24), raw]));

    // Answer obvious, unmistakable commands locally without waiting on any network round-trip.
    if (!shouldAttemptAssistantAI() || engineRef.current.isObviousRequest(raw)) {
      engineRef.current.submit(raw);
      setAssistantCanUndo(engineRef.current.canUndo());
      return;
    }

    setAssistantThinking(true);
    try {
      const openTasks = dataRef.current.tasks
        .filter((t) => !t.completed && !t.failed)
        .slice(0, 20);
      const openTitles = openTasks.map((t) => t.title);
      const openTaskDetails = openTasks.map((t) => ({
        title: t.title,
        dueDate: t.dueDate,
        startTime: t.startTime,
        durationMin: t.durationMin,
        priority: t.priority,
      }));
      const habitNames = dataRef.current.habits
        .slice(0, 12)
        .map((h) => (isAr ? h.nameAr || h.name : h.name));
      const todayFocusMin = dataRef.current.sessions
        .filter((s) => s.date === todayISO && s.mode === 'focus')
        .reduce((sum, s) => sum + (Number(s.durationMin) || 0), 0);
      const doneToday = dataRef.current.tasks.filter(
        (t) => t.completed && t.completedAt?.slice(0, 10) === todayISO
      ).length;
      const progressSummary = `${doneToday} tasks done today, ${todayFocusMin}m focus, ${openTasks.length} open`;

      const history = assistantLog
        .slice(1)
        .slice(-4)
        .map((entry) => ({
          role: (entry.who === 'me' ? 'user' : 'assistant') as 'user' | 'assistant',
          text: entry.message.slice(0, 160),
        }))
        .filter((entry) => Boolean(entry.text.trim()));

      const aiResult = await interpretAssistantRequest(raw, {
        language: dataRef.current.preferences.language,
        islamicMode: dataRef.current.preferences.islamicMode,
        selectedDate: selectedDateRef.current,
        openTaskTitles: openTitles,
        openTaskDetails,
        habitNames,
        progressSummary,
        history,
      });
      engineRef.current.submitAIResponse(raw, aiResult);
    } catch (err) {
      if (err instanceof AssistantRateLimitError) {
        const waitText = err.retryAfterSec
          ? isAr
            ? `وصلت للحد المؤقت للرسائل. انتظر ${err.retryAfterSec} ثانية قبل المحاولة مجدداً — أوامر المهام السريعة ما زالت تعمل فوراً.`
            : `You hit the temporary AI message limit. Please wait ${err.retryAfterSec}s — quick planner commands still work instantly.`
          : isAr
            ? 'وصلت للحد المؤقت للرسائل. انتظر قليلاً قبل المحاولة مجدداً — أوامر المهام السريعة ما زالت تعمل فوراً.'
            : 'You hit the temporary AI message limit. Please wait a moment — quick planner commands still work instantly.';
        engineRef.current.submitNotice(raw, waitText.trim());
        return;
      }
      // Answer directly if the request fails or times out.
      engineRef.current.submit(raw);
    } finally {
      setAssistantCanUndo(engineRef.current.canUndo());
      setAssistantThinking(false);
    }
  };

  const handleAssistantAction = (act: AssistantAction) => {
    if (act.command) {
      void runAssistantPrompt(act.command);
      return;
    }
    switch (act.action) {
      case 'undo':
        handleAssistantUndo();
        break;
      case 'focus-task':
        if (act.taskId) {
          setTimerTaskId(act.taskId);
          startFocusSession();
          setActiveView('pomodoro');
        }
        break;
      case 'open-task':
        if (act.taskId) setTaskDetailsId(act.taskId);
        break;
      case 'auto-schedule':
        void runAssistantPrompt(isAr ? 'جدولة تلقائية' : 'auto-schedule today');
        break;
      case 'open-notes':
        setQuickNotesOpen(true);
        break;
      case 'go-habits':
        setActiveView('habits');
        break;
      case 'go-tasks':
        setActiveView('tasks');
        break;
      case 'go-analytics':
        setActiveView('analytics');
        break;
    }
  };

  const handleAssistantKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowUp' && assistantCmdHistory.length > 0) {
      e.preventDefault();
      const nextIdx =
        assistantHistoryIdx < 0
          ? assistantCmdHistory.length - 1
          : Math.max(0, assistantHistoryIdx - 1);
      setAssistantHistoryIdx(nextIdx);
      setAssistantInput(assistantCmdHistory[nextIdx] ?? '');
    } else if (e.key === 'ArrowDown' && assistantHistoryIdx >= 0) {
      e.preventDefault();
      const nextIdx = assistantHistoryIdx + 1;
      if (nextIdx >= assistantCmdHistory.length) {
        setAssistantHistoryIdx(-1);
        setAssistantInput('');
      } else {
        setAssistantHistoryIdx(nextIdx);
        setAssistantInput(assistantCmdHistory[nextIdx] ?? '');
      }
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
  }, [monthOffset, data.preferences.weekStartsOn, isAr, todayISO]);

  const tasksByDate = useMemo(() => {
    const map = new Map<string, { openCount: number; doneCount: number; hasHigh: boolean }>();
    for (const task of data.tasks) {
      const current = map.get(task.dueDate) ?? { openCount: 0, doneCount: 0, hasHigh: false };
      if (task.completed) {
        current.doneCount += 1;
      } else if (!task.failed) {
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
    const openUnscheduled = data.tasks.filter((t) => !t.completed && !t.failed && !t.startTime);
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

  const selectedDateObj = useMemo(() => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    return new Date(y || new Date().getFullYear(), (m || 1) - 1, d || 1, 12, 0, 0);
  }, [selectedDate]);

  const selectedDateLabel = useMemo(() => {
    return selectedDateObj.toLocaleDateString(isAr ? 'ar-EG' : 'en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
    });
  }, [selectedDateObj, isAr]);

  const selectedIsFriday = selectedDateObj.getDay() === 5;
  const selectedHijriLabel = useMemo(
    () => formatHijriDate(data.preferences.language, selectedDateObj),
    [data.preferences.language, selectedDateObj]
  );

  const selectedDayPrayers = useMemo(
    () =>
      calculatePrayerTimes({
        date: selectedDateObj,
        city: data.preferences.city,
        customLat: data.preferences.customLat,
        customLng: data.preferences.customLng,
        customTimezone: data.preferences.customTimezone,
        method: data.preferences.calculationMethod,
        asrMethod: data.preferences.asrMethod,
      }),
    [
      selectedDateObj,
      data.preferences.city,
      data.preferences.customLat,
      data.preferences.customLng,
      data.preferences.customTimezone,
      data.preferences.calculationMethod,
      data.preferences.asrMethod,
    ]
  );

  const selectedDayPrayerSlots = useMemo(() => {
    const logged = new Set(data.prayedByDate[selectedDate] ?? []);
    const defs: Array<{ key: PrayerKey; label: string; time: string }> = [
      { key: 'fajr', label: isAr ? 'الفجر' : 'Fajr', time: selectedDayPrayers.fajr },
      { key: 'dhuhr', label: isAr ? 'الظهر' : 'Dhuhr', time: selectedDayPrayers.dhuhr },
      { key: 'asr', label: isAr ? 'العصر' : 'Asr', time: selectedDayPrayers.asr },
      { key: 'maghrib', label: isAr ? 'المغرب' : 'Maghrib', time: selectedDayPrayers.maghrib },
      { key: 'isha', label: isAr ? 'العشاء' : 'Isha', time: selectedDayPrayers.isha },
    ];
    return defs.map((d) => {
      const min = timeStringToMinutes(d.time);
      return {
        ...d,
        min,
        afterTime: minutesToHHMM(min + 20),
        isLogged: logged.has(d.key),
      };
    });
  }, [data.prayedByDate, selectedDate, selectedDayPrayers, isAr]);

  const unscheduledForSelected = useMemo(
    () =>
      selectedAgenda
        .filter((t) => !t.completed && !t.failed && !t.startTime)
        .sort((a, b) => {
          const score = (p: TaskPriority) => (p === 'high' ? 3 : p === 'medium' ? 2 : 1);
          return score(b.priority) - score(a.priority);
        }),
    [selectedAgenda]
  );

  const getSelectedDayBusyIntervals = (excludeTaskId?: string) => {
    const busy: Array<{ start: number; end: number }> = [];
    if (data.preferences.islamicMode) {
      selectedDayPrayerSlots.forEach((p) => {
        busy.push({ start: p.min, end: p.min + 20 });
      });
    }
    selectedAgenda.forEach((t) => {
      if (t.completed || t.failed || t.id === excludeTaskId || !t.startTime) return;
      const start = timeStringToMinutes(t.startTime);
      busy.push({ start, end: start + Math.max(5, Number(t.durationMin) || 30) });
    });
    return busy.sort((a, b) => a.start - b.start);
  };

  const getOverlappingPrayer = (task: TaskItem) => {
    if (!data.preferences.islamicMode || task.completed || task.failed || !task.startTime) return null;
    const start = timeStringToMinutes(task.startTime);
    const end = start + Math.max(5, Number(task.durationMin) || 30);
    return selectedDayPrayerSlots.find((p) => start < p.min + 15 && end > p.min) ?? null;
  };

  const shiftTaskClearOfPrayer = (task: TaskItem) => {
    const prevTime = task.startTime;
    const currentStart = task.startTime ? timeStringToMinutes(task.startTime) : 9 * 60;
    const dur = Math.max(5, Number(task.durationMin) || 30);
    const busy = getSelectedDayBusyIntervals(task.id);
    const workStart = timeStringToMinutes(data.workingHours.start || '09:00');
    const slot =
      findEarliestClearSlot(dur, currentStart + 5, busy) ??
      findEarliestClearSlot(dur, workStart, busy);
    if (slot === null) {
      showToast(
        isAr ? 'لا توجد فترة فارغة كافية في هذا اليوم.' : 'No clear slot left on this day.',
        'warning'
      );
      return;
    }
    const nextTime = minutesToHHMM(slot);
    updateTask(task.id, { startTime: nextTime });
    showToast(
      isAr ? `تم نقل "${task.title}" إلى ${nextTime}` : `Shifted "${task.title}" to ${nextTime}`,
      'success',
      {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        onUndo: () => updateTask(task.id, { startTime: prevTime }),
      }
    );
  };

  const autoScheduleForSelectedDate = () => {
    if (unscheduledForSelected.length === 0) return;
    const workStart = timeStringToMinutes(data.workingHours.start || '09:00');
    const busy = getSelectedDayBusyIntervals();
    const placed: Array<{ id: string; time: string }> = [];

    for (const task of unscheduledForSelected) {
      const dur = Math.max(5, Number(task.durationMin) || 30);
      const slot = findEarliestClearSlot(dur, workStart, busy);
      if (slot === null) continue;
      placed.push({ id: task.id, time: minutesToHHMM(slot) });
      busy.push({ start: slot, end: slot + dur + 5 });
      busy.sort((a, b) => a.start - b.start);
    }

    if (placed.length === 0) {
      showToast(
        isAr ? 'لا توجد مساحات فارغة متبقية في هذا اليوم.' : 'No open slots left on this day.',
        'warning'
      );
      return;
    }

    placed.forEach((p) => updateTask(p.id, { startTime: p.time }));
    showToast(
      isAr
        ? `تمت جدولة ${placed.length} مهمة تلقائياً ليوم ${selectedDateLabel}`
        : `Scheduled ${placed.length} task${placed.length === 1 ? '' : 's'} around prayers & fixed blocks`,
      'success',
      {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        onUndo: () => placed.forEach((p) => updateTask(p.id, { startTime: undefined })),
      }
    );
  };

  const openMinutes = useMemo(() => {
    const [sh, sm] = data.workingHours.start.split(':').map(Number);
    const [eh, em] = data.workingHours.end.split(':').map(Number);
    const total = Math.max(0, eh * 60 + em - (sh * 60 + sm));
    const used = selectedAgenda.filter((t) => !t.completed && !t.failed).reduce((acc, t) => acc + t.durationMin, 0);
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
      {/* Unified Page Header */}
      <PageContextBar
        title={isAr ? 'المخطط' : 'Planner'}
        icon="planner"
        stats={[
          {
            label: isAr ? 'الوقت المتاح' : 'Open time',
            value:
              openMinutes >= 60
                ? isAr
                  ? `${Math.floor(openMinutes / 60)}س${openMinutes % 60 ? ` ${openMinutes % 60}د` : ''}`
                  : `${Math.floor(openMinutes / 60)}h${openMinutes % 60 ? ` ${openMinutes % 60}m` : ''}`
                : isAr
                  ? `${openMinutes}د`
                  : `${openMinutes}m`,
            tone: 'primary',
          },
          {
            label: isAr ? 'في هذا اليوم' : 'On day',
            value: selectedAgenda.length,
          },
          {
            label: isAr ? 'غير مجدولة' : 'Unplanned',
            value: unscheduledTasks.totalCount,
            tone: unscheduledTasks.totalCount > 0 ? 'gold' : 'default',
          },
          ...(data.preferences.islamicMode
            ? [
                {
                  label: isAr ? prayers.nextPrayer.labelAr : prayers.nextPrayer.label,
                  value: prayers.nextPrayer.time,
                  tone: 'gold' as const,
                },
              ]
            : []),
        ]}
        actions={
          <>
            <button
              type="button"
              onClick={() => {
                setAssistantOpen((prev) => {
                  const next = !prev;
                  if (next) {
                    window.setTimeout(() => {
                      assistantSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                      assistantInputRef.current?.focus({ preventScroll: true });
                    }, 60);
                  }
                  return next;
                });
              }}
              aria-expanded={assistantOpen}
              data-active={assistantOpen}
              className="group nz-ask-trigger inline-flex items-center gap-2 ps-1.5 pe-3 py-1 rounded-[var(--nz-radius)] font-label text-[12.5px] font-semibold whitespace-nowrap shrink-0"
            >
              <span className="nz-ask-emblem w-6 h-6 rounded-[var(--nz-radius-sm)] flex items-center justify-center shrink-0">
                <Icon name="ai-assistant" size={14} />
              </span>
              <span>{isAr ? 'اسأل المساعد' : 'Ask Assistant'}</span>
            </button>
            <button
              type="button"
              onClick={() => openAddTaskModal(selectedDate)}
              className="nz-btn-glow inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold whitespace-nowrap shrink-0"
            >
              <Icon name="add" size={15} />
              <span>{isAr ? 'إضافة مهمة' : 'Add Task'}</span>
            </button>
          </>
        }
      >
        <span className="text-nz-on-surface font-medium">{selectedDateLabel}</span>
        {data.preferences.islamicMode && (
          <>
            <span className="text-nz-outline/65" aria-hidden="true">·</span>
            <span>{selectedHijriLabel}</span>
            {selectedIsFriday && (
              <>
                <span className="text-nz-outline/65" aria-hidden="true">·</span>
                <span className="text-gold font-medium">{isAr ? 'الجمعة' : "Jumu'ah"}</span>
              </>
            )}
          </>
        )}
      </PageContextBar>

      {/* Split Layout */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0">
        {/* LEFT COLUMN: Add a Task (primary), Available Time (hairline), Assistant (collapsible), Unscheduled Tasks (calm anchor) */}
        <div className="relative lg:col-span-5 lg:pe-6 py-5 flex flex-col gap-5 min-w-0 lg:border-e border-nz-outline-variant/65">
          <span
            aria-hidden="true"
            className="pointer-events-none hidden lg:block absolute inset-y-5 end-0 w-px nz-spine-flow-subtle nz-flow-d1"
          />
          {/* 1. Add a Task (primary action panel) */}
          <section className="relative overflow-hidden p-5 rounded-[var(--nz-radius-md)] bg-nz-surface-low/95 border border-nz-outline-variant/85 flex flex-col gap-3.5">
            <RosetteWatermark className="z-0 absolute -bottom-12 -end-10 w-36 h-36 text-nz-primary opacity-[0.07]" />
            <div className="relative z-10 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Icon name="add_task" size={15} className="text-nz-primary shrink-0" />
                <h2 className="font-display text-[16px] text-nz-on-surface truncate">
                  {isAr ? 'إضافة سريعة' : 'Quick Add'}
                </h2>
              </div>
              <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums shrink-0">
                {isAr ? `${formStep} / ٣` : `Step ${formStep} of 3`}
              </span>
            </div>

            {formStep === 1 && (
              <div className="relative z-10 flex flex-col gap-3">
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
                  className="nz-input-field w-full px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/80 focus:outline-none"
                />
                <div className="flex items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1 p-0.5 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant">
                    {(['low', 'medium', 'high'] as TaskPriority[]).map((p) => (
                      <button
                        key={p}
                        type="button"
                        aria-pressed={draftPriority === p}
                        onClick={() => setDraftPriority(p)}
                        className={`nz-choice-btn px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] capitalize ${
                          draftPriority === p
                            ? 'bg-nz-surface-highest text-nz-primary font-semibold'
                            : 'text-nz-on-surface-variant'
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
                    className="nz-btn-glow px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold shrink-0"
                  >
                    {isAr ? 'التالي' : 'Next'}
                  </button>
                </div>
              </div>
            )}

            {formStep === 2 && (
              <div className="relative z-10 flex flex-col gap-2.5">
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
                    className="nz-btn-ghost px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[12px] text-nz-on-surface-variant"
                  >
                    {isAr ? 'رجوع' : 'Back'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setFormStep(3)}
                    className="nz-btn-glow px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
                  >
                    {isAr ? 'التالي' : 'Next'}
                  </button>
                </div>
              </div>
            )}

            {formStep === 3 && (
              <div className="relative z-10 flex flex-col gap-2.5">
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
                    className="nz-btn-ghost px-2.5 py-1 rounded-[var(--nz-radius-sm)] font-label text-[12px] text-nz-on-surface-variant"
                  >
                    {isAr ? 'رجوع' : 'Back'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveTask}
                    className="nz-btn-glow px-3.5 py-1.5 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-label text-[12.5px] font-semibold"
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
                  {isAr ? 'ساعات العمل' : 'Work Hours'}
                </h2>
                <span className="font-mono text-[12px] text-nz-primary tabular-nums">
                  {data.workingHours.start}–{data.workingHours.end}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setEditingHours((prev) => !prev)}
                className="nz-link-pill px-2 py-0.5 font-label text-[11.5px] font-medium text-nz-primary shrink-0"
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
                    aria-pressed={active}
                    onClick={() => toggleWorkDay(d.idx)}
                    className={`nz-choice-btn py-1.5 rounded-[var(--nz-radius-sm)] font-label text-[11.5px] font-medium border ${
                      active
                        ? 'bg-nz-primary/14 border-nz-primary/45 text-nz-primary'
                        : 'bg-nz-surface-low/65 border-nz-outline-variant/60 text-nz-on-surface-variant'
                    }`}
                  >
                    {isAr ? d.labelAr : d.label}
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Nazmli Assistant (collapsible secondary utility) */}
          <section
            ref={assistantSectionRef}
            className={`rounded-[var(--nz-radius-md)] border transition-colors flex flex-col ${
              assistantOpen
                ? 'border-nz-primary/45 bg-nz-surface-low/90'
                : 'border-nz-outline-variant/65 bg-nz-surface-low/65'
            }`}
          >
            <div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
              <button
                type="button"
                onClick={() => setAssistantOpen((prev) => !prev)}
                aria-expanded={assistantOpen}
                className="nz-link-pill flex-1 min-w-0 flex items-center gap-2 px-1.5 py-0.5 -mx-1.5 text-start group"
              >
                <span
                  className={`w-6 h-6 rounded-[var(--nz-radius-sm)] border flex items-center justify-center shrink-0 transition-colors ${
                    assistantOpen
                      ? 'bg-nz-primary text-nz-on-primary border-nz-primary'
                      : 'bg-nz-primary/14 border-nz-primary/35 text-nz-primary group-hover:bg-nz-primary group-hover:text-nz-on-primary group-hover:border-nz-primary'
                  }`}
                >
                  <Icon name="ai-assistant" size={14} />
                </span>
                <span className="font-display text-[14.5px] text-nz-on-surface group-hover:text-nz-primary transition-colors truncate">
                  {isAr ? 'اسأل نظملي' : 'Ask Nazmli'}
                </span>
                {!assistantOpen && (
                  <span className="font-body text-[11.5px] text-nz-on-surface-variant/80 truncate hidden sm:inline">
                    {isAr ? '· اسأل أي سؤال أو اكتب أمراً' : '· Ask anything or give commands'}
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
                    className="nz-btn-secondary inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest border border-nz-outline-variant/75 font-label text-[11px] text-nz-primary hover:text-nz-primary"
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
                    className="nz-icon-btn-danger inline-flex items-center justify-center w-6 h-6 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant"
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
                  className="nz-icon-btn inline-flex items-center justify-center w-6 h-6 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant"
                >
                  <Icon name={assistantOpen ? 'chevron_up' : 'chevron_down'} size={14} />
                </button>
              </div>
            </div>

            {assistantOpen && (
              <div className="px-3.5 pb-3.5 pt-2 border-t border-nz-outline-variant/50 flex flex-col gap-2.5">
                {/* Scrollable chat transcript with clickable follow-up actions */}
                <div
                  ref={chatScrollRef}
                  className="max-h-[300px] min-h-[96px] overflow-y-auto overscroll-contain flex flex-col gap-2 pe-1"
                >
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
                        <div>{entry.message}</div>
                        {entry.who === 'bot' && entry.actions && entry.actions.length > 0 && (
                          <div className="mt-2 pt-2 border-t border-nz-outline-variant/40 flex flex-wrap gap-1.5">
                            {entry.actions.map((act, actionIdx) => (
                              <button
                                key={`${act.label}-${actionIdx}`}
                                type="button"
                                disabled={assistantThinking}
                                onClick={() => handleAssistantAction(act)}
                                className={
                                  act.kind === 'primary'
                                    ? 'nz-btn-glow px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-primary text-nz-on-primary font-label text-[11px] font-semibold'
                                    : act.kind === 'danger'
                                      ? 'px-2.5 py-1 rounded-[var(--nz-radius-sm)] bg-nz-error/14 border border-nz-error/35 text-nz-error hover:bg-nz-error/22 transition-colors font-label text-[11px] font-semibold'
                                      : 'nz-glow-chip px-2 py-1 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant/70 font-label text-[11px] text-nz-on-surface hover:text-nz-primary'
                                }
                              >
                                {act.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                  {assistantThinking && (
                    <div className="flex justify-start">
                      <div className="px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest/80 border border-nz-outline-variant/50 flex items-center gap-1.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-nz-primary/70 animate-pulse" />
                        <span className="w-1.5 h-1.5 rounded-full bg-nz-primary/70 animate-pulse [animation-delay:150ms]" />
                        <span className="w-1.5 h-1.5 rounded-full bg-nz-primary/70 animate-pulse [animation-delay:300ms]" />
                      </div>
                    </div>
                  )}
                </div>

                {/* Context-aware quick command chips */}
                <div className="flex flex-wrap gap-1.5">
                  {(() => {
                    const overdueCount = data.tasks.filter(
                      (t) => !t.completed && !t.failed && t.dueDate && t.dueDate < todayISO
                    ).length;
                    const chips: Array<{ label: string; cmd: string }> = isAr
                      ? [
                          { label: 'رتب يومي', cmd: 'رتب يومي' },
                          { label: 'مهمتي القادمة', cmd: 'ما مهمتي القادمة؟' },
                          ...(unscheduledForSelected.length > 0
                            ? [{ label: `جدولة تلقائية (${unscheduledForSelected.length})`, cmd: 'جدولة تلقائية' }]
                            : []),
                          ...(overdueCount > 0
                            ? [{ label: `متأخرة (${overdueCount})`, cmd: 'اعرض المتأخر' }]
                            : []),
                          { label: 'عاداتي', cmd: 'عاداتي' },
                          { label: 'إنجازي', cmd: 'إنجازي' },
                          ...(data.preferences.islamicMode
                            ? [{ label: 'الصلوات', cmd: 'مواقيت الصلاة' }]
                            : []),
                          { label: 'مساعدة', cmd: 'مساعدة' },
                        ]
                      : [
                          { label: 'Plan my day', cmd: 'Plan my day' },
                          { label: "What's next?", cmd: "What's next?" },
                          ...(unscheduledForSelected.length > 0
                            ? [{ label: `Auto-schedule (${unscheduledForSelected.length})`, cmd: 'auto-schedule today' }]
                            : []),
                          ...(overdueCount > 0
                            ? [{ label: `Overdue (${overdueCount})`, cmd: 'show overdue tasks' }]
                            : []),
                          { label: 'Habits', cmd: 'show my habits' },
                          { label: 'Progress', cmd: 'my progress' },
                          ...(data.preferences.islamicMode
                            ? [{ label: 'Prayers', cmd: 'all prayers' }]
                            : []),
                          { label: 'Help', cmd: 'help' },
                        ];
                    return chips.slice(0, 6).map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => void runAssistantPrompt(chip.cmd)}
                        disabled={assistantThinking}
                        className="nz-glow-chip px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-lowest/80 border border-nz-outline-variant/60 font-label text-[11px] text-nz-on-surface-variant hover:text-nz-primary"
                      >
                        {chip.label}
                      </button>
                    ));
                  })()}
                </div>

                <form onSubmit={handleAssistantSubmit} className="flex items-center gap-2">
                  <input
                    ref={assistantInputRef}
                    type="text"
                    value={assistantInput}
                    onChange={(e) => setAssistantInput(e.target.value)}
                    onKeyDown={handleAssistantKeyDown}
                    placeholder={
                      isAr
                        ? 'اسأل عن مهامك وجدولك أو اكتب أمراً (مثل: أضف أحياء بكرة)...'
                        : 'Ask about tasks, schedule, or planning (e.g. “Add bio 5pm”)...'
                    }
                    className="nz-input-field flex-1 min-w-0 px-3 py-2 rounded-[var(--nz-radius)] bg-nz-surface-lowest border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant/75 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label={isAr ? 'إرسال' : 'Send prompt'}
                    disabled={assistantThinking}
                    className="nz-btn-glow w-9 h-9 rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary flex items-center justify-center shrink-0"
                  >
                    {assistantThinking ? <span className="text-xs">…</span> : <Icon name="send" size={14} />}
                  </button>
                </form>
                <p className="font-body text-[10.5px] leading-snug text-nz-on-surface-variant/75">
                  {assistantThinking
                    ? (isAr ? 'جاري التفكير...' : 'Thinking...')
                    : (isAr ? 'استخدم ↑↓ لاسترجاع الرسائل السابقة.' : 'Use ↑↓ to recall previous messages.')}
                </p>
              </div>
            )}
          </section>

          {/* 4. Unscheduled Tasks (calm, unboxed hairline anchor balancing the left column baseline) */}
          <section className="pt-3.5 border-t border-nz-outline-variant/65 flex-1 flex flex-col gap-2 min-w-0">
            <div className="flex items-center justify-between gap-2 min-w-0">
              <div className="flex items-baseline gap-2 min-w-0">
                <h2 className="font-display text-[15px] text-nz-on-surface truncate">
                  {isAr ? 'بلا وقت' : 'Unplanned'}
                </h2>
                {unscheduledTasks.totalCount > 0 && (
                  <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums shrink-0">
                    {unscheduledTasks.totalCount}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                {unscheduledForSelected.length > 0 && (
                  <button
                    type="button"
                    onClick={autoScheduleForSelectedDate}
                    className="nz-glow-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-primary/12 border border-nz-primary/30 font-label text-[11px] font-semibold text-nz-primary hover:bg-nz-primary/20"
                  >
                    <Icon name="bolt" size={11} />
                    <span>{isAr ? 'جدولة تلقائية' : 'Auto-schedule'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => openAddTaskModal(selectedDate)}
                  className="nz-link-pill px-2 py-0.5 inline-flex items-center gap-1 font-label text-[11.5px] font-medium text-nz-primary shrink-0"
                >
                  <Icon name="add" size={12} />
                  <span>{isAr ? 'إضافة' : 'Add'}</span>
                </button>
              </div>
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
                      className={`nz-row-glow py-2 px-1.5 -mx-1.5 rounded-[var(--nz-radius)] flex items-center justify-between gap-2 min-w-0 cursor-grab active:cursor-grabbing ${
                        dragTaskId === t.id ? 'opacity-50 bg-nz-surface' : 'hover:bg-nz-surface/45'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          aria-label={isAr ? 'إتمام المهمة' : 'Complete task'}
                          className="nz-dot-glow w-3.5 h-3.5 rounded-full border border-nz-outline hover:border-nz-primary hover:bg-nz-primary/15 shrink-0 flex items-center justify-center"
                        />
                        <button
                          type="button"
                          onClick={() => setTaskDetailsId(t.id)}
                          className="nz-link-pill min-w-0 flex-1 px-1.5 py-0.5 -mx-1.5 font-body text-[12.5px] text-nz-on-surface hover:text-nz-primary truncate text-start"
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
        <div className="lg:col-span-7 lg:ps-6 py-5 flex flex-col gap-4 min-w-0">
          {/* Monthly Calendar (compact vertical rhythm so agenda sits closer to the fold) */}
          <section className="flex flex-col gap-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[19px] text-nz-on-surface truncate">{calendarData.monthLabel}</h2>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setMonthOffset((m) => m - 1)}
                  aria-label={isAr ? 'الشهر السابق' : 'Previous month'}
                  className="nz-icon-btn nz-icon-nudge-start w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant/80 flex items-center justify-center text-nz-on-surface-variant"
                >
                  <Icon name="chevron_left" size={14} className="rtl:rotate-180" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMonthOffset(0);
                    setSelectedDate(todayISO);
                  }}
                  className="nz-btn-secondary px-2.5 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant/80 font-label text-[11.5px] text-nz-on-surface-variant"
                >
                  {isAr ? 'اليوم' : 'Today'}
                </button>
                <button
                  type="button"
                  onClick={() => setMonthOffset((m) => m + 1)}
                  aria-label={isAr ? 'الشهر التالي' : 'Next month'}
                  className="nz-icon-btn nz-icon-nudge-end w-7 h-7 rounded-[var(--nz-radius-sm)] bg-nz-surface-low border border-nz-outline-variant/80 flex items-center justify-center text-nz-on-surface-variant"
                >
                  <Icon name="chevron_right" size={14} className="rtl:rotate-180" />
                </button>
              </div>
            </div>

            <div className="w-full rounded-[var(--nz-radius-md)] border border-nz-outline-variant/70 bg-nz-surface-low overflow-hidden">
              <div className="relative grid grid-cols-7 bg-nz-surface/75 border-b border-nz-outline-variant/60">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-0 -bottom-px h-px nz-line-flow-subtle nz-flow-d1"
                />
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
                      className={`group h-[46px] sm:h-[52px] xl:h-[56px] 2xl:h-[62px] w-full flex flex-col items-center justify-center gap-1 transition-all duration-150 relative focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-nz-primary ${
                        isDropTarget
                          ? 'bg-nz-primary/20 ring-2 ring-inset ring-nz-primary'
                          : isSelected
                            ? 'bg-nz-primary/14 ring-1 ring-inset ring-nz-primary/70 hover:bg-nz-primary/18'
                            : isToday
                              ? 'bg-nz-surface-high/90 hover:bg-nz-surface-high hover:ring-1 hover:ring-inset hover:ring-nz-primary/55'
                              : cell.inMonth
                                ? 'bg-nz-surface-low hover:bg-nz-surface-high/75 hover:ring-1 hover:ring-inset hover:ring-nz-primary/50'
                                : 'bg-nz-surface-lowest/75 hover:bg-nz-surface-low hover:ring-1 hover:ring-inset hover:ring-nz-primary/40'
                      }`}
                    >
                      <span
                        className={`font-mono text-[12.5px] tabular-nums leading-none flex items-center justify-center transition-colors ${
                          isToday
                            ? isSelected
                              ? 'w-6 h-6 rounded-full bg-nz-primary text-nz-on-primary font-bold'
                              : 'w-6 h-6 rounded-full ring-1 ring-inset ring-nz-primary text-nz-primary font-semibold'
                            : isSelected
                              ? 'text-nz-primary font-bold'
                              : cell.inMonth
                                ? 'text-nz-on-surface font-medium group-hover:text-nz-primary'
                                : 'text-nz-outline/65 group-hover:text-nz-on-surface-variant'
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
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-0.5 font-label text-[11px] text-nz-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-nz-primary" />
                {isAr ? 'مفتوحة' : 'Open'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-nz-secondary" />
                {isAr ? 'أولوية عالية' : 'High priority'}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-nz-outline/75" />
                {isAr ? 'مكتملة' : 'Done'}
              </span>
              {data.preferences.islamicMode && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-gold/75" />
                  {isAr ? 'الجمعة' : "Jumu'ah"}
                </span>
              )}
            </div>
          </section>

          {/* Selected Day Agenda & Open Time Window */}
          <section className="flex-1 pt-3 border-t border-nz-outline-variant/70 flex flex-col gap-2.5 min-w-0">
            <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
              <div className="flex items-baseline gap-2 min-w-0 flex-wrap">
                <h3 className="font-display text-[17px] text-nz-on-surface truncate">
                  {isAr ? `خطة ${selectedDateLabel}` : `${selectedDateLabel} Plan`}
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
                    className="nz-link-pill px-2 py-0.5 inline-flex items-center gap-1 font-label text-[11.5px] font-medium text-nz-on-surface-variant hover:text-nz-primary"
                  >
                    <Icon name="add" size={13} />
                    <span>{isAr ? 'جدولة' : 'Schedule'}</span>
                  </button>
                )}
              </div>
            </div>

            {data.preferences.islamicMode && (
              <div className="flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2 text-[11px] font-label text-nz-on-surface-variant">
                  <span className="inline-flex items-center gap-1.5">
                    <Icon name="mosque" size={12} className="text-gold shrink-0" />
                    <span>
                      {isAr
                        ? 'اضغط على صلاة أو اسحب مهمة للجدولة بعدها'
                        : 'Click a prayer or drop a task to schedule after it'}
                    </span>
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5">
                  {selectedDayPrayerSlots.map((p) => {
                    const isDrop = dropPrayerKey === p.key;
                    const isNextToday = selectedDate === todayISO && prayers.nextPrayer.key === p.key;
                    return (
                      <button
                        key={p.key}
                        type="button"
                        onClick={() => openAddTaskModal(selectedDate, p.afterTime)}
                        onDragOver={(e) => {
                          e.preventDefault();
                          if (dropPrayerKey !== p.key) setDropPrayerKey(p.key);
                        }}
                        onDragLeave={() => {
                          if (dropPrayerKey === p.key) setDropPrayerKey(null);
                        }}
                        onDrop={(e) => {
                          e.preventDefault();
                          const taskId = e.dataTransfer.getData('text/plain') || dragTaskId;
                          setDropPrayerKey(null);
                          setDragTaskId(null);
                          if (!taskId) return;
                          const task = data.tasks.find((item) => item.id === taskId);
                          if (!task) return;
                          const prevDate = task.dueDate;
                          const prevTime = task.startTime;
                          updateTask(taskId, { dueDate: selectedDate, startTime: p.afterTime });
                          showToast(
                            isAr
                              ? `تمت جدولة "${task.title}" بعد ${p.label} (${p.afterTime})`
                              : `Scheduled "${task.title}" after ${p.label} (${p.afterTime})`,
                            'success',
                            {
                              undoLabel: isAr ? 'تراجع' : 'Undo',
                              onUndo: () => updateTask(taskId, { dueDate: prevDate, startTime: prevTime }),
                            }
                          );
                        }}
                        title={
                          isAr
                            ? `إضافة مهمة بعد ${p.label} (${p.afterTime})`
                            : `Schedule task after ${p.label} (${p.afterTime})`
                        }
                        className={`nz-btn-gold px-2 py-1.5 rounded-[var(--nz-radius-sm)] border text-start flex flex-col gap-0.5 ${
                          isDrop
                            ? 'bg-gold/18 border-gold ring-1 ring-inset ring-gold/60'
                            : isNextToday
                              ? 'bg-gold/[0.08] border-gold/55 hover:border-gold'
                              : p.isLogged
                                ? 'bg-nz-primary/10 border-nz-primary/35 hover:border-nz-primary'
                                : 'bg-nz-surface-low border-nz-outline-variant/65 hover:border-gold/55 hover:bg-gold/[0.06]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1 min-w-0">
                          <span className={`font-label text-[10.5px] font-medium truncate ${p.isLogged ? 'text-nz-primary' : 'text-gold'}`}>
                            {p.label}
                          </span>
                          {p.isLogged && <Icon name="check" size={10} strokeWidth={2.8} className="text-nz-primary shrink-0" />}
                        </div>
                        <span className="font-mono text-[11.5px] font-semibold text-nz-on-surface tabular-nums leading-tight">
                          {p.time}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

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
                    : 'Schedule a task for this date, pick a prayer slot above, or drag one onto any day.'
                }
                actionLabel={isAr ? 'جدولة مهمة' : 'Schedule task'}
                actionIcon="add"
                onAction={() => openAddTaskModal(selectedDate)}
              />
            ) : (
              <div className="divide-y divide-nz-outline-variant/55">
                {selectedAgenda.map((t) => {
                  const overlapPrayer = getOverlappingPrayer(t);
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
                        setDropPrayerKey(null);
                      }}
                      className={`nz-row-glow group py-2.5 px-2 rounded-[var(--nz-radius)] flex items-center justify-between gap-2.5 min-w-0 cursor-grab active:cursor-grabbing ${
                        dragTaskId === t.id ? 'opacity-50 bg-nz-surface' : 'hover:bg-nz-surface/55'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <Icon name="grip_vertical" size={13} className="text-nz-outline shrink-0 hidden sm:block" />
                        <button
                          type="button"
                          onClick={() => toggleTask(t.id)}
                          aria-label={t.completed ? (isAr ? 'إلغاء الإتمام' : 'Mark incomplete') : (isAr ? 'إتمام المهمة' : 'Complete task')}
                          className={`nz-dot-glow w-4 h-4 rounded-full border shrink-0 flex items-center justify-center ${
                            t.completed
                              ? 'nz-dot-checked-glow bg-nz-primary border-nz-primary text-nz-on-primary'
                              : 'border-nz-outline hover:border-nz-primary hover:bg-nz-primary/15'
                          }`}
                        >
                          {t.completed && <Icon name="check" size={10} />}
                        </button>
                        <span className="font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums w-11 shrink-0">
                          {t.startTime ?? (isAr ? 'مرنة' : 'Flex')}
                        </span>
                        <div className="min-w-0 flex-1 flex flex-col">
                          <button
                            type="button"
                            onClick={() => setTaskDetailsId(t.id)}
                            className={`nz-link-pill min-w-0 px-1.5 py-0.5 -mx-1.5 font-body text-[13.5px] truncate text-start ${
                              t.completed ? 'line-through text-nz-on-surface-variant' : 'text-nz-on-surface hover:text-nz-primary'
                            }`}
                          >
                            {t.title}
                          </button>
                          {overlapPrayer && (
                            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] text-gold mt-0.5">
                              <Icon name="warning" size={10} />
                              <span>
                                {isAr
                                  ? `يتقاطع مع ${overlapPrayer.label} (${overlapPrayer.time})`
                                  : `Overlaps ${overlapPrayer.label} (${overlapPrayer.time})`}
                              </span>
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0 font-mono text-[11.5px] text-nz-on-surface-variant tabular-nums">
                        {overlapPrayer && (
                          <button
                            type="button"
                            onClick={() => shiftTaskClearOfPrayer(t)}
                            className="nz-btn-gold px-2 py-0.5 rounded-[var(--nz-radius-sm)] bg-gold/15 border border-gold/40 font-label text-[11px] font-semibold text-gold"
                          >
                            {isAr ? 'إزاحة' : 'Shift'}
                          </button>
                        )}
                        {!t.completed && !t.failed && (
                          <button
                            type="button"
                            onClick={() => {
                              setTimerTaskId(t.id);
                              setActiveView('pomodoro');
                            }}
                            title={isAr ? 'بدء جلسة تركيز' : 'Focus on this task'}
                            aria-label={isAr ? 'بدء جلسة تركيز' : 'Focus on this task'}
                            className="nz-icon-btn opacity-0 group-hover:opacity-100 focus:opacity-100 w-6 h-6 rounded-[var(--nz-radius-sm)] bg-nz-primary/14 border border-transparent text-nz-primary flex items-center justify-center"
                          >
                            <Icon name="play_arrow" size={12} />
                          </button>
                        )}
                        {t.priority === 'high' && !t.completed && !t.failed && (
                          <span className="w-1.5 h-1.5 rounded-full bg-nz-secondary shrink-0" title={isAr ? 'أولوية عالية' : 'High priority'} />
                        )}
                        <span>{t.durationMin}{isAr ? 'د' : 'm'}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
