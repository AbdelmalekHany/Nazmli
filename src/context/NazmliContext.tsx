import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CURATED_AYAT,
  CURATED_AZKAR,
  CURATED_DUAA,
  DEFAULT_HABIT_LISTS,
  DEFAULT_PREFERENCES,
  TASBIH_PHRASES,
  cadenceToMinutes,
  clampCustomCadenceMinutes,
  computeLevelFromXP,
  createInitialData,
  getTodayISO,
  getWeekStartISO,
  offsetDateISO,
} from '../data/defaults';
import type {
  ActivityEntry,
  AppDataState,
  AyahItem,
  AzkarItem,
  DhikrPhrase,
  DuaaItem,
  FocusSession,
  HabitItem,
  HabitList,
  NotificationAction,
  NotificationItem,
  PopupNotificationKind,
  PrayerKey,
  PrayerSchedule,
  PreferencesState,
  QueuedNotification,
  RepeatRule,
  TaskCategory,
  TaskItem,
  ViewId,
  WindowsPopupKind,
  WorkingHoursConfig,
} from '../types/nazmli';
import {
  isLongPrayerSound,
  playAlarmTone,
  playPrayerPreview,
  playSubtleTick,
  playVoiceCue,
  stopPrayerPreview,
} from '../utils/audio';
import { emitCelebration } from '../utils/celebrations';
import { getHabitWeeklyTarget, isHabitScheduledOnDate, normalizeScheduledDays } from '../utils/habits';
import { normalizeDesktopIslandCollapsedContent } from '../utils/islandPill';
import {
  clearExternalPopupQueue,
  dispatchExternalPopup,
  getBrowserNotificationPermission,
  getNotificationPermissionState,
  getDesktopFullscreenState,
  isNativeHostAvailable,
  isWithinQuietHours,
  requestBrowserNotificationPermission,
  sendBrowserSystemNotification,
  setDesktopTaskbarBadge,
  subscribeToHostEvents,
  syncAutoStartWithHost,
  syncFocusTimerWithHost,
  syncScheduleWithHost,
  triggerDesktopFullscreenAction,
  triggerDesktopWindowAction,
} from '../utils/desktopBridge';
import {
  addQuickNoteItem,
  buildTaskFromNoteText,
  deleteQuickNoteItem,
  loadQuickNotesStore,
  subscribeQuickNotes,
  toggleQuickNotePinItem,
  type QuickNoteItem,
} from '../utils/quickNotes';
import {
  CATCHUP_WINDOW_MS,
  collectTodayScheduledEvents,
  formatHHMM,
  getDurationForPopupKind,
  getNextTimerDelayMs,
  getPriorityForPopupKind,
  loadFiredEvents,
  persistFiredEvents,
} from '../utils/notificationScheduler';
import {
  analyzeDayCompanionState,
  buildDayOrganizationPlan,
  loadProactiveTracker,
  muteProactiveToday,
  persistProactiveTracker,
  recordNudgeActed,
  recordNudgeDismissed,
  recordNudgeFired,
  selectProactiveNudge,
  snoozeProactiveTopic,
  type DayCompanionAnalysis,
  type DayOrganizationPlan,
  type ProactiveTrackerState,
} from '../utils/proactiveCompanion';
import { calculatePrayerTimes } from '../utils/prayerTimes';
import { localizePrayerName } from '../utils/i18n';
import { resolveThemeTokens } from '../utils/theme';

const STORAGE_KEY = 'nazmli_desktop_state_v2';
const AUTO_BACKUP_KEY = 'nazmli_desktop_auto_backup_latest';

export type TimerMode = 'focus' | 'short-break' | 'long-break';

export interface ToastMessage {
  id: string;
  message: string;
  kind?: 'success' | 'info' | 'warning' | 'level-up';
  undoLabel?: string;
  onUndo?: () => void;
  subtitle?: string;
}

export function timeStringToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

interface NazmliContextValue {
  data: AppDataState;
  activeView: ViewId;
  setActiveView: (view: ViewId) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (collapsed: boolean) => void;
  commandOpen: boolean;
  setCommandOpen: (open: boolean) => void;
  trayMinimized: boolean;
  setTrayMinimized: (min: boolean) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
  prayers: PrayerSchedule;
  nowMinutes: number;
  pendingCount: number;
  todayPendingCount: number;
  levelInfo: ReturnType<typeof computeLevelFromXP>;
  notificationPermission: ReturnType<typeof getNotificationPermissionState>;

  // Live midnight-rolled-over today ISO string (YYYY-MM-DD)
  todayISO: string;

  // Modals & cross-view actions
  taskDetailsId: string | null;
  setTaskDetailsId: (id: string | null) => void;
  addTaskModalOpen: boolean;
  setAddTaskModalOpen: (open: boolean) => void;
  addTaskDefaultDate: string | null;
  addTaskDefaultStartTime: string | null;
  openAddTaskModal: (defaultDate?: string, defaultStartTime?: string) => void;
  dailyReviewOpen: boolean;
  setDailyReviewOpen: (open: boolean) => void;
  habitCalendarId: string | null;
  setHabitCalendarId: (id: string | null) => void;
  setupModalOpen: boolean;
  setSetupModalOpen: (open: boolean) => void;
  guideOpen: boolean;
  setGuideOpen: (open: boolean) => void;
  startGuide: () => void;
  completeGuide: () => void;
  popupPreviewKind: WindowsPopupKind | null;
  setPopupPreviewKind: (kind: WindowsPopupKind | null) => void;
  plannerAssistantFocusTick: number;
  focusPlannerAssistant: () => void;

  // Live shared Pomodoro timer state
  timerMode: TimerMode;
  timerDurationMin: number;
  timerSecondsLeft: number;
  timerRunning: boolean;
  timerTaskId: string;
  setTimerTaskId: (id: string) => void;
  setTimerDurationMin: (min: number) => void;
  setPomodoroDurations: (focusMin: number, shortMin: number, longMin: number) => void;
  toggleTimerRunning: () => void;
  resetTimer: () => void;
  switchTimerMode: (mode: TimerMode) => void;
  startFocusSession: () => void;
  pauseFocusSession: () => void;
  extendTimerMinutes: (deltaMin?: number) => void;
  completeTimerSession: (manualEarly?: boolean) => void;

  isFocusing: boolean;
  isFullscreen: boolean;
  switchThemeMode: (mode: 'dark' | 'light') => void;

  updatePreferences: (patch: Partial<PreferencesState>) => void;
  resetPreferences: () => void;
  completeOnboarding: (patch: Partial<PreferencesState>) => void;
  skipOnboarding: () => void;

  addTask: (task: Omit<TaskItem, 'id' | 'completed'>, opts?: { silent?: boolean }) => TaskItem;
  updateTask: (id: string, patch: Partial<TaskItem>) => void;
  toggleTask: (id: string, opts?: { silent?: boolean }) => void;
  markTaskFailed: (id: string) => void;
  snoozeTask: (id: string, days?: number) => void;
  duplicateTask: (id: string) => TaskItem | null;
  deleteTask: (id: string, opts?: { silent?: boolean }) => void;
  clearCompletedTasks: (opts?: { silent?: boolean }) => void;
  batchCompleteTasks: (ids: string[]) => void;
  batchMoveTasksToToday: (ids: string[]) => void;
  batchClearFailedTasks: (ids: string[]) => void;
  batchDeleteTasks: (ids: string[]) => void;
  replaceTasks: (tasks: TaskItem[]) => void;
  restoreDataSnapshot: (snapshot: AppDataState) => void;
  carryOverTasksToTomorrow: (taskIds?: string[], opts?: { silent?: boolean }) => void;
  toggleTaskSubtask: (taskId: string, subtaskId: string) => void;
  addTaskSubtask: (taskId: string, title: string) => void;
  deleteTaskSubtask: (taskId: string, subtaskId: string) => void;

  addHabit: (
    name: string,
    nameAr: string,
    category: TaskCategory,
    targetPerWeek: number,
    listId: string,
    spiritual?: boolean,
    scheduledDays?: number[],
    opts?: { silent?: boolean }
  ) => void;
  updateHabitSchedule: (
    id: string,
    patch: { targetPerWeek?: number; scheduledDays?: number[] | null }
  ) => void;
  addHabitPresets: (
    presets: Array<{ name: string; nameAr: string; category: TaskCategory; targetPerWeek: number; spiritual?: boolean }>,
    listId: string,
    options?: { silent?: boolean }
  ) => number;
  toggleHabitDate: (id: string, date: string, opts?: { silent?: boolean }) => void;
  deleteHabit: (id: string) => void;
  addHabitList: (name: string) => HabitList;
  renameHabitList: (id: string, name: string) => void;
  deleteHabitList: (id: string) => void;

  updateWorkingHours: (patch: Partial<WorkingHoursConfig>) => void;

  togglePrayerLogged: (key: PrayerKey, opts?: { silent?: boolean }) => void;

  logFocusSession: (session: Omit<FocusSession, 'id' | 'completedAt' | 'date'>) => void;

  tapTasbih: () => void;
  resetTasbih: () => void;
  setTasbihTarget: (target: 33 | 99 | 100) => void;
  cycleTasbihPhrase: (step?: 1 | -1) => void;
  setTasbihPhrase: (index: number) => void;

  allAyat: AyahItem[];
  allAzkar: AzkarItem[];
  allDuaa: DuaaItem[];
  allDhikrPhrases: DhikrPhrase[];
  addCustomAyah: (item: Omit<AyahItem, 'id' | 'custom'>) => void;
  deleteCustomAyah: (id: string) => void;
  addCustomAzkar: (item: Omit<AzkarItem, 'id' | 'custom'>) => void;
  deleteCustomAzkar: (id: string) => void;
  addCustomDuaa: (item: Omit<DuaaItem, 'id' | 'custom'>) => void;
  deleteCustomDuaa: (id: string) => void;
  addCustomDhikr: (item: Omit<DhikrPhrase, 'id' | 'custom'>) => void;
  deleteCustomDhikr: (id: string) => void;

  shortcutsOpen: boolean;
  setShortcutsOpen: (open: boolean) => void;
  quickNotesOpen: boolean;
  setQuickNotesOpen: (open: boolean | ((prev: boolean) => boolean)) => void;

  setEveningReviewNote: (note: string) => void;

  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  pushNotification: (
    title: string,
    body: string,
    kind?: NotificationItem['kind'],
    sendExternal?: boolean,
    opts?: {
      eventId?: string;
      popupKind?: PopupNotificationKind;
      timestamp?: string;
      durationMs?: number;
      actions?: NotificationAction[];
      onAction?: (actionId: string) => void;
      skipIfNativeScheduled?: boolean;
      force?: boolean;
    }
  ) => Promise<void>;
  triggerAyahNow: () => Promise<void>;
  triggerAzkarNow: () => Promise<void>;
  triggerDuaaNow: () => Promise<void>;
  sendAyahItemNow: (item: AyahItem) => Promise<void>;
  sendAzkarItemNow: (item: AzkarItem) => Promise<void>;
  sendDuaaItemNow: (item: DuaaItem) => Promise<void>;
  requestOSNotifications: () => Promise<void>;
  browserNotificationPermission: NotificationPermission | 'unsupported';
  enableBrowserNotifications: () => Promise<NotificationPermission | 'unsupported'>;

  // Proactive Day Companion & Organizer
  dayCompanion: DayCompanionAnalysis;
  dayOrganizationPlan: DayOrganizationPlan;
  proactiveMutedToday: boolean;
  organizeDayWithPlan: (opts?: { includeOverflowTomorrow?: boolean }) => number;
  triggerProactiveCheckInNow: () => Promise<boolean>;
  muteProactiveNudgesToday: () => void;
  unmuteProactiveNudgesToday: () => void;

  exportBackupJSON: () => string;
  downloadBackupFile: () => void;
  copyBackupToClipboard: () => Promise<void>;
  inspectBackupJSON: (raw: string) => { ok: true; tasksCount: number; habitsCount: number; sessionsCount: number; savedAt?: string; data: Partial<AppDataState> } | { ok: false; error: string };
  applyParsedBackup: (payload: Partial<AppDataState>) => void;
  restoreBackupFromJSON: (raw: string) => { ok: boolean; error?: string };

  handleWindowControl: (action: 'minimize' | 'maximize' | 'close') => void;
  toggleFullscreen: () => void;

  // Single-slot floating notification queue
  activeNotification: QueuedNotification | null;
  queuedNotificationCount: number;
  popupPhase: 'entering' | 'visible' | 'exiting' | null;
  enqueueNotification: (input: {
    eventId?: string;
    title: string;
    body?: string;
    subtitle?: string;
    kind: PopupNotificationKind;
    timestamp?: string;
    durationMs?: number;
    priority?: number;
    actions?: NotificationAction[];
    undoLabel?: string;
    onUndo?: () => void;
    onAction?: (actionId: string) => void;
    forceInApp?: boolean;
  }) => void;
  dismissActiveNotification: () => void;
  clearNotificationQueue: () => void;
  triggerPopupAction: (actionId: string) => void;

  toasts: ToastMessage[];
  showToast: (message: string, kind?: ToastMessage['kind'], opts?: { undoLabel?: string; onUndo?: () => void; subtitle?: string }) => void;
  dismissToast: (id: string) => void;
}

const NazmliContext = createContext<NazmliContextValue | null>(null);

function migrateState(parsed: Partial<AppDataState>): AppDataState {
  const initial = createInitialData();
  const resolvedIslamicMode =
    typeof parsed.preferences?.islamicMode === 'boolean'
      ? parsed.preferences.islamicMode
      : DEFAULT_PREFERENCES.islamicMode;
  const resolvedShowTasbih =
    typeof parsed.preferences?.showTasbih === 'boolean'
      ? parsed.preferences.showTasbih
      : DEFAULT_PREFERENCES.showTasbih;
  const resolvedIslandCollapsedContent = normalizeDesktopIslandCollapsedContent(
    parsed.preferences?.desktopIslandCollapsedContent,
    resolvedIslamicMode,
    resolvedShowTasbih
  );
  const habitLists = Array.isArray(parsed.habitLists) && parsed.habitLists.length > 0 ? parsed.habitLists : DEFAULT_HABIT_LISTS.map((l) => ({ ...l }));
  const validListIds = new Set(habitLists.map((l) => l.id));
  const habits = Array.isArray(parsed.habits)
    ? parsed.habits.map((h) => {
        const scheduledDays = normalizeScheduledDays(h.scheduledDays);
        return {
          ...h,
          scheduledDays,
          targetPerWeek: scheduledDays ? scheduledDays.length : Math.max(1, Math.min(7, h.targetPerWeek || 7)),
          listId: h.listId && validListIds.has(h.listId) ? h.listId : h.spiritual ? 'islamic' : habitLists[0]?.id ?? 'general',
        };
      })
    : initial.habits;

  return {
    ...initial,
    ...parsed,
    preferences: {
      ...DEFAULT_PREFERENCES,
      ...(parsed.preferences ?? {}),
      secondaryColorMode:
        parsed.preferences?.secondaryColorUserSet && parsed.preferences?.secondaryColorMode === 'custom'
          ? 'custom'
          : 'auto',
      secondaryColorUserSet: Boolean(parsed.preferences?.secondaryColorUserSet),
      showTasbih:
        typeof parsed.preferences?.showTasbih === 'boolean'
          ? parsed.preferences.showTasbih
          : DEFAULT_PREFERENCES.showTasbih,
      sidebarWidth:
        typeof parsed.preferences?.sidebarWidth === 'number' &&
        Number.isFinite(parsed.preferences.sidebarWidth)
          ? Math.round(Math.max(200, Math.min(360, parsed.preferences.sidebarWidth)))
          : undefined,
      desktopIslandDockTop: Boolean(parsed.preferences?.desktopIslandDockTop),
      desktopIslandCollapsedContent: resolvedIslandCollapsedContent,
      bgStyle:
        (parsed.preferences?.bgStyle as string) === 'aurora'
          ? 'waves'
          : (parsed.preferences?.bgStyle ?? DEFAULT_PREFERENCES.bgStyle),
      ayahCustomMinutes: clampCustomCadenceMinutes(parsed.preferences?.ayahCustomMinutes ?? DEFAULT_PREFERENCES.ayahCustomMinutes),
      azkarCustomMinutes: clampCustomCadenceMinutes(parsed.preferences?.azkarCustomMinutes ?? DEFAULT_PREFERENCES.azkarCustomMinutes),
      duaaCustomMinutes: clampCustomCadenceMinutes(parsed.preferences?.duaaCustomMinutes ?? DEFAULT_PREFERENCES.duaaCustomMinutes),
      proactiveCheckInsEnabled:
        typeof parsed.preferences?.proactiveCheckInsEnabled === 'boolean'
          ? parsed.preferences.proactiveCheckInsEnabled
          : DEFAULT_PREFERENCES.proactiveCheckInsEnabled,
      proactivePacing:
        parsed.preferences?.proactivePacing === 'balanced' ? 'balanced' : 'gentle',
      missedTaskFollowUpMin:
        parsed.preferences?.missedTaskFollowUpMin === 15 ||
        parsed.preferences?.missedTaskFollowUpMin === 30
          ? parsed.preferences.missedTaskFollowUpMin
          : 20,
      habitNudgeTime:
        typeof parsed.preferences?.habitNudgeTime === 'string' &&
        /^\d{2}:\d{2}$/.test(parsed.preferences.habitNudgeTime)
          ? parsed.preferences.habitNudgeTime
          : DEFAULT_PREFERENCES.habitNudgeTime,
      browserNotificationsEnabled: Boolean(parsed.preferences?.browserNotificationsEnabled),
    },
    tasbih: { ...initial.tasbih, ...(parsed.tasbih ?? {}) },
    habitLists,
    habits,
    tasks: Array.isArray(parsed.tasks) ? parsed.tasks : initial.tasks,
    sessions: Array.isArray(parsed.sessions) ? parsed.sessions : initial.sessions,
    activityLog: Array.isArray(parsed.activityLog) ? parsed.activityLog : initial.activityLog,
    workingHours: parsed.workingHours && typeof parsed.workingHours === 'object'
      ? { ...initial.workingHours, ...parsed.workingHours }
      : initial.workingHours,
    notifications: Array.isArray(parsed.notifications) ? parsed.notifications : initial.notifications,
    prayedByDate: parsed.prayedByDate && typeof parsed.prayedByDate === 'object' ? parsed.prayedByDate : initial.prayedByDate,
    customAyat: Array.isArray(parsed.customAyat) ? parsed.customAyat : [],
    customAzkar: Array.isArray(parsed.customAzkar) ? parsed.customAzkar : [],
    customDuaa: Array.isArray(parsed.customDuaa) ? parsed.customDuaa : [],
    customDhikrPhrases: Array.isArray(parsed.customDhikrPhrases) ? parsed.customDhikrPhrases : [],
    awardedMilestonesByWeek:
      parsed.awardedMilestonesByWeek && typeof parsed.awardedMilestonesByWeek === 'object'
        ? parsed.awardedMilestonesByWeek
        : {},
    onboardingCompleted: typeof parsed.onboardingCompleted === 'boolean' ? parsed.onboardingCompleted : true,
    guideCompleted:
      typeof parsed.guideCompleted === 'boolean'
        ? parsed.guideCompleted
        : typeof parsed.onboardingCompleted === 'boolean'
          ? parsed.onboardingCompleted
          : true,
    pomodoroFocusMin: typeof parsed.pomodoroFocusMin === 'number' ? parsed.pomodoroFocusMin : 25,
    pomodoroShortMin: typeof parsed.pomodoroShortMin === 'number' ? parsed.pomodoroShortMin : 5,
    pomodoroLongMin: typeof parsed.pomodoroLongMin === 'number' ? parsed.pomodoroLongMin : 15,
  };
}

function getNextRepeatDateISO(baseISO: string, repeat: RepeatRule, workingDays: number[]): string {
  const safeBase = /^\d{4}-\d{2}-\d{2}$/.test(baseISO) ? baseISO : getTodayISO();
  const d = new Date(`${safeBase}T12:00:00`);
  if (repeat === 'weekly') {
    d.setDate(d.getDate() + 7);
  } else if (repeat === 'weekdays') {
    const allowed = workingDays.length > 0 ? new Set(workingDays) : new Set([1, 2, 3, 4, 5]);
    for (let i = 1; i <= 7; i++) {
      d.setDate(d.getDate() + 1);
      if (allowed.has(d.getDay())) break;
    }
  } else {
    d.setDate(d.getDate() + 1);
  }
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const HABIT_WEEKLY_MILESTONES: Array<{ id: string; goal: number; xp: number; labelEn: string; labelAr: string }> = [
  { id: 'w7', goal: 7, xp: 50, labelEn: '7-day rhythm', labelAr: 'إيقاع ٧ أيام' },
  { id: 'w15', goal: 15, xp: 100, labelEn: '15 weekly check-offs', labelAr: '١٥ إنجازاً أسبوعياً' },
  { id: 'w25', goal: 25, xp: 180, labelEn: '25 weekly check-offs', labelAr: '٢٥ إنجازاً أسبوعياً' },
];

function loadState(): AppDataState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialData();
    const parsed = JSON.parse(raw) as Partial<AppDataState>;
    return migrateState(parsed);
  } catch {
    return createInitialData();
  }
}

export function NazmliProvider({ children }: { children: React.ReactNode }) {
  const [data, setData] = useState<AppDataState>(() => loadState());
  const [activeView, setActiveView] = useState<ViewId>('home');
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(
    () => data.preferences.sidebarDefault === 'collapsed'
  );
  const [commandOpen, setCommandOpen] = useState(false);
  const [trayMinimized, setTrayMinimized] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeNotification, setActiveNotification] = useState<QueuedNotification | null>(null);
  const [queuedNotificationCount, setQueuedNotificationCount] = useState(0);
  const [popupPhase, setPopupPhase] = useState<'entering' | 'visible' | 'exiting' | null>(null);

  const queueRef = useRef<QueuedNotification[]>([]);
  const activeNotifRef = useRef<QueuedNotification | null>(null);
  const popupPhaseRef = useRef<'entering' | 'visible' | 'exiting' | null>(null);
  const dismissTimerRef = useRef<number | null>(null);
  const gapTimerRef = useRef<number | null>(null);
  const enterTimerRef = useRef<number | null>(null);

  const [nowTick, setNowTick] = useState(() => Date.now());
  const [notificationPermission, setNotificationPermission] = useState(() => getNotificationPermissionState());
  const [browserNotificationPermission, setBrowserNotificationPermission] = useState(() =>
    getBrowserNotificationPermission()
  );
  const firedEventsRef = useRef<Map<string, number>>(loadFiredEvents());
  const [proactiveTracker, setProactiveTracker] = useState<ProactiveTrackerState>(() =>
    loadProactiveTracker(getTodayISO())
  );
  const proactiveTrackerRef = useRef<ProactiveTrackerState>(proactiveTracker);
  proactiveTrackerRef.current = proactiveTracker;
  const activeProactiveActedRef = useRef<boolean>(false);
  const lastUserActivityAtMsRef = useRef<number>(Date.now());
  const sessionMountedAtMsRef = useRef<number>(Date.now());
  const tabHiddenAtMsRef = useRef<number | null>(null);
  const returnedFromAbsenceRef = useRef<boolean>(false);
  const evaluateProactiveNudgeRef = useRef<(opts?: { nowMs?: number; returnedFromAbsence?: boolean }) => void>(() => {});
  const ayahIndexRef = useRef(0);
  const azkarIndexRef = useRef(0);
  const duaaIndexRef = useRef(0);
  const nextAyahAtRef = useRef<number | null>(null);
  const nextAzkarAtRef = useRef<number | null>(null);
  const nextDuaaAtRef = useRef<number | null>(null);
  const timerEndTimeMsRef = useRef<number | null>(null);
  const actionHandlersRef = useRef<{
    markPrayed: (key: PrayerKey) => void;
    startFocus: () => void;
    startShortBreak: () => void;
    openReview: () => void;
  }>({
    markPrayed: () => {},
    startFocus: () => {},
    startShortBreak: () => {},
    openReview: () => {},
  });

  // Modals & cross-view state
  const [taskDetailsId, setTaskDetailsId] = useState<string | null>(null);
  const [addTaskModalOpen, setAddTaskModalOpen] = useState(false);
  const [addTaskDefaultDate, setAddTaskDefaultDate] = useState<string | null>(null);
  const [addTaskDefaultStartTime, setAddTaskDefaultStartTime] = useState<string | null>(null);
  const [dailyReviewOpen, setDailyReviewOpen] = useState(false);
  const [habitCalendarId, setHabitCalendarId] = useState<string | null>(null);
  const [setupModalOpen, setSetupModalOpen] = useState(() => {
    const autostart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';
    return !data.onboardingCompleted && !autostart;
  });
  const [guideOpen, setGuideOpen] = useState(false);
  const guideLaunchTimerRef = useRef<number | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [quickNotesOpen, setQuickNotesOpen] = useState(false);
  const [popupPreviewKind, setPopupPreviewKind] = useState<WindowsPopupKind | null>(null);
  const [plannerAssistantFocusTick, setPlannerAssistantFocusTick] = useState(0);

  // Shared live Focus timer state — wall-clock endTimeMs ensures exact completion
  const initialFocusMin = data.pomodoroFocusMin ?? 25;
  const [timerMode, setTimerMode] = useState<TimerMode>('focus');
  const [timerDurationMin, setTimerDurationMinState] = useState(initialFocusMin);
  const [timerSecondsLeft, setTimerSecondsLeft] = useState(initialFocusMin * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [timerSyncTick, setTimerSyncTick] = useState(0);
  const [timerTaskId, setTimerTaskId] = useState<string>(() => {
    const first = loadState().tasks.find((t) => !t.completed && !t.failed);
    return first?.id ?? '';
  });

  const isFocusing = timerRunning && timerMode === 'focus';
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const fullscreenSyncIdRef = useRef(0);
  const preFullscreenScreenModeRef = useRef<'windowed' | 'maximized'>(
    data.preferences.screenMode === 'maximized' ? 'maximized' : 'windowed'
  );
  const lastDarkBgRef = useRef<{ hex: string; name: string }>({
    hex: data.preferences.theme === 'dark' ? data.preferences.bgColor : '#071310',
    name: data.preferences.theme === 'dark' ? data.preferences.bgPresetName : 'Velvet Forest',
  });
  const lastLightBgRef = useRef<{ hex: string; name: string }>({
    hex: data.preferences.theme === 'light' ? data.preferences.bgColor : '#F2F9F6',
    name: data.preferences.theme === 'light' ? data.preferences.bgPresetName : 'Soft Mint',
  });
  const themeTransitionMountedRef = useRef(false);
  const themeTransitionTimerRef = useRef<number | null>(null);

  const openAddTaskModal = useCallback((defaultDate?: string, defaultStartTime?: string) => {
    setAddTaskDefaultDate(defaultDate ?? getTodayISO());
    setAddTaskDefaultStartTime(defaultStartTime ?? null);
    setAddTaskModalOpen(true);
  }, []);

  const focusPlannerAssistant = useCallback(() => {
    setActiveView('planner');
    setPlannerAssistantFocusTick((n) => n + 1);
  }, []);

  const clearPopupTimers = useCallback(() => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
      dismissTimerRef.current = null;
    }
    if (enterTimerRef.current !== null) {
      window.clearTimeout(enterTimerRef.current);
      enterTimerRef.current = null;
    }
  }, []);

  const scheduleAutoDismissRef = useRef<(ms: number) => void>(() => {});
  const activateNextRef = useRef<() => void>(() => {});

  const updateProactiveTracker = useCallback((updater: (prev: ProactiveTrackerState) => ProactiveTrackerState) => {
    setProactiveTracker((prev) => {
      const next = updater(prev);
      proactiveTrackerRef.current = next;
      persistProactiveTracker(next);
      return next;
    });
  }, []);

  const dismissActiveNotification = useCallback(() => {
    const active = activeNotifRef.current;
    if (!active || popupPhaseRef.current === 'exiting') return;
    if (
      (active.kind === 'missed-task' || active.kind === 'habit-nudge' || active.kind === 'companion') &&
      !activeProactiveActedRef.current
    ) {
      updateProactiveTracker((prev) => recordNudgeDismissed(prev, getTodayISO()));
    }
    activeProactiveActedRef.current = false;
    clearPopupTimers();
    popupPhaseRef.current = 'exiting';
    setPopupPhase('exiting');

    if (gapTimerRef.current !== null) {
      window.clearTimeout(gapTimerRef.current);
    }
    // 210ms exit animation + 140ms calm breathing gap before next queued card enters
    gapTimerRef.current = window.setTimeout(() => {
      gapTimerRef.current = null;
      activeNotifRef.current = null;
      setActiveNotification(null);
      popupPhaseRef.current = null;
      setPopupPhase(null);
      activateNextRef.current();
    }, 350);
  }, [clearPopupTimers, updateProactiveTracker]);

  scheduleAutoDismissRef.current = (ms: number) => {
    if (dismissTimerRef.current !== null) {
      window.clearTimeout(dismissTimerRef.current);
    }
    dismissTimerRef.current = window.setTimeout(() => {
      dismissTimerRef.current = null;
      dismissActiveNotification();
    }, Math.max(250, ms));
  };

  activateNextRef.current = () => {
    if (activeNotifRef.current || gapTimerRef.current !== null) return;
    const next = queueRef.current.shift();
    setQueuedNotificationCount(queueRef.current.length);
    if (!next) return;

    activeNotifRef.current = next;
    setActiveNotification(next);
    popupPhaseRef.current = 'entering';
    setPopupPhase('entering');

    enterTimerRef.current = window.setTimeout(() => {
      enterTimerRef.current = null;
      if (activeNotifRef.current?.id === next.id && popupPhaseRef.current === 'entering') {
        popupPhaseRef.current = 'visible';
        setPopupPhase('visible');
      }
    }, 280);

    scheduleAutoDismissRef.current(next.durationMs);
  };

  const enqueueNotification = useCallback(
    (input: {
      eventId?: string;
      title: string;
      body?: string;
      subtitle?: string;
      kind: PopupNotificationKind;
      timestamp?: string;
      durationMs?: number;
      priority?: number;
      actions?: NotificationAction[];
      undoLabel?: string;
      onUndo?: () => void;
      onAction?: (actionId: string) => void;
      forceInApp?: boolean;
    }) => {
      const now = Date.now();
      const id = `notif-q-${now}-${Math.random().toString(36).slice(2, 6)}`;
      const eventId = input.eventId ?? id;

      // Strictly deduplicate against active card and pending queue
      if (activeNotifRef.current?.eventId === eventId) return;
      if (queueRef.current.some((q) => q.eventId === eventId)) return;

      const item: QueuedNotification = {
        id,
        eventId,
        title: input.title,
        body: input.body,
        subtitle: input.subtitle,
        kind: input.kind,
        timestamp: input.timestamp ?? formatHHMM(new Date(now)),
        createdAtMs: now,
        durationMs: input.durationMs ?? getDurationForPopupKind(input.kind, Boolean(input.onUndo)),
        priority: input.priority ?? getPriorityForPopupKind(input.kind),
        actions: input.actions,
        undoLabel: input.undoLabel,
        onUndo: input.onUndo,
        onAction: input.onAction,
        forceInApp: input.forceInApp,
      };

      // Priority-sorted FIFO insertion (cap backlog at 12 so it never spirals)
      queueRef.current.push(item);
      queueRef.current.sort((a, b) => b.priority - a.priority || a.createdAtMs - b.createdAtMs);
      if (queueRef.current.length > 12) {
        queueRef.current = queueRef.current.slice(0, 12);
      }
      setQueuedNotificationCount(queueRef.current.length);

      if (!activeNotifRef.current && gapTimerRef.current === null) {
        activateNextRef.current();
      }
    },
    []
  );

  const clearNotificationQueue = useCallback(() => {
    queueRef.current = [];
    setQueuedNotificationCount(0);
    clearExternalPopupQueue();
    dismissActiveNotification();
  }, [dismissActiveNotification]);

  const pruneProactivePopups = useCallback(
    (prefixes?: string[]) => {
      const matches = (kind: PopupNotificationKind, eventId: string) => {
        const isProactive =
          kind === 'missed-task' || kind === 'habit-nudge' || kind === 'companion';
        if (!isProactive) return false;
        if (!prefixes || prefixes.length === 0) return true;
        return prefixes.some((p) => eventId.includes(p));
      };
      queueRef.current = queueRef.current.filter((q) => !matches(q.kind, q.eventId));
      setQueuedNotificationCount(queueRef.current.length);
      const active = activeNotifRef.current;
      if (active && matches(active.kind, active.eventId)) {
        activeProactiveActedRef.current = true;
        dismissActiveNotification();
      }
    },
    [dismissActiveNotification]
  );

  const triggerPopupAction = useCallback(
    (actionId: string) => {
      const active = activeNotifRef.current;
      if (!active) return;
      if (
        (active.kind === 'missed-task' || active.kind === 'habit-nudge' || active.kind === 'companion') &&
        !actionId.startsWith('snooze-topic:') &&
        actionId !== 'mute-proactive-today'
      ) {
        activeProactiveActedRef.current = true;
        updateProactiveTracker((prev) => recordNudgeActed(prev, getTodayISO()));
      } else if (actionId.startsWith('snooze-topic:') || actionId === 'mute-proactive-today') {
        // Explicit snooze/mute counts as intentional management rather than passive neglect
        activeProactiveActedRef.current = true;
      }
      if (active.onAction) {
        active.onAction(actionId);
      } else if (actionId === 'stop-sound') {
        stopPrayerPreview();
      } else if (actionId.startsWith('mark-prayed:')) {
        const key = actionId.split(':')[1] as PrayerKey;
        actionHandlersRef.current.markPrayed(key);
      } else if (actionId === 'start-focus') {
        actionHandlersRef.current.startFocus();
      } else if (actionId === 'start-break') {
        actionHandlersRef.current.startShortBreak();
      } else if (actionId === 'open-review') {
        actionHandlersRef.current.openReview();
      }
      dismissActiveNotification();
    },
    [dismissActiveNotification, updateProactiveTracker]
  );

  useEffect(() => {
    return () => {
      clearPopupTimers();
      if (gapTimerRef.current !== null) window.clearTimeout(gapTimerRef.current);
    };
  }, [clearPopupTimers]);

  const showToast = useCallback(
    (
      message: string,
      kind: ToastMessage['kind'] = 'success',
      opts?: { undoLabel?: string; onUndo?: () => void; subtitle?: string }
    ) => {
      enqueueNotification({
        title: message,
        subtitle: opts?.subtitle,
        kind: kind ?? 'success',
        undoLabel: opts?.undoLabel,
        onUndo: opts?.onUndo,
      });
    },
    [enqueueNotification]
  );

  const dismissToast = useCallback(
    (id: string) => {
      if (activeNotifRef.current?.id === id) {
        dismissActiveNotification();
      }
    },
    [dismissActiveNotification]
  );

  const toasts = useMemo<ToastMessage[]>(() => {
    if (!activeNotification) return [];
    const kind: ToastMessage['kind'] =
      activeNotification.kind === 'level-up'
        ? 'level-up'
        : activeNotification.kind === 'warning'
          ? 'warning'
          : activeNotification.kind === 'info'
            ? 'info'
            : 'success';
    return [
      {
        id: activeNotification.id,
        message: activeNotification.title,
        subtitle: activeNotification.subtitle ?? activeNotification.body,
        kind,
        undoLabel: activeNotification.undoLabel,
        onUndo: activeNotification.onUndo,
      },
    ];
  }, [activeNotification]);

  const isAr = data.preferences.language === 'ar';

  const prevLevelRef = useRef<number>(computeLevelFromXP(data.xp).level);
  useEffect(() => {
    const info = computeLevelFromXP(data.xp);
    if (info.level > prevLevelRef.current) {
      showToast(
        isAr ? `المستوى ${info.level} · ${info.titleAr}` : `Level ${info.level} · ${info.title}`,
        'level-up',
        {
          subtitle: isAr
            ? `تجاوزت ${info.level * 220 - 220} نقطة XP! واصل التقدم.`
            : `You crossed ${info.level * 220 - 220} XP! Keep going.`,
        }
      );
      emitCelebration({
        kind: 'level-up',
        label: isAr ? `المستوى ${info.level}!` : `Level ${info.level}!`,
        origin: {
          x: typeof window !== 'undefined' ? window.innerWidth * 0.52 : 640,
          y: typeof window !== 'undefined' ? window.innerHeight * 0.24 : 200,
        },
      });
    }
    prevLevelRef.current = info.level;
  }, [data.xp, isAr, showToast]);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      // ignore storage quota errors
    }
  }, [data]);

  // Automatic weekly local backup snapshot (only once user has actual data)
  useEffect(() => {
    if (!data.preferences.autoWeeklyBackup) return;
    const hasData =
      data.tasks.length > 0 ||
      data.habits.length > 0 ||
      data.sessions.length > 0 ||
      data.xp > 0;
    if (!hasData) return;
    const today = getTodayISO();
    const last = data.lastAutoBackupISO;
    const shouldBackup = !last || Date.now() - new Date(`${last}T00:00:00`).getTime() >= 7 * 86400000;
    if (!shouldBackup) return;
    try {
      localStorage.setItem(
        AUTO_BACKUP_KEY,
        JSON.stringify({ app: 'Nazmli Desktop', version: 1, savedAt: new Date().toISOString(), data })
      );
      const label = data.preferences.language === 'ar'
        ? `تلقائي · ${new Date().toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' })}`
        : `Auto · ${new Date().toLocaleDateString([], { month: 'short', day: 'numeric' })}`;
      setData((prev) => ({
        ...prev,
        lastAutoBackupISO: today,
        preferences: { ...prev.preferences, lastBackupAt: label },
      }));
    } catch {
      // ignore
    }
  }, [data]);

  // Ticker for prayer countdowns & live clock
  useEffect(() => {
    const interval = window.setInterval(() => setNowTick(Date.now()), 30000);
    return () => window.clearInterval(interval);
  }, []);

  const nowMinutes = useMemo(() => {
    const d = new Date(nowTick);
    return d.getHours() * 60 + d.getMinutes();
  }, [nowTick]);

  const prayers = useMemo(() => {
    return calculatePrayerTimes({
      date: new Date(nowTick),
      city: data.preferences.city,
      customLat: data.preferences.customLat,
      customLng: data.preferences.customLng,
      customTimezone: data.preferences.customTimezone,
      method: data.preferences.calculationMethod,
      asrMethod: data.preferences.asrMethod,
    });
  }, [
    nowTick,
    data.preferences.city,
    data.preferences.customLat,
    data.preferences.customLng,
    data.preferences.customTimezone,
    data.preferences.calculationMethod,
    data.preferences.asrMethod,
  ]);

  const pendingCount = useMemo(() => data.tasks.filter((t) => !t.completed && !t.failed).length, [data.tasks]);
  const todayISO = useMemo(() => {
    const d = new Date(nowTick);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }, [Math.floor(nowTick / 60000)]);
  const todayPendingCount = useMemo(
    () => data.tasks.filter((t) => !t.completed && !t.failed && t.dueDate <= todayISO).length,
    [data.tasks, todayISO]
  );
  const levelInfo = useMemo(() => computeLevelFromXP(data.xp), [data.xp]);

  // Track user's preferred dark & light backgrounds when switching modes
  useEffect(() => {
    if (data.preferences.theme === 'dark') {
      lastDarkBgRef.current = { hex: data.preferences.bgColor, name: data.preferences.bgPresetName };
    } else {
      lastLightBgRef.current = { hex: data.preferences.bgColor, name: data.preferences.bgPresetName };
    }
  }, [data.preferences.theme, data.preferences.bgColor, data.preferences.bgPresetName]);

  // Apply live theme, bg color, accent color, companion accent, font scale, corner roundness, RTL dir
  useEffect(() => {
    const prefs = data.preferences;
    const root = document.documentElement;

    const skipThemeTransition =
      root.dataset.nzColorDragging === 'true' || root.dataset.nzSkipThemeTransition === 'true';
    if (root.dataset.nzSkipThemeTransition === 'true') {
      delete root.dataset.nzSkipThemeTransition;
    }

    if (themeTransitionMountedRef.current && !skipThemeTransition) {
      root.classList.add('nz-theme-transitioning');
      if (themeTransitionTimerRef.current !== null) {
        window.clearTimeout(themeTransitionTimerRef.current);
      }
      themeTransitionTimerRef.current = window.setTimeout(() => {
        root.classList.remove('nz-theme-transitioning');
        themeTransitionTimerRef.current = null;
      }, 240);
    } else if (skipThemeTransition) {
      root.classList.remove('nz-theme-transitioning');
      if (themeTransitionTimerRef.current !== null) {
        window.clearTimeout(themeTransitionTimerRef.current);
        themeTransitionTimerRef.current = null;
      }
    } else {
      themeTransitionMountedRef.current = true;
    }

    const tokens = resolveThemeTokens(prefs);
    root.classList.toggle('dark', tokens.isDark);
    root.dir = prefs.language === 'ar' ? 'rtl' : 'ltr';
    root.lang = prefs.language;

    root.style.setProperty('--nz-bg', tokens.bg);
    root.style.setProperty('--nz-surface-lowest', tokens.surfaceLowest);
    root.style.setProperty('--nz-surface-low', tokens.surfaceLow);
    root.style.setProperty('--nz-surface', tokens.surface);
    root.style.setProperty('--nz-surface-high', tokens.surfaceHigh);
    root.style.setProperty('--nz-surface-highest', tokens.surfaceHighest);
    root.style.setProperty('--nz-on-surface', tokens.onSurface);
    root.style.setProperty('--nz-on-surface-variant', tokens.onSurfaceVariant);
    root.style.setProperty('--nz-outline', tokens.outline);
    root.style.setProperty('--nz-outline-variant', tokens.outlineVariant);

    root.style.setProperty('--nz-primary', tokens.primary);
    root.style.setProperty('--nz-on-primary', tokens.onPrimary);
    root.style.setProperty('--nz-primary-container', tokens.primaryContainer);
    root.style.setProperty('--nz-on-primary-container', tokens.onPrimaryContainer);

    root.style.setProperty('--nz-secondary', tokens.secondary);
    root.style.setProperty('--nz-on-secondary', tokens.onSecondary);
    root.style.setProperty('--nz-secondary-container', tokens.secondaryContainer);
    root.style.setProperty('--nz-on-secondary-container', tokens.onSecondaryContainer);

    root.style.setProperty('--nz-gold', tokens.gold);
    root.style.setProperty('--nz-on-gold', tokens.onGold);
    root.style.setProperty('--nz-gold-rgb', tokens.goldRgb);
    root.style.setProperty('--nz-tertiary', tokens.tertiary);
    root.style.setProperty('--nz-tertiary-container', tokens.tertiaryContainer);

    root.style.setProperty('--nz-accent-rgb', tokens.accentRgb);
    root.style.setProperty('--nz-icon-filter', tokens.iconFilter);

    const isLight = !tokens.isDark;
    const intensityMap = {
      subtle: {
        glow: isLight ? '0.125' : '0.105',
        gold: isLight ? '0.085' : '0.068',
        dot: isLight ? '0.22' : '0.18',
        pattern: isLight ? '0.085' : '0.062',
      },
      medium: {
        glow: isLight ? '0.195' : '0.165',
        gold: isLight ? '0.135' : '0.105',
        dot: isLight ? '0.34' : '0.28',
        pattern: isLight ? '0.145' : '0.105',
      },
      vivid: {
        glow: isLight ? '0.285' : '0.245',
        gold: isLight ? '0.195' : '0.155',
        dot: isLight ? '0.48' : '0.42',
        pattern: isLight ? '0.22' : '0.165',
      },
    }[prefs.patternIntensity];
    root.style.setProperty('--nz-glow-alpha', intensityMap.glow);
    root.style.setProperty('--nz-glow-alpha-gold', intensityMap.gold);
    root.style.setProperty('--nz-dot-alpha', intensityMap.dot);
    root.style.setProperty('--nz-pattern-opacity', intensityMap.pattern);

    const fontScale = prefs.textSize === 'compact' ? '14.5px' : prefs.textSize === 'large' ? '17.5px' : '16px';
    root.style.setProperty('--nz-font-scale', fontScale);

    const radii =
      prefs.cornerRoundness === 'sharp'
        ? { sm: '2px', def: '4px', md: '6px', lg: '8px' }
        : prefs.cornerRoundness === 'soft'
          ? { sm: '6px', def: '12px', md: '16px', lg: '20px' }
          : { sm: '4px', def: '8px', md: '12px', lg: '16px' };
    root.style.setProperty('--nz-radius-sm', radii.sm);
    root.style.setProperty('--nz-radius', radii.def);
    root.style.setProperty('--nz-radius-md', radii.md);
    root.style.setProperty('--nz-radius-lg', radii.lg);
  }, [data.preferences]);

  useEffect(() => {
    return () => {
      if (themeTransitionTimerRef.current !== null) {
        window.clearTimeout(themeTransitionTimerRef.current);
      }
    };
  }, []);

  // Taskbar / Document title badge sync
  useEffect(() => {
    const viewLabel = activeView.charAt(0).toUpperCase() + activeView.slice(1);
    if (data.preferences.showTaskCountOnTaskbar && pendingCount > 0) {
      document.title = `(${pendingCount}) Nazmli Desktop — ${viewLabel}`;
      setDesktopTaskbarBadge(pendingCount);
    } else {
      document.title = `Nazmli Desktop — ${viewLabel}`;
      setDesktopTaskbarBadge(null);
    }
  }, [activeView, pendingCount, data.preferences.showTaskCountOnTaskbar]);

  const allAyat = useMemo<AyahItem[]>(
    () => [...CURATED_AYAT, ...(data.customAyat ?? [])],
    [data.customAyat]
  );

  const allAzkar = useMemo<AzkarItem[]>(
    () => [...CURATED_AZKAR, ...(data.customAzkar ?? [])],
    [data.customAzkar]
  );

  const allDuaa = useMemo<DuaaItem[]>(
    () => [...CURATED_DUAA, ...(data.customDuaa ?? [])],
    [data.customDuaa]
  );

  const allDhikrPhrases = useMemo<DhikrPhrase[]>(
    () => [...TASBIH_PHRASES, ...(data.customDhikrPhrases ?? [])],
    [data.customDhikrPhrases]
  );

  const [quickNotes, setQuickNotes] = useState<QuickNoteItem[]>(() => loadQuickNotesStore().items);

  useEffect(() => {
    return subscribeQuickNotes(() => {
      setQuickNotes(loadQuickNotesStore().items);
    });
  }, []);

  useEffect(() => {
    const todayFocusMin = data.sessions
      .filter((s) => s.date === todayISO && s.mode === 'focus')
      .reduce((acc, s) => acc + s.durationMin, 0);
    const dueHabitsToday = data.habits.filter(
      (h) => (data.preferences.islamicMode || !h.spiritual) && isHabitScheduledOnDate(h, todayISO)
    );
    const habitsDone = dueHabitsToday.filter((h) => h.completedDates.includes(todayISO)).length;
    const nextDueHabit = dueHabitsToday.find((h) => !h.completedDates.includes(todayISO));
    const dhikrPhrases = [...TASBIH_PHRASES, ...(data.customDhikrPhrases ?? [])];
    const activePhrase = dhikrPhrases[data.tasbih.phraseIndex % dhikrPhrases.length] ?? TASBIH_PHRASES[0];
    syncScheduleWithHost({
      preferences: data.preferences,
      prayers,
      tasks: data.tasks,
      notes: quickNotes,
      ayahItems: allAyat,
      azkarItems: allAzkar,
      duaaItems: allDuaa,
      nextAyahAtMs: nextAyahAtRef.current,
      nextAzkarAtMs: nextAzkarAtRef.current,
      nextDuaaAtMs: nextDuaaAtRef.current,
      prayedToday: data.prayedByDate[todayISO] ?? [],
      todayFocusMin,
      habitsDone,
      habitsTotal: dueHabitsToday.length,
      nextHabit: nextDueHabit
        ? { id: nextDueHabit.id, name: nextDueHabit.name, nameAr: nextDueHabit.nameAr }
        : null,
      tasbih: {
        count: data.tasbih.count,
        target: data.tasbih.target,
        phrase: activePhrase.en,
        phraseAr: activePhrase.ar,
      },
      shortBreakMin: data.pomodoroShortMin ?? 5,
      longBreakMin: data.pomodoroLongMin ?? 15,
    });
  }, [
    data.preferences,
    prayers,
    data.tasks,
    quickNotes,
    data.sessions,
    data.habits,
    data.prayedByDate,
    data.tasbih,
    data.customDhikrPhrases,
    data.pomodoroShortMin,
    data.pomodoroLongMin,
    todayISO,
    allAyat,
    allAzkar,
    allDuaa,
  ]);

  useEffect(() => {
    syncAutoStartWithHost(data.preferences.launchOnStartup);
  }, [data.preferences.launchOnStartup]);

  // Listen to notifications recorded & action buttons clicked in the Go/Wails --popup window
  useEffect(() => {
    if (!isNativeHostAvailable()) return;
    return subscribeToHostEvents({
      onRecorded: (payload) => {
        const bellKind: NotificationItem['kind'] =
          payload.kind === 'prayer'
            ? 'prayer'
            : payload.kind === 'ayah' || payload.kind === 'azkar' || payload.kind === 'duaa'
              ? 'ayah'
              : payload.kind === 'task' || payload.kind === 'focus-complete'
                ? 'task'
                : 'system';
        setData((prev) => {
          if (payload.eventId && prev.notifications.some((n) => n.eventId === payload.eventId)) {
            return prev;
          }
          const item: NotificationItem = {
            id: payload.id || `notif-${Date.now()}`,
            eventId: payload.eventId,
            title: payload.title,
            body: payload.body,
            time: payload.timestamp || formatHHMM(new Date()),
            read: false,
            kind: bellKind,
          };
          return { ...prev, notifications: [item, ...prev.notifications].slice(0, 25) };
        });
      },
      onAction: ({ actionId }) => {
        if (actionId === 'stop-sound') {
          stopPrayerPreview();
        } else if (actionId.startsWith('mark-prayed:')) {
          const key = actionId.split(':')[1] as PrayerKey;
          actionHandlersRef.current.markPrayed(key);
        } else if (actionId === 'start-focus') {
          actionHandlersRef.current.startFocus();
        } else if (actionId === 'start-break') {
          actionHandlersRef.current.startShortBreak();
        } else if (actionId === 'open-review') {
          actionHandlersRef.current.openReview();
        }
      },
    });
  }, []);

  const appendActivity = (list: ActivityEntry[], entry: Omit<ActivityEntry, 'id' | 'timestamp'>): ActivityEntry[] => {
    return [{ ...entry, id: `act-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, timestamp: new Date().toISOString() }, ...list].slice(0, 200);
  };

  const pushNotification = useCallback(
    async (
      title: string,
      body: string,
      kind: NotificationItem['kind'] = 'system',
      sendExternal = true,
      opts?: {
        eventId?: string;
        popupKind?: PopupNotificationKind;
        timestamp?: string;
        durationMs?: number;
        actions?: NotificationAction[];
        onAction?: (actionId: string) => void;
        skipIfNativeScheduled?: boolean;
        force?: boolean;
      }
    ) => {
      const now = new Date();
      const timeStr = opts?.timestamp ?? formatHHMM(now);
      const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const eventId = opts?.eventId ?? id;
      const popupKind: PopupNotificationKind =
        opts?.popupKind ?? (kind === 'habit' ? 'habit-nudge' : kind);

      // Record once in the in-app bell log (deduplicated by eventId)
      setData((prev) => {
        if (opts?.eventId && prev.notifications.some((n) => n.eventId === opts.eventId)) {
          return prev;
        }
        const item: NotificationItem = {
          id,
          eventId: opts?.eventId,
          title,
          body,
          time: timeStr,
          read: false,
          kind,
        };
        return {
          ...prev,
          notifications: [item, ...prev.notifications].slice(0, 25),
        };
      });

      if (!sendExternal) return;
      if (!opts?.force && !data.preferences.notificationsEnabled) return;
      const paused = !opts?.force && data.preferences.pauseDuringFocus && isFocusing;
      if (paused) return;

      // When wrapped in Go/Wails, Go's authoritative scheduler fires scheduled alerts itself.
      // Skip duplicate popup dispatch here so the user strictly receives ONE alert!
      const nativeHost = isNativeHostAvailable();
      if (nativeHost && opts?.skipIfNativeScheduled) return;

      const durationMs = opts?.durationMs ?? getDurationForPopupKind(popupKind, false);
      const priority = getPriorityForPopupKind(popupKind);
      let fellBackFromNative = false;

      if (nativeHost) {
        const res = await dispatchExternalPopup({
          id,
          eventId,
          title,
          body,
          kind: popupKind,
          timestamp: timeStr,
          durationMs,
          priority,
          actions: opts?.actions,
          language: data.preferences.language,
          theme: data.preferences.theme,
          accentColor: data.preferences.accentColor,
          bgColor: data.preferences.bgColor,
          secondaryColorMode: data.preferences.secondaryColorMode,
          secondaryColor: data.preferences.secondaryColor,
        });
        setNotificationPermission(getNotificationPermissionState());
        if (res === 'native') return;
        fellBackFromNative = res === 'failed';
      }

      // Browser / preview mode (or native IPC fallback): render in our single-slot floating popup queue
      enqueueNotification({
        eventId,
        title,
        body,
        kind: popupKind,
        timestamp: timeStr,
        durationMs,
        priority,
        actions: opts?.actions,
        onAction: opts?.onAction,
        forceInApp: fellBackFromNative,
      });

      // Also dispatch an optional background browser notification if opted-in and tab is away
      if (data.preferences.browserNotificationsEnabled && !nativeHost) {
        sendBrowserSystemNotification({
          title,
          body,
          tag: eventId,
          onlyWhenHidden: true,
        });
      }
    },
    [
      data.preferences.notificationsEnabled,
      data.preferences.pauseDuringFocus,
      data.preferences.browserNotificationsEnabled,
      data.preferences.language,
      data.preferences.theme,
      data.preferences.accentColor,
      data.preferences.bgColor,
      data.preferences.secondaryColorMode,
      data.preferences.secondaryColor,
      isFocusing,
      enqueueNotification,
    ]
  );

  const logFocusSession = useCallback(
    (session: Omit<FocusSession, 'id' | 'completedAt' | 'date'>) => {
      const entry: FocusSession = {
        ...session,
        id: `s-${Date.now()}`,
        completedAt: new Date().toISOString(),
        date: getTodayISO(),
      };
      const xpGain = session.mode === 'focus' ? Math.max(10, Math.round(session.durationMin * 1.2)) : 0;
      setData((prev) => {
        const ar = prev.preferences.language === 'ar';
        const activityTitle =
          session.mode === 'focus'
            ? ar
              ? `جلسة تركيز · ${session.taskTitle || 'تركيز عميق'} (${session.durationMin}د)`
              : `Focus session · ${session.taskTitle || 'Deep focus'} (${session.durationMin}m)`
            : session.mode === 'long-break'
              ? ar
                ? `استراحة طويلة (${session.durationMin}د)`
                : `Long break (${session.durationMin}m)`
              : ar
                ? `استراحة قصيرة (${session.durationMin}د)`
                : `Short break (${session.durationMin}m)`;
        return {
          ...prev,
          sessions: [entry, ...prev.sessions],
          xp: prev.xp + xpGain,
          activityLog: appendActivity(prev.activityLog, {
            kind: 'focus',
            title: activityTitle,
            xp: xpGain,
          }),
        };
      });
      if (xpGain > 0) {
        showToast(isAr ? `تم تسجيل جلسة التركيز · +${xpGain} XP` : `Focus session logged · +${xpGain} XP`);
      }
    },
    [isAr, showToast]
  );

  const completeTimerSession = useCallback((manualEarly = false) => {
    const completedAtEndMs = timerEndTimeMsRef.current ?? Date.now();
    timerEndTimeMsRef.current = null;
    setTimerRunning(false);
    playAlarmTone(data.preferences.alarmTone, data.preferences.alarmLength);
    const task = data.tasks.find((t) => t.id === timerTaskId);
    const eventId = `focus-end:${completedAtEndMs}:${timerMode}`;

    if (timerMode === 'focus') {
      const totalSec = timerDurationMin * 60;
      const elapsedSec = Math.max(0, totalSec - timerSecondsLeft);
      const loggedMin =
        manualEarly && elapsedSec >= 60
          ? Math.max(1, Math.round(elapsedSec / 60))
          : timerDurationMin;

      const todayFocusCountAfter =
        data.sessions.filter((s) => s.date === todayISO && s.mode === 'focus').length + 1;
      const recommendLongBreak = todayFocusCountAfter % 4 === 0;
      const nextBreakMode: TimerMode = recommendLongBreak ? 'long-break' : 'short-break';
      const nextBreakMin = recommendLongBreak ? (data.pomodoroLongMin ?? 15) : (data.pomodoroShortMin ?? 5);

      logFocusSession({
        taskId: task?.id,
        taskTitle: task?.title || (isAr ? 'جلسة تركيز' : 'Focus session'),
        mode: 'focus',
        durationMin: loggedMin,
      });
      void pushNotification(
        isAr ? 'انتهت جلسة التركيز' : 'Focus session complete',
        task
          ? isAr
            ? `أتممت ${loggedMin}د على "${task.title}".${recommendLongBreak ? ' حان وقت استراحة طويلة!' : ''}`
            : `Completed ${loggedMin}m on "${task.title}".${recommendLongBreak ? ' Time for a long break!' : ''}`
          : isAr
            ? `أتممت ${loggedMin}د من جلسة التركيز.${recommendLongBreak ? ' حان وقت استراحة طويلة.' : ''}`
            : `Completed ${loggedMin}m focus session.${recommendLongBreak ? ' Time for a long break.' : ''}`,
        'task',
        true,
        {
          eventId,
          popupKind: 'focus-complete',
          timestamp: formatHHMM(new Date(completedAtEndMs)),
          skipIfNativeScheduled: !manualEarly,
          actions: [
            {
              id: 'start-break',
              label: isAr
                ? `${recommendLongBreak ? 'استراحة طويلة' : 'استراحة'} ${nextBreakMin}د`
                : `Start ${nextBreakMin}m ${recommendLongBreak ? 'Long Break' : 'Break'}`,
              variant: 'primary',
            },
          ],
        }
      );
      if (data.preferences.autoStartBreaks) {
        const breakSec = nextBreakMin * 60;
        setTimerMode(nextBreakMode);
        setTimerSecondsLeft(breakSec);
        timerEndTimeMsRef.current = Date.now() + breakSec * 1000;
        setTimerRunning(true);
      } else {
        setTimerMode(nextBreakMode);
        setTimerSecondsLeft(nextBreakMin * 60);
      }
      playVoiceCue('focus-complete', data.preferences);
      const focusXp = Math.max(10, Math.round(loggedMin * 1.2));
      emitCelebration({
        kind: 'focus-complete',
        label: `+${focusXp} XP`,
      });
    } else {
      const configuredBreakMin =
        timerMode === 'long-break' ? (data.pomodoroLongMin ?? 15) : (data.pomodoroShortMin ?? 5);
      const breakTotalSec = configuredBreakMin * 60;
      const breakElapsedSec = Math.max(0, breakTotalSec - timerSecondsLeft);
      const loggedBreakMin =
        manualEarly && breakElapsedSec >= 60
          ? Math.max(1, Math.round(breakElapsedSec / 60))
          : manualEarly
            ? 0
            : configuredBreakMin;
      if (loggedBreakMin > 0) {
        logFocusSession({
          taskId: task?.id,
          taskTitle: isAr ? 'استراحة' : 'Break',
          mode: timerMode,
          durationMin: loggedBreakMin,
        });
      }
      void pushNotification(
        isAr ? 'انتهت الاستراحة' : 'Break finished',
        isAr ? 'جاهز للعودة إلى جلسة التركيز التالية.' : 'Ready to return to your next focus session.',
        'system',
        true,
        {
          eventId,
          popupKind: 'break-over',
          timestamp: formatHHMM(new Date(completedAtEndMs)),
          skipIfNativeScheduled: !manualEarly,
          actions: [
            {
              id: 'start-focus',
              label: isAr ? 'بدء التركيز' : 'Start Focus',
              variant: 'primary',
            },
          ],
        }
      );
      setTimerMode('focus');
      setTimerSecondsLeft(timerDurationMin * 60);
      playVoiceCue('pomodoro-start', data.preferences);
    }
  }, [
    data.preferences,
    data.pomodoroShortMin,
    data.pomodoroLongMin,
    data.sessions,
    data.tasks,
    isAr,
    logFocusSession,
    pushNotification,
    timerDurationMin,
    timerMode,
    timerSecondsLeft,
    timerTaskId,
    todayISO,
  ]);

  const completeTimerRef = useRef(completeTimerSession);
  completeTimerRef.current = completeTimerSession;
  const tapTasbihRef = useRef<() => void>(() => {});

  // Sync exact Focus timer end timestamp to Go/Wails host whenever timer state changes
  useEffect(() => {
    const task = data.tasks.find((t) => t.id === timerTaskId);
    if (timerRunning && timerEndTimeMsRef.current === null) {
      timerEndTimeMsRef.current = Date.now() + timerSecondsLeft * 1000;
    } else if (!timerRunning) {
      timerEndTimeMsRef.current = null;
    }
    syncFocusTimerWithHost({
      running: timerRunning,
      active:
        timerRunning || timerMode !== 'focus' || timerSecondsLeft !== timerDurationMin * 60,
      mode: timerMode,
      endTimeMs: timerRunning ? timerEndTimeMsRef.current : null,
      remainingSeconds: timerSecondsLeft,
      durationMin: timerDurationMin,
      taskTitle: task?.title ?? '',
      autoStartBreaks: data.preferences.autoStartBreaks,
      shortBreakMin: data.pomodoroShortMin ?? 5,
      language: data.preferences.language,
    });
  }, [
    timerRunning,
    timerMode,
    timerDurationMin,
    timerTaskId,
    timerSyncTick,
    data.tasks,
    data.preferences.autoStartBreaks,
    data.preferences.language,
    data.pomodoroShortMin,
  ]);

  // Wall-clock accurate timer loop (immune to tab/WebView2 throttling)
  useEffect(() => {
    if (!timerRunning) return;
    if (timerEndTimeMsRef.current === null) {
      timerEndTimeMsRef.current = Date.now() + timerSecondsLeft * 1000;
    }

    const syncRemaining = () => {
      const endMs = timerEndTimeMsRef.current;
      if (endMs === null) return;
      const secs = Math.max(0, Math.ceil((endMs - Date.now()) / 1000));
      setTimerSecondsLeft((prev) => (prev === secs ? prev : secs));
      if (secs <= 0) {
        completeTimerRef.current();
      }
    };

    const id = window.setInterval(syncRemaining, 250);
    document.addEventListener('visibilitychange', syncRemaining);
    window.addEventListener('focus', syncRemaining);
    return () => {
      window.clearInterval(id);
      document.removeEventListener('visibilitychange', syncRemaining);
      window.removeEventListener('focus', syncRemaining);
    };
  }, [timerRunning]);

  const toggleTimerRunning = useCallback(() => {
    setTimerRunning((wasRunning) => {
      const nextRunning = !wasRunning;
      timerEndTimeMsRef.current = nextRunning ? Date.now() + timerSecondsLeft * 1000 : null;
      playVoiceCue(
        nextRunning ? (timerMode === 'focus' ? 'pomodoro-start' : 'break-start') : 'pomodoro-pause',
        data.preferences
      );
      return nextRunning;
    });
  }, [timerMode, timerSecondsLeft, data.preferences]);

  const switchTimerMode = useCallback(
    (mode: TimerMode) => {
      timerEndTimeMsRef.current = null;
      setTimerRunning(false);
      setTimerMode(mode);
      const shortM = data.pomodoroShortMin ?? 5;
      const longM = data.pomodoroLongMin ?? 15;
      setTimerSecondsLeft(mode === 'focus' ? timerDurationMin * 60 : mode === 'short-break' ? shortM * 60 : longM * 60);
    },
    [timerDurationMin, data.pomodoroShortMin, data.pomodoroLongMin]
  );

  const startFocusSession = useCallback(() => {
    let sec = timerSecondsLeft;
    if (timerMode !== 'focus' || sec <= 0) {
      setTimerMode('focus');
      sec = timerDurationMin * 60;
      setTimerSecondsLeft(sec);
    }
    timerEndTimeMsRef.current = Date.now() + sec * 1000;
    setTimerRunning(true);
    playVoiceCue('pomodoro-start', data.preferences);
  }, [timerMode, timerDurationMin, timerSecondsLeft, data.preferences]);

  const pauseFocusSession = useCallback(() => {
    timerEndTimeMsRef.current = null;
    setTimerRunning((wasRunning) => {
      if (wasRunning) playVoiceCue('pomodoro-pause', data.preferences);
      return false;
    });
  }, [data.preferences]);

  const setTimerDurationMin = useCallback(
    (min: number) => {
      setTimerDurationMinState(min);
      setData((prev) => ({ ...prev, pomodoroFocusMin: min }));
      if (timerMode === 'focus' && !timerRunning) {
        setTimerSecondsLeft(min * 60);
      }
    },
    [timerMode, timerRunning]
  );

  const setPomodoroDurations = useCallback(
    (focusMin: number, shortMin: number, longMin: number) => {
      const f = Math.max(5, Math.min(120, focusMin));
      const s = Math.max(1, Math.min(30, shortMin));
      const l = Math.max(5, Math.min(60, longMin));
      setData((prev) => ({ ...prev, pomodoroFocusMin: f, pomodoroShortMin: s, pomodoroLongMin: l }));
      setTimerDurationMinState(f);
      if (!timerRunning) {
        setTimerSecondsLeft(timerMode === 'focus' ? f * 60 : timerMode === 'short-break' ? s * 60 : l * 60);
      }
    },
    [timerMode, timerRunning]
  );

  const extendTimerMinutes = useCallback(
    (deltaMin = 5) => {
      const addSec = Math.max(60, Math.round(deltaMin) * 60);
      setTimerSecondsLeft((prev) => {
        const next = Math.min(180 * 60, prev + addSec);
        if (timerRunning && timerEndTimeMsRef.current !== null) {
          timerEndTimeMsRef.current = Date.now() + next * 1000;
        }
        return next;
      });
      setTimerSyncTick((n) => n + 1);
      showToast(
        isAr ? `تم تمديد المؤقت +${deltaMin}د` : `Extended timer by +${deltaMin}m`,
        'info'
      );
    },
    [isAr, showToast, timerRunning]
  );

  const resetTimer = useCallback(() => {
    timerEndTimeMsRef.current = null;
    setTimerRunning(false);
    const shortM = data.pomodoroShortMin ?? 5;
    const longM = data.pomodoroLongMin ?? 15;
    setTimerSecondsLeft(timerMode === 'focus' ? timerDurationMin * 60 : timerMode === 'short-break' ? shortM * 60 : longM * 60);
  }, [timerMode, timerDurationMin, data.pomodoroShortMin, data.pomodoroLongMin]);

  const formatVerseBody = (arabic: string, translation: string, mode: PreferencesState['ayahDisplayMode']) =>
    mode === 'arabic' ? arabic : mode === 'translation' ? translation : `${arabic}\n${translation}`;

  const sendAyahItemNow = useCallback(
    async (item: AyahItem) => {
      const prefs = data.preferences;
      const ar = prefs.language === 'ar';
      await pushNotification(ar ? item.refAr || item.ref : item.ref, formatVerseBody(item.arabic, item.translation, prefs.ayahDisplayMode), 'ayah', true, {
        popupKind: 'ayah',
        force: true,
      });
    },
    [data.preferences, pushNotification]
  );

  const sendAzkarItemNow = useCallback(
    async (item: AzkarItem) => {
      const prefs = data.preferences;
      const ar = prefs.language === 'ar';
      await pushNotification(ar ? item.refAr || item.ref : item.ref, formatVerseBody(item.arabic, item.translation, prefs.azkarDisplayMode), 'ayah', true, {
        popupKind: 'azkar',
        force: true,
      });
    },
    [data.preferences, pushNotification]
  );

  const sendDuaaItemNow = useCallback(
    async (item: DuaaItem) => {
      const prefs = data.preferences;
      const ar = prefs.language === 'ar';
      await pushNotification(ar ? item.refAr || item.ref : item.ref, formatVerseBody(item.arabic, item.translation, prefs.duaaDisplayMode), 'ayah', true, {
        popupKind: 'duaa',
        force: true,
      });
    },
    [data.preferences, pushNotification]
  );

  const sendFormattedReminder = useCallback(
    async (kind: 'ayah' | 'azkar' | 'duaa', opts?: { eventId?: string; skipIfNativeScheduled?: boolean; timestamp?: string; force?: boolean }) => {
      const prefs = data.preferences;
      const ar = prefs.language === 'ar';
      if (kind === 'ayah') {
        const list = allAyat.length > 0 ? allAyat : CURATED_AYAT;
        let idx = ayahIndexRef.current % list.length;
        if (prefs.ayahOrder === 'random' && list.length > 1) {
          let next = Math.floor(Math.random() * list.length);
          if (next === idx) next = (next + 1) % list.length;
          idx = next;
        }
        ayahIndexRef.current = (idx + 1) % list.length;
        const item = list[idx];
        await pushNotification(
          ar ? item.refAr || item.ref : item.ref,
          formatVerseBody(item.arabic, item.translation, prefs.ayahDisplayMode),
          'ayah',
          true,
          {
            eventId: opts?.eventId,
            popupKind: 'ayah',
            timestamp: opts?.timestamp,
            skipIfNativeScheduled: opts?.skipIfNativeScheduled,
            force: opts?.force,
          }
        );
      } else if (kind === 'azkar') {
        const filtered =
          prefs.azkarFilter === 'all'
            ? allAzkar
            : allAzkar.filter((a) => a.category === prefs.azkarFilter);
        const list = filtered.length > 0 ? filtered : allAzkar;
        let idx = azkarIndexRef.current % list.length;
        if (prefs.azkarOrder === 'random' && list.length > 1) {
          let next = Math.floor(Math.random() * list.length);
          if (next === idx) next = (next + 1) % list.length;
          idx = next;
        }
        azkarIndexRef.current = (idx + 1) % list.length;
        const item = list[idx];
        await pushNotification(
          ar ? item.refAr || item.ref : item.ref,
          formatVerseBody(item.arabic, item.translation, prefs.azkarDisplayMode),
          'ayah',
          true,
          {
            eventId: opts?.eventId,
            popupKind: 'azkar',
            timestamp: opts?.timestamp,
            skipIfNativeScheduled: opts?.skipIfNativeScheduled,
            force: opts?.force,
          }
        );
      } else {
        const filtered =
          prefs.duaaFilter === 'all'
            ? allDuaa
            : allDuaa.filter((d) => d.category === prefs.duaaFilter);
        const list = filtered.length > 0 ? filtered : allDuaa;
        let idx = duaaIndexRef.current % list.length;
        if (prefs.duaaOrder === 'random' && list.length > 1) {
          let next = Math.floor(Math.random() * list.length);
          if (next === idx) next = (next + 1) % list.length;
          idx = next;
        }
        duaaIndexRef.current = (idx + 1) % list.length;
        const item = list[idx];
        await pushNotification(
          ar ? item.refAr || item.ref : item.ref,
          formatVerseBody(item.arabic, item.translation, prefs.duaaDisplayMode),
          'ayah',
          true,
          {
            eventId: opts?.eventId,
            popupKind: 'duaa',
            timestamp: opts?.timestamp,
            skipIfNativeScheduled: opts?.skipIfNativeScheduled,
            force: opts?.force,
          }
        );
      }
    },
    [allAyat, allAzkar, allDuaa, data.preferences, pushNotification]
  );

  const triggerAyahNow = useCallback(() => sendFormattedReminder('ayah', { force: true }), [sendFormattedReminder]);
  const triggerAzkarNow = useCallback(() => sendFormattedReminder('azkar', { force: true }), [sendFormattedReminder]);
  const triggerDuaaNow = useCallback(() => sendFormattedReminder('duaa', { force: true }), [sendFormattedReminder]);

  // Exact timestamp-based scheduler for prayers, tasks, evening review, and Ayah/Azkar/Duaa cadences.
  // Uses setTimeout pinned to the exact next due timestamp + 5-min sleep/wake catch-up + persistent dedupe.
  useEffect(() => {
    const ayahMin = cadenceToMinutes(data.preferences.ayahEvery, data.preferences.ayahCustomMinutes);
    const azkarMin = cadenceToMinutes(data.preferences.azkarEvery, data.preferences.azkarCustomMinutes);
    const duaaMin = cadenceToMinutes(data.preferences.duaaEvery, data.preferences.duaaCustomMinutes);
    const nowInit = Date.now();
    nextAyahAtRef.current =
      data.preferences.islamicMode && ayahMin !== null ? nowInit + ayahMin * 60_000 : null;
    nextAzkarAtRef.current =
      data.preferences.islamicMode && azkarMin !== null ? nowInit + azkarMin * 60_000 : null;
    nextDuaaAtRef.current =
      data.preferences.islamicMode && duaaMin !== null ? nowInit + duaaMin * 60_000 : null;

    const todayFocusMin = data.sessions
      .filter((s) => s.date === todayISO && s.mode === 'focus')
      .reduce((acc, s) => acc + s.durationMin, 0);
    const dueHabitsToday = data.habits.filter(
      (h) => (data.preferences.islamicMode || !h.spiritual) && isHabitScheduledOnDate(h, todayISO)
    );
    const habitsDone = dueHabitsToday.filter((h) => h.completedDates.includes(todayISO)).length;
    syncScheduleWithHost({
      preferences: data.preferences,
      prayers,
      tasks: data.tasks,
      notes: quickNotes,
      ayahItems: allAyat,
      azkarItems: allAzkar,
      duaaItems: allDuaa,
      nextAyahAtMs: nextAyahAtRef.current,
      nextAzkarAtMs: nextAzkarAtRef.current,
      nextDuaaAtMs: nextDuaaAtRef.current,
      prayedToday: data.prayedByDate[todayISO] ?? [],
      todayFocusMin,
      habitsDone,
      habitsTotal: dueHabitsToday.length,
      shortBreakMin: data.pomodoroShortMin ?? 5,
      longBreakMin: data.pomodoroLongMin ?? 15,
    });
  }, [
    data.preferences.islamicMode,
    data.preferences.ayahEvery,
    data.preferences.ayahCustomMinutes,
    data.preferences.azkarEvery,
    data.preferences.azkarCustomMinutes,
    data.preferences.duaaEvery,
    data.preferences.duaaCustomMinutes,
  ]);

  useEffect(() => {
    if (!data.preferences.notificationsEnabled) return;
    let timeoutId: number | null = null;
    let cancelled = false;

    const tick = () => {
      if (cancelled) return;
      const nowMs = Date.now();
      const now = new Date(nowMs);
      const today = getTodayISO();
      const quiet = isWithinQuietHours(data.preferences, now);
      const paused = data.preferences.pauseDuringFocus && isFocusing;
      const events = collectTodayScheduledEvents({
        todayISO: today,
        now,
        preferences: data.preferences,
        prayers,
        tasks: data.tasks,
      });

      const futureTargets: number[] = [];
      let dirty = false;

      if (!paused) {
        for (const ev of events) {
          if (ev.targetMs > nowMs) {
            futureTargets.push(ev.targetMs);
            continue;
          }
          if (nowMs - ev.targetMs > CATCHUP_WINDOW_MS) continue;
          if (firedEventsRef.current.has(ev.eventId)) continue;

          firedEventsRef.current.set(ev.eventId, nowMs);
          dirty = true;

          if (ev.kind === 'prayer-pre' && ev.prayerKey && ev.leadMin) {
            const pName = localizePrayerName(ev.prayerKey, isAr);
            void pushNotification(
              isAr ? `صلاة ${pName} بعد ${ev.leadMin} دقيقة` : `${pName} in ${ev.leadMin} min`,
              isAr ? `الموعد المحدد ${ev.prayerTime}.` : `Scheduled for ${ev.prayerTime}.`,
              'prayer',
              true,
              {
                eventId: ev.eventId,
                popupKind: 'prayer',
                timestamp: ev.scheduledHHMM,
                skipIfNativeScheduled: true,
              }
            );
          } else if (ev.kind === 'prayer-at' && ev.prayerKey) {
            const pName = localizePrayerName(ev.prayerKey, isAr);
            const sound = data.preferences.prayerSound;
            const longSound = isLongPrayerSound(sound);
            const startedAtMs = Date.now();
            playPrayerPreview(sound, () => {
              if (activeNotifRef.current?.eventId !== ev.eventId) return;
              const elapsed = Date.now() - startedAtMs;
              if (elapsed < 4000) {
                scheduleAutoDismissRef.current(Math.max(3000, 8000 - elapsed));
              } else {
                dismissActiveNotification();
              }
            });
            void pushNotification(
              isAr ? `حان وقت صلاة ${pName}` : `Time for ${pName}`,
              isAr ? `الساعة الآن ${ev.prayerTime}.` : `It is ${ev.prayerTime}.`,
              'prayer',
              true,
              {
                eventId: ev.eventId,
                popupKind: 'prayer',
                timestamp: ev.scheduledHHMM,
                durationMs: longSound ? 240_000 : undefined,
                skipIfNativeScheduled: true,
                actions: longSound
                  ? [
                      {
                        id: 'stop-sound',
                        label: isAr ? 'إيقاف الصوت' : 'Stop sound',
                        variant: 'primary',
                      },
                    ]
                  : undefined,
                onAction: longSound
                  ? (actionId) => {
                      if (actionId === 'stop-sound') {
                        stopPrayerPreview();
                      }
                    }
                  : undefined,
              }
            );
          } else if (ev.kind === 'post-prayer-azkar' && !quiet) {
            void sendFormattedReminder('azkar', {
              eventId: ev.eventId,
              timestamp: ev.scheduledHHMM,
              skipIfNativeScheduled: true,
            });
          } else if (ev.kind === 'task-start' && ev.task) {
            const lead = ev.leadMin ?? 0;
            playAlarmTone(data.preferences.alarmTone, 3);
            void pushNotification(
              lead > 0
                ? isAr ? `مهمة تبدأ بعد ${lead}د` : `Task starting in ${lead}m`
                : isAr ? 'المهمة تبدأ الآن' : 'Task starting now',
              ev.task.title,
              'task',
              true,
              {
                eventId: ev.eventId,
                popupKind: 'task',
                timestamp: ev.scheduledHHMM,
                skipIfNativeScheduled: true,
                actions: [
                  {
                    id: 'start-focus',
                    label: isAr ? 'بدء التركيز' : 'Start Focus',
                    variant: 'primary',
                  },
                ],
              }
            );
          } else if (ev.kind === 'evening-review' && !quiet) {
            void pushNotification(
              isAr ? 'المراجعة المسائية' : 'Evening Review',
              isAr ? 'خذ دقيقتين لمراجعة يومك والتخطيط للغد.' : 'Take two minutes to reflect on today and plan tomorrow.',
              'system',
              true,
              {
                eventId: ev.eventId,
                popupKind: 'evening-review',
                timestamp: ev.scheduledHHMM,
                skipIfNativeScheduled: true,
                actions: [
                  {
                    id: 'open-review',
                    label: isAr ? 'فتح المراجعة' : 'Open Review',
                    variant: 'primary',
                  },
                ],
              }
            );
          }
        }

        // Exact timestamp Ayah cadence
        const ayahMin = cadenceToMinutes(data.preferences.ayahEvery, data.preferences.ayahCustomMinutes);
        if (data.preferences.islamicMode && ayahMin !== null && !quiet) {
          if (nextAyahAtRef.current === null) {
            nextAyahAtRef.current = nowMs + ayahMin * 60_000;
          }
          if (nowMs >= nextAyahAtRef.current) {
            const evId = `ayah:${nextAyahAtRef.current}`;
            if (!firedEventsRef.current.has(evId)) {
              firedEventsRef.current.set(evId, nowMs);
              dirty = true;
              void sendFormattedReminder('ayah', {
                eventId: evId,
                timestamp: formatHHMM(now),
                skipIfNativeScheduled: true,
              });
            }
            while (nextAyahAtRef.current <= nowMs) {
              nextAyahAtRef.current += ayahMin * 60_000;
            }
          }
          futureTargets.push(nextAyahAtRef.current);
        }

        // Exact timestamp Azkar cadence
        const azkarMin = cadenceToMinutes(data.preferences.azkarEvery, data.preferences.azkarCustomMinutes);
        if (data.preferences.islamicMode && azkarMin !== null && !quiet) {
          if (nextAzkarAtRef.current === null) {
            nextAzkarAtRef.current = nowMs + azkarMin * 60_000;
          }
          if (nowMs >= nextAzkarAtRef.current) {
            const evId = `azkar:${nextAzkarAtRef.current}`;
            if (!firedEventsRef.current.has(evId)) {
              firedEventsRef.current.set(evId, nowMs);
              dirty = true;
              void sendFormattedReminder('azkar', {
                eventId: evId,
                timestamp: formatHHMM(now),
                skipIfNativeScheduled: true,
              });
            }
            while (nextAzkarAtRef.current <= nowMs) {
              nextAzkarAtRef.current += azkarMin * 60_000;
            }
          }
          futureTargets.push(nextAzkarAtRef.current);
        }

        // Exact timestamp Duaa cadence
        const duaaMin = cadenceToMinutes(data.preferences.duaaEvery, data.preferences.duaaCustomMinutes);
        if (data.preferences.islamicMode && duaaMin !== null && !quiet) {
          if (nextDuaaAtRef.current === null) {
            nextDuaaAtRef.current = nowMs + duaaMin * 60_000;
          }
          if (nowMs >= nextDuaaAtRef.current) {
            const evId = `duaa:${nextDuaaAtRef.current}`;
            if (!firedEventsRef.current.has(evId)) {
              firedEventsRef.current.set(evId, nowMs);
              dirty = true;
              void sendFormattedReminder('duaa', {
                eventId: evId,
                timestamp: formatHHMM(now),
                skipIfNativeScheduled: true,
              });
            }
            while (nextDuaaAtRef.current <= nowMs) {
              nextDuaaAtRef.current += duaaMin * 60_000;
            }
          }
          futureTargets.push(nextDuaaAtRef.current);
        }
      } else {
        for (const ev of events) {
          if (ev.targetMs > nowMs) futureTargets.push(ev.targetMs);
        }
      }

      if (dirty) {
        persistFiredEvents(firedEventsRef.current, nowMs);
      }

      evaluateProactiveNudgeRef.current({
        nowMs,
        returnedFromAbsence: returnedFromAbsenceRef.current,
      });

      timeoutId = window.setTimeout(tick, getNextTimerDelayMs(futureTargets, Date.now(), 20_000));
    };

    tick();
    document.addEventListener('visibilitychange', tick);
    window.addEventListener('focus', tick);
    return () => {
      cancelled = true;
      if (timeoutId !== null) window.clearTimeout(timeoutId);
      document.removeEventListener('visibilitychange', tick);
      window.removeEventListener('focus', tick);
    };
  }, [data.preferences, data.tasks, prayers, isFocusing, isAr, pushNotification, sendFormattedReminder, dismissActiveNotification]);

  // Track user interaction idle gap & absence returns (> 45 min away) for gentle check-ins
  useEffect(() => {
    const touchActivity = () => {
      const now = Date.now();
      if (now - lastUserActivityAtMsRef.current >= 10_000) {
        lastUserActivityAtMsRef.current = now;
      }
    };
    const onVisibility = () => {
      const now = Date.now();
      if (document.hidden) {
        tabHiddenAtMsRef.current = now;
      } else {
        const awayMs = tabHiddenAtMsRef.current !== null ? now - tabHiddenAtMsRef.current : 0;
        tabHiddenAtMsRef.current = null;
        if (awayMs >= 45 * 60_000) {
          returnedFromAbsenceRef.current = true;
          window.setTimeout(() => {
            evaluateProactiveNudgeRef.current({ nowMs: Date.now(), returnedFromAbsence: true });
          }, 1200);
        }
      }
    };
    window.addEventListener('pointerdown', touchActivity, { passive: true });
    window.addEventListener('keydown', touchActivity, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pointerdown', touchActivity);
      window.removeEventListener('keydown', touchActivity);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // Keyboard shortcuts (Ctrl+K, Esc, ?, N, Space, T, 1-8)
  useEffect(() => {
    const viewOrder: ViewId[] = ['home', 'today', 'planner', 'tasks', 'pomodoro', 'habits', 'analytics', 'preferences'];
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        if (setupModalOpen || guideOpen) return;
        e.preventDefault();
        setCommandOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape') {
        setCommandOpen(false);
        setShortcutsOpen(false);
        setQuickNotesOpen(false);
        setTaskDetailsId(null);
        setAddTaskModalOpen(false);
        setDailyReviewOpen(false);
        setHabitCalendarId(null);
        setPopupPreviewKind(null);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isTyping =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      const anyModalOpen =
        commandOpen || addTaskModalOpen || Boolean(taskDetailsId) || dailyReviewOpen || Boolean(habitCalendarId) || setupModalOpen || guideOpen || shortcutsOpen || quickNotesOpen;

      if (e.key === '?') {
        if (setupModalOpen || guideOpen) return;
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }
      if (anyModalOpen) return;

      const lower = e.key.toLowerCase();
      if (lower === 'n') {
        e.preventDefault();
        openAddTaskModal(getTodayISO());
      } else if (e.code === 'Space') {
        e.preventDefault();
        toggleTimerRunning();
      } else if (lower === 't' && data.preferences.islamicMode && data.preferences.showTasbih) {
        e.preventDefault();
        tapTasbihRef.current();
      } else if (e.key >= '1' && e.key <= '8') {
        const idx = Number(e.key) - 1;
        if (viewOrder[idx]) setActiveView(viewOrder[idx]);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    commandOpen,
    addTaskModalOpen,
    taskDetailsId,
    dailyReviewOpen,
    habitCalendarId,
    setupModalOpen,
    guideOpen,
    shortcutsOpen,
    quickNotesOpen,
    data.preferences.islamicMode,
    data.preferences.showTasbih,
    openAddTaskModal,
    toggleTimerRunning,
  ]);

  const updatePreferences = useCallback((patch: Partial<PreferencesState>) => {
    setData((prev) => ({
      ...prev,
      preferences: { ...prev.preferences, ...patch },
    }));
    if (patch.sidebarDefault) {
      setSidebarCollapsed(patch.sidebarDefault === 'collapsed');
    }
  }, []);

  const switchThemeMode = useCallback((mode: 'dark' | 'light') => {
    setData((prev) => {
      const fallback = mode === 'dark' ? lastDarkBgRef.current : lastLightBgRef.current;
      return {
        ...prev,
        preferences: {
          ...prev.preferences,
          theme: mode,
          bgColor: fallback.hex,
          bgPresetName: fallback.name,
        },
      };
    });
  }, []);

  useEffect(() => {
    return () => {
      if (guideLaunchTimerRef.current !== null) {
        window.clearTimeout(guideLaunchTimerRef.current);
      }
    };
  }, []);

  const startGuide = useCallback(() => {
    if (guideLaunchTimerRef.current !== null) {
      window.clearTimeout(guideLaunchTimerRef.current);
      guideLaunchTimerRef.current = null;
    }
    setSetupModalOpen(false);
    setCommandOpen(false);
    setShortcutsOpen(false);
    setQuickNotesOpen(false);
    setAddTaskModalOpen(false);
    setTaskDetailsId(null);
    setDailyReviewOpen(false);
    setHabitCalendarId(null);
    setPopupPreviewKind(null);
    setActiveView('home');
    setGuideOpen(true);
  }, []);

  const completeGuide = useCallback(() => {
    if (guideLaunchTimerRef.current !== null) {
      window.clearTimeout(guideLaunchTimerRef.current);
      guideLaunchTimerRef.current = null;
    }
    setGuideOpen(false);
    setData((prev) => (prev.guideCompleted ? prev : { ...prev, guideCompleted: true }));
  }, []);

  const completeOnboarding = useCallback((patch: Partial<PreferencesState>) => {
    const shouldLaunchGuide = !data.guideCompleted;
    setData((prev) => ({
      ...prev,
      onboardingCompleted: true,
      preferences: { ...prev.preferences, ...patch },
    }));
    setSetupModalOpen(false);
    const nextAr = (patch.language ?? data.preferences.language) === 'ar';
    showToast(nextAr ? 'تم الإعداد بنجاح — أهلاً بك في نظملي' : 'Setup complete — welcome to Nazmli');
    if (shouldLaunchGuide) {
      if (guideLaunchTimerRef.current !== null) {
        window.clearTimeout(guideLaunchTimerRef.current);
      }
      setActiveView('home');
      guideLaunchTimerRef.current = window.setTimeout(() => {
        guideLaunchTimerRef.current = null;
        setGuideOpen(true);
      }, 280);
    }
  }, [data.guideCompleted, data.preferences.language, showToast]);

  const skipOnboarding = useCallback(() => {
    setData((prev) => (prev.onboardingCompleted ? prev : { ...prev, onboardingCompleted: true }));
    setSetupModalOpen(false);
  }, []);

  const resetPreferences = useCallback(() => {
    setData((prev) => ({
      ...prev,
      preferences: { ...DEFAULT_PREFERENCES, lastBackupAt: prev.preferences.lastBackupAt },
    }));
    setSidebarCollapsed(false);
    showToast(isAr ? 'تمت إعادة الإعدادات إلى الوضع الافتراضي' : 'Preferences reset to defaults', 'info');
  }, [isAr, showToast]);

  const requestOSNotifications = useCallback(async () => {
    const state = getNotificationPermissionState();
    setNotificationPermission(state);
    showToast(
      state === 'native'
        ? isAr ? 'الإشعارات العائمة متصلة بنظملي' : 'Desktop alerts connected'
        : isAr ? 'تم تفعيل الإشعارات داخل التطبيق' : 'In-app alerts enabled',
      'success'
    );
  }, [isAr, showToast]);

  const enableBrowserNotifications = useCallback(async () => {
    const result = await requestBrowserNotificationPermission();
    setBrowserNotificationPermission(result);
    if (result === 'granted') {
      updatePreferences({ browserNotificationsEnabled: true });
      showToast(
        isAr
          ? 'تم تفعيل تنبيهات المتصفح عند البعد عن النافذة'
          : 'Browser alerts enabled for when you step away',
        'success'
      );
    } else if (result === 'denied') {
      updatePreferences({ browserNotificationsEnabled: false });
      showToast(
        isAr
          ? 'المتصفح يمنع التنبيهات — اسمح بالإشعارات من إعدادات الموقع'
          : 'Browser blocked alerts — allow notifications in site settings',
        'warning'
      );
    }
    return result;
  }, [isAr, showToast, updatePreferences]);

  const addTask = useCallback(
    (task: Omit<TaskItem, 'id' | 'completed'>, opts?: { silent?: boolean }): TaskItem => {
      const newTask: TaskItem = {
        repeat: 'none',
        ...task,
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        completed: false,
      };
      setData((prev) => ({ ...prev, tasks: [newTask, ...prev.tasks] }));
      if (!opts?.silent) {
        showToast(isAr ? `تمت إضافة "${newTask.title}"` : `Added "${newTask.title}"`);
      }
      return newTask;
    },
    [isAr, showToast]
  );

  const updateTask = useCallback((id: string, patch: Partial<TaskItem>) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const toggleTask = useCallback(
    (id: string, opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      let pendingEffect: { title: string; subtitle?: string; playCuePrefs?: PreferencesState } | null = null;
      let queued = false;
      setData((prev) => {
        pendingEffect = null;
        let xpDelta = 0;
        let completedTitle = '';
        let spawnedTask: TaskItem | null = null;
        const ar = prev.preferences.language === 'ar';

        const nextTasks = prev.tasks.map((t) => {
          if (t.id !== id) return t;
          const completing = !t.completed;
          if (completing && !t.xpAwarded) {
            xpDelta = 25;
            completedTitle = t.title;
          }

          let repeatSpawned = t.repeatSpawned;
          if (completing && t.repeat && t.repeat !== 'none' && !t.repeatSpawned) {
            const nextDueDate = getNextRepeatDateISO(t.dueDate, t.repeat, prev.workingHours.days);
            const duplicateExists = prev.tasks.some(
              (other) =>
                !other.completed &&
                other.title === t.title &&
                other.dueDate === nextDueDate &&
                other.repeat === t.repeat
            );
            if (!duplicateExists) {
              spawnedTask = {
                ...t,
                id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                dueDate: nextDueDate,
                completed: false,
                failed: false,
                completedAt: undefined,
                xpAwarded: false,
                repeatSpawned: false,
                subtasks: t.subtasks?.map((s, idx) => ({
                  ...s,
                  id: `st-${Date.now()}-${idx}`,
                  done: false,
                })),
                stepsDone: 0,
                totalSteps: t.subtasks?.length ?? 0,
              };
            }
            repeatSpawned = true;
          }

          return {
            ...t,
            completed: completing,
            failed: completing ? false : t.failed,
            completedAt: completing ? new Date().toISOString() : undefined,
            xpAwarded: completing ? true : t.xpAwarded,
            repeatSpawned,
          };
        });

        const finalTasks = spawnedTask ? [spawnedTask, ...nextTasks] : nextTasks;
        if (xpDelta > 0 || spawnedTask) {
          const nextDate = spawnedTask ? (spawnedTask as TaskItem).dueDate : '';
          pendingEffect = {
            title:
              xpDelta > 0
                ? ar ? 'تم إكمال المهمة · +25 XP' : 'Task completed · +25 XP'
                : ar ? 'تم جدولة التكرار القادم' : 'Next occurrence scheduled',
            subtitle: spawnedTask
              ? ar
                ? `التكرار القادم: ${nextDate}`
                : `Next occurrence scheduled for ${nextDate}`
              : undefined,
            playCuePrefs: xpDelta > 0 ? prev.preferences : undefined,
          };
          if (!queued) {
            queued = true;
            queueMicrotask(() => {
              const eff = pendingEffect;
              pendingEffect = null;
              if (!eff) return;
              if (!silent) {
                showToast(eff.title, 'success', eff.subtitle ? { subtitle: eff.subtitle } : undefined);
              }
              if (eff.playCuePrefs) {
                playVoiceCue('task-done', eff.playCuePrefs);
                emitCelebration({ kind: 'task', label: '+25 XP' });
              }
            });
          }
        }
        return {
          ...prev,
          tasks: finalTasks,
          xp: prev.xp + xpDelta,
          activityLog: xpDelta > 0
            ? appendActivity(prev.activityLog, {
                kind: 'task',
                title: ar ? `إكمال "${completedTitle}"` : `Completed "${completedTitle}"`,
                xp: xpDelta,
              })
            : prev.activityLog,
        };
      });
    },
    [showToast]
  );

  const markTaskFailed = useCallback(
    (id: string) => {
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          t.id === id ? { ...t, completed: false, failed: !t.failed } : t
        ),
      }));
      showToast(isAr ? 'تم تحديث حالة المهمة' : 'Updated task status', 'info');
    },
    [isAr, showToast]
  );

  const snoozeTask = useCallback(
    (id: string, days = 1) => {
      const target = data.tasks.find((task) => task.id === id);
      if (!target) return;
      const safeDays = Math.max(1, Math.min(30, Math.round(days)));
      const baseDate = /^\d{4}-\d{2}-\d{2}$/.test(target.dueDate)
        ? new Date(`${target.dueDate}T12:00:00`)
        : new Date();
      baseDate.setDate(baseDate.getDate() + safeDays);
      const nextDate = `${baseDate.getFullYear()}-${String(baseDate.getMonth() + 1).padStart(2, '0')}-${String(baseDate.getDate()).padStart(2, '0')}`;
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((task) =>
          task.id === id ? { ...task, dueDate: nextDate, failed: false } : task
        ),
      }));
      showToast(
        isAr ? `تم تأجيل المهمة إلى ${nextDate}` : `Task snoozed until ${nextDate}`,
        'info',
        {
          undoLabel: isAr ? 'تراجع' : 'Undo',
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              tasks: prev.tasks.map((task) =>
                task.id === id ? { ...task, dueDate: target.dueDate, failed: target.failed } : task
              ),
            }));
          },
        }
      );
    },
    [data.tasks, isAr, showToast]
  );

  const duplicateTask = useCallback(
    (id: string): TaskItem | null => {
      const source = data.tasks.find((t) => t.id === id);
      if (!source) return null;
      const copy: TaskItem = {
        ...source,
        id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        title: isAr ? `${source.title} (نسخة)` : `${source.title} (copy)`,
        completed: false,
        failed: false,
        completedAt: undefined,
        xpAwarded: false,
        repeatSpawned: false,
        subtasks: source.subtasks?.map((s, idx) => ({
          ...s,
          id: `st-${Date.now()}-${idx}`,
          done: false,
        })),
        stepsDone: 0,
        totalSteps: source.subtasks?.length ?? 0,
      };
      setData((prev) => ({ ...prev, tasks: [copy, ...prev.tasks] }));
      showToast(isAr ? `تم نسخ "${source.title}"` : `Duplicated "${source.title}"`, 'info');
      return copy;
    },
    [data.tasks, isAr, showToast]
  );

  const deleteTask = useCallback(
    (id: string, opts?: { silent?: boolean }) => {
      const target = data.tasks.find((t) => t.id === id);
      if (!target) return;
      setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => t.id !== id) }));
      if (taskDetailsId === id) setTaskDetailsId(null);
      if (!opts?.silent) {
        showToast(isAr ? `تم حذف "${target.title}"` : `Deleted "${target.title}"`, 'info', {
          undoLabel: isAr ? 'تراجع' : 'Undo',
          onUndo: () => {
            setData((prev) => {
              if (prev.tasks.some((t) => t.id === target.id)) return prev;
              return { ...prev, tasks: [target, ...prev.tasks] };
            });
          },
        });
      }
    },
    [data.tasks, isAr, taskDetailsId, showToast]
  );

  const clearCompletedTasks = useCallback((opts?: { silent?: boolean }) => {
    const removed = data.tasks.filter((t) => t.completed);
    if (removed.length === 0) return;
    setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => !t.completed) }));
    if (!opts?.silent) {
      showToast(
        isAr
          ? `تم مسح ${removed.length} مهام مكتملة`
          : `Cleared ${removed.length} completed task${removed.length === 1 ? '' : 's'}`,
        'info',
        {
          undoLabel: isAr ? 'تراجع' : 'Undo',
          onUndo: () => {
            setData((prev) => ({ ...prev, tasks: [...prev.tasks, ...removed] }));
          },
        }
      );
    }
  }, [data.tasks, isAr, showToast]);

  const batchCompleteTasks = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const targets = data.tasks.filter((t) => idSet.has(t.id) && !t.completed);
      if (targets.length === 0) return;

      const prevSnapshots = new Map(targets.map((t) => [t.id, t]));
      const nowIso = new Date().toISOString();
      const xpGain = targets.reduce((sum, t) => sum + (t.xpAwarded ? 0 : 25), 0);
      const activityLogSnapshot = data.activityLog;
      const spawnedRepeats: TaskItem[] = [];

      targets.forEach((target) => {
        if (!target.repeat || target.repeat === 'none' || target.repeatSpawned) return;
        const nextDueDate = getNextRepeatDateISO(target.dueDate, target.repeat, data.workingHours.days);
        const duplicateExists = data.tasks.some(
          (other) =>
            !other.completed &&
            other.title === target.title &&
            other.dueDate === nextDueDate &&
            other.repeat === target.repeat
        );
        if (duplicateExists) return;
        spawnedRepeats.push({
          ...target,
          id: `task-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          dueDate: nextDueDate,
          completed: false,
          failed: false,
          completedAt: undefined,
          xpAwarded: false,
          repeatSpawned: false,
          subtasks: target.subtasks?.map((subtask, index) => ({
            ...subtask,
            id: `st-${Date.now()}-${index}`,
            done: false,
          })),
          stepsDone: 0,
          totalSteps: target.subtasks?.length ?? 0,
        });
      });

      setData((prev) => ({
        ...prev,
        tasks: [
          ...spawnedRepeats,
          ...prev.tasks.map((t) =>
            prevSnapshots.has(t.id)
              ? {
                  ...t,
                  completed: true,
                  failed: false,
                  completedAt: nowIso,
                  xpAwarded: true,
                  repeatSpawned: t.repeat && t.repeat !== 'none' ? true : t.repeatSpawned,
                }
              : t
          ),
        ],
        xp: prev.xp + xpGain,
        activityLog:
          xpGain > 0
            ? appendActivity(prev.activityLog, {
                kind: 'task',
                title: isAr
                  ? `إكمال ${targets.length} مهام`
                  : `Completed ${targets.length} task${targets.length === 1 ? '' : 's'}`,
                xp: xpGain,
              })
            : prev.activityLog,
      }));

      if (xpGain > 0) {
        playVoiceCue('task-done', data.preferences);
        emitCelebration({ kind: 'task', label: `+${xpGain} XP` });
      }

      const msg = isAr
        ? `تم إكمال ${targets.length} ${targets.length === 1 ? 'مهمة' : 'مهام'}${xpGain > 0 ? ` · +${xpGain} XP` : ''}`
        : `${targets.length} task${targets.length === 1 ? '' : 's'} completed${xpGain > 0 ? ` · +${xpGain} XP` : ''}`;

      showToast(msg, 'success', {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        subtitle:
          spawnedRepeats.length > 0
            ? isAr
              ? `تم جدولة ${spawnedRepeats.length} تكرار${spawnedRepeats.length === 1 ? ' قادم' : 'ات قادمة'}`
              : `${spawnedRepeats.length} next occurrence${spawnedRepeats.length === 1 ? '' : 's'} scheduled`
            : undefined,
        onUndo: () => {
          const spawnedIds = new Set(spawnedRepeats.map((task) => task.id));
          setData((prev) => ({
            ...prev,
            tasks: prev.tasks
              .filter((t) => !spawnedIds.has(t.id))
              .map((t) => prevSnapshots.get(t.id) ?? t),
            xp: Math.max(0, prev.xp - xpGain),
            activityLog: activityLogSnapshot,
          }));
        },
      });
    },
    [data.tasks, data.workingHours, data.activityLog, data.preferences, isAr, showToast]
  );

  const batchMoveTasksToToday = useCallback(
    (ids: string[]) => {
      const today = getTodayISO();
      const idSet = new Set(ids);
      const targets = data.tasks.filter((t) => idSet.has(t.id) && (t.dueDate !== today || t.failed));
      if (targets.length === 0) return;

      const prevSnapshots = new Map(
        targets.map((t) => [t.id, { dueDate: t.dueDate, failed: t.failed }])
      );

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          prevSnapshots.has(t.id) ? { ...t, dueDate: today, failed: false } : t
        ),
      }));

      showToast(
        isAr
          ? `تم نقل ${targets.length} ${targets.length === 1 ? 'مهمة' : 'مهام'} إلى اليوم`
          : `${targets.length} task${targets.length === 1 ? '' : 's'} moved to today`,
        'success',
        {
          undoLabel: isAr ? 'تراجع' : 'Undo',
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) => {
                const snap = prevSnapshots.get(t.id);
                return snap ? { ...t, dueDate: snap.dueDate, failed: snap.failed } : t;
              }),
            }));
          },
        }
      );
    },
    [data.tasks, isAr, showToast]
  );

  const batchClearFailedTasks = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const targets = data.tasks.filter((t) => idSet.has(t.id) && t.failed);
      if (targets.length === 0) return;

      const affectedIds = new Set(targets.map((t) => t.id));
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (affectedIds.has(t.id) ? { ...t, failed: false } : t)),
      }));

      showToast(
        isAr
          ? `تم إلغاء وسم فائتة عن ${targets.length} ${targets.length === 1 ? 'مهمة' : 'مهام'}`
          : `Cleared missed flag on ${targets.length} task${targets.length === 1 ? '' : 's'}`,
        'info',
        {
          undoLabel: isAr ? 'تراجع' : 'Undo',
          onUndo: () => {
            setData((prev) => ({
              ...prev,
              tasks: prev.tasks.map((t) => (affectedIds.has(t.id) ? { ...t, failed: true } : t)),
            }));
          },
        }
      );
    },
    [data.tasks, isAr, showToast]
  );

  const batchDeleteTasks = useCallback(
    (ids: string[]) => {
      const idSet = new Set(ids);
      const removed = data.tasks.filter((t) => idSet.has(t.id));
      if (removed.length === 0) return;

      setData((prev) => ({ ...prev, tasks: prev.tasks.filter((t) => !idSet.has(t.id)) }));
      if (taskDetailsId && idSet.has(taskDetailsId)) {
        setTaskDetailsId(null);
      }

      showToast(
        isAr
          ? `تم حذف ${removed.length} ${removed.length === 1 ? 'مهمة' : 'مهام'}`
          : `${removed.length} task${removed.length === 1 ? '' : 's'} deleted`,
        'info',
        {
          undoLabel: isAr ? 'تراجع' : 'Undo',
          onUndo: () => {
            setData((prev) => {
              const existing = new Set(prev.tasks.map((t) => t.id));
              const restore = removed.filter((t) => !existing.has(t.id));
              return { ...prev, tasks: [...restore, ...prev.tasks] };
            });
          },
        }
      );
    },
    [data.tasks, isAr, showToast, taskDetailsId]
  );

  const replaceTasks = useCallback((tasks: TaskItem[]) => {
    setData((prev) => ({ ...prev, tasks }));
  }, []);

  const restoreDataSnapshot = useCallback((snapshot: AppDataState) => {
    setData(snapshot);
  }, []);

  const carryOverTasksToTomorrow = useCallback(
    (taskIds?: string[], opts?: { silent?: boolean }) => {
      const tomorrow = offsetDateISO(1);
      const today = getTodayISO();
      const targetIds = new Set(
        data.tasks
          .filter((t) => (taskIds ? taskIds.includes(t.id) : !t.completed && !t.failed && t.dueDate <= today))
          .map((t) => t.id)
      );
      if (targetIds.size === 0) return;
      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) =>
          targetIds.has(t.id) ? { ...t, dueDate: tomorrow, failed: false } : t
        ),
      }));
      if (!opts?.silent) {
        showToast(
          isAr
            ? `تم نقل ${targetIds.size} مهام إلى الغد`
            : `Moved ${targetIds.size} task${targetIds.size === 1 ? '' : 's'} to tomorrow`
        );
      }
    },
    [data.tasks, isAr, showToast]
  );

  const toggleTaskSubtask = useCallback((taskId: string, subtaskId: string) => {
    setData((prev) => {
      let xpDelta = 0;
      let subtaskTitle = '';
      let taskTitle = '';
      const ar = prev.preferences.language === 'ar';
      const tasks = prev.tasks.map((t) => {
        if (t.id !== taskId || !t.subtasks) return t;
        const subtasks = t.subtasks.map((s) => {
          if (s.id !== subtaskId) return s;
          const nextDone = !s.done;
          let xpAwarded = s.xpAwarded;
          if (nextDone && !s.xpAwarded) {
            xpDelta = 5;
            xpAwarded = true;
            subtaskTitle = s.title;
            taskTitle = t.title;
          }
          return { ...s, done: nextDone, xpAwarded };
        });
        return {
          ...t,
          subtasks,
          stepsDone: subtasks.filter((s) => s.done).length,
          totalSteps: subtasks.length,
        };
      });
      return {
        ...prev,
        tasks,
        xp: prev.xp + xpDelta,
        activityLog:
          xpDelta > 0
            ? appendActivity(prev.activityLog, {
                kind: 'task',
                title: ar
                  ? `خطوة "${subtaskTitle}" · ${taskTitle}`
                  : `Completed step "${subtaskTitle}" · ${taskTitle}`,
                xp: xpDelta,
              })
            : prev.activityLog,
      };
    });
  }, []);

  const addTaskSubtask = useCallback((taskId: string, title: string) => {
    const clean = title.trim();
    if (!clean) return;
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId) return t;
        const subtasks = [...(t.subtasks ?? []), { id: `st-${Date.now()}`, title: clean, done: false }];
        return {
          ...t,
          subtasks,
          stepsDone: subtasks.filter((s) => s.done).length,
          totalSteps: subtasks.length,
        };
      }),
    }));
  }, []);

  const deleteTaskSubtask = useCallback((taskId: string, subtaskId: string) => {
    setData((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => {
        if (t.id !== taskId || !t.subtasks) return t;
        const subtasks = t.subtasks.filter((s) => s.id !== subtaskId);
        return {
          ...t,
          subtasks,
          stepsDone: subtasks.filter((s) => s.done).length,
          totalSteps: subtasks.length,
        };
      }),
    }));
  }, []);

  const addHabit = useCallback(
    (
      name: string,
      nameAr: string,
      category: TaskCategory,
      targetPerWeek: number,
      listId: string,
      spiritual = false,
      scheduledDays?: number[],
      opts?: { silent?: boolean }
    ) => {
      const normalizedDays = normalizeScheduledDays(scheduledDays);
      const effectiveTarget = normalizedDays
        ? normalizedDays.length
        : Math.max(1, Math.min(7, targetPerWeek || 7));
      const uid = `h-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const habit: HabitItem = {
        id: uid,
        name,
        nameAr: nameAr || name,
        category,
        listId,
        targetPerWeek: effectiveTarget,
        scheduledDays: normalizedDays,
        completedDates: [],
        spiritual,
      };
      setData((prev) => ({ ...prev, habits: [...prev.habits, habit] }));
      if (!opts?.silent) {
        showToast(isAr ? `تمت إضافة العادة "${nameAr || name}"` : `Added habit "${name}"`);
      }
    },
    [isAr, showToast]
  );

  const updateHabitSchedule = useCallback(
    (id: string, patch: { targetPerWeek?: number; scheduledDays?: number[] | null }) => {
      setData((prev) => ({
        ...prev,
        habits: prev.habits.map((h) => {
          if (h.id !== id) return h;
          if (patch.scheduledDays === null) {
            const nextTarget =
              typeof patch.targetPerWeek === 'number'
                ? Math.max(1, Math.min(7, patch.targetPerWeek))
                : getHabitWeeklyTarget(h);
            return { ...h, scheduledDays: undefined, targetPerWeek: nextTarget };
          }
          if (patch.scheduledDays !== undefined) {
            const normalized = normalizeScheduledDays(patch.scheduledDays);
            if (normalized) {
              return { ...h, scheduledDays: normalized, targetPerWeek: normalized.length };
            }
            return {
              ...h,
              scheduledDays: undefined,
              targetPerWeek: Math.max(1, Math.min(7, patch.targetPerWeek ?? h.targetPerWeek)),
            };
          }
          if (typeof patch.targetPerWeek === 'number') {
            return {
              ...h,
              scheduledDays: undefined,
              targetPerWeek: Math.max(1, Math.min(7, patch.targetPerWeek)),
            };
          }
          return h;
        }),
      }));
    },
    []
  );

  const addHabitPresets = useCallback(
    (
      presets: Array<{ name: string; nameAr: string; category: TaskCategory; targetPerWeek: number; spiritual?: boolean }>,
      listId: string,
      options?: { silent?: boolean }
    ) => {
      const existingKeys = new Set(
        data.habits.flatMap((h) => [h.name.trim().toLowerCase(), h.nameAr.trim().toLowerCase()])
      );
      const now = Date.now();
      const toAdd: HabitItem[] = [];
      presets.forEach((p, idx) => {
        const enKey = p.name.trim().toLowerCase();
        const arKey = p.nameAr.trim().toLowerCase();
        if (existingKeys.has(enKey) || existingKeys.has(arKey)) return;
        existingKeys.add(enKey);
        existingKeys.add(arKey);
        toAdd.push({
          id: `h-${now}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          name: p.name,
          nameAr: p.nameAr || p.name,
          category: p.category,
          listId,
          targetPerWeek: p.targetPerWeek,
          completedDates: [],
          spiritual: Boolean(p.spiritual),
        });
      });
      if (toAdd.length === 0) return 0;
      setData((prev) => ({ ...prev, habits: [...prev.habits, ...toAdd] }));
      if (!options?.silent) {
        if (toAdd.length === 1) {
          const one = toAdd[0];
          showToast(isAr ? `تمت إضافة "${one.nameAr || one.name}"` : `Added "${one.name}"`);
        } else {
          showToast(isAr ? `تمت إضافة ${toAdd.length} عادات جاهزة` : `Added ${toAdd.length} preset habits`);
        }
      }
      return toAdd.length;
    },
    [data.habits, isAr, showToast]
  );

  const toggleHabitDate = useCallback((id: string, date: string, opts?: { silent?: boolean }) => {
    const silent = Boolean(opts?.silent);
    let pendingToasts: string[] = [];
    let queued = false;
    setData((prev) => {
      pendingToasts = [];
      let xpDelta = 0;
      let checkedHabitName = '';
      let checkedOnDate = false;
      const ar = prev.preferences.language === 'ar';
      const today = getTodayISO();
      const habits = prev.habits.map((h) => {
        if (h.id !== id) return h;
        const exists = h.completedDates.includes(date);
        if (!exists) {
          checkedOnDate = true;
          checkedHabitName = ar ? h.nameAr : h.name;
          if (date === today) {
            xpDelta = 15;
          }
        }
        return {
          ...h,
          completedDates: exists ? h.completedDates.filter((d) => d !== date) : [...h.completedDates, date],
        };
      });

      let activityLog = checkedOnDate
        ? appendActivity(prev.activityLog, {
            kind: 'habit',
            title:
              date === today
                ? ar ? `إنجاز "${checkedHabitName}"` : `Checked off "${checkedHabitName}"`
                : ar ? `تسجيل "${checkedHabitName}" (${date})` : `Logged "${checkedHabitName}" (${date})`,
            xp: xpDelta,
          })
        : prev.activityLog;

      // Real weekly XP milestones (awarded once per ISO week)
      const weekKey = getWeekStartISO(today);
      const last7Set = new Set(Array.from({ length: 7 }, (_, i) => offsetDateISO(i - 6)));
      const weeklyTotal = habits.reduce(
        (sum, h) => sum + h.completedDates.filter((d) => last7Set.has(d)).length,
        0
      );
      const prevAwarded = prev.awardedMilestonesByWeek?.[weekKey] ?? [];
      const awardedSet = new Set(prevAwarded);
      let milestoneBonus = 0;

      for (const m of HABIT_WEEKLY_MILESTONES) {
        if (weeklyTotal >= m.goal && !awardedSet.has(m.id)) {
          awardedSet.add(m.id);
          milestoneBonus += m.xp;
          activityLog = appendActivity(activityLog, {
            kind: 'habit',
            title: ar ? `إنجاز أسبوعي: ${m.labelAr}` : `Weekly milestone: ${m.labelEn}`,
            xp: m.xp,
          });
          pendingToasts.push(
            ar ? `إنجاز أسبوعي: ${m.labelAr} · +${m.xp} XP` : `Weekly milestone: ${m.labelEn} · +${m.xp} XP`
          );
        }
      }

      if (!queued && (checkedOnDate || pendingToasts.length > 0)) {
        queued = true;
        const shouldCelebrate = checkedOnDate;
        const habitXpLabel = xpDelta > 0 ? `+${xpDelta} XP` : undefined;
        queueMicrotask(() => {
          const list = pendingToasts;
          pendingToasts = [];
          if (!silent) {
            list.forEach((msg) => showToast(msg, 'level-up'));
          }
          if (shouldCelebrate) {
            emitCelebration({ kind: 'habit', label: habitXpLabel });
          }
        });
      }

      return {
        ...prev,
        habits,
        xp: prev.xp + xpDelta + milestoneBonus,
        activityLog,
        awardedMilestonesByWeek:
          milestoneBonus > 0
            ? { ...(prev.awardedMilestonesByWeek ?? {}), [weekKey]: Array.from(awardedSet) }
            : prev.awardedMilestonesByWeek,
      };
    });
  }, [showToast]);

  const deleteHabit = useCallback(
    (id: string) => {
      const target = data.habits.find((h) => h.id === id);
      if (!target) return;
      setData((prev) => ({ ...prev, habits: prev.habits.filter((h) => h.id !== id) }));
      if (habitCalendarId === id) setHabitCalendarId(null);
      const dispName = isAr ? target.nameAr : target.name;
      showToast(isAr ? `تم حذف "${dispName}"` : `Removed "${dispName}"`, 'info', {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        onUndo: () => {
          setData((prev) => {
            if (prev.habits.some((h) => h.id === target.id)) return prev;
            return { ...prev, habits: [...prev.habits, target] };
          });
        },
      });
    },
    [data.habits, habitCalendarId, isAr, showToast]
  );

  const addHabitList = useCallback((name: string): HabitList => {
    const newList: HabitList = { id: `list-${Date.now()}`, name: name.trim() || (isAr ? 'قائمة جديدة' : 'New List') };
    setData((prev) => ({ ...prev, habitLists: [...prev.habitLists, newList] }));
    showToast(isAr ? `تم إنشاء القائمة "${newList.name}"` : `Created list "${newList.name}"`);
    return newList;
  }, [isAr, showToast]);

  const renameHabitList = useCallback((id: string, name: string) => {
    const clean = name.trim();
    if (!clean) return;
    setData((prev) => ({
      ...prev,
      habitLists: prev.habitLists.map((l) => (l.id === id ? { ...l, name: clean } : l)),
    }));
  }, []);

  const deleteHabitList = useCallback((id: string) => {
    setData((prev) => {
      const remaining = prev.habitLists.filter((l) => l.id !== id);
      const fallbackId = remaining[0]?.id ?? 'general';
      return {
        ...prev,
        habitLists: remaining.length > 0 ? remaining : [{ id: 'general', name: 'General' }],
        habits: prev.habits.map((h) => (h.listId === id ? { ...h, listId: fallbackId } : h)),
      };
    });
    showToast(isAr ? 'تم حذف قائمة العادات' : 'Habit list removed', 'info');
  }, [isAr, showToast]);

  const dayCompanion = useMemo(
    () =>
      analyzeDayCompanionState({
        todayISO,
        nowMinutes,
        workingHours: data.workingHours,
        prayers,
        islamicMode: data.preferences.islamicMode,
        missedTaskGraceMin: data.preferences.missedTaskFollowUpMin ?? 20,
        tasks: data.tasks,
        habits: data.habits,
        sessions: data.sessions,
        prayedByDate: data.prayedByDate,
      }),
    [
      todayISO,
      nowMinutes,
      data.workingHours,
      prayers,
      data.preferences.islamicMode,
      data.preferences.missedTaskFollowUpMin,
      data.tasks,
      data.habits,
      data.sessions,
      data.prayedByDate,
    ]
  );

  const dayOrganizationPlan = useMemo(
    () =>
      buildDayOrganizationPlan({
        analysis: dayCompanion,
        workingHours: data.workingHours,
        prayers,
        islamicMode: data.preferences.islamicMode,
        tasks: data.tasks,
        tomorrowISO: offsetDateISO(1),
      }),
    [dayCompanion, data.workingHours, prayers, data.preferences.islamicMode, data.tasks]
  );

  const proactiveMutedToday = proactiveTracker.mutedDateISO === todayISO;

  const organizeDayWithPlan = useCallback(
    (opts?: { includeOverflowTomorrow?: boolean }): number => {
      const placements = dayOrganizationPlan.placements;
      const overflow = opts?.includeOverflowTomorrow ? dayOrganizationPlan.overflowToTomorrow : [];
      if (placements.length === 0 && overflow.length === 0) {
        showToast(
          isAr ? 'يومك مرتب بالفعل ولا توجد مهام متراكمة.' : 'Your day is already structured with no unscheduled items.',
          'info'
        );
        return 0;
      }

      const placementMap = new Map(placements.map((p) => [p.task.id, p]));
      const overflowSet = new Set(overflow.map((t) => t.id));
      const snapshots = new Map<string, { dueDate: string; startTime?: string; failed?: boolean }>();

      setData((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => {
          const p = placementMap.get(t.id);
          if (p) {
            snapshots.set(t.id, { dueDate: t.dueDate, startTime: t.startTime, failed: t.failed });
            return { ...t, dueDate: p.toDate, startTime: p.toStartTime, failed: false };
          }
          if (overflowSet.has(t.id)) {
            snapshots.set(t.id, { dueDate: t.dueDate, startTime: t.startTime, failed: t.failed });
            return { ...t, dueDate: dayOrganizationPlan.tomorrowISO, startTime: undefined, failed: false };
          }
          return t;
        }),
      }));

      const totalUpdated = placements.length + overflow.length;
      const msg =
        placements.length > 0 && overflow.length > 0
          ? isAr
            ? `تم ترتيب ${placements.length} لليوم ونقل ${overflow.length} للغد`
            : `Scheduled ${placements.length} for today & moved ${overflow.length} to tomorrow`
          : placements.length > 0
            ? isAr
              ? `تم تنظيم ${placements.length} ${placements.length === 1 ? 'مهمة' : 'مهام'} في جدول اليوم`
              : `Organized ${placements.length} task${placements.length === 1 ? '' : 's'} into today's schedule`
            : isAr
              ? `تم نقل ${overflow.length} مهام للغد`
              : `Moved ${overflow.length} task${overflow.length === 1 ? '' : 's'} to tomorrow`;

      pruneProactivePopups([
        'organize-day',
        ...placements.map((p) => `missed-task:${p.task.id}`),
        ...overflow.map((t) => `missed-task:${t.id}`),
      ]);

      showToast(msg, 'success', {
        undoLabel: isAr ? 'تراجع' : 'Undo',
        onUndo: () => {
          setData((prev) => ({
            ...prev,
            tasks: prev.tasks.map((t) => {
              const snap = snapshots.get(t.id);
              return snap ? { ...t, dueDate: snap.dueDate, startTime: snap.startTime, failed: snap.failed } : t;
            }),
          }));
        },
      });
      return totalUpdated;
    },
    [dayOrganizationPlan, isAr, pruneProactivePopups, showToast]
  );

  const muteProactiveNudgesToday = useCallback(() => {
    updateProactiveTracker((prev) => muteProactiveToday(prev, todayISO));
    showToast(
      isAr ? 'تم تهدئة المتابعة الذكية لبقية اليوم' : 'Smart check-ins paused for the rest of today',
      'info'
    );
  }, [isAr, showToast, todayISO, updateProactiveTracker]);

  const unmuteProactiveNudgesToday = useCallback(() => {
    updateProactiveTracker((prev) => ({ ...prev, mutedDateISO: null }));
    showToast(isAr ? 'تم استئناف المتابعة الذكية' : 'Smart check-ins resumed', 'success');
  }, [isAr, showToast, updateProactiveTracker]);

  const handleProactiveAction = useCallback(
    (actionId: string) => {
      const rescheduleMatch = /^reschedule-task:(.+):(\d{2}:\d{2})$/.exec(actionId);
      if (rescheduleMatch) {
        const [, taskId, slot] = rescheduleMatch;
        updateTask(taskId, { dueDate: todayISO, startTime: slot, failed: false });
        showToast(isAr ? `تم نقل المهمة إلى ${slot}` : `Task moved to ${slot}`, 'success');
        return;
      }

      if (actionId.startsWith('complete-task:')) {
        const taskId = actionId.slice('complete-task:'.length);
        const task = data.tasks.find((t) => t.id === taskId);
        if (task && !task.completed) toggleTask(taskId);
        return;
      }

      if (actionId.startsWith('focus-task:')) {
        const taskId = actionId.slice('focus-task:'.length);
        setTimerTaskId(taskId);
        startFocusSession();
        setActiveView('pomodoro');
        return;
      }

      if (actionId.startsWith('tomorrow-task:')) {
        const taskId = actionId.slice('tomorrow-task:'.length);
        updateTask(taskId, { dueDate: offsetDateISO(1), startTime: undefined, failed: false });
        showToast(isAr ? 'تم تأجيل المهمة إلى الغد' : 'Task moved to tomorrow', 'info');
        return;
      }

      if (actionId === 'organize-day') {
        organizeDayWithPlan();
        return;
      }

      if (actionId === 'open-today') {
        setActiveView('today');
        return;
      }

      if (actionId.startsWith('complete-habit:')) {
        const habitId = actionId.slice('complete-habit:'.length);
        const habit = data.habits.find((h) => h.id === habitId);
        if (habit && !habit.completedDates.includes(todayISO)) {
          toggleHabitDate(habitId, todayISO);
        }
        return;
      }

      if (actionId === 'open-habits') {
        setActiveView('habits');
        return;
      }

      const snoozeMatch = /^snooze-topic:(.+):(\d+)$/.exec(actionId);
      if (snoozeMatch) {
        const [, topicKey, minStr] = snoozeMatch;
        const mins = Math.max(15, Number(minStr) || 60);
        updateProactiveTracker((prev) => snoozeProactiveTopic(prev, topicKey, mins, todayISO));
        showToast(
          isAr ? 'حسناً، سأذكّرك لاحقاً بلطف' : 'Got it — I’ll check back gently later',
          'info'
        );
        return;
      }

      if (actionId === 'mute-proactive-today') {
        muteProactiveNudgesToday();
      }
    },
    [
      data.habits,
      data.tasks,
      isAr,
      muteProactiveNudgesToday,
      organizeDayWithPlan,
      showToast,
      startFocusSession,
      todayISO,
      toggleHabitDate,
      toggleTask,
      updateProactiveTracker,
      updateTask,
    ]
  );

  const dispatchProactiveCandidate = useCallback(
    async (candidate: NonNullable<ReturnType<typeof selectProactiveNudge>>, nowMs: number, forceImmediate: boolean) => {
      updateProactiveTracker((prev) => recordNudgeFired(prev, candidate.topicKey, dayCompanion.todayISO, nowMs));
      await pushNotification(candidate.title, candidate.body, candidate.bellKind, true, {
        eventId: candidate.eventId,
        popupKind: candidate.popupKind,
        timestamp: formatHHMM(new Date(nowMs)),
        actions: candidate.actions,
        onAction: handleProactiveAction,
        force: forceImmediate,
      });
    },
    [dayCompanion.todayISO, handleProactiveAction, pushNotification, updateProactiveTracker]
  );

  evaluateProactiveNudgeRef.current = (opts) => {
    const nowMs = opts?.nowMs ?? Date.now();
    const returned = Boolean(opts?.returnedFromAbsence);
    if (activeNotifRef.current) return;

    const candidate = selectProactiveNudge({
      analysis: dayCompanion,
      plan: dayOrganizationPlan,
      preferences: data.preferences,
      workingHours: data.workingHours,
      prayers,
      isFocusing,
      nowMs,
      tracker: proactiveTrackerRef.current,
      forceImmediate: false,
      returnedFromAbsence: returned,
    });

    if (!candidate) return;

    const idleEnough = nowMs - lastUserActivityAtMsRef.current >= 90_000;
    const quietWelcomeReady =
      proactiveTrackerRef.current.nudgesToday === 0 &&
      nowMs - sessionMountedAtMsRef.current >= 4_000;

    if (candidate.popupKind !== 'missed-task' && !returned && !idleEnough && !quietWelcomeReady) {
      return;
    }

    if (returned) {
      returnedFromAbsenceRef.current = false;
    }
    void dispatchProactiveCandidate(candidate, nowMs, false);
  };

  const triggerProactiveCheckInNow = useCallback(async (): Promise<boolean> => {
    const nowMs = Date.now();
    const candidate = selectProactiveNudge({
      analysis: dayCompanion,
      plan: dayOrganizationPlan,
      preferences: data.preferences,
      workingHours: data.workingHours,
      prayers,
      isFocusing,
      nowMs,
      tracker: proactiveTrackerRef.current,
      forceImmediate: true,
      returnedFromAbsence: true,
    });

    if (!candidate) {
      showToast(
        isAr
          ? 'يومك منظم الآن ولا توجد مهام فائتة أو عادات متأخرة.'
          : 'Everything looks organized — no missed tasks or open check-ins right now.',
        'success'
      );
      return false;
    }

    pruneProactivePopups();
    await dispatchProactiveCandidate(candidate, nowMs, true);
    return true;
  }, [
    data.preferences,
    data.workingHours,
    dayCompanion,
    dayOrganizationPlan,
    dispatchProactiveCandidate,
    isAr,
    isFocusing,
    prayers,
    pruneProactivePopups,
    showToast,
  ]);

  const updateWorkingHours = useCallback((patch: Partial<WorkingHoursConfig>) => {
    setData((prev) => ({
      ...prev,
      workingHours: { ...prev.workingHours, ...patch },
    }));
  }, []);

  // Explicitly block premature check-off of future prayers
  const togglePrayerLogged = useCallback(
    (key: PrayerKey, opts?: { silent?: boolean }) => {
      const silent = Boolean(opts?.silent);
      const prayerTimeStr = prayers[key];
      const prayerMin = timeStringToMinutes(prayerTimeStr);
      if (nowMinutes < prayerMin) {
        const label = localizePrayerName(key, isAr);
        if (!silent) {
          showToast(
            isAr ? `لم يحن وقت صلاة ${label} بعد (${prayerTimeStr})` : `${label} has not started yet (${prayerTimeStr})`,
            'warning'
          );
        }
        return;
      }
      const today = getTodayISO();
      let pendingToastMsg: string | null = null;
      let prayerToastQueued = false;
      setData((prev) => {
        pendingToastMsg = null;
        const current = prev.prayedByDate[today] ?? [];
        const exists = current.includes(key);
        const nextList = exists ? current.filter((k) => k !== key) : [...current, key];
        const ar = prev.preferences.language === 'ar';
        const label = localizePrayerName(key, ar);
        if (!exists) {
          pendingToastMsg = ar ? `تم تسجيل صلاة ${label} · +10 XP` : `${label} prayer logged · +10 XP`;
          if (!prayerToastQueued) {
            prayerToastQueued = true;
            queueMicrotask(() => {
              const msg = pendingToastMsg;
              pendingToastMsg = null;
              if (msg) {
                if (!silent) {
                  showToast(msg);
                }
                emitCelebration({ kind: 'prayer', label: '+10 XP' });
              }
            });
          }
        }
        return {
          ...prev,
          xp: exists ? prev.xp : prev.xp + 10,
          prayedByDate: { ...prev.prayedByDate, [today]: nextList },
          activityLog: exists
            ? prev.activityLog
            : appendActivity(prev.activityLog, {
                kind: 'prayer',
                title: ar ? `تسجيل صلاة ${label}` : `Logged ${label} prayer`,
                xp: 10,
              }),
        };
      });
    },
    [prayers, nowMinutes, isAr, showToast]
  );

  const tapTasbih = useCallback(() => {
    playSubtleTick();
    let pendingCuePrefs: PreferencesState | null = null;
    let cueQueued = false;
    setData((prev) => {
      pendingCuePrefs = null;
      const ar = prev.preferences.language === 'ar';
      const phrases = [...TASBIH_PHRASES, ...(prev.customDhikrPhrases ?? [])];
      const safeIdx = prev.tasbih.phraseIndex % phrases.length;
      const next = prev.tasbih.count >= prev.tasbih.target ? 1 : prev.tasbih.count + 1;
      const xpBump = prev.tasbih.count + 1 === prev.tasbih.target ? 10 : 0;
      const phraseLabel = ar
        ? (phrases[safeIdx]?.ar ?? TASBIH_PHRASES[0].ar)
        : (phrases[safeIdx]?.en ?? TASBIH_PHRASES[0].en);
      if (xpBump > 0) {
        pendingCuePrefs = prev.preferences;
        const targetCount = prev.tasbih.target;
        if (!cueQueued) {
          cueQueued = true;
          queueMicrotask(() => {
            const prefs = pendingCuePrefs;
            pendingCuePrefs = null;
            if (prefs) {
              playVoiceCue('tasbih-complete', prefs);
              emitCelebration({
                kind: 'tasbih-complete',
                label: `${targetCount}/${targetCount} · +10 XP`,
              });
            }
          });
        }
      }
      return {
        ...prev,
        xp: prev.xp + xpBump,
        tasbih: { ...prev.tasbih, count: next, totalLifetime: prev.tasbih.totalLifetime + 1 },
        activityLog: xpBump > 0
          ? appendActivity(prev.activityLog, {
              kind: 'tasbih',
              title: ar
                ? `إتمام ${prev.tasbih.target} ${phraseLabel}`
                : `Completed ${prev.tasbih.target} ${phraseLabel}`,
              xp: xpBump,
            })
          : prev.activityLog,
      };
    });
  }, []);
  tapTasbihRef.current = tapTasbih;

  const resetTasbih = useCallback(() => {
    setData((prev) => ({ ...prev, tasbih: { ...prev.tasbih, count: 0 } }));
  }, []);

  const setTasbihTarget = useCallback((target: 33 | 99 | 100) => {
    setData((prev) => ({ ...prev, tasbih: { ...prev.tasbih, target, count: Math.min(prev.tasbih.count, target) } }));
  }, []);

  const cycleTasbihPhrase = useCallback((step: 1 | -1 = 1) => {
    setData((prev) => {
      const len = TASBIH_PHRASES.length + (prev.customDhikrPhrases?.length ?? 0);
      return {
        ...prev,
        tasbih: {
          ...prev.tasbih,
          phraseIndex: (prev.tasbih.phraseIndex + step + len) % len,
        },
      };
    });
  }, []);

  const setTasbihPhrase = useCallback((index: number) => {
    setData((prev) => {
      const len = TASBIH_PHRASES.length + (prev.customDhikrPhrases?.length ?? 0);
      const safeIdx = ((index % len) + len) % len;
      return {
        ...prev,
        tasbih: {
          ...prev.tasbih,
          phraseIndex: safeIdx,
        },
      };
    });
  }, []);

  const addCustomAyah = useCallback((item: Omit<AyahItem, 'id' | 'custom'>) => {
    const entry: AyahItem = { ...item, id: `ayah-c-${Date.now()}`, custom: true };
    setData((prev) => ({ ...prev, customAyat: [...(prev.customAyat ?? []), entry] }));
    showToast(isAr ? `تمت إضافة آية مخصصة (${entry.refAr || entry.ref})` : `Added custom ayah (${entry.ref})`);
  }, [isAr, showToast]);

  const deleteCustomAyah = useCallback((id: string) => {
    setData((prev) => ({ ...prev, customAyat: (prev.customAyat ?? []).filter((a) => a.id !== id) }));
    showToast(isAr ? 'تم حذف الآية المخصصة' : 'Removed custom ayah', 'info');
  }, [isAr, showToast]);

  const addCustomAzkar = useCallback((item: Omit<AzkarItem, 'id' | 'custom'>) => {
    const entry: AzkarItem = { ...item, id: `azkar-c-${Date.now()}`, custom: true };
    setData((prev) => ({ ...prev, customAzkar: [...(prev.customAzkar ?? []), entry] }));
    showToast(isAr ? `تمت إضافة ذكر مخصص (${entry.refAr || entry.ref})` : `Added custom zikr (${entry.ref})`);
  }, [isAr, showToast]);

  const deleteCustomAzkar = useCallback((id: string) => {
    setData((prev) => ({ ...prev, customAzkar: (prev.customAzkar ?? []).filter((a) => a.id !== id) }));
    showToast(isAr ? 'تم حذف الذكر المخصص' : 'Removed custom zikr', 'info');
  }, [isAr, showToast]);

  const addCustomDuaa = useCallback((item: Omit<DuaaItem, 'id' | 'custom'>) => {
    const entry: DuaaItem = { ...item, id: `duaa-c-${Date.now()}`, custom: true };
    setData((prev) => ({ ...prev, customDuaa: [...(prev.customDuaa ?? []), entry] }));
    showToast(isAr ? `تمت إضافة دعاء مخصص (${entry.refAr || entry.ref})` : `Added custom duaa (${entry.ref})`);
  }, [isAr, showToast]);

  const deleteCustomDuaa = useCallback((id: string) => {
    setData((prev) => ({ ...prev, customDuaa: (prev.customDuaa ?? []).filter((d) => d.id !== id) }));
    showToast(isAr ? 'تم حذف الدعاء المخصص' : 'Removed custom duaa', 'info');
  }, [isAr, showToast]);

  const addCustomDhikr = useCallback((item: Omit<DhikrPhrase, 'id' | 'custom'>) => {
    const entry: DhikrPhrase = { ...item, id: `dhikr-c-${Date.now()}`, custom: true };
    setData((prev) => ({ ...prev, customDhikrPhrases: [...(prev.customDhikrPhrases ?? []), entry] }));
    showToast(isAr ? `تمت إضافة تسبيح "${entry.ar}"` : `Added dhikr "${entry.en}"`);
  }, [isAr, showToast]);

  const deleteCustomDhikr = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      customDhikrPhrases: (prev.customDhikrPhrases ?? []).filter((d) => d.id !== id),
      tasbih: { ...prev.tasbih, phraseIndex: 0 },
    }));
    showToast(isAr ? 'تم حذف التسبيح المخصص' : 'Removed custom dhikr', 'info');
  }, [isAr, showToast]);

  const setEveningReviewNote = useCallback((eveningReviewNote: string) => {
    setData((prev) => ({ ...prev, eveningReviewNote }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setData((prev) => ({ ...prev, notifications: prev.notifications.map((n) => ({ ...n, read: true })) }));
  }, []);

  const clearNotifications = useCallback(() => {
    setData((prev) => ({ ...prev, notifications: [] }));
  }, []);

  const stampBackupTime = () => {
    const label = isAr
      ? `اليوم، ${new Date().toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' })}`
      : `Today, ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    setData((prev) => ({ ...prev, lastAutoBackupISO: getTodayISO(), preferences: { ...prev.preferences, lastBackupAt: label } }));
    return label;
  };

  const exportBackupJSON = useCallback(() => {
    return JSON.stringify({ app: 'Nazmli Desktop', version: 1, exportedAt: new Date().toISOString(), data }, null, 2);
  }, [data]);

  const downloadBackupFile = useCallback(() => {
    const json = exportBackupJSON();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `nazmli-backup-${getTodayISO()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    stampBackupTime();
    showToast(isAr ? 'تم تنزيل ملف النسخة الاحتياطية' : 'Backup file downloaded');
  }, [exportBackupJSON, isAr, showToast]);

  const copyBackupToClipboard = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(exportBackupJSON());
      stampBackupTime();
      showToast(isAr ? 'تم نسخ النسخة الاحتياطية إلى الحافظة' : 'Backup JSON copied to clipboard');
    } catch {
      showToast(
        isAr ? 'تعذر الوصول إلى الحافظة — استخدم حفظ ملف نسخة احتياطية' : 'Unable to access clipboard — use Save Backup File',
        'warning'
      );
    }
  }, [exportBackupJSON, isAr, showToast]);

  const inspectBackupJSON = useCallback((raw: string) => {
    const invalidErr = isAr ? 'هذا الملف ليس نسخة احتياطية صالحة لنظملي.' : 'That is not a Nazmli backup.';
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        return { ok: false as const, error: invalidErr };
      }
      const isEnvelope = parsed.app === 'Nazmli Desktop' && parsed.data && typeof parsed.data === 'object';
      const payload: Partial<AppDataState> = isEnvelope ? parsed.data : parsed;
      const looksLikeNazmli =
        isEnvelope ||
        Array.isArray(payload.tasks) ||
        Array.isArray(payload.habits) ||
        Boolean(payload.preferences && typeof payload.preferences === 'object');
      if (!looksLikeNazmli) {
        return { ok: false as const, error: invalidErr };
      }
      return {
        ok: true as const,
        tasksCount: Array.isArray(payload.tasks) ? payload.tasks.length : 0,
        habitsCount: Array.isArray(payload.habits) ? payload.habits.length : 0,
        sessionsCount: Array.isArray(payload.sessions) ? payload.sessions.length : 0,
        savedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : typeof parsed.savedAt === 'string' ? parsed.savedAt : undefined,
        data: payload,
      };
    } catch {
      return { ok: false as const, error: invalidErr };
    }
  }, [isAr]);

  const applyParsedBackup = useCallback(
    (payload: Partial<AppDataState>) => {
      setData(migrateState(payload));
      showToast(isAr ? 'تمت استعادة النسخة الاحتياطية بنجاح' : 'Backup restored successfully');
    },
    [isAr, showToast]
  );

  const restoreBackupFromJSON = useCallback(
    (raw: string): { ok: boolean; error?: string } => {
      const inspected = inspectBackupJSON(raw);
      if (!inspected.ok) return { ok: false, error: inspected.error };
      applyParsedBackup(inspected.data);
      return { ok: true };
    },
    [inspectBackupJSON, applyParsedBackup]
  );

  const syncFullscreenState = useCallback(async () => {
    const requestId = ++fullscreenSyncIdRef.current;
    let active = Boolean(document.fullscreenElement);
    try {
      const nativeFullscreen = await getDesktopFullscreenState();
      if (nativeFullscreen !== null) active = nativeFullscreen;
    } catch (error) {
      console.error('Failed to read the desktop fullscreen state.', error);
      return;
    }
    if (requestId !== fullscreenSyncIdRef.current) return;

    setIsFullscreen(active);
    setData((prev) => {
      if (active) {
        if (prev.preferences.screenMode !== 'fullscreen') {
          preFullscreenScreenModeRef.current =
            prev.preferences.screenMode === 'maximized' ? 'maximized' : 'windowed';
          return { ...prev, preferences: { ...prev.preferences, screenMode: 'fullscreen' } };
        }
        return prev;
      }
      if (prev.preferences.screenMode === 'fullscreen') {
        return {
          ...prev,
          preferences: { ...prev.preferences, screenMode: preFullscreenScreenModeRef.current },
        };
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    const syncFullscreen = () => {
      void syncFullscreenState();
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    window.addEventListener('resize', syncFullscreen);
    window.addEventListener('focus', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      window.removeEventListener('resize', syncFullscreen);
      window.removeEventListener('focus', syncFullscreen);
    };
  }, [syncFullscreenState]);

  const toggleFullscreen = useCallback(() => {
    const nextFullscreen = !isFullscreen;
    if (triggerDesktopFullscreenAction(nextFullscreen)) {
      window.setTimeout(() => {
        void syncFullscreenState();
      }, 100);
      return;
    }

    if (!document.fullscreenElement) {
      if (data.preferences.screenMode !== 'fullscreen') {
        preFullscreenScreenModeRef.current =
          data.preferences.screenMode === 'maximized' ? 'maximized' : 'windowed';
      }
      const req = document.documentElement.requestFullscreen?.();
      if (req) {
        req.then(syncFullscreenState).catch((error: unknown) => {
          console.error('Failed to enter fullscreen mode.', error);
          void syncFullscreenState();
        });
      }
    } else {
      const exit = document.exitFullscreen?.();
      if (exit) {
        exit.then(syncFullscreenState).catch((error: unknown) => {
          console.error('Failed to exit fullscreen mode.', error);
          void syncFullscreenState();
        });
      }
    }
  }, [data.preferences.screenMode, isFullscreen, syncFullscreenState]);

  const handleWindowControl = useCallback(
    (action: 'minimize' | 'maximize' | 'close') => {
      if (action === 'minimize') {
        if (!triggerDesktopWindowAction('minimize')) setTrayMinimized(true);
      } else if (action === 'maximize') {
        if (!triggerDesktopWindowAction('maximize')) toggleFullscreen();
      } else if (action === 'close') {
        if (data.preferences.closeBehavior === 'tray') {
          if (!triggerDesktopWindowAction('close-to-tray')) setTrayMinimized(true);
        } else if (!triggerDesktopWindowAction('exit')) {
          showToast(
            isAr
              ? 'تم طلب الخروج — سيقوم تطبيق سطح المكتب بإغلاق نظملي'
              : 'Exit requested — active desktop wrapper would quit Nazmli',
            'info'
          );
        }
      }
    },
    [data.preferences.closeBehavior, isAr, toggleFullscreen, showToast]
  );

  // Keep popup action handlers pointed at the latest state closures
  actionHandlersRef.current = {
    markPrayed: togglePrayerLogged,
    startFocus: () => {
      setActiveView('pomodoro');
      startFocusSession();
    },
    startShortBreak: () => {
      setActiveView('pomodoro');
      const sec = (data.pomodoroShortMin ?? 5) * 60;
      setTimerMode('short-break');
      setTimerSecondsLeft(sec);
      timerEndTimeMsRef.current = Date.now() + sec * 1000;
      setTimerRunning(true);
    },
    openReview: () => setDailyReviewOpen(true),
  };

  useEffect(() => {
    const eventsOn = window.runtime?.EventsOn;
    if (!eventsOn || !isNativeHostAvailable()) return;
    return eventsOn('nazmli:island:action', (raw) => {
      let parsed: unknown;
      try {
        parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
      } catch (error) {
        console.error('Failed to parse Desktop Island action:', error);
        return;
      }
      if (!parsed || typeof parsed !== 'object' || !('type' in parsed)) {
        console.error('Received an invalid Desktop Island action.');
        return;
      }
      if (parsed.type === 'timer-toggle') {
        if (timerRunning) pauseFocusSession();
        else toggleTimerRunning();
      } else if (parsed.type === 'timer-start') {
        if ('taskId' in parsed && typeof parsed.taskId === 'string' && parsed.taskId) {
          setTimerTaskId(parsed.taskId);
          startFocusSession();
        } else if (!timerRunning) {
          toggleTimerRunning();
        }
      } else if (parsed.type === 'timer-reset') {
        resetTimer();
      } else if (parsed.type === 'timer-extend') {
        const delta =
          'minutes' in parsed && typeof parsed.minutes === 'number' && parsed.minutes > 0
            ? parsed.minutes
            : 5;
        extendTimerMinutes(delta);
      } else if (
        parsed.type === 'timer-mode' &&
        'mode' in parsed &&
        (parsed.mode === 'focus' || parsed.mode === 'short-break' || parsed.mode === 'long-break')
      ) {
        switchTimerMode(parsed.mode);
      } else if (
        parsed.type === 'task-complete' &&
        'taskId' in parsed &&
        typeof parsed.taskId === 'string'
      ) {
        const task = data.tasks.find((item) => item.id === parsed.taskId);
        if (task && !task.completed && !task.failed) toggleTask(task.id);
      } else if (
        parsed.type === 'task-add' &&
        'title' in parsed &&
        typeof parsed.title === 'string'
      ) {
        const clean = parsed.title.trim();
        if (clean) {
          addTask({
            title: clean,
            dueDate: todayISO,
            durationMin: 30,
            priority: 'medium',
            category: 'personal',
          });
        }
      } else if (
        parsed.type === 'note-add' &&
        'text' in parsed &&
        typeof parsed.text === 'string'
      ) {
        addQuickNoteItem(parsed.text);
      } else if (
        parsed.type === 'note-toggle-pin' &&
        'id' in parsed &&
        typeof parsed.id === 'string'
      ) {
        toggleQuickNotePinItem(parsed.id);
      } else if (
        parsed.type === 'note-delete' &&
        'id' in parsed &&
        typeof parsed.id === 'string'
      ) {
        deleteQuickNoteItem(parsed.id);
      } else if (
        parsed.type === 'note-to-task' &&
        'id' in parsed &&
        typeof parsed.id === 'string'
      ) {
        const removed = deleteQuickNoteItem(parsed.id);
        if (removed) {
          const taskFields = buildTaskFromNoteText(removed.text);
          addTask({
            ...taskFields,
            dueDate: todayISO,
            durationMin: 30,
            priority: 'medium',
            category: 'personal',
          });
        }
      } else if (
        parsed.type === 'prayer-toggle' &&
        'prayer' in parsed &&
        typeof parsed.prayer === 'string' &&
        ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'].includes(parsed.prayer)
      ) {
        togglePrayerLogged(parsed.prayer as PrayerKey);
      } else if (
        parsed.type === 'habit-toggle' &&
        'habitId' in parsed &&
        typeof parsed.habitId === 'string'
      ) {
        toggleHabitDate(parsed.habitId, todayISO);
      } else if (parsed.type === 'tasbih-tap') {
        tapTasbihRef.current();
      } else if (
        parsed.type === 'island-mode' &&
        'content' in parsed &&
        typeof parsed.content === 'string'
      ) {
        updatePreferences({
          desktopIslandCollapsedContent: normalizeDesktopIslandCollapsedContent(
            parsed.content,
            data.preferences.islamicMode,
            data.preferences.showTasbih
          ),
        });
      } else if (parsed.type === 'island-hide') {
        updatePreferences({ desktopIslandEnabled: false });
      }
    });
  }, [
    addTask,
    data.preferences.islamicMode,
    data.preferences.showTasbih,
    data.tasks,
    extendTimerMinutes,
    pauseFocusSession,
    resetTimer,
    startFocusSession,
    switchTimerMode,
    timerRunning,
    todayISO,
    toggleHabitDate,
    togglePrayerLogged,
    toggleTask,
    toggleTimerRunning,
    updatePreferences,
  ]);

  const value: NazmliContextValue = {
    data,
    activeView,
    setActiveView,
    sidebarCollapsed,
    setSidebarCollapsed,
    commandOpen,
    setCommandOpen,
    trayMinimized,
    setTrayMinimized,
    searchQuery,
    setSearchQuery,
    prayers,
    nowMinutes,
    pendingCount,
    todayPendingCount,
    levelInfo,
    notificationPermission,
    todayISO,
    taskDetailsId,
    setTaskDetailsId,
    addTaskModalOpen,
    setAddTaskModalOpen,
    addTaskDefaultDate,
    addTaskDefaultStartTime,
    openAddTaskModal,
    dailyReviewOpen,
    setDailyReviewOpen,
    habitCalendarId,
    setHabitCalendarId,
    setupModalOpen,
    setSetupModalOpen,
    guideOpen,
    setGuideOpen,
    startGuide,
    completeGuide,
    popupPreviewKind,
    setPopupPreviewKind,
    plannerAssistantFocusTick,
    focusPlannerAssistant,
    timerMode,
    timerDurationMin,
    timerSecondsLeft,
    timerRunning,
    timerTaskId,
    setTimerTaskId,
    setTimerDurationMin,
    setPomodoroDurations,
    toggleTimerRunning,
    resetTimer,
    switchTimerMode,
    startFocusSession,
    pauseFocusSession,
    extendTimerMinutes,
    completeTimerSession,
    isFocusing,
    isFullscreen,
    switchThemeMode,
    updatePreferences,
    resetPreferences,
    completeOnboarding,
    skipOnboarding,
    addTask,
    updateTask,
    toggleTask,
    markTaskFailed,
    snoozeTask,
    duplicateTask,
    deleteTask,
    clearCompletedTasks,
    batchCompleteTasks,
    batchMoveTasksToToday,
    batchClearFailedTasks,
    batchDeleteTasks,
    replaceTasks,
    restoreDataSnapshot,
    carryOverTasksToTomorrow,
    toggleTaskSubtask,
    addTaskSubtask,
    deleteTaskSubtask,
    addHabit,
    updateHabitSchedule,
    addHabitPresets,
    toggleHabitDate,
    deleteHabit,
    addHabitList,
    renameHabitList,
    deleteHabitList,
    updateWorkingHours,
    togglePrayerLogged,
    logFocusSession,
    tapTasbih,
    resetTasbih,
    setTasbihTarget,
    cycleTasbihPhrase,
    setTasbihPhrase,
    allAyat,
    allAzkar,
    allDuaa,
    allDhikrPhrases,
    addCustomAyah,
    deleteCustomAyah,
    addCustomAzkar,
    deleteCustomAzkar,
    addCustomDuaa,
    deleteCustomDuaa,
    addCustomDhikr,
    deleteCustomDhikr,
    shortcutsOpen,
    setShortcutsOpen,
    quickNotesOpen,
    setQuickNotesOpen,
    setEveningReviewNote,
    markAllNotificationsRead,
    clearNotifications,
    pushNotification,
    triggerAyahNow,
    triggerAzkarNow,
    triggerDuaaNow,
    sendAyahItemNow,
    sendAzkarItemNow,
    sendDuaaItemNow,
    requestOSNotifications,
    browserNotificationPermission,
    enableBrowserNotifications,
    dayCompanion,
    dayOrganizationPlan,
    proactiveMutedToday,
    organizeDayWithPlan,
    triggerProactiveCheckInNow,
    muteProactiveNudgesToday,
    unmuteProactiveNudgesToday,
    exportBackupJSON,
    downloadBackupFile,
    copyBackupToClipboard,
    inspectBackupJSON,
    applyParsedBackup,
    restoreBackupFromJSON,
    handleWindowControl,
    toggleFullscreen,
    activeNotification,
    queuedNotificationCount,
    popupPhase,
    enqueueNotification,
    dismissActiveNotification,
    clearNotificationQueue,
    triggerPopupAction,
    toasts,
    showToast,
    dismissToast,
  };

  return <NazmliContext.Provider value={value}>{children}</NazmliContext.Provider>;
}

export function useNazmli() {
  const ctx = useContext(NazmliContext);
  if (!ctx) throw new Error('useNazmli must be used inside NazmliProvider');
  return ctx;
}
