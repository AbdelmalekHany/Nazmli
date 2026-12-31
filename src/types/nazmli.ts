export type ViewId =
  | 'home'
  | 'today'
  | 'planner'
  | 'tasks'
  | 'pomodoro'
  | 'habits'
  | 'analytics'
  | 'preferences';

export type ThemeMode = 'dark' | 'light';
export type Language = 'en' | 'ar';
export type BackgroundStyle =
  | 'geometric'
  | 'moving-glow'
  | 'soft-glow'
  | 'dots'
  | 'grid'
  | 'waves'
  | 'constellation'
  | 'lattice'
  | 'rings'
  | 'plain';
export type PatternIntensity = 'subtle' | 'medium' | 'vivid';
export type TextSize = 'compact' | 'default' | 'large';
export type CornerRoundness = 'sharp' | 'rounded' | 'soft';
export type SidebarDefault = 'expanded' | 'collapsed';
export type WeekStart = 'saturday' | 'sunday' | 'monday';
export type TaskLeadTime = '0' | '5' | '10';
export type ProactivePacing = 'gentle' | 'balanced';
export type AlarmTone = 'soft-bell' | 'warm-chime' | 'fajr-flute';
export type AlarmLength = 10 | 20 | 30;
export type Cadence =
  | '15m'
  | '30m'
  | '45m'
  | '1h'
  | '2h'
  | '3h'
  | '4h'
  | '6h'
  | '8h'
  | '12h'
  | 'custom'
  | 'off';
export type ReminderDisplayMode = 'both' | 'arabic' | 'translation';
export type ReminderOrder = 'random' | 'sequential';
export type AzkarCategory = 'morning' | 'evening' | 'daily';
export type AzkarFilter = 'all' | AzkarCategory;
export type DuaaCategory = 'quranic' | 'prophetic' | 'daily';
export type DuaaFilter = 'all' | DuaaCategory;
export type VoiceCueKind =
  | 'pomodoro-start'
  | 'pomodoro-pause'
  | 'break-start'
  | 'focus-complete'
  | 'task-done'
  | 'tasbih-complete';
export type PrayerSound = 'makkah-adhan' | 'soft-chime' | 'calm-tones' | 'silent';
export type PrePrayerReminder = '10' | '15' | '20' | 'off';
export type CityPreset = 'cairo' | 'riyadh' | 'dubai' | 'london' | 'new-york' | 'custom';
export type CalculationMethod = 'egypt' | 'umm-al-qura' | 'mwl' | 'isna';
export type AsrMethod = 'shafi' | 'hanafi';
export type ScreenMode = 'windowed' | 'maximized' | 'fullscreen';
export type CloseBehavior = 'tray' | 'exit';
export type DesktopIslandCollapsedContent =
  | 'next-prayer'
  | 'up-next'
  | 'clock'
  | 'focus'
  | 'task'
  | 'habits'
  | 'focus-goal'
  | 'note'
  | 'tasbih';

export type TaskPriority = 'high' | 'medium' | 'low';
export type TaskCategory = 'work' | 'personal' | 'spiritual' | 'study';

export interface PreferencesState {
  theme: ThemeMode;
  language: Language;
  islamicMode: boolean;
  showTasbih: boolean;
  notificationsEnabled: boolean;

  bgColor: string;
  bgPresetName: string;
  accentColor: string;
  accentPresetName: string;
  secondaryColorMode: 'auto' | 'custom';
  secondaryColorUserSet?: boolean;
  secondaryColor: string;
  secondaryPresetName: string;
  bgStyle: BackgroundStyle;
  patternIntensity: PatternIntensity;
  textSize: TextSize;
  cornerRoundness: CornerRoundness;
  sidebarDefault: SidebarDefault;
  sidebarWidth?: number;

  userName: string;
  weeklyGoal: number;
  dailyFocusTarget: number;
  weekStartsOn: WeekStart;

  remindTaskStart: boolean;
  taskLeadTime: TaskLeadTime;
  proactiveCheckInsEnabled: boolean;
  proactivePacing: ProactivePacing;
  missedTaskFollowUpMin: 15 | 20 | 30;
  habitNudgeTime: string;
  browserNotificationsEnabled: boolean;
  eveningReviewEnabled: boolean;
  eveningReviewTime: string;
  autoStartBreaks: boolean;
  alarmTone: AlarmTone;
  alarmLength: AlarmLength;

  ayahEvery: Cadence;
  ayahCustomMinutes: number;
  ayahDisplayMode: ReminderDisplayMode;
  ayahOrder: ReminderOrder;
  azkarEvery: Cadence;
  azkarCustomMinutes: number;
  azkarDisplayMode: ReminderDisplayMode;
  azkarOrder: ReminderOrder;
  azkarFilter: AzkarFilter;
  azkarAfterPrayers: boolean;
  duaaEvery: Cadence;
  duaaCustomMinutes: number;
  duaaDisplayMode: ReminderDisplayMode;
  duaaOrder: ReminderOrder;
  duaaFilter: DuaaFilter;
  voiceCuesEnabled: boolean;
  voiceCuesVolume: number;
  voiceCuesName: string;
  voiceCueOnPomodoro: boolean;
  voiceCueOnTaskDone: boolean;
  voiceCueOnTasbihComplete: boolean;
  quietHoursEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  pauseDuringFocus: boolean;
  prayerSound: PrayerSound;
  customPrayerSoundName: string | null;
  prePrayerReminder: PrePrayerReminder;
  city: CityPreset;
  customLat: number;
  customLng: number;
  customTimezone: number;
  calculationMethod: CalculationMethod;
  asrMethod: AsrMethod;

  screenMode: ScreenMode;
  closeBehavior: CloseBehavior;
  desktopIslandEnabled: boolean;
  desktopIslandDockTop: boolean;
  desktopIslandCollapsedContent: DesktopIslandCollapsedContent;
  launchOnStartup: boolean;
  showTaskCountOnTaskbar: boolean;

  autoWeeklyBackup: boolean;
  lastBackupAt: string;
}

export type RepeatRule = 'none' | 'daily' | 'weekdays' | 'weekly';

export interface SubtaskItem {
  id: string;
  title: string;
  done: boolean;
  xpAwarded?: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  notes?: string;
  dueDate: string; // YYYY-MM-DD
  startTime?: string; // HH:mm
  durationMin: number;
  priority: TaskPriority;
  category: TaskCategory;
  completed: boolean;
  failed?: boolean;
  completedAt?: string;
  xpAwarded?: boolean;
  stepsDone?: number;
  totalSteps?: number;
  subtasks?: SubtaskItem[];
  repeat?: RepeatRule;
  repeatSpawned?: boolean;
}

export interface HabitList {
  id: string;
  name: string;
  spiritual?: boolean;
}

export interface HabitItem {
  id: string;
  name: string;
  nameAr: string;
  category: TaskCategory;
  listId: string;
  targetPerWeek: number;
  scheduledDays?: number[]; // 0=Sun..6=Sat when scheduled on specific days of the week
  completedDates: string[]; // YYYY-MM-DD[]
  spiritual?: boolean;
}

export interface ActivityEntry {
  id: string;
  kind: 'task' | 'focus' | 'habit' | 'prayer' | 'tasbih';
  title: string;
  xp: number;
  timestamp: string; // ISO
}

export interface WorkingHoursConfig {
  start: string; // HH:mm
  end: string; // HH:mm
  days: number[]; // 0=Sun..6=Sat
}

export interface FocusSession {
  id: string;
  taskId?: string;
  taskTitle?: string;
  mode: 'focus' | 'short-break' | 'long-break';
  durationMin: number;
  completedAt: string; // ISO
  date: string; // YYYY-MM-DD
}

export interface TasbihState {
  count: number;
  target: 33 | 99 | 100;
  totalLifetime: number;
  phraseIndex: number;
}

export interface NotificationItem {
  id: string;
  eventId?: string;
  title: string;
  body: string;
  time: string;
  read: boolean;
  kind: 'prayer' | 'task' | 'habit' | 'companion' | 'ayah' | 'system';
}

export type PopupNotificationKind =
  | 'prayer'
  | 'task'
  | 'missed-task'
  | 'habit-nudge'
  | 'companion'
  | 'focus-complete'
  | 'break-over'
  | 'ayah'
  | 'azkar'
  | 'duaa'
  | 'evening-review'
  | 'level-up'
  | 'success'
  | 'warning'
  | 'info'
  | 'system';

export interface NotificationAction {
  id: string;
  label: string;
  variant?: 'primary' | 'secondary';
}

export interface QueuedNotification {
  id: string;
  eventId: string;
  title: string;
  body?: string;
  subtitle?: string;
  kind: PopupNotificationKind;
  timestamp: string;
  createdAtMs: number;
  durationMs: number;
  priority: number;
  actions?: NotificationAction[];
  undoLabel?: string;
  onUndo?: () => void;
  onAction?: (actionId: string) => void;
  forceInApp?: boolean;
}

export type PrayerKey = 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';

export type WindowsPopupKind =
  | 'prayer'
  | 'ayah'
  | 'azkar'
  | 'duaa'
  | 'task-alarm'
  | 'missed-task'
  | 'habit-nudge'
  | 'companion'
  | 'focus-complete'
  | 'break-over'
  | 'daily-review';

export interface AyahItem {
  id: string;
  arabic: string;
  translation: string;
  ref: string;
  refAr: string;
  custom?: boolean;
}

export interface AzkarItem {
  id: string;
  arabic: string;
  translation: string;
  ref: string;
  refAr: string;
  category: AzkarCategory;
  custom?: boolean;
}

export interface DuaaItem {
  id: string;
  arabic: string;
  translation: string;
  ref: string;
  refAr: string;
  category: DuaaCategory;
  custom?: boolean;
}

export interface DhikrPhrase {
  id: string;
  ar: string;
  en: string;
  meaning: string;
  custom?: boolean;
}

export interface AppDataState {
  preferences: PreferencesState;
  tasks: TaskItem[];
  habits: HabitItem[];
  habitLists: HabitList[];
  sessions: FocusSession[];
  activityLog: ActivityEntry[];
  workingHours: WorkingHoursConfig;
  tasbih: TasbihState;
  xp: number;
  eveningReviewNote: string;
  notifications: NotificationItem[];
  prayedByDate: Record<string, PrayerKey[]>;
  customAyat?: AyahItem[];
  customAzkar?: AzkarItem[];
  customDuaa?: DuaaItem[];
  customDhikrPhrases?: DhikrPhrase[];
  awardedMilestonesByWeek?: Record<string, string[]>;
  lastAutoBackupISO?: string;
  onboardingCompleted?: boolean;
  guideCompleted?: boolean;
  pomodoroFocusMin?: number;
  pomodoroShortMin?: number;
  pomodoroLongMin?: number;
}

export interface PrayerSchedule {
  fajr: string;
  sunrise: string;
  dhuhr: string;
  asr: string;
  maghrib: string;
  isha: string;
  nextPrayer: {
    key: 'fajr' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
    label: string;
    labelAr: string;
    time: string;
    minutesUntil: number;
  };
}
