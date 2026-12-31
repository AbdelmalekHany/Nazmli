import { cadenceToMinutes } from '../data/defaults';
import type {
  AyahItem,
  AzkarItem,
  DesktopIslandCollapsedContent,
  DuaaItem,
  NotificationAction,
  PopupNotificationKind,
  PrayerKey,
  PrayerSchedule,
  PreferencesState,
  TaskItem,
} from '../types/nazmli';

export interface DesktopNotificationPayload {
  id: string;
  eventId: string;
  title: string;
  body: string;
  subtitle?: string;
  kind: PopupNotificationKind;
  timestamp: string;
  durationMs: number;
  priority: number;
  actions?: NotificationAction[];
  language?: 'en' | 'ar';
  theme?: 'dark' | 'light';
  accentColor?: string;
  bgColor?: string;
  secondaryColorMode?: 'auto' | 'custom';
  secondaryColor?: string;
  silent?: boolean;
}

export interface DesktopFocusTimerPayload {
  running: boolean;
  active: boolean;
  mode: 'focus' | 'short-break' | 'long-break';
  endTimeMs: number | null;
  remainingSeconds: number;
  durationMin: number;
  taskTitle: string;
  autoStartBreaks: boolean;
  shortBreakMin: number;
  language: 'en' | 'ar';
}

export interface SyncedQuickNote {
  id: string;
  text: string;
  createdAt: string;
  updatedAt?: string;
  pinned: boolean;
}

export interface DesktopSchedulePayload {
  enabled: boolean;
  desktopIslandEnabled: boolean;
  desktopIslandDockTop?: boolean;
  desktopIslandCollapsedContent: PreferencesState['desktopIslandCollapsedContent'];
  islamicMode: boolean;
  showTasbih?: boolean;
  language: 'en' | 'ar';
  theme: 'dark' | 'light';
  accentColor: string;
  bgColor: string;
  secondaryColorMode?: 'auto' | 'custom';
  secondaryColor?: string;
  quietHours: { enabled: boolean; start: string; end: string };
  prayerReminderMin: number | null;
  prayerSound: PreferencesState['prayerSound'];
  ayahEvery: PreferencesState['ayahEvery'];
  ayahIntervalMin: number | null;
  ayahDisplayMode: PreferencesState['ayahDisplayMode'];
  ayahOrder: PreferencesState['ayahOrder'];
  nextAyahAtMs: number | null;
  ayahItems: Array<{ ref: string; refAr: string; arabic: string; translation: string }>;
  azkarEvery: PreferencesState['azkarEvery'];
  azkarIntervalMin: number | null;
  azkarDisplayMode: PreferencesState['azkarDisplayMode'];
  azkarOrder: PreferencesState['azkarOrder'];
  nextAzkarAtMs: number | null;
  azkarItems: Array<{ ref: string; refAr: string; arabic: string; translation: string; category: string }>;
  azkarAfterPrayers: boolean;
  duaaEvery?: PreferencesState['duaaEvery'];
  duaaIntervalMin?: number | null;
  duaaDisplayMode?: PreferencesState['duaaDisplayMode'];
  duaaOrder?: PreferencesState['duaaOrder'];
  nextDuaaAtMs?: number | null;
  duaaItems?: Array<{ ref: string; refAr: string; arabic: string; translation: string; category: string }>;
  eveningReview: { enabled: boolean; time: string };
  taskStartReminder: { enabled: boolean; leadMin: number };
  prayers: PrayerSchedule;
  prayedToday?: PrayerKey[];
  todayFocusMin?: number;
  dailyFocusTarget?: number;
  habitsDone?: number;
  habitsTotal?: number;
  nextHabit?: { id: string; name: string; nameAr?: string } | null;
  tasbih?: { count: number; target: number; phrase: string; phraseAr: string };
  shortBreakMin?: number;
  longBreakMin?: number;
  tasks: Array<{
    id: string;
    title: string;
    dueDate: string;
    startTime?: string;
    durationMin?: number;
    priority?: TaskItem['priority'];
    completed: boolean;
    failed?: boolean;
  }>;
  notes?: SyncedQuickNote[];
  updatedAt: string;
}

export interface DesktopIslandSnapshot {
  language: 'en' | 'ar' | '';
  theme: 'dark' | 'light' | '';
  islamicMode?: boolean;
  showTasbih?: boolean;
  dockTop?: boolean;
  collapsedContent?: PreferencesState['desktopIslandCollapsedContent'];
  accentColor: string;
  bgColor?: string;
  secondaryColorMode?: 'auto' | 'custom';
  secondaryColor?: string;
  updatedAt: string;
  timer: DesktopFocusTimerPayload | null;
  prayers: PrayerSchedule | null;
  prayedToday?: PrayerKey[];
  todayFocusMin?: number;
  dailyFocusTarget?: number;
  habitsDone?: number;
  habitsTotal?: number;
  nextHabit?: { id: string; name: string; nameAr?: string } | null;
  tasbih?: { count: number; target: number; phrase: string; phraseAr: string };
  shortBreakMin?: number;
  longBreakMin?: number;
  tasks: Array<{
    id: string;
    title: string;
    dueDate: string;
    startTime?: string;
    durationMin?: number;
    priority?: TaskItem['priority'];
    completed: boolean;
    failed?: boolean;
  }>;
  notes?: SyncedQuickNote[];
  notification: DesktopNotificationPayload | null;
  waitingCount: number;
}

export type DesktopIslandAction =
  | { type: 'timer-start'; taskId?: string }
  | { type: 'timer-toggle' }
  | { type: 'timer-reset' }
  | { type: 'timer-extend'; minutes?: number }
  | { type: 'timer-mode'; mode: DesktopFocusTimerPayload['mode'] }
  | { type: 'task-complete'; taskId: string }
  | { type: 'task-add'; title: string }
  | { type: 'note-add'; text: string }
  | { type: 'note-toggle-pin'; id: string }
  | { type: 'note-delete'; id: string }
  | { type: 'note-to-task'; id: string }
  | { type: 'prayer-toggle'; prayer: PrayerKey }
  | { type: 'habit-toggle'; habitId: string }
  | { type: 'tasbih-tap' }
  | { type: 'notification-dismiss'; id: string }
  | { type: 'notification-action'; id: string; actionId: string }
  | { type: 'island-mode'; content: DesktopIslandCollapsedContent }
  | { type: 'island-hide' };

export interface HostPopupState {
  active: DesktopNotificationPayload | null;
  waitingCount: number;
}

export interface NazmliDesktopHostBridge {
  enqueueNotification?: (payload: DesktopNotificationPayload) => Promise<boolean> | boolean | void;
  clearNotificationQueue?: () => void;
  setBadgeCount?: (count: number | null) => void;
  windowAction?: (action: 'minimize' | 'maximize' | 'restore' | 'close-to-tray' | 'exit') => void;
  setAutoStart?: (enabled: boolean) => void;
  syncSchedule?: (payload: DesktopSchedulePayload) => void;
  syncFocusTimer?: (payload: DesktopFocusTimerPayload) => void;
}

declare global {
  interface Window {
    nazmliDesktop?: NazmliDesktopHostBridge;
    go?: {
      main?: {
        PopupBridge?: {
          GetActivePopup?: () => Promise<string>;
        };
        DesktopIslandBridge?: {
          GetState?: () => Promise<string>;
          IslandAction?: (payloadJSON: string) => Promise<void>;
          SetIslandExpanded?: (expanded: boolean) => Promise<void>;
          SetIslandDockTop?: (dockTop: boolean) => Promise<void>;
          StartIslandDrag?: () => Promise<void>;
          MarkIslandMoved?: () => Promise<void>;
        };
        App?: {
          EnqueuePopup?: (json: string) => Promise<void> | void;
          Notify?: (title: string, body: string, kind?: string) => Promise<void> | void;
          SetBadgeCount?: (count: number) => void;
          MinimizeToTray?: () => void;
          ToggleMaximize?: () => void;
          CloseToTray?: () => void;
          Quit?: () => void;
          SetAutoStart?: (enabled: boolean) => void;
          SyncSchedule?: (json: string) => void;
          SyncFocusTimer?: (json: string) => void;
          PopupDismissed?: (id: string) => void;
          PopupAction?: (id: string, actionId: string) => void;
          ClearNotificationQueue?: () => void;
          ResizePopup?: (height: number) => void;
          GetActivePopup?: () => Promise<string>;
        };
      };
    };
    runtime?: {
      WindowMinimise?: () => void;
      WindowToggleMaximise?: () => void;
      WindowGetPosition?: () => Promise<{ x: number; y: number }>;
      WindowSetPosition?: (x: number, y: number) => void;
      WindowFullscreen?: () => void;
      WindowUnfullscreen?: () => void;
      WindowIsFullscreen?: () => Promise<boolean>;
      WindowHide?: () => void;
      WindowShow?: () => void;
      Quit?: () => void;
      EventsOn?: (eventName: string, callback: (...data: unknown[]) => void) => () => void;
    };
    wails?: {
      flags?: {
        borderThickness?: number;
      };
    };
  }
}

export function isPopupWindowMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URLSearchParams(window.location.search).get('popup') === '1' ||
    Boolean(window.go?.main?.PopupBridge)
  );
}

export function isDesktopIslandWindowMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    new URLSearchParams(window.location.search).get('island') === '1' ||
    Boolean(window.go?.main?.DesktopIslandBridge)
  );
}

export function isNativeHostAvailable(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.nazmliDesktop || window.go?.main?.App || window.runtime);
}

/**
 * Returns whether notifications run inside the native floating popup window host
 * or the built-in single-slot floating popup queue. Never requests Windows/OS
 * Action Center notification permissions.
 */
export function getNotificationPermissionState(): 'native' | 'custom' {
  return isNativeHostAvailable() ? 'native' : 'custom';
}

export function isBrowserNotificationSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window && !isNativeHostAvailable();
}

export function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  return window.Notification.permission;
}

export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!isBrowserNotificationSupported()) return 'unsupported';
  if (window.Notification.permission === 'granted' || window.Notification.permission === 'denied') {
    return window.Notification.permission;
  }
  try {
    return await window.Notification.requestPermission();
  } catch {
    return window.Notification.permission;
  }
}

export function sendBrowserSystemNotification(params: {
  title: string;
  body: string;
  tag: string;
  onlyWhenHidden?: boolean;
  onClick?: () => void;
}): boolean {
  if (!isBrowserNotificationSupported()) return false;
  if (window.Notification.permission !== 'granted') return false;
  const hiddenOrUnfocused = document.visibilityState === 'hidden' || !document.hasFocus();
  if (params.onlyWhenHidden !== false && !hiddenOrUnfocused) return false;
  try {
    const notif = new window.Notification(params.title, {
      body: params.body,
      tag: params.tag,
      icon: '/assets/nazmli-icon.png',
    });
    notif.onclick = () => {
      try {
        window.focus();
        params.onClick?.();
        notif.close();
      } catch {
        // ignore focus errors
      }
    };
    return true;
  } catch {
    return false;
  }
}

/**
 * Dispatches a notification to the native standalone floating popup window
 * (Telegram-style topmost borderless window outside the main app) when running
 * inside the Go/Wails desktop binary. Returns false in browser preview so the
 * single-slot built-in popup queue renders it directly — never calling Windows
 * system notifications or `new Notification(...)`.
 */
export async function dispatchExternalPopup(
  payload: DesktopNotificationPayload
): Promise<'native' | 'in-app' | 'failed'> {
  if (typeof window === 'undefined') return 'in-app';

  if (window.nazmliDesktop?.enqueueNotification) {
    try {
      await window.nazmliDesktop.enqueueNotification(payload);
      return 'native';
    } catch (error) {
      console.error('Failed to enqueue desktop notification through the native host:', error);
      return 'failed';
    }
  }

  if (window.go?.main?.App?.EnqueuePopup) {
    try {
      await window.go.main.App.EnqueuePopup(JSON.stringify(payload));
      return 'native';
    } catch (error) {
      console.error('Failed to enqueue desktop notification through Wails:', error);
      return 'failed';
    }
  }

  if (window.go?.main?.App?.Notify) {
    try {
      await window.go.main.App.Notify(payload.title, payload.body, payload.kind);
      return 'native';
    } catch (error) {
      console.error('Failed to send desktop notification through Wails:', error);
      return 'failed';
    }
  }

  if (isNativeHostAvailable()) {
    console.error('Desktop host is running but no notification enqueue method is bound.');
    return 'failed';
  }

  return 'in-app';
}

export function clearExternalPopupQueue() {
  if (typeof window === 'undefined') return;
  window.nazmliDesktop?.clearNotificationQueue?.();
  window.go?.main?.App?.ClearNotificationQueue?.();
}

export function subscribeToHostEvents(handlers: {
  onRecorded?: (payload: DesktopNotificationPayload) => void;
  onAction?: (payload: { id: string; eventId?: string; actionId: string; kind?: PopupNotificationKind }) => void;
}): () => void {
  const eventsOn = window.runtime?.EventsOn;
  if (!eventsOn) return () => {};

  const unsubs: Array<() => void> = [];
  if (handlers.onRecorded) {
    unsubs.push(
      eventsOn('nazmli:notif:recorded', (raw) => {
        try {
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (parsed && typeof parsed === 'object') {
            handlers.onRecorded?.(parsed as DesktopNotificationPayload);
          }
        } catch {
          // ignore malformed payload
        }
      })
    );
  }
  if (handlers.onAction) {
    unsubs.push(
      eventsOn('nazmli:popup:action', (raw) => {
        try {
          const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
          if (parsed && typeof parsed === 'object') {
            handlers.onAction?.(
              parsed as { id: string; eventId?: string; actionId: string; kind?: PopupNotificationKind }
            );
          }
        } catch {
          // ignore malformed payload
        }
      })
    );
  }
  return () => {
    for (const u of unsubs) u();
  };
}

export function setDesktopTaskbarBadge(count: number | null) {
  if (typeof window === 'undefined') return;

  if (window.nazmliDesktop?.setBadgeCount) {
    window.nazmliDesktop.setBadgeCount(count);
  } else if (window.go?.main?.App?.SetBadgeCount) {
    window.go.main.App.SetBadgeCount(count ?? 0);
  }

  const nav = navigator as Navigator & {
    setAppBadge?: (contents?: number) => Promise<void>;
    clearAppBadge?: () => Promise<void>;
  };
  if (count && count > 0) {
    nav.setAppBadge?.(count).catch(() => {});
  } else {
    nav.clearAppBadge?.().catch(() => {});
  }
}

export function triggerDesktopWindowAction(
  action: 'minimize' | 'maximize' | 'restore' | 'close-to-tray' | 'exit'
): boolean {
  if (typeof window === 'undefined') return false;

  if (window.nazmliDesktop?.windowAction) {
    window.nazmliDesktop.windowAction(action);
    return true;
  }

  const app = window.go?.main?.App;
  const rt = window.runtime;
  if (action === 'minimize') {
    if (app?.MinimizeToTray) {
      app.MinimizeToTray();
      return true;
    }
    if (rt?.WindowMinimise) {
      rt.WindowMinimise();
      return true;
    }
  } else if (action === 'maximize') {
    if (app?.ToggleMaximize) {
      app.ToggleMaximize();
      return true;
    }
    if (rt?.WindowToggleMaximise) {
      rt.WindowToggleMaximise();
      return true;
    }
  } else if (action === 'close-to-tray') {
    if (app?.CloseToTray) {
      app.CloseToTray();
      return true;
    }
    if (rt?.WindowHide) {
      rt.WindowHide();
      return true;
    }
  } else if (action === 'restore') {
    if (rt?.WindowShow) {
      rt.WindowShow();
      return true;
    }
  } else if (action === 'exit') {
    if (app?.Quit) {
      app.Quit();
      return true;
    }
    if (rt?.Quit) {
      rt.Quit();
      return true;
    }
  }

  return false;
}

export async function getDesktopFullscreenState(): Promise<boolean | null> {
  if (typeof window === 'undefined' || !window.runtime?.WindowIsFullscreen) return null;
  return window.runtime.WindowIsFullscreen();
}

export function triggerDesktopFullscreenAction(fullscreen: boolean): boolean {
  if (typeof window === 'undefined') return false;
  const action = fullscreen ? window.runtime?.WindowFullscreen : window.runtime?.WindowUnfullscreen;
  if (!action) return false;
  action();
  return true;
}

export function syncAutoStartWithHost(enabled: boolean) {
  if (typeof window === 'undefined') return;
  window.nazmliDesktop?.setAutoStart?.(enabled);
  window.go?.main?.App?.SetAutoStart?.(enabled);
}

export function syncFocusTimerWithHost(payload: DesktopFocusTimerPayload) {
  if (typeof window === 'undefined') return;
  window.nazmliDesktop?.syncFocusTimer?.(payload);
  window.go?.main?.App?.SyncFocusTimer?.(JSON.stringify(payload));
}

export function syncScheduleWithHost(params: {
  preferences: PreferencesState;
  prayers: PrayerSchedule;
  tasks: TaskItem[];
  ayahItems: AyahItem[];
  azkarItems: AzkarItem[];
  duaaItems?: DuaaItem[];
  nextAyahAtMs: number | null;
  nextAzkarAtMs: number | null;
  nextDuaaAtMs?: number | null;
  prayedToday?: PrayerKey[];
  todayFocusMin?: number;
  habitsDone?: number;
  habitsTotal?: number;
  nextHabit?: { id: string; name: string; nameAr?: string } | null;
  tasbih?: { count: number; target: number; phrase: string; phraseAr: string };
  shortBreakMin?: number;
  longBreakMin?: number;
  notes?: SyncedQuickNote[];
}) {
  if (typeof window === 'undefined') return;
  const azkarFiltered =
    params.preferences.azkarFilter === 'all'
      ? params.azkarItems
      : params.azkarItems.filter((item) => item.category === params.preferences.azkarFilter);
  const azkarList = azkarFiltered.length > 0 ? azkarFiltered : params.azkarItems;
  const allDuaa = params.duaaItems ?? [];
  const duaaFiltered =
    params.preferences.duaaFilter === 'all'
      ? allDuaa
      : allDuaa.filter((item) => item.category === params.preferences.duaaFilter);
  const duaaList = duaaFiltered.length > 0 ? duaaFiltered : allDuaa;

  const payload: DesktopSchedulePayload = {
    enabled: params.preferences.notificationsEnabled,
    desktopIslandEnabled: params.preferences.desktopIslandEnabled,
    desktopIslandDockTop: params.preferences.desktopIslandDockTop,
    desktopIslandCollapsedContent: params.preferences.desktopIslandCollapsedContent,
    islamicMode: params.preferences.islamicMode,
    showTasbih: params.preferences.showTasbih,
    language: params.preferences.language,
    theme: params.preferences.theme,
    accentColor: params.preferences.accentColor,
    bgColor: params.preferences.bgColor,
    secondaryColorMode: params.preferences.secondaryColorMode,
    secondaryColor: params.preferences.secondaryColor,
    quietHours: {
      enabled: params.preferences.quietHoursEnabled,
      start: params.preferences.quietHoursStart,
      end: params.preferences.quietHoursEnd,
    },
    prayerReminderMin:
      params.preferences.prePrayerReminder === 'off'
        ? null
        : Number(params.preferences.prePrayerReminder),
    prayerSound: params.preferences.prayerSound,
    ayahEvery: params.preferences.ayahEvery,
    ayahIntervalMin: cadenceToMinutes(
      params.preferences.ayahEvery,
      params.preferences.ayahCustomMinutes
    ),
    ayahDisplayMode: params.preferences.ayahDisplayMode,
    ayahOrder: params.preferences.ayahOrder,
    nextAyahAtMs: params.nextAyahAtMs,
    ayahItems: params.ayahItems.slice(0, 40).map((a) => ({
      ref: a.ref,
      refAr: a.refAr,
      arabic: a.arabic,
      translation: a.translation,
    })),
    azkarEvery: params.preferences.azkarEvery,
    azkarIntervalMin: cadenceToMinutes(
      params.preferences.azkarEvery,
      params.preferences.azkarCustomMinutes
    ),
    azkarDisplayMode: params.preferences.azkarDisplayMode,
    azkarOrder: params.preferences.azkarOrder,
    nextAzkarAtMs: params.nextAzkarAtMs,
    azkarItems: azkarList.slice(0, 40).map((z) => ({
      ref: z.ref,
      refAr: z.refAr,
      arabic: z.arabic,
      translation: z.translation,
      category: z.category,
    })),
    azkarAfterPrayers: params.preferences.azkarAfterPrayers,
    duaaEvery: params.preferences.duaaEvery,
    duaaIntervalMin: cadenceToMinutes(
      params.preferences.duaaEvery,
      params.preferences.duaaCustomMinutes
    ),
    duaaDisplayMode: params.preferences.duaaDisplayMode,
    duaaOrder: params.preferences.duaaOrder,
    nextDuaaAtMs: params.nextDuaaAtMs ?? null,
    duaaItems: duaaList.slice(0, 40).map((d) => ({
      ref: d.ref,
      refAr: d.refAr,
      arabic: d.arabic,
      translation: d.translation,
      category: d.category,
    })),
    eveningReview: {
      enabled: params.preferences.eveningReviewEnabled,
      time: params.preferences.eveningReviewTime,
    },
    taskStartReminder: {
      enabled: params.preferences.remindTaskStart,
      leadMin: Number(params.preferences.taskLeadTime),
    },
    prayers: params.prayers,
    prayedToday: params.prayedToday,
    todayFocusMin: params.todayFocusMin,
    dailyFocusTarget: params.preferences.dailyFocusTarget,
    habitsDone: params.habitsDone,
    habitsTotal: params.habitsTotal,
    nextHabit: params.nextHabit,
    tasbih: params.tasbih,
    shortBreakMin: params.shortBreakMin,
    longBreakMin: params.longBreakMin,
    tasks: params.tasks.map((t) => ({
      id: t.id,
      title: t.title,
      dueDate: t.dueDate,
      startTime: t.startTime,
      durationMin: t.durationMin,
      priority: t.priority,
      completed: t.completed,
      failed: t.failed,
    })),
    notes: params.notes,
    updatedAt: new Date().toISOString(),
  };

  window.nazmliDesktop?.syncSchedule?.(payload);
  window.go?.main?.App?.SyncSchedule?.(JSON.stringify(payload));
}

export function isWithinQuietHours(prefs: PreferencesState, now: Date = new Date()): boolean {
  if (!prefs.quietHoursEnabled) return false;
  const [sh, sm] = prefs.quietHoursStart.split(':').map(Number);
  const [eh, em] = prefs.quietHoursEnd.split(':').map(Number);
  if ([sh, sm, eh, em].some((n) => Number.isNaN(n))) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const start = sh * 60 + sm;
  const end = eh * 60 + em;
  if (start <= end) {
    return cur >= start && cur <= end;
  }
  return cur >= start || cur <= end;
}
