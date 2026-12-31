import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  ArrowUpRight,
  Bell,
  CalendarClock,
  Check,
  ChevronUp,
  Clock3,
  Flame,
  ListChecks,
  Moon,
  MoonStar,
  Pause,
  Pin,
  PinOff,
  Play,
  Plus,
  RotateCcw,
  SlidersHorizontal,
  Sparkles,
  Sprout,
  Star,
  StickyNote,
  Sun,
  SunMedium,
  Sunset,
  Timer,
  Trash2,
  X,
} from 'lucide-react';
import './DesktopIslandWindow.css';
import { RosetteWatermark } from './RosetteWatermark';
import { useNazmli } from '../context/NazmliContext';
import { DEFAULT_PREFERENCES, TASBIH_PHRASES } from '../data/defaults';
import { isHabitScheduledOnDate } from '../utils/habits';
import {
  formatFocusGoalSummary,
  formatHabitsSummary,
  normalizeDesktopIslandCollapsedContent,
  pickPillNote,
  resolvePillPercent,
  resolveUpNextItem,
} from '../utils/islandPill';
import { calculatePrayerTimes } from '../utils/prayerTimes';
import {
  addQuickNoteItem,
  buildTaskFromNoteText,
  computeTextareaRows,
  deleteQuickNoteItem,
  formatNoteTimestamp,
  loadQuickNotesStore,
  sortQuickNotes,
  subscribeQuickNotes,
  toggleQuickNotePinItem,
  type QuickNoteItem,
} from '../utils/quickNotes';
import { applyThemeTokensToRoot, resolveThemeTokens } from '../utils/theme';
import type {
  DesktopFocusTimerPayload,
  DesktopIslandAction,
  DesktopIslandSnapshot,
  DesktopNotificationPayload,
} from '../utils/desktopBridge';
import type { AppDataState, DesktopIslandCollapsedContent, PrayerKey, PrayerSchedule } from '../types/nazmli';

const ANIMATION_MS = 280;
const HOVER_OPEN_DELAY_MS = 240;
const HOVER_EXIT_DELAY_MS = 300;
const PREWARM_UNMOUNT_DELAY_MS = 450;
const COLLAPSE_REOPEN_COOLDOWN_MS = 550;
const DRAG_REOPEN_COOLDOWN_MS = 500;
const STORAGE_KEY = 'nazmli_desktop_state_v2';

type IslandTab = 'focus' | 'prayers' | 'tasks' | 'notes' | 'alerts';
type IslandDragState = {
  pointerId: number;
  startScreenX: number;
  startScreenY: number;
  startWindowX: number | null;
  startWindowY: number | null;
  startOffsetX: number;
  startOffsetY: number;
  moved: boolean;
};

const PRAYER_KEYS: PrayerKey[] = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
const PRAYER_LABELS: Record<PrayerKey, { en: string; ar: string }> = {
  fajr: { en: 'Fajr', ar: 'الفجر' },
  dhuhr: { en: 'Dhuhr', ar: 'الظهر' },
  asr: { en: 'Asr', ar: 'العصر' },
  maghrib: { en: 'Maghrib', ar: 'المغرب' },
  isha: { en: 'Isha', ar: 'العشاء' },
};

function TasbihBeadsIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <circle cx="12" cy="4.2" r="1.45" />
      <circle cx="16.4" cy="5.8" r="1.4" />
      <circle cx="18.3" cy="10.2" r="1.4" />
      <circle cx="16.4" cy="14.6" r="1.4" />
      <circle cx="7.6" cy="5.8" r="1.4" />
      <circle cx="5.7" cy="10.2" r="1.4" />
      <circle cx="7.6" cy="14.6" r="1.4" />
      <circle cx="12" cy="16.8" r="1.65" />
      <path d="M12 18.5v3" />
      <path d="M10.7 21.3l1.3-1.6 1.3 1.6" />
    </svg>
  );
}

function readSnapshot(raw: string): DesktopIslandSnapshot {
  const parsed: unknown = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('The desktop host returned an invalid island state.');
  }
  const value = parsed as Partial<DesktopIslandSnapshot>;
  if (
    typeof value.language !== 'string' ||
    typeof value.theme !== 'string' ||
    !Array.isArray(value.tasks) ||
    typeof value.waitingCount !== 'number'
  ) {
    throw new Error('The desktop host returned an incomplete island state.');
  }
  return value as DesktopIslandSnapshot;
}

function getTodayISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (Number.isFinite(h) ? h : 0) * 60 + (Number.isFinite(m) ? m : 0);
}

function modeLabel(mode: DesktopFocusTimerPayload['mode'], isAr: boolean): string {
  if (isAr) {
    if (mode === 'focus') return 'جلسة تركيز';
    return mode === 'short-break' ? 'استراحة قصيرة' : 'استراحة طويلة';
  }
  if (mode === 'focus') return 'Focus session';
  return mode === 'short-break' ? 'Short break' : 'Long break';
}

function formatClock(seconds: number, isAr: boolean): string {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  const formatter = new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US', {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  return `${formatter.format(minutes)}:${formatter.format(remainder)}`;
}

function formatPrayerCountdown(milliseconds: number, isAr: boolean): string {
  const totalMinutes = Math.max(0, Math.ceil(milliseconds / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const formatter = new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US', { useGrouping: false });
  if (isAr) {
    return hours > 0
      ? `${formatter.format(hours)}س ${formatter.format(minutes)}د`
      : `${formatter.format(minutes)}د`;
  }
  return hours > 0
    ? `${formatter.format(hours)}h ${formatter.format(minutes)}m`
    : `${formatter.format(minutes)}m`;
}

function prayerIcon(key: PrayerKey) {
  if (key === 'fajr') return <MoonStar aria-hidden="true" />;
  if (key === 'dhuhr') return <Sun aria-hidden="true" />;
  if (key === 'asr') return <SunMedium aria-hidden="true" />;
  if (key === 'maghrib') return <Sunset aria-hidden="true" />;
  return <Moon aria-hidden="true" />;
}

function alertKindIcon(kind: string | undefined) {
  if (kind?.includes('prayer') || kind?.includes('ayah') || kind?.includes('azkar') || kind?.includes('duaa')) {
    return { icon: <MoonStar aria-hidden="true" />, isGold: true };
  }
  if (kind?.includes('focus') || kind?.includes('pomodoro')) {
    return { icon: <Clock3 aria-hidden="true" />, isGold: false };
  }
  if (kind?.includes('task')) {
    return { icon: <ListChecks aria-hidden="true" />, isGold: false };
  }
  return { icon: <Bell aria-hidden="true" />, isGold: false };
}

function sortedOpenTasks(tasks: DesktopIslandSnapshot['tasks']) {
  return tasks
    .filter((task) => !task.completed && !task.failed)
    .slice()
    .sort((a, b) => {
      const aRaw = Date.parse(`${a.dueDate}T${a.startTime || '23:59'}:00`);
      const bRaw = Date.parse(`${b.dueDate}T${b.startTime || '23:59'}:00`);
      const aTime = Number.isFinite(aRaw) ? aRaw : Number.MAX_SAFE_INTEGER;
      const bTime = Number.isFinite(bRaw) ? bRaw : Number.MAX_SAFE_INTEGER;
      return aTime - bTime;
    });
}

function taskTimeLabel(
  dueDate: string,
  startTime: string | undefined,
  durationMin: number | undefined,
  isAr: boolean
): string {
  const today = new Date();
  const date = new Date(`${dueDate}T00:00:00`);
  const todayStart = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const taskDay = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.round((taskDay.getTime() - todayStart.getTime()) / 86_400_000);
  const dayLabel =
    days === 0
      ? isAr ? 'اليوم' : 'Today'
      : days === 1
        ? isAr ? 'غدًا' : 'Tomorrow'
        : new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en', {
            month: 'short',
            day: 'numeric',
          }).format(date);
  const parts = [dayLabel];
  if (startTime) parts.push(startTime);
  if (durationMin && durationMin > 0) parts.push(`${durationMin}${isAr ? 'د' : 'm'}`);
  return parts.join(' · ');
}

function prayerWindowProgress(prayers: PrayerSchedule | null, nowMs: number): number {
  if (!prayers) return 0;
  const now = new Date(nowMs);
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const sequence: Array<{ key: PrayerKey; min: number }> = PRAYER_KEYS.map((key) => ({
    key,
    min: timeToMinutes(prayers[key]),
  }));
  const nextIdx = sequence.findIndex((p) => p.key === prayers.nextPrayer.key);
  if (nextIdx === -1) return 0;
  const nextMin = sequence[nextIdx].min;
  const prevMin = nextIdx === 0 ? sequence[sequence.length - 1].min - 1440 : sequence[nextIdx - 1].min;
  const adjNow = nextIdx === 0 && nowMin > sequence[sequence.length - 1].min ? nowMin - 1440 : nowMin;
  const span = Math.max(1, nextMin - prevMin);
  return Math.max(0, Math.min(100, Math.round(((adjNow - prevMin) / span) * 100)));
}

function collapsedPillInfo(
  content: NonNullable<DesktopIslandSnapshot['collapsedContent']>,
  timer: DesktopFocusTimerPayload | null,
  remainingSeconds: number,
  nextPrayer: PrayerSchedule['nextPrayer'] | undefined,
  prayerCountdown: string,
  nextTask: DesktopIslandSnapshot['tasks'][number] | undefined,
  islamicMode: boolean,
  isAr: boolean,
  nowMs: number
): { icon: ReactNode; label: string; value: string } {
  if (timer?.running) {
    return {
      icon: timer.mode === 'focus' ? <Clock3 aria-hidden="true" /> : <Sparkles aria-hidden="true" />,
      label: modeLabel(timer.mode, isAr),
      value: formatClock(remainingSeconds, isAr),
    };
  }
  if (content === 'clock') {
    return {
      icon: <Clock3 aria-hidden="true" />,
      label: isAr ? 'الوقت المحلي' : 'Local time',
      value: new Intl.DateTimeFormat(isAr ? 'ar-EG' : undefined, {
        hour: 'numeric',
        minute: '2-digit',
      }).format(nowMs),
    };
  }
  if (content === 'focus') {
    return {
      icon: <Timer aria-hidden="true" />,
      label: isAr ? 'التركيز' : 'Focus',
      value: timer ? formatClock(remainingSeconds, isAr) : isAr ? 'جاهز' : 'Ready',
    };
  }
  if (content === 'task' || !islamicMode) {
    return {
      icon: <ListChecks aria-hidden="true" />,
      label: isAr ? 'المهمة التالية' : 'Next task',
      value: nextTask?.title ?? (isAr ? 'لا توجد مهام' : 'All clear'),
    };
  }
  if (nextPrayer) {
    return {
      icon: prayerIcon(nextPrayer.key),
      label: isAr ? nextPrayer.labelAr : nextPrayer.label,
      value: prayerCountdown,
    };
  }
  return {
    icon: <MoonStar aria-hidden="true" />,
    label: isAr ? 'الصلوات' : 'Prayers',
    value: isAr ? 'غير متاحة' : 'Unavailable',
  };
}

function actionLabel(notification: DesktopNotificationPayload, isAr: boolean): string {
  return notification.actions?.[0]?.label ?? (isAr ? 'فتح' : 'Open');
}

function defaultTabForMode(
  mode: DesktopIslandCollapsedContent,
  islamicMode: boolean
): IslandTab {
  if (mode === 'next-prayer' && islamicMode) return 'prayers';
  if (mode === 'task' || mode === 'up-next') return 'tasks';
  if (mode === 'note') return 'notes';
  return 'focus';
}

function splitClockParts(nowMs: number, isAr: boolean): { time: string; period: string; weekday: string; day: string } {
  const parts = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).formatToParts(nowMs);
  const hour = parts.find((p) => p.type === 'hour')?.value ?? '';
  const minute = parts.find((p) => p.type === 'minute')?.value ?? '';
  const period = parts.find((p) => p.type === 'dayPeriod')?.value ?? '';
  const weekday = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', { weekday: 'short' }).format(nowMs);
  const day = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', { day: 'numeric' }).format(nowMs);
  return { time: `${hour}:${minute}`, period, weekday, day };
}

function NotchSurfaceSvg({
  bodyWidth,
  height,
  earRadius,
  bottomRadius,
  gold = false,
  variant,
}: {
  bodyWidth: number;
  height: number;
  earRadius: number;
  bottomRadius: number;
  gold?: boolean;
  variant: 'pill' | 'panel';
}) {
  const uid = useId().replace(/:/g, '');
  const clipId = `nz-notch-clip-${uid}`;
  const glowId = `nz-notch-glow-${uid}`;
  const totalWidth = bodyWidth + earRadius * 2;
  const e = earRadius;
  const r = bottomRadius;
  const w = bodyWidth;
  const h = height;

  // Open perimeter contour: exact circular-arc concave top ears + convex bottom corners (no top edge).
  const rimPath = [
    `M 0 0`,
    `A ${e} ${e} 0 0 1 ${e} ${e}`,
    `L ${e} ${h - r}`,
    `A ${r} ${r} 0 0 0 ${e + r} ${h}`,
    `L ${e + w - r} ${h}`,
    `A ${r} ${r} 0 0 0 ${e + w} ${h - r}`,
    `L ${e + w} ${e}`,
    `A ${e} ${e} 0 0 1 ${totalWidth} 0`,
  ].join(' ');
  const fillPath = `${rimPath} Z`;

  return (
    <svg
      className={`desktop-island-notch-svg is-${variant} ${gold ? 'is-gold' : ''}`}
      width={totalWidth}
      height={h}
      viewBox={`0 0 ${totalWidth} ${h}`}
      style={{ left: -e }}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clipId}>
          <path d={fillPath} />
        </clipPath>
        <radialGradient
          id={glowId}
          cx="50%"
          cy={variant === 'pill' ? '100%' : '0%'}
          r={variant === 'pill' ? '68%' : '62%'}
        >
          <stop
            offset="0%"
            stopColor={gold ? 'var(--nz-gold, #e6c37a)' : 'var(--nz-primary, #36ce8f)'}
            stopOpacity={gold ? 0.16 : 0.13}
          />
          <stop
            offset="100%"
            stopColor={gold ? 'var(--nz-gold, #e6c37a)' : 'var(--nz-primary, #36ce8f)'}
            stopOpacity={0}
          />
        </radialGradient>
      </defs>
      <path d={fillPath} className="desktop-island-notch-fill" />
      <path d={fillPath} fill={`url(#${glowId})`} />
      <path
        d={rimPath}
        className="desktop-island-notch-stroke"
        strokeWidth={2}
        clipPath={`url(#${clipId})`}
      />
      {variant === 'pill' && (
        <path
          d={rimPath}
          className="desktop-island-notch-hover-stroke"
          strokeWidth={2}
          clipPath={`url(#${clipId})`}
        />
      )}
    </svg>
  );
}

function DesktopIslandCore({
  snapshot,
  nowMs,
  error,
  mode,
  onAction,
  onNativeExpandedChange,
  onCloseOverlay,
  onSetCollapsedContent,
}: {
  snapshot: DesktopIslandSnapshot | null;
  nowMs: number;
  error: string | null;
  mode: 'native' | 'overlay' | 'standalone-browser';
  onAction: (action: DesktopIslandAction) => void;
  onNativeExpandedChange?: (expanded: boolean) => Promise<boolean>;
  onCloseOverlay?: () => void;
  onSetCollapsedContent?: (content: DesktopIslandCollapsedContent) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [showExpandedContent, setShowExpandedContent] = useState(false);
  const [pinned, setPinned] = useState(false);
  const [inputFocused, setInputFocused] = useState(false);
  const [modeMenuOpen, setModeMenuOpen] = useState(false);
  const [pillModeOverride, setPillModeOverride] = useState<DesktopIslandCollapsedContent | null>(null);
  const [activeTab, setActiveTab] = useState<IslandTab>(() =>
    defaultTabForMode(
      snapshot?.collapsedContent ?? (snapshot?.islamicMode !== false ? 'next-prayer' : 'up-next'),
      snapshot?.islamicMode !== false
    )
  );
  const [tabDirection, setTabDirection] = useState<'none' | 'forward' | 'backward'>('none');
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const [tasbihTapSeq, setTasbihTapSeq] = useState(0);

  const pointerInsideRef = useRef(false);
  const pointerScreenPositionRef = useRef<{ x: number; y: number } | null>(null);
  const expandedRef = useRef(false);
  const pinnedRef = useRef(false);
  const inputFocusedRef = useRef(false);
  const surfaceRef = useRef<HTMLElement | null>(null);
  const islandDragRef = useRef<IslandDragState | null>(null);
  const nativeDragStartedRef = useRef(false);
  const dragFrameRef = useRef<number | null>(null);
  const pendingDragPosRef = useRef<{ x: number; y: number } | null>(null);
  const collapseCooldownUntilRef = useRef<number>(0);
  const regionTimeoutRef = useRef<number | null>(null);
  const prewarmCleanupTimeoutRef = useRef<number | null>(null);
  const hoverOpenTimeoutRef = useRef<number | null>(null);
  const hoverCloseTimeoutRef = useRef<number | null>(null);
  const openFrameRef = useRef<number | null>(null);
  const openingRef = useRef(false);
  const openAbortRef = useRef(false);
  const expandedContentMountedRef = useRef(false);

  useEffect(() => {
    pinnedRef.current = pinned;
  }, [pinned]);

  useEffect(() => {
    inputFocusedRef.current = inputFocused;
  }, [inputFocused]);

  const isAr = snapshot?.language === 'ar';
  const islamicMode = snapshot?.islamicMode !== false;
  const showTasbih = snapshot?.showTasbih !== false;
  const dockTop = Boolean(snapshot?.dockTop);

  useEffect(() => {
    if (mode === 'native') {
      void window.go?.main?.DesktopIslandBridge?.SetIslandDockTop?.(dockTop);
    } else if (dockTop) {
      setOffset((prev) => (prev.y === 0 ? prev : { ...prev, y: 0 }));
    }
  }, [dockTop, mode]);

  const tabs = useMemo<Array<{ id: IslandTab; label: string; icon: ReactNode }>>(() => {
    const items: Array<{ id: IslandTab; label: string; icon: ReactNode }> = [
      { id: 'focus', label: isAr ? 'التركيز' : 'Focus', icon: <Clock3 aria-hidden="true" /> },
    ];
    if (islamicMode) {
      items.push({ id: 'prayers', label: isAr ? 'الصلوات' : 'Prayers', icon: <MoonStar aria-hidden="true" /> });
    }
    items.push(
      { id: 'tasks', label: isAr ? 'المهام' : 'Tasks', icon: <ListChecks aria-hidden="true" /> },
      { id: 'notes', label: isAr ? 'ملاحظات' : 'Notes', icon: <StickyNote aria-hidden="true" /> },
      { id: 'alerts', label: isAr ? 'التنبيهات' : 'Alerts', icon: <Bell aria-hidden="true" /> }
    );
    return items;
  }, [isAr, islamicMode]);

  useEffect(() => {
    if (!islamicMode && activeTab === 'prayers') {
      setActiveTab('focus');
    }
  }, [islamicMode, activeTab]);

  useEffect(() => {
    setPillModeOverride(null);
  }, [snapshot?.collapsedContent]);

  const effectiveCollapsedChoice: DesktopIslandCollapsedContent =
    normalizeDesktopIslandCollapsedContent(
      pillModeOverride ?? snapshot?.collapsedContent,
      islamicMode,
      showTasbih
    );

  const lastSyncedModeRef = useRef<DesktopIslandCollapsedContent>(effectiveCollapsedChoice);
  useEffect(() => {
    if (lastSyncedModeRef.current !== effectiveCollapsedChoice) {
      lastSyncedModeRef.current = effectiveCollapsedChoice;
      setActiveTab(defaultTabForMode(effectiveCollapsedChoice, islamicMode));
    }
  }, [effectiveCollapsedChoice, islamicMode]);

  const selectTabWithDirection = useCallback(
    (nextTab: IslandTab) => {
      if (nextTab !== 'tasks' && nextTab !== 'notes') {
        inputFocusedRef.current = false;
        setInputFocused(false);
      }
      setActiveTab((prev) => {
        if (prev === nextTab) return prev;
        const prevIdx = tabs.findIndex((t) => t.id === prev);
        const nextIdx = tabs.findIndex((t) => t.id === nextTab);
        if (prevIdx !== -1 && nextIdx !== -1) {
          setTabDirection(nextIdx > prevIdx ? 'forward' : 'backward');
        } else {
          setTabDirection('none');
        }
        return nextTab;
      });
    },
    [tabs]
  );

  const handleSelectPillMode = useCallback(
    (next: DesktopIslandCollapsedContent) => {
      lastSyncedModeRef.current = next;
      setPillModeOverride(next);
      onSetCollapsedContent?.(next);
      selectTabWithDirection(defaultTabForMode(next, islamicMode));
      setModeMenuOpen(false);
    },
    [islamicMode, onSetCollapsedContent, selectTabWithDirection]
  );

  const handleSelectTab = useCallback(
    (tab: IslandTab) => {
      selectTabWithDirection(tab);
      const mappedMode: DesktopIslandCollapsedContent | null =
        tab === 'focus'
          ? 'focus'
          : tab === 'tasks'
            ? 'task'
            : tab === 'notes'
              ? 'note'
              : tab === 'prayers' && islamicMode
                ? 'next-prayer'
                : null;
      if (mappedMode) {
        lastSyncedModeRef.current = mappedMode;
        setPillModeOverride(mappedMode);
        onSetCollapsedContent?.(mappedMode);
      }
    },
    [islamicMode, onSetCollapsedContent, selectTabWithDirection]
  );

  const pillModeOptions = useMemo<
    Array<{ id: DesktopIslandCollapsedContent; label: string; icon: ReactNode; accent?: 'gold' }>
  >(() => {
    const items: Array<{
      id: DesktopIslandCollapsedContent;
      label: string;
      icon: ReactNode;
      accent?: 'gold';
    }> = [];
    if (islamicMode) {
      items.push({
        id: 'next-prayer',
        label: isAr ? 'الصلاة' : 'Prayer',
        icon: <MoonStar aria-hidden="true" />,
        accent: 'gold',
      });
    }
    items.push(
      { id: 'up-next', label: isAr ? 'القادم' : 'Up next', icon: <CalendarClock aria-hidden="true" /> },
      { id: 'clock', label: isAr ? 'الساعة' : 'Clock', icon: <Clock3 aria-hidden="true" /> },
      { id: 'focus', label: isAr ? 'المؤقت' : 'Timer', icon: <Timer aria-hidden="true" /> },
      { id: 'task', label: isAr ? 'المهمة' : 'Task', icon: <ListChecks aria-hidden="true" /> },
      { id: 'habits', label: isAr ? 'العادات' : 'Habits', icon: <Sprout aria-hidden="true" /> },
      { id: 'focus-goal', label: isAr ? 'الهدف' : 'Goal', icon: <Flame aria-hidden="true" /> },
      { id: 'note', label: isAr ? 'ملاحظة' : 'Note', icon: <StickyNote aria-hidden="true" /> }
    );
    if (islamicMode && showTasbih) {
      items.push({
        id: 'tasbih',
        label: isAr ? 'تسبيح' : 'Tasbih',
        icon: <TasbihBeadsIcon />,
        accent: 'gold',
      });
    }
    return items;
  }, [isAr, islamicMode, showTasbih]);

  const cancelPrewarmCleanup = useCallback(() => {
    if (prewarmCleanupTimeoutRef.current !== null) {
      window.clearTimeout(prewarmCleanupTimeoutRef.current);
      prewarmCleanupTimeoutRef.current = null;
    }
  }, []);

  const prewarmExpanded = useCallback(() => {
    cancelPrewarmCleanup();
    if (expandedContentMountedRef.current) return;
    expandedContentMountedRef.current = true;
    setShowExpandedContent(true);
  }, [cancelPrewarmCleanup]);

  const schedulePrewarmCleanup = useCallback(() => {
    cancelPrewarmCleanup();
    prewarmCleanupTimeoutRef.current = window.setTimeout(() => {
      prewarmCleanupTimeoutRef.current = null;
      if (expandedRef.current || pointerInsideRef.current || openingRef.current) return;
      expandedContentMountedRef.current = false;
      setShowExpandedContent(false);
    }, PREWARM_UNMOUNT_DELAY_MS);
  }, [cancelPrewarmCleanup]);

  const revealExpanded = useCallback(() => {
    cancelPrewarmCleanup();
    if (openFrameRef.current !== null) {
      window.cancelAnimationFrame(openFrameRef.current);
      openFrameRef.current = null;
    }
    const alreadyMounted = expandedContentMountedRef.current;
    expandedRef.current = true;
    setTabDirection('none');
    if (!alreadyMounted) {
      expandedContentMountedRef.current = true;
      setShowExpandedContent(true);
    }
    if (alreadyMounted) {
      openFrameRef.current = window.requestAnimationFrame(() => {
        openFrameRef.current = null;
        if (!expandedRef.current) return;
        setExpanded(true);
      });
      return;
    }
    openFrameRef.current = window.requestAnimationFrame(() => {
      openFrameRef.current = window.requestAnimationFrame(() => {
        openFrameRef.current = null;
        if (!expandedRef.current) return;
        setExpanded(true);
      });
    });
  }, [cancelPrewarmCleanup]);

  const clearHoverOpen = useCallback(() => {
    if (hoverOpenTimeoutRef.current !== null) {
      window.clearTimeout(hoverOpenTimeoutRef.current);
      hoverOpenTimeoutRef.current = null;
    }
  }, []);

  const openIsland = useCallback(() => {
    clearHoverOpen();
    if (hoverCloseTimeoutRef.current !== null) {
      window.clearTimeout(hoverCloseTimeoutRef.current);
      hoverCloseTimeoutRef.current = null;
    }
    openAbortRef.current = false;
    if (expandedRef.current) return;
    if (regionTimeoutRef.current !== null) {
      window.clearTimeout(regionTimeoutRef.current);
      regionTimeoutRef.current = null;
    }
    if (mode === 'native' && onNativeExpandedChange) {
      if (openingRef.current) return;
      openingRef.current = true;
      void onNativeExpandedChange(true).then((updated) => {
        openingRef.current = false;
        if (
          !updated ||
          openAbortRef.current ||
          islandDragRef.current !== null ||
          Date.now() < collapseCooldownUntilRef.current
        ) {
          if (updated) {
            void onNativeExpandedChange(false);
          }
          return;
        }
        revealExpanded();
      });
      return;
    }
    revealExpanded();
  }, [clearHoverOpen, mode, onNativeExpandedChange, revealExpanded]);

  const scheduleHoverOpen = useCallback(() => {
    if (
      expandedRef.current ||
      islandDragRef.current !== null ||
      openingRef.current ||
      Date.now() < collapseCooldownUntilRef.current
    ) {
      return;
    }
    prewarmExpanded();
    if (hoverOpenTimeoutRef.current !== null) return;
    hoverOpenTimeoutRef.current = window.setTimeout(() => {
      hoverOpenTimeoutRef.current = null;
      if (
        expandedRef.current ||
        islandDragRef.current !== null ||
        !pointerInsideRef.current ||
        Date.now() < collapseCooldownUntilRef.current
      ) {
        return;
      }
      openIsland();
    }, HOVER_OPEN_DELAY_MS);
  }, [openIsland, prewarmExpanded]);

  const collapseIsland = useCallback(
    (force = false) => {
      if (!force && (pinnedRef.current || inputFocusedRef.current)) return;
      clearHoverOpen();
      cancelPrewarmCleanup();
      openAbortRef.current = true;
      if (openFrameRef.current !== null) {
        window.cancelAnimationFrame(openFrameRef.current);
        openFrameRef.current = null;
      }
      if (force) {
        collapseCooldownUntilRef.current = Date.now() + COLLAPSE_REOPEN_COOLDOWN_MS;
        setPinned(false);
        inputFocusedRef.current = false;
        setInputFocused(false);
        if (
          document.activeElement instanceof HTMLElement &&
          surfaceRef.current?.contains(document.activeElement)
        ) {
          document.activeElement.blur();
        }
      }
      expandedRef.current = false;
      setExpanded(false);
      if (regionTimeoutRef.current !== null) window.clearTimeout(regionTimeoutRef.current);
      regionTimeoutRef.current = window.setTimeout(() => {
        expandedContentMountedRef.current = false;
        setShowExpandedContent(false);
        if (mode === 'native' && onNativeExpandedChange) {
          void onNativeExpandedChange(false);
        }
        regionTimeoutRef.current = null;
      }, ANIMATION_MS + 40);
    },
    [cancelPrewarmCleanup, clearHoverOpen, mode, onNativeExpandedChange]
  );

  const pointerIsOverSurface = useCallback(() => {
    const point = pointerScreenPositionRef.current;
    const surface = surfaceRef.current;
    if (!point || !surface) return false;
    const x = point.x - window.screenX;
    const y = point.y - window.screenY;
    const target = document.elementFromPoint(x, y);
    return target === surface || (target !== null && surface.contains(target));
  }, []);

  const scheduleHoverCollapse = useCallback(() => {
    if (hoverCloseTimeoutRef.current !== null) {
      window.clearTimeout(hoverCloseTimeoutRef.current);
    }
    hoverCloseTimeoutRef.current = window.setTimeout(() => {
      hoverCloseTimeoutRef.current = null;
      if (pinnedRef.current || inputFocusedRef.current) return;
      if (mode === 'native' && (pointerInsideRef.current || pointerIsOverSurface())) {
        pointerInsideRef.current = true;
        return;
      }
      if (pointerInsideRef.current) return;
      if (expandedRef.current) collapseIsland();
    }, HOVER_EXIT_DELAY_MS);
  }, [collapseIsland, mode, pointerIsOverSurface]);

  useEffect(() => {
    if (!inputFocused && expandedRef.current && !pinnedRef.current && !pointerInsideRef.current) {
      scheduleHoverCollapse();
    }
  }, [inputFocused, scheduleHoverCollapse]);

  useEffect(
    () => () => {
      if (regionTimeoutRef.current !== null) window.clearTimeout(regionTimeoutRef.current);
      if (prewarmCleanupTimeoutRef.current !== null) window.clearTimeout(prewarmCleanupTimeoutRef.current);
      if (hoverOpenTimeoutRef.current !== null) window.clearTimeout(hoverOpenTimeoutRef.current);
      if (hoverCloseTimeoutRef.current !== null) window.clearTimeout(hoverCloseTimeoutRef.current);
      if (openFrameRef.current !== null) window.cancelAnimationFrame(openFrameRef.current);
      if (dragFrameRef.current !== null) window.cancelAnimationFrame(dragFrameRef.current);
    },
    []
  );

  useEffect(() => {
    if (!expanded) {
      setModeMenuOpen(false);
      return;
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      if (modeMenuOpen) {
        setModeMenuOpen(false);
        return;
      }
      collapseIsland(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [collapseIsland, expanded, modeMenuOpen]);

  const startIslandDrag = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !event.isPrimary) return;
      if (event.target instanceof Element && event.target.closest('button, input, textarea')) return;

      // Immediately cancel any pending hover-expand so grabbing the minimized pill never pops it open.
      clearHoverOpen();
      openAbortRef.current = true;
      event.preventDefault();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // ignore synthetic pointer events without active capture
      }

      nativeDragStartedRef.current = false;
      islandDragRef.current = {
        pointerId: event.pointerId,
        startScreenX: event.screenX,
        startScreenY: event.screenY,
        startWindowX: null,
        startWindowY: null,
        startOffsetX: offset.x,
        startOffsetY: dockTop ? 0 : offset.y,
        moved: false,
      };
      setIsDragging(true);
    },
    [clearHoverOpen, dockTop, offset.x, offset.y]
  );

  const moveIsland = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const drag = islandDragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) return;
      const dx = event.screenX - drag.startScreenX;
      const dy = event.screenY - drag.startScreenY;
      if (!drag.moved && Math.hypot(dx, dy) > 4) {
        drag.moved = true;
      }
      if (!drag.moved) return;

      if (mode === 'native') {
        if (!nativeDragStartedRef.current) {
          nativeDragStartedRef.current = true;
          const startNative = window.go?.main?.DesktopIslandBridge?.StartIslandDrag;
          if (startNative) {
            void startNative();
          } else {
            void window.go?.main?.DesktopIslandBridge?.MarkIslandMoved?.();
          }
        }
        return;
      }

      const maxX = Math.max(0, (window.innerWidth - 404) / 2);
      const maxY = dockTop ? 0 : Math.max(0, window.innerHeight - 332);
      const nextX = Math.max(-maxX, Math.min(maxX, drag.startOffsetX + dx));
      const nextY = dockTop ? 0 : Math.max(0, Math.min(maxY, drag.startOffsetY + dy));
      pendingDragPosRef.current = { x: nextX, y: nextY };
      if (dragFrameRef.current === null) {
        dragFrameRef.current = window.requestAnimationFrame(() => {
          dragFrameRef.current = null;
          const pos = pendingDragPosRef.current;
          if (pos && surfaceRef.current) {
            surfaceRef.current.style.transform =
              pos.x !== 0 || pos.y !== 0 ? `translate3d(${pos.x}px, ${pos.y}px, 0)` : '';
          }
        });
      }
    },
    [dockTop, mode]
  );

  const stopIslandDrag = useCallback(
    (event: ReactPointerEvent<HTMLElement>, allowClickToggle = false) => {
      const drag = islandDragRef.current;
      if (drag?.pointerId !== event.pointerId) return;
      islandDragRef.current = null;
      nativeDragStartedRef.current = false;
      if (dragFrameRef.current !== null) {
        window.cancelAnimationFrame(dragFrameRef.current);
        dragFrameRef.current = null;
      }
      const pos = pendingDragPosRef.current;
      pendingDragPosRef.current = null;
      if (pos && mode !== 'native') {
        if (surfaceRef.current) {
          const finalY = dockTop ? 0 : pos.y;
          surfaceRef.current.style.transform =
            pos.x !== 0 || finalY !== 0 ? `translate3d(${pos.x}px, ${finalY}px, 0)` : '';
        }
        setOffset(pos);
      }
      setIsDragging(false);
      if (drag.moved) {
        clearHoverOpen();
        collapseCooldownUntilRef.current = Date.now() + DRAG_REOPEN_COOLDOWN_MS;
      } else if (allowClickToggle) {
        setPinned(true);
        openIsland();
      }
    },
    [clearHoverOpen, dockTop, mode, openIsland]
  );

  const timer = snapshot?.timer ?? null;
  const timerActive = Boolean(timer?.active);
  const timerMode = timer?.mode ?? 'focus';
  const isBreak = timerMode !== 'focus';
  const remainingSeconds = timer
    ? timer.running && timer.endTimeMs
      ? Math.max(0, Math.ceil((timer.endTimeMs - nowMs) / 1000))
      : Math.max(0, timer.remainingSeconds)
    : 25 * 60;
  const totalSeconds = timer
    ? Math.max(
        1,
        (timerMode === 'focus'
          ? timer.durationMin
          : timerMode === 'short-break'
            ? snapshot?.shortBreakMin ?? timer.shortBreakMin ?? 5
            : snapshot?.longBreakMin ?? 15) * 60
      )
    : 25 * 60;
  const timerProgress = timerActive
    ? Math.min(100, Math.max(0, 100 - (remainingSeconds / Math.max(1, totalSeconds)) * 100))
    : 0;

  const nextPrayer = snapshot?.prayers?.nextPrayer;
  const tasks = useMemo(() => sortedOpenTasks(snapshot?.tasks ?? []), [snapshot?.tasks]);
  const notes = useMemo(() => sortQuickNotes(snapshot?.notes ?? []), [snapshot?.notes]);
  const prayedToday = snapshot?.prayedToday ?? [];
  const prayerRemainingMs = useMemo(() => {
    if (!nextPrayer || !snapshot?.updatedAt) {
      return nextPrayer ? nextPrayer.minutesUntil * 60_000 : 0;
    }
    const updatedAt = Date.parse(snapshot.updatedAt);
    return Number.isNaN(updatedAt)
      ? nextPrayer.minutesUntil * 60_000
      : Math.max(0, updatedAt + nextPrayer.minutesUntil * 60_000 - nowMs);
  }, [nextPrayer, nowMs, snapshot?.updatedAt]);
  const prayerCountdown = formatPrayerCountdown(prayerRemainingMs, isAr);
  const prayerMinutesLeft = Math.ceil(prayerRemainingMs / 60_000);
  const prayerNear = islamicMode && Boolean(nextPrayer) && prayerMinutesLeft <= 20;
  const prayerProgress = prayerWindowProgress(snapshot?.prayers ?? null, nowMs);

  const effectivePillMode: DesktopIslandCollapsedContent = timer?.running
    ? 'focus'
    : effectiveCollapsedChoice;

  const collapsedInfo = collapsedPillInfo(
    effectivePillMode,
    timerActive ? timer : null,
    remainingSeconds,
    nextPrayer,
    prayerCountdown,
    tasks[0],
    islamicMode,
    isAr,
    nowMs
  );

  const clockParts = useMemo(() => splitClockParts(nowMs, isAr), [isAr, nowMs]);
  const todayISO = useMemo(() => getTodayISO(), [nowMs]);
  const nextTask = tasks[0];
  const allNonFailedTasks = useMemo(
    () => (snapshot?.tasks ?? []).filter((t) => !t.failed),
    [snapshot?.tasks]
  );
  const completedTasksCount = useMemo(
    () => allNonFailedTasks.filter((t) => t.completed).length,
    [allNonFailedTasks]
  );
  const totalTasksCount = allNonFailedTasks.length;
  const taskCompletionPct =
    totalTasksCount > 0 ? Math.round((completedTasksCount / totalTasksCount) * 100) : 0;

  const upNext = useMemo(
    () =>
      resolveUpNextItem({
        tasks: snapshot?.tasks ?? [],
        prayers: snapshot?.prayers ?? null,
        islamicMode,
        nowMs,
        todayISO,
        isAr,
      }),
    [isAr, islamicMode, nowMs, snapshot?.prayers, snapshot?.tasks, todayISO]
  );
  const focusGoalSummary = useMemo(
    () =>
      formatFocusGoalSummary(
        snapshot?.todayFocusMin ?? 0,
        snapshot?.dailyFocusTarget ?? 60,
        isAr
      ),
    [isAr, snapshot?.dailyFocusTarget, snapshot?.todayFocusMin]
  );
  const habitsSummary = useMemo(
    () =>
      formatHabitsSummary(
        snapshot?.habitsDone ?? 0,
        snapshot?.habitsTotal ?? 0,
        isAr,
        snapshot?.nextHabit ?? null
      ),
    [isAr, snapshot?.habitsDone, snapshot?.habitsTotal, snapshot?.nextHabit]
  );
  const pinnedPillNote = useMemo(() => pickPillNote(notes), [notes]);
  const tasbihInfo = snapshot?.tasbih ?? {
    count: 0,
    target: 33,
    phrase: TASBIH_PHRASES[0].en,
    phraseAr: TASBIH_PHRASES[0].ar,
  };
  const tasbihPct = resolvePillPercent(tasbihInfo.count, tasbihInfo.target);

  const isPillGold =
    (effectivePillMode === 'next-prayer' && islamicMode && !timer?.running) ||
    (effectivePillMode === 'focus' && isBreak && timerActive) ||
    (effectivePillMode === 'focus-goal' && focusGoalSummary.goalHit) ||
    (effectivePillMode === 'tasbih' && islamicMode) ||
    (effectivePillMode === 'up-next' && upNext.isGold);

  // Subtle gold atmosphere when viewing prayers, during breaks, or when prayer is imminent
  const isGoldTone =
    (expanded && activeTab === 'prayers') ||
    (expanded && activeTab === 'focus' && isBreak) ||
    (!timer?.running && prayerNear && effectiveCollapsedChoice === 'next-prayer') ||
    (!expanded && effectivePillMode === 'tasbih' && islamicMode);

  const pillRingPct =
    effectivePillMode === 'focus'
      ? timerProgress
      : effectivePillMode === 'next-prayer' && islamicMode
        ? prayerProgress
        : effectivePillMode === 'habits'
          ? habitsSummary.pct
          : effectivePillMode === 'focus-goal'
            ? focusGoalSummary.pct
            : effectivePillMode === 'tasbih'
              ? tasbihPct
              : 0;
  const pillRingColor = isPillGold
    ? 'var(--nz-gold, #e6c37a)'
    : 'var(--nz-primary, #36ce8f)';

  const activeTabIdx = Math.max(0, tabs.findIndex((t) => t.id === activeTab));
  const localClockLabel = useMemo(
    () =>
      new Intl.DateTimeFormat(isAr ? 'ar-EG' : undefined, {
        hour: 'numeric',
        minute: '2-digit',
      }).format(nowMs),
    [isAr, nowMs]
  );

  const viewportClass = [
    'desktop-island-viewport',
    mode === 'native' ? 'is-native' : '',
    mode === 'overlay' ? 'is-overlay' : '',
    mode === 'standalone-browser' ? 'is-standalone-browser' : '',
    dockTop ? 'is-notch' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const effectiveY = dockTop ? 0 : offset.y;
  const surfaceStyle =
    mode !== 'native' && (offset.x !== 0 || effectiveY !== 0)
      ? { transform: `translate3d(${offset.x}px, ${effectiveY}px, 0)` }
      : undefined;

  return (
    <main className={viewportClass}>
      <section
        ref={surfaceRef}
        style={surfaceStyle}
        className={`desktop-island-surface ${expanded ? 'is-expanded' : ''} ${dockTop ? 'is-notch' : ''} ${isGoldTone ? 'is-gold-tone' : ''} ${isDragging ? 'is-dragging' : ''}`}
        onMouseEnter={(event) => {
          pointerInsideRef.current = true;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          const onAction =
            event.target instanceof Element &&
            Boolean(event.target.closest('.desktop-island-pill-action, .desktop-island-alert-jump'));
          if (onAction) {
            clearHoverOpen();
            return;
          }
          if (!islandDragRef.current && Date.now() >= collapseCooldownUntilRef.current) {
            scheduleHoverOpen();
          }
        }}
        onMouseLeave={(event) => {
          pointerInsideRef.current = false;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          clearHoverOpen();
          if (!expandedRef.current) {
            schedulePrewarmCleanup();
          }
          if (!islandDragRef.current) scheduleHoverCollapse();
        }}
        onMouseMove={(event) => {
          pointerInsideRef.current = true;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          const onAction =
            event.target instanceof Element &&
            Boolean(event.target.closest('.desktop-island-pill-action, .desktop-island-alert-jump'));
          if (onAction) {
            clearHoverOpen();
            return;
          }
          if (!expandedRef.current && !islandDragRef.current && Date.now() >= collapseCooldownUntilRef.current) {
            scheduleHoverOpen();
          }
        }}
        onClickCapture={(event) => {
          if (
            event.target instanceof Element &&
            event.target.closest('.desktop-island-pill-action')
          ) {
            clearHoverOpen();
            collapseCooldownUntilRef.current = Date.now() + 700;
          }
        }}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        {/* Collapsed Pill Shell (fixed 224 x 52, GPU-only fade/scale morph) */}
        <div
          className={`desktop-island-collapsed-shell is-mode-${effectivePillMode} ${effectivePillMode === 'task' ? (nextTask ? `is-priority-${nextTask.priority}` : 'is-all-clear') : ''} ${effectivePillMode === 'up-next' && upNext.isUrgent ? 'is-urgent' : ''} ${isPillGold ? 'is-pill-gold' : ''} ${effectivePillMode === 'next-prayer' && prayerNear ? 'is-prayer-near' : ''}`}
          aria-hidden={expanded}
        >
          {dockTop && (
            <NotchSurfaceSvg
              bodyWidth={224}
              height={52}
              earRadius={18}
              bottomRadius={24}
              gold={isPillGold}
              variant="pill"
            />
          )}
          <div className="desktop-island-collapsed-bg" aria-hidden="true" />

          {/* Collapsed Pill Content (exact 224 x 52 footprint) */}
          <div
            className={`desktop-island-collapsed is-mode-${effectivePillMode} ${effectivePillMode === 'task' ? (nextTask ? `is-priority-${nextTask.priority}` : 'is-all-clear') : ''} ${effectivePillMode === 'up-next' && upNext.isUrgent ? 'is-urgent' : ''} ${expanded ? 'is-hidden' : ''} ${isPillGold ? 'is-gold' : ''} ${effectivePillMode === 'next-prayer' && prayerNear ? 'is-prayer-near' : ''}`}
            data-pill-mode={effectivePillMode}
            role="group"
            aria-label={isAr ? 'مرر المؤشر أو اضغط لفتح الشريط العائم' : 'Hover or click to expand Desktop Island'}
            aria-hidden={expanded}
            title={isAr ? 'مرر المؤشر أو اضغط للفتح · اسحب لنقله' : 'Hover or click to expand · Drag to move'}
            onPointerDown={startIslandDrag}
            onPointerMove={moveIsland}
            onPointerUp={(event) => stopIslandDrag(event, true)}
            onPointerCancel={(event) => stopIslandDrag(event, false)}
          >
          <span key={snapshot ? effectivePillMode : 'connecting'} className="desktop-island-pill-inner">
            {!snapshot ? (
              <>
                <span className="desktop-island-pill-ring">
                  <span className="desktop-island-pill-ring-core">
                    <Sparkles aria-hidden="true" />
                  </span>
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span>Nazmli</span>
                  <strong>{isAr ? 'جارٍ الاتصال' : 'Connecting'}</strong>
                </span>
              </>
            ) : effectivePillMode === 'clock' ? (
              <>
                <span className="desktop-island-clock-date" aria-hidden="true">
                  <small>{clockParts.weekday}</small>
                  <strong>{clockParts.day}</strong>
                </span>
                <span className="desktop-island-clock-main">
                  <span className="desktop-island-clock-time">
                    <strong>{clockParts.time}</strong>
                    {clockParts.period && <small>{clockParts.period}</small>}
                  </span>
                  <span className="desktop-island-clock-meta">
                    {snapshot.notification
                      ? isAr ? 'تنبيه جديد' : 'New alert'
                      : islamicMode && nextPrayer
                        ? `${isAr ? nextPrayer.labelAr : nextPrayer.label} · ${prayerCountdown}`
                        : tasks.length > 0
                          ? isAr ? `${tasks.length} مهام` : `${tasks.length} open`
                          : isAr ? 'الوقت المحلي' : 'Local time'}
                  </span>
                </span>
                {snapshot.notification ? (
                  <button
                    type="button"
                    className="desktop-island-alert-jump"
                    aria-label={isAr ? 'عرض التنبيه' : 'Open alert'}
                    onClick={(event) => {
                      event.stopPropagation();
                      setActiveTab('alerts');
                      setPinned(true);
                      openIsland();
                    }}
                  >
                    <span className="desktop-island-activity-dot is-alert" />
                  </button>
                ) : (
                  <span className="desktop-island-clock-live" aria-hidden="true" />
                )}
              </>
            ) : effectivePillMode === 'up-next' ? (
              <>
                <span
                  className={`desktop-island-icon-tile ${
                    upNext.isUrgent ? 'is-urgent' : upNext.isGold ? 'is-gold' : ''
                  }`}
                  aria-hidden="true"
                >
                  {upNext.kind === 'prayer' ? (
                    <MoonStar aria-hidden="true" />
                  ) : (
                    <CalendarClock aria-hidden="true" />
                  )}
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span className="desktop-island-pill-top-row">
                    <span className="desktop-island-pill-kicker">{upNext.kicker}</span>
                    <span
                      className={`desktop-island-pill-badge ${
                        upNext.isUrgent ? 'is-urgent' : upNext.isGold ? 'is-gold' : ''
                      }`}
                    >
                      {upNext.badge}
                    </span>
                  </span>
                  <strong>{upNext.title}</strong>
                </span>
                {upNext.taskId ? (
                  <button
                    type="button"
                    className={`desktop-island-pill-action ${upNext.isUrgent ? 'is-urgent' : ''}`}
                    aria-label={isAr ? `إكمال ${upNext.title}` : `Complete ${upNext.title}`}
                    title={isAr ? 'إكمال المهمة' : 'Complete task'}
                    onClick={(event) => {
                      event.stopPropagation();
                      onAction({ type: 'task-complete', taskId: upNext.taskId! });
                    }}
                  >
                    <Check aria-hidden="true" />
                  </button>
                ) : (
                  <button
                    type="button"
                    className={`desktop-island-pill-action ${upNext.isGold ? 'is-gold' : ''}`}
                    aria-label={
                      upNext.kind === 'prayer'
                        ? isAr ? 'عرض مواقيت الصلاة' : 'Open prayers'
                        : isAr ? 'فتح المهام' : 'Open tasks'
                    }
                    title={
                      upNext.kind === 'prayer'
                        ? isAr ? 'الصلوات' : 'Prayers'
                        : isAr ? 'المهام' : 'Tasks'
                    }
                    onClick={(event) => {
                      event.stopPropagation();
                      selectTabWithDirection(upNext.kind === 'prayer' && islamicMode ? 'prayers' : 'tasks');
                      setPinned(true);
                      openIsland();
                    }}
                  >
                    <ArrowUpRight aria-hidden="true" />
                  </button>
                )}
              </>
            ) : effectivePillMode === 'task' ? (
              <>
                <span
                  className={`desktop-island-task-tile ${
                    nextTask ? `is-${nextTask.priority}` : 'is-clear'
                  }`}
                  aria-hidden="true"
                >
                  {nextTask ? (
                    <>
                      <span className="desktop-island-task-tile-dot" />
                      <strong>{tasks.length}</strong>
                    </>
                  ) : (
                    <Check aria-hidden="true" />
                  )}
                </span>
                <span className="desktop-island-collapsed-copy is-task">
                  <span className="desktop-island-pill-kicker">
                    {nextTask
                      ? nextTask.startTime
                        ? nextTask.startTime
                        : nextTask.priority === 'high'
                          ? isAr ? 'أولوية عالية' : 'High priority'
                          : isAr ? 'المهمة التالية' : 'Next task'
                      : isAr ? 'منجزة' : 'All clear'}
                  </span>
                  <strong>{nextTask ? nextTask.title : isAr ? 'لا توجد مهام' : 'No open tasks'}</strong>
                </span>
                {nextTask ? (
                  <button
                    type="button"
                    className={`desktop-island-pill-action desktop-island-task-check is-${nextTask.priority}`}
                    aria-label={isAr ? `إكمال ${nextTask.title}` : `Complete ${nextTask.title}`}
                    title={isAr ? 'إكمال المهمة' : 'Complete task'}
                    onClick={(event) => {
                      event.stopPropagation();
                      onAction({ type: 'task-complete', taskId: nextTask.id });
                    }}
                  >
                    <Check aria-hidden="true" />
                  </button>
                ) : (
                  <span className="desktop-island-pill-done-mark" aria-hidden="true">
                    <Sparkles aria-hidden="true" />
                  </span>
                )}
              </>
            ) : effectivePillMode === 'habits' ? (
              <>
                <span
                  className="desktop-island-pill-ring"
                  style={{
                    background:
                      pillRingPct > 0
                        ? `conic-gradient(${pillRingColor} ${pillRingPct}%, color-mix(in srgb, var(--nz-on-surface, #f3f5f2) 14%, transparent) ${pillRingPct}%)`
                        : undefined,
                  }}
                >
                  <span className="desktop-island-pill-ring-core">
                    <Sprout aria-hidden="true" />
                  </span>
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span className="desktop-island-pill-top-row">
                    <span className="desktop-island-pill-kicker">{isAr ? 'العادات' : 'Habits'}</span>
                    <span className="desktop-island-pill-badge">{habitsSummary.value}</span>
                  </span>
                  <strong>{habitsSummary.nextLabel ?? habitsSummary.subtitle}</strong>
                </span>
                {snapshot.nextHabit ? (
                  <button
                    type="button"
                    className="desktop-island-pill-action"
                    aria-label={
                      isAr
                        ? `تسجيل ${habitsSummary.nextLabel ?? 'العادة'}`
                        : `Log ${habitsSummary.nextLabel ?? 'habit'}`
                    }
                    title={isAr ? 'تسجيل العادة' : 'Log habit'}
                    onClick={(event) => {
                      event.stopPropagation();
                      onAction({ type: 'habit-toggle', habitId: snapshot.nextHabit!.id });
                    }}
                  >
                    <Check aria-hidden="true" />
                  </button>
                ) : habitsSummary.allDone ? (
                  <span className="desktop-island-pill-done-mark" aria-hidden="true">
                    <Sparkles aria-hidden="true" />
                  </span>
                ) : null}
              </>
            ) : effectivePillMode === 'focus-goal' ? (
              <>
                <span
                  className="desktop-island-pill-ring"
                  style={{
                    background:
                      pillRingPct > 0
                        ? `conic-gradient(${pillRingColor} ${pillRingPct}%, color-mix(in srgb, var(--nz-on-surface, #f3f5f2) 14%, transparent) ${pillRingPct}%)`
                        : undefined,
                  }}
                >
                  <span className="desktop-island-pill-ring-core">
                    <Flame aria-hidden="true" />
                  </span>
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span className="desktop-island-pill-top-row">
                    <span className="desktop-island-pill-kicker">{isAr ? 'هدف التركيز' : 'Focus goal'}</span>
                    <span className={`desktop-island-pill-badge ${focusGoalSummary.goalHit ? 'is-gold' : ''}`}>
                      {focusGoalSummary.pct}%
                    </span>
                  </span>
                  <span className="desktop-island-pill-value-row">
                    <strong>{focusGoalSummary.value}</strong>
                    <small className="desktop-island-pill-subtle-meta">{focusGoalSummary.subtitle}</small>
                  </span>
                </span>
                {focusGoalSummary.goalHit ? (
                  <span className="desktop-island-pill-done-mark is-gold" aria-hidden="true">
                    <Sparkles aria-hidden="true" />
                  </span>
                ) : (
                  <button
                    type="button"
                    className="desktop-island-pill-action"
                    aria-label={isAr ? 'بدء جلسة تركيز' : 'Start focus session'}
                    title={isAr ? 'بدء التركيز' : 'Start focus'}
                    onClick={(event) => {
                      event.stopPropagation();
                      onAction({ type: 'timer-start' });
                    }}
                  >
                    <Play aria-hidden="true" />
                  </button>
                )}
              </>
            ) : effectivePillMode === 'note' ? (
              <>
                <span className="desktop-island-icon-tile" aria-hidden="true">
                  <StickyNote aria-hidden="true" />
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span className="desktop-island-pill-top-row">
                    <span className="desktop-island-pill-kicker">
                      {pinnedPillNote?.pinned
                        ? isAr ? 'ملاحظة مثبتة' : 'Pinned note'
                        : isAr ? 'الملاحظات' : 'Notes'}
                    </span>
                    {notes.length > 0 && (
                      <span className="desktop-island-pill-badge">{notes.length}</span>
                    )}
                  </span>
                  <strong>
                    {pinnedPillNote
                      ? pinnedPillNote.text
                      : isAr ? 'دوّن فكرة سريعة' : 'Capture a note'}
                  </strong>
                </span>
                <button
                  type="button"
                  className="desktop-island-pill-action"
                  aria-label={isAr ? 'إضافة ملاحظة' : 'Add quick note'}
                  title={isAr ? 'إضافة ملاحظة' : 'Add note'}
                  onClick={(event) => {
                    event.stopPropagation();
                    selectTabWithDirection('notes');
                    setPinned(true);
                    openIsland();
                  }}
                >
                  <Plus aria-hidden="true" />
                </button>
              </>
            ) : effectivePillMode === 'tasbih' ? (
              <>
                <span
                  className="desktop-island-pill-ring"
                  style={{
                    background:
                      pillRingPct > 0
                        ? `conic-gradient(${pillRingColor} ${pillRingPct}%, color-mix(in srgb, var(--nz-on-surface, #f3f5f2) 14%, transparent) ${pillRingPct}%)`
                        : undefined,
                  }}
                >
                  <span className="desktop-island-pill-ring-core">
                    <TasbihBeadsIcon />
                  </span>
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span className="desktop-island-pill-top-row">
                    <span className="desktop-island-pill-kicker">
                      {isAr ? tasbihInfo.phraseAr : tasbihInfo.phrase}
                    </span>
                  </span>
                  <span className="desktop-island-pill-value-row">
                    <strong>
                      {tasbihInfo.count}/{tasbihInfo.target}
                    </strong>
                    <small className="desktop-island-pill-time-hint">{tasbihPct}%</small>
                  </span>
                </span>
                <button
                  type="button"
                  className={`desktop-island-pill-action desktop-island-tasbih-tap is-gold ${
                    tasbihInfo.count >= tasbihInfo.target ? 'is-running' : ''
                  }`}
                  aria-label={isAr ? 'تسبيح +1' : 'Count Tasbih +1'}
                  title={isAr ? 'تسبيح +1' : 'Tap +1'}
                  onClick={(event) => {
                    event.stopPropagation();
                    setTasbihTapSeq((s) => s + 1);
                    onAction({ type: 'tasbih-tap' });
                  }}
                >
                  <span>+1</span>
                  {tasbihTapSeq > 0 && (
                    <span
                      key={`island-plus-${tasbihTapSeq}`}
                      aria-hidden="true"
                      className="desktop-island-tasbih-float"
                    >
                      +1
                    </span>
                  )}
                </button>
              </>
            ) : effectivePillMode === 'focus' ? (
              <>
                <span
                  className="desktop-island-pill-ring"
                  style={{
                    background:
                      pillRingPct > 0
                        ? `conic-gradient(${pillRingColor} ${pillRingPct}%, color-mix(in srgb, var(--nz-on-surface, #f3f5f2) 14%, transparent) ${pillRingPct}%)`
                        : undefined,
                  }}
                >
                  <span className="desktop-island-pill-ring-core">
                    {timer?.running && !isBreak ? (
                      <span className="desktop-island-live-core-dot" aria-hidden="true" />
                    ) : isBreak ? (
                      <Sparkles aria-hidden="true" />
                    ) : (
                      <Timer aria-hidden="true" />
                    )}
                  </span>
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span className="desktop-island-pill-kicker">
                    {timer?.running
                      ? timerMode === 'long-break'
                        ? isAr ? 'استراحة طويلة' : 'Long break'
                        : timerMode === 'short-break'
                          ? isAr ? 'استراحة' : 'Break'
                          : isAr ? 'تركيز نشط' : 'Focus'
                      : timerActive
                        ? isAr ? 'متوقف مؤقتًا' : 'Paused'
                        : isAr ? 'التركيز' : 'Focus'}
                  </span>
                  <strong className="desktop-island-focus-time-pill">
                    {formatClock(remainingSeconds, isAr)}
                  </strong>
                </span>
                <button
                  type="button"
                  className={`desktop-island-pill-action ${timer?.running ? 'is-running' : ''} ${isBreak ? 'is-gold' : ''}`}
                  aria-label={
                    timer?.running
                      ? isAr ? 'إيقاف المؤقت' : 'Pause timer'
                      : isBreak
                        ? isAr ? 'بدء الاستراحة' : 'Start break timer'
                        : isAr ? 'بدء مؤقت التركيز' : 'Start focus timer'
                  }
                  title={
                    timer?.running
                      ? isAr ? 'إيقاف مؤقت' : 'Pause'
                      : isAr ? 'بدء' : 'Start'
                  }
                  onClick={(event) => {
                    event.stopPropagation();
                    if (timerActive || isBreak) onAction({ type: 'timer-toggle' });
                    else onAction({ type: 'timer-start' });
                  }}
                >
                  {timer?.running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
                </button>
              </>
            ) : (
              <>
                <span
                  className="desktop-island-pill-ring"
                  style={{
                    background:
                      pillRingPct > 0
                        ? `conic-gradient(${pillRingColor} ${pillRingPct}%, color-mix(in srgb, var(--nz-on-surface, #f3f5f2) 14%, transparent) ${pillRingPct}%)`
                        : undefined,
                  }}
                >
                  <span className="desktop-island-pill-ring-core">{collapsedInfo.icon}</span>
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span className="desktop-island-pill-top-row">
                    <span className="desktop-island-pill-kicker">{collapsedInfo.label}</span>
                    <span className="desktop-island-pill-ratio is-gold">
                      {prayedToday.length}/5
                    </span>
                  </span>
                  <span className="desktop-island-pill-value-row">
                    <strong>{collapsedInfo.value}</strong>
                    {nextPrayer && snapshot.prayers?.[nextPrayer.key] && (
                      <small className="desktop-island-pill-time-hint">
                        {snapshot.prayers[nextPrayer.key]}
                      </small>
                    )}
                  </span>
                </span>
                {snapshot.notification ? (
                  <button
                    type="button"
                    className="desktop-island-alert-jump"
                    aria-label={isAr ? 'عرض التنبيه' : 'Open alert'}
                    onClick={(event) => {
                      event.stopPropagation();
                      selectTabWithDirection('alerts');
                      setPinned(true);
                      openIsland();
                    }}
                  >
                    <span className="desktop-island-activity-dot is-alert" />
                  </button>
                ) : prayerNear ? (
                  <span className="desktop-island-activity-dot is-gold" aria-label={isAr ? 'الصلاة قريبة' : 'Prayer soon'} />
                ) : null}
              </>
            )}
          </span>
          {(effectivePillMode === 'next-prayer' ||
            (effectivePillMode === 'focus' && timerActive) ||
            (effectivePillMode === 'task' && totalTasksCount > 0) ||
            (effectivePillMode === 'habits' && (snapshot?.habitsTotal ?? 0) > 0) ||
            effectivePillMode === 'focus-goal' ||
            effectivePillMode === 'tasbih') && (
            <span className="desktop-island-pill-rail" aria-hidden="true">
              <span
                className="desktop-island-pill-rail-fill"
                style={{
                  width: `${
                    effectivePillMode === 'task'
                      ? taskCompletionPct
                      : pillRingPct
                  }%`,
                }}
              />
            </span>
          )}
          </div>
        </div>

        {/* Expanded Panel Shell (fixed 404 x 288, pure GPU transform/opacity morph) */}
        {showExpandedContent && (
          <div
            className={`desktop-island-expanded-shell ${expanded ? 'is-open' : ''}`}
            aria-hidden={!expanded}
            inert={!expanded}
          >
            {dockTop && (
              <NotchSurfaceSvg
                bodyWidth={404}
                height={288}
                earRadius={22}
                bottomRadius={28}
                gold={isGoldTone}
                variant="panel"
              />
            )}
            <div className="desktop-island-expanded-bg" aria-hidden="true">
              <RosetteWatermark className="desktop-island-rosette" aria-hidden="true" />
            </div>
            <div
              className="desktop-island-expanded"
              onPointerDownCapture={(event) => {
              if (!modeMenuOpen) return;
              const target = event.target;
              if (
                target instanceof Element &&
                !target.closest('.desktop-island-mode-menu, .desktop-island-mode-trigger')
              ) {
                setModeMenuOpen(false);
              }
            }}
          >
            <header
              className="desktop-island-header"
              onPointerDown={startIslandDrag}
              onPointerMove={moveIsland}
              onPointerUp={stopIslandDrag}
              onPointerCancel={stopIslandDrag}
            >
              <div className="desktop-island-wordmark">
                <span className="desktop-island-brand-mark">
                  <Sparkles aria-hidden="true" />
                </span>
                <span>{isAr ? 'نظملي' : 'Nazmli'}</span>
                {timer?.running && activeTab !== 'focus' ? (
                  <span className="desktop-island-header-status is-live">
                    {formatClock(remainingSeconds, isAr)}
                  </span>
                ) : prayerNear && activeTab !== 'prayers' && nextPrayer ? (
                  <span className="desktop-island-header-status is-gold">
                    {isAr ? nextPrayer.labelAr : nextPrayer.label} · {prayerCountdown}
                  </span>
                ) : (
                  <span className="desktop-island-header-status">{localClockLabel}</span>
                )}
                {error && <span className="desktop-island-error-dot" title={error} />}
              </div>

              <div className="desktop-island-header-actions">
                <button
                  type="button"
                  className={`desktop-island-icon-button desktop-island-mode-trigger ${modeMenuOpen ? 'is-pinned' : ''}`}
                  onClick={() => setModeMenuOpen((open) => !open)}
                  title={isAr ? 'المعروض عند التصغير' : 'Switch minimized pill view'}
                  aria-label={isAr ? 'المعروض عند التصغير' : 'Switch minimized pill view'}
                  aria-expanded={modeMenuOpen}
                >
                  <SlidersHorizontal aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`desktop-island-icon-button ${pinned ? 'is-pinned' : ''}`}
                  onClick={() => setPinned((p) => !p)}
                  title={
                    pinned
                      ? isAr ? 'إلغاء التثبيت' : 'Unpin island'
                      : isAr ? 'إبقاء الشريط مفتوحاً' : 'Keep island pinned open'
                  }
                  aria-label={pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin island') : isAr ? 'تثبيت' : 'Pin island'}
                  aria-pressed={pinned}
                >
                  {pinned ? <PinOff aria-hidden="true" /> : <Pin aria-hidden="true" />}
                </button>
                <button
                  type="button"
                  className="desktop-island-icon-button"
                  onClick={() => collapseIsland(true)}
                  title={isAr ? 'تصغير الشريط' : 'Collapse island'}
                  aria-label={isAr ? 'تصغير الشريط' : 'Collapse island'}
                >
                  <ChevronUp aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="desktop-island-icon-button desktop-island-hide"
                  onClick={() => {
                    if (onCloseOverlay) onCloseOverlay();
                    else onAction({ type: 'island-hide' });
                  }}
                  title={isAr ? 'إخفاء الشريط' : 'Hide Desktop Island'}
                  aria-label={isAr ? 'إخفاء الشريط' : 'Hide Desktop Island'}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            </header>

            <div
              className={`desktop-island-mode-menu ${modeMenuOpen ? 'is-open' : ''} ${pillModeOptions.length > 6 ? 'is-compact' : ''}`}
              role="menu"
              aria-label={isAr ? 'المعروض عند التصغير' : 'Minimized pill view'}
              aria-hidden={!modeMenuOpen}
              inert={!modeMenuOpen}
            >
              <span className="desktop-island-mode-menu-label">
                {isAr ? 'عند التصغير:' : 'Minimized:'}
              </span>
              <div
                className="desktop-island-mode-menu-grid"
                data-count={pillModeOptions.length}
              >
                {pillModeOptions.map((option, idx) => {
                  const active = effectiveCollapsedChoice === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      style={{ '--menu-i': idx } as React.CSSProperties}
                      className={`desktop-island-mode-menu-btn ${active ? 'is-active' : ''} ${option.accent === 'gold' ? 'is-gold' : ''}`}
                      onClick={() => handleSelectPillMode(option.id)}
                    >
                      {option.icon}
                      <span>{option.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {error && (
              <p className="desktop-island-error-message" role="alert">
                {error}
              </p>
            )}

            <nav
              className={`desktop-island-tabs ${tabs.length >= 5 ? 'is-compact' : ''}`}
              role="tablist"
              aria-label={isAr ? 'أقسام الشريط' : 'Island sections'}
              style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}
            >
              <span
                aria-hidden="true"
                className="desktop-island-tab-thumb"
                style={{
                  width: `calc((100% - 6px) / ${tabs.length})`,
                  transform: `translateX(${(isAr ? -1 : 1) * activeTabIdx * 100}%)`,
                }}
              />
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className="desktop-island-tab"
                  onClick={() => handleSelectTab(tab.id)}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.id === 'focus' && timer?.running && (
                    <span className="desktop-island-tab-dot" aria-label={isAr ? 'نشط' : 'Active'} />
                  )}
                  {tab.id === 'prayers' && prayerNear && (
                    <span className="desktop-island-tab-dot is-gold" aria-label={isAr ? 'قريبة' : 'Soon'} />
                  )}
                  {tab.id === 'tasks' && tasks.length > 0 && (
                    <span className="desktop-island-tab-count">{tasks.length > 9 ? '9+' : tasks.length}</span>
                  )}
                  {tab.id === 'notes' && notes.length > 0 && (
                    <span className="desktop-island-tab-count">{notes.length > 9 ? '9+' : notes.length}</span>
                  )}
                  {tab.id === 'alerts' && snapshot?.notification && (
                    <span className="desktop-island-tab-dot is-alert" aria-label={isAr ? 'تنبيه جديد' : 'New alert'} />
                  )}
                </button>
              ))}
            </nav>

            <div className="desktop-island-content" role="tabpanel">
              <div key={activeTab} className={`desktop-island-panel-stage is-dir-${tabDirection}`}>
                {activeTab === 'focus' && (
                  <FocusPanel
                    timer={timer}
                    timerActive={timerActive}
                    remainingSeconds={remainingSeconds}
                    progressPct={timerProgress}
                    todayFocusMin={snapshot?.todayFocusMin ?? 0}
                    dailyFocusTarget={snapshot?.dailyFocusTarget ?? 120}
                    shortBreakMin={snapshot?.shortBreakMin ?? 5}
                    longBreakMin={snapshot?.longBreakMin ?? 15}
                    nextTaskTitle={tasks[0]?.title}
                    isAr={isAr}
                    onStart={() => onAction({ type: isBreak ? 'timer-toggle' : 'timer-start' })}
                    onToggle={() => onAction({ type: 'timer-toggle' })}
                    onReset={() => onAction({ type: 'timer-reset' })}
                    onExtend={() => onAction({ type: 'timer-extend', minutes: 5 })}
                    onSwitchMode={(nextMode) => onAction({ type: 'timer-mode', mode: nextMode })}
                  />
                )}
                {activeTab === 'prayers' && islamicMode && (
                  <PrayerPanel
                    prayers={snapshot?.prayers ?? null}
                    prayedToday={prayedToday}
                    countdown={prayerCountdown}
                    progressPct={prayerProgress}
                    isAr={isAr}
                    onTogglePrayer={(key) => onAction({ type: 'prayer-toggle', prayer: key })}
                  />
                )}
                {activeTab === 'tasks' && (
                  <TaskPanel
                    tasks={tasks}
                    isAr={isAr}
                    onInputFocusChange={setInputFocused}
                    onAddTask={(title) => onAction({ type: 'task-add', title })}
                    onComplete={(taskId) => onAction({ type: 'task-complete', taskId })}
                    onFocusTask={(taskId) => {
                      onAction({ type: 'timer-start', taskId });
                      handleSelectTab('focus');
                    }}
                  />
                )}
                {activeTab === 'notes' && (
                  <NotesPanel
                    notes={notes}
                    isAr={isAr}
                    onInputFocusChange={setInputFocused}
                    onAddNote={(text) => onAction({ type: 'note-add', text })}
                    onTogglePin={(id) => onAction({ type: 'note-toggle-pin', id })}
                    onToTask={(id) => onAction({ type: 'note-to-task', id })}
                    onDeleteNote={(id) => onAction({ type: 'note-delete', id })}
                  />
                )}
                {activeTab === 'alerts' && (
                  <AlertPanel
                    notification={snapshot?.notification ?? null}
                    waitingCount={snapshot?.waitingCount ?? 0}
                    openTasksCount={tasks.length}
                    nextPrayer={islamicMode ? nextPrayer : undefined}
                    prayerCountdown={prayerCountdown}
                    prayedCount={prayedToday.length}
                    todayFocusMin={snapshot?.todayFocusMin ?? 0}
                    isAr={isAr}
                    onDismiss={(id) => onAction({ type: 'notification-dismiss', id })}
                    onAction={(id, actionId) => onAction({ type: 'notification-action', id, actionId })}
                  />
                )}
              </div>
            </div>
          </div>
          </div>
        )}
      </section>

      {mode === 'standalone-browser' && (
        <div className="desktop-island-preview-caption">
          {isAr
            ? 'معاينة تفاعلية للشريط العائم — مرر المؤشر فوقه أو اسحبه على الشاشة'
            : 'Interactive island preview — hover to expand, pin open, or drag anywhere'}
        </div>
      )}
    </main>
  );
}

function FocusPanel({
  timer,
  timerActive,
  remainingSeconds,
  progressPct,
  todayFocusMin,
  dailyFocusTarget,
  shortBreakMin,
  longBreakMin,
  nextTaskTitle,
  isAr,
  onStart,
  onToggle,
  onReset,
  onExtend,
  onSwitchMode,
}: {
  timer: DesktopFocusTimerPayload | null;
  timerActive: boolean;
  remainingSeconds: number;
  progressPct: number;
  todayFocusMin: number;
  dailyFocusTarget: number;
  shortBreakMin: number;
  longBreakMin: number;
  nextTaskTitle?: string;
  isAr: boolean;
  onStart: () => void;
  onToggle: () => void;
  onReset: () => void;
  onExtend: () => void;
  onSwitchMode: (mode: DesktopFocusTimerPayload['mode']) => void;
}) {
  const mode = timer?.mode ?? 'focus';
  const isBreak = mode !== 'focus';
  const circumference = 2 * Math.PI * 38;
  const strokeColor = isBreak ? 'var(--nz-gold, #e6c37a)' : 'var(--nz-primary, #36ce8f)';
  const dailyPct = Math.min(100, Math.round((todayFocusMin / Math.max(1, dailyFocusTarget)) * 100));
  const tipDeg = (Math.max(0, Math.min(100, progressPct)) / 100) * 360;

  const modes: Array<{ id: DesktopFocusTimerPayload['mode']; label: string }> = [
    { id: 'focus', label: isAr ? 'تركيز' : 'Focus' },
    { id: 'short-break', label: isAr ? `قصيرة ${shortBreakMin}د` : `Short ${shortBreakMin}m` },
    { id: 'long-break', label: isAr ? `طويلة ${longBreakMin}د` : `Long ${longBreakMin}m` },
  ];

  return (
    <section className={`desktop-island-focus-card ${isBreak ? 'is-break' : ''}`}>
      <div className="desktop-island-focus-modes" role="group" aria-label={isAr ? 'وضع المؤقت' : 'Timer mode'}>
        {modes.map((item) => (
          <button
            key={item.id}
            type="button"
            className="desktop-island-mode-btn"
            aria-pressed={mode === item.id}
            onClick={() => onSwitchMode(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      <div className="desktop-island-focus-body">
        <div className="desktop-island-dial" aria-hidden="true">
          <svg viewBox="0 0 100 100">
            <circle
              cx="50"
              cy="50"
              r="45.5"
              fill="none"
              stroke="color-mix(in srgb, var(--nz-on-surface, #f3f5f2) 18%, transparent)"
              strokeWidth="2.2"
              strokeDasharray="1.4 6.1"
              className={`desktop-island-dial-orbit ${timer?.running ? 'is-running' : ''}`}
            />
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke="color-mix(in srgb, var(--nz-on-surface, #f3f5f2) 11%, transparent)"
              strokeWidth="5.5"
            />
            <circle
              cx="50"
              cy="50"
              r="38"
              fill="none"
              stroke={strokeColor}
              strokeWidth="5.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={circumference * (1 - progressPct / 100)}
              style={{ transition: 'stroke-dashoffset 450ms cubic-bezier(0.22, 1, 0.36, 1)' }}
            />
            {progressPct > 1 && (
              <g
                style={{
                  transformBox: 'view-box',
                  transformOrigin: '50% 50%',
                  transform: `rotate(${tipDeg}deg)`,
                  transition: 'transform 450ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              >
                <circle cx={88} cy={50} r="3.4" fill={strokeColor} />
              </g>
            )}
          </svg>
          <span className="desktop-island-dial-center">
            {formatClock(remainingSeconds, isAr)}
            <small>{timer?.running ? (isAr ? 'جارٍ' : 'live') : `${Math.round(progressPct)}%`}</small>
          </span>
        </div>

        <div className="desktop-island-focus-meta">
          <span className="desktop-island-focus-label">{modeLabel(mode, isAr)}</span>
          <div className="desktop-island-focus-task">
            {isBreak
              ? isAr ? 'خذ استراحة قصيرة' : 'Take a short break'
              : timer?.taskTitle || nextTaskTitle || (isAr ? 'جلسة تركيز' : 'Focus session')}
          </div>
          <div className="desktop-island-focus-progress-row">
            <div className="desktop-island-mini-bar">
              <span
                className={`desktop-island-mini-bar-fill ${isBreak ? 'is-gold' : ''}`}
                style={{ width: `${dailyPct}%` }}
              />
            </div>
            <span>
              {todayFocusMin}/{dailyFocusTarget}
              {isAr ? 'د' : 'm'}
            </span>
          </div>
          <div className="desktop-island-focus-actions">
            <button
              type="button"
              className="desktop-island-primary-button"
              onClick={timerActive ? onToggle : onStart}
            >
              {timer?.running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
              <span>
                {timer?.running
                  ? isAr ? 'إيقاف' : 'Pause'
                  : timerActive
                    ? isAr ? 'استئناف' : 'Resume'
                    : isAr ? 'ابدأ' : 'Start'}
              </span>
            </button>
            <button
              type="button"
              className="desktop-island-ghost-chip"
              onClick={onExtend}
              title={isAr ? 'إضافة 5 دقائق' : 'Add 5 minutes'}
            >
              +5{isAr ? 'د' : 'm'}
            </button>
            <button
              type="button"
              className="desktop-island-ghost-chip is-icon-only is-danger"
              onClick={onReset}
              title={isAr ? 'إعادة ضبط المؤقت' : 'Reset timer'}
              aria-label={isAr ? 'إعادة ضبط المؤقت' : 'Reset timer'}
            >
              <RotateCcw aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

function PrayerPanel({
  prayers,
  prayedToday,
  countdown,
  progressPct,
  isAr,
  onTogglePrayer,
}: {
  prayers: PrayerSchedule | null;
  prayedToday: PrayerKey[];
  countdown: string;
  progressPct: number;
  isAr: boolean;
  onTogglePrayer: (key: PrayerKey) => void;
}) {
  if (!prayers) {
    return <EmptyState message={isAr ? 'مواعيد الصلاة غير متاحة' : 'Prayer schedule is unavailable'} />;
  }

  return (
    <div className="desktop-island-prayer-panel">
      <div className="desktop-island-prayer-hero">
        <span className="desktop-island-prayer-hero-main">
          {prayerIcon(prayers.nextPrayer.key)}
          <span>
            {isAr ? prayers.nextPrayer.labelAr : prayers.nextPrayer.label} · {prayers.nextPrayer.time}
          </span>
        </span>
        <span className="desktop-island-prayer-hero-right">
          <span className="desktop-island-prayer-hero-countdown">
            {isAr ? `بعد ${countdown}` : `in ${countdown}`}
          </span>
          <span className="desktop-island-prayer-hero-count">{prayedToday.length}/5</span>
        </span>
        <span className="desktop-island-prayer-hero-bar" aria-hidden="true">
          <span style={{ width: `${progressPct}%` }} />
        </span>
      </div>

      <div className="desktop-island-prayer-list">
        {PRAYER_KEYS.map((key) => {
          const isNext = prayers.nextPrayer.key === key;
          const isPrayed = prayedToday.includes(key);
          return (
            <div
              className={`desktop-island-prayer-row ${isNext ? 'is-next' : ''} ${isPrayed ? 'is-prayed' : ''}`}
              key={key}
            >
              <span className="desktop-island-row-icon">{prayerIcon(key)}</span>
              <span className="desktop-island-row-label">
                {isAr ? PRAYER_LABELS[key].ar : PRAYER_LABELS[key].en}
              </span>
              <strong className="desktop-island-row-value">{prayers[key]}</strong>
              <button
                type="button"
                className={`desktop-island-prayer-check ${isPrayed ? 'is-done' : ''}`}
                onClick={() => onTogglePrayer(key)}
                aria-label={
                  isPrayed
                    ? isAr
                      ? `إلغاء تسجيل ${PRAYER_LABELS[key].ar}`
                      : `Unmark ${PRAYER_LABELS[key].en}`
                    : isAr
                      ? `تسجيل ${PRAYER_LABELS[key].ar}`
                      : `Mark ${PRAYER_LABELS[key].en} prayed`
                }
                aria-pressed={isPrayed}
                title={isAr ? (isPrayed ? 'تمت الصلاة' : 'تسجيل الصلاة') : isPrayed ? 'Prayed' : 'Mark prayed'}
              >
                <Check aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TaskPanel({
  tasks,
  isAr,
  onInputFocusChange,
  onAddTask,
  onComplete,
  onFocusTask,
}: {
  tasks: DesktopIslandSnapshot['tasks'];
  isAr: boolean;
  onInputFocusChange: (focused: boolean) => void;
  onAddTask: (title: string) => void;
  onComplete: (taskId: string) => void;
  onFocusTask: (taskId: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const inputRef = useRef<HTMLInputElement | null>(null);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onAddTask(clean);
    setDraft('');
    inputRef.current?.blur();
    onInputFocusChange(false);
  };

  return (
    <div className="desktop-island-task-panel">
      <form className="desktop-island-quick-add" onSubmit={handleSubmit}>
        <Plus aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => onInputFocusChange(true)}
          onBlur={() => onInputFocusChange(false)}
          placeholder={isAr ? 'أضف مهمة سريعة لليوم...' : 'Quick add a task for today...'}
          aria-label={isAr ? 'إضافة مهمة سريعة' : 'Quick add task'}
        />
        {draft.trim() && (
          <button type="submit" className="desktop-island-quick-add-btn">
            {isAr ? 'إضافة' : 'Add'}
          </button>
        )}
      </form>

      {tasks.length === 0 ? (
        <EmptyState message={isAr ? 'لا توجد مهام مفتوحة — أضف واحدة أعلاه' : 'All clear — add a task above'} />
      ) : (
        <div className="desktop-island-task-list">
          {tasks.slice(0, 5).map((task) => (
            <div className="desktop-island-task-row" key={task.id}>
              <span
                className={`desktop-island-priority-dot is-${task.priority ?? 'medium'}`}
                aria-hidden="true"
              />
              <span className="desktop-island-task-copy">
                <strong>{task.title}</strong>
                <span>{taskTimeLabel(task.dueDate, task.startTime, task.durationMin, isAr)}</span>
              </span>
              <div className="desktop-island-task-actions">
                <button
                  type="button"
                  className="desktop-island-task-focus-btn"
                  onClick={() => onFocusTask(task.id)}
                  title={isAr ? 'بدء التركيز على هذه المهمة' : 'Focus on this task'}
                  aria-label={isAr ? `التركيز على ${task.title}` : `Focus on ${task.title}`}
                >
                  <Play aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="desktop-island-complete"
                  onClick={() => onComplete(task.id)}
                  title={isAr ? 'إكمال المهمة' : 'Complete task'}
                  aria-label={isAr ? `إكمال ${task.title}` : `Complete ${task.title}`}
                >
                  <Check aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
          {tasks.length > 5 && (
            <span className="desktop-island-more">
              {isAr ? `و ${tasks.length - 5} مهام أخرى` : `And ${tasks.length - 5} more`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function NotesPanel({
  notes,
  isAr,
  onInputFocusChange,
  onAddNote,
  onTogglePin,
  onToTask,
  onDeleteNote,
}: {
  notes: QuickNoteItem[];
  isAr: boolean;
  onInputFocusChange: (focused: boolean) => void;
  onAddNote: (text: string) => void;
  onTogglePin: (id: string) => void;
  onToTask: (id: string) => void;
  onDeleteNote: (id: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const submitNote = () => {
    const clean = draft.trim();
    if (!clean) return;
    onAddNote(clean);
    setDraft('');
    textareaRef.current?.blur();
    onInputFocusChange(false);
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    submitNote();
  };

  const rows = computeTextareaRows(draft, 1, 3, 38);

  return (
    <div className="desktop-island-notes-panel">
      <form className="desktop-island-note-composer" onSubmit={handleSubmit}>
        <StickyNote aria-hidden="true" className="desktop-island-note-composer-icon" />
        <textarea
          ref={textareaRef}
          rows={rows}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onFocus={() => onInputFocusChange(true)}
          onBlur={() => onInputFocusChange(false)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submitNote();
            }
          }}
          placeholder={
            isAr
              ? 'اكتب ملاحظة سريعة... (Enter للحفظ)'
              : 'Write a quick note... (Enter to save)'
          }
          aria-label={isAr ? 'كتابة ملاحظة سريعة' : 'Write a quick note'}
        />
        {draft.trim() && (
          <button type="submit" className="desktop-island-quick-add-btn">
            {isAr ? 'حفظ' : 'Save'}
          </button>
        )}
      </form>

      {notes.length === 0 ? (
        <EmptyState
          message={
            isAr
              ? 'لا توجد ملاحظات بعد — اكتب واحدة أعلاه بدون فتح التطبيق'
              : 'No notes yet — write one above anytime'
          }
        />
      ) : (
        <div className="desktop-island-note-list">
          {notes.slice(0, 6).map((note) => {
            const timeInfo = formatNoteTimestamp(note.createdAt, isAr);
            return (
              <div
                key={note.id}
                className={`desktop-island-note-row ${note.pinned ? 'is-pinned' : ''}`}
              >
                <div className="desktop-island-note-copy">
                  <p title={note.text}>{note.text}</p>
                  <div className="desktop-island-note-meta">
                    {note.pinned && (
                      <span className="desktop-island-note-pin-badge">
                        <Star aria-hidden="true" />
                        {isAr ? 'مثبتة' : 'Pinned'}
                      </span>
                    )}
                    <span title={timeInfo.full}>{timeInfo.short}</span>
                  </div>
                </div>
                <div className="desktop-island-note-actions">
                  <button
                    type="button"
                    className={`desktop-island-note-btn is-gold ${note.pinned ? 'is-active' : ''}`}
                    onClick={() => onTogglePin(note.id)}
                    title={note.pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin note') : (isAr ? 'تثبيت' : 'Pin note')}
                    aria-label={note.pinned ? (isAr ? 'إلغاء التثبيت' : 'Unpin note') : (isAr ? 'تثبيت الملاحظة' : 'Pin note')}
                  >
                    <Star aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="desktop-island-note-btn is-primary"
                    onClick={() => onToTask(note.id)}
                    title={isAr ? 'تحويل إلى مهمة اليوم' : 'Move to today’s tasks'}
                    aria-label={isAr ? 'تحويل الملاحظة إلى مهمة اليوم' : 'Move note to today’s tasks'}
                  >
                    <ArrowUpRight aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="desktop-island-note-btn is-danger"
                    onClick={() => onDeleteNote(note.id)}
                    title={isAr ? 'حذف الملاحظة' : 'Delete note'}
                    aria-label={isAr ? 'حذف الملاحظة' : 'Delete note'}
                  >
                    <Trash2 aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
          {notes.length > 6 && (
            <span className="desktop-island-more">
              {isAr ? `و ${notes.length - 6} ملاحظات أخرى` : `And ${notes.length - 6} more`}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function AlertPanel({
  notification,
  waitingCount,
  openTasksCount,
  nextPrayer,
  prayerCountdown,
  prayedCount,
  todayFocusMin,
  isAr,
  onDismiss,
  onAction,
}: {
  notification: DesktopNotificationPayload | null;
  waitingCount: number;
  openTasksCount: number;
  nextPrayer?: PrayerSchedule['nextPrayer'];
  prayerCountdown: string;
  prayedCount: number;
  todayFocusMin: number;
  isAr: boolean;
  onDismiss: (id: string) => void;
  onAction: (id: string, actionId: string) => void;
}) {
  if (!notification) {
    return (
      <section className="desktop-island-quiet-summary">
        <div className="desktop-island-quiet-head">
          <Sparkles aria-hidden="true" />
          <span>{isAr ? 'لا توجد تنبيهات جديدة' : 'No new alerts'}</span>
        </div>
        <div className="desktop-island-snapshot-grid">
          <div className="desktop-island-snapshot-cell">
            <span>{isAr ? 'مهام مفتوحة' : 'Open tasks'}</span>
            <strong>{openTasksCount}</strong>
          </div>
          <div className="desktop-island-snapshot-cell">
            <span>{isAr ? 'وقت التركيز' : 'Focused today'}</span>
            <strong>
              {todayFocusMin}
              {isAr ? 'د' : 'm'}
            </strong>
          </div>
          <div className="desktop-island-snapshot-cell">
            <span>{nextPrayer ? (isAr ? nextPrayer.labelAr : nextPrayer.label) : isAr ? 'الصلاة' : 'Next prayer'}</span>
            <strong>{nextPrayer ? prayerCountdown : '—'}</strong>
          </div>
          <div className="desktop-island-snapshot-cell">
            <span>{isAr ? 'الصلوات المسجلة' : 'Prayers logged'}</span>
            <strong>{prayedCount}/5</strong>
          </div>
        </div>
      </section>
    );
  }

  const firstAction = notification.actions?.[0];
  const { icon, isGold } = alertKindIcon(notification.kind);
  return (
    <div className="desktop-island-alert-wrap">
      {waitingCount > 0 && <div className="desktop-island-alert-stack" aria-hidden="true" />}
      <section className={`desktop-island-alert ${waitingCount > 0 ? 'has-stack' : ''}`}>
        <div className="desktop-island-alert-heading">
          <span className={`desktop-island-alert-icon ${isGold ? 'is-gold' : ''}`}>{icon}</span>
          <div className="desktop-island-notification-copy">
            <strong>{notification.title}</strong>
            <span>{notification.body}</span>
          </div>
        </div>
        <div className="desktop-island-alert-footer">
          {waitingCount > 0 ? (
            <span className="desktop-island-queue-badge">
              {isAr ? `+${waitingCount} بالانتظار` : `+${waitingCount} waiting`}
            </span>
          ) : (
            <span />
          )}
          <div className="desktop-island-alert-actions">
            {firstAction && (
              <button
                type="button"
                className="desktop-island-primary-button"
                onClick={() => onAction(notification.id, firstAction.id)}
              >
                {actionLabel(notification, isAr)}
              </button>
            )}
            <button
              type="button"
              className="desktop-island-secondary-button"
              onClick={() => onDismiss(notification.id)}
            >
              {isAr ? 'إغلاق' : 'Dismiss'}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <div className="desktop-island-empty-state">
      <Sparkles aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

/**
 * Live floating island overlay used automatically in the web preview whenever
 * Desktop Island is enabled outside the native Wails Windows host.
 */
export function InAppIslandOverlay() {
  const {
    data,
    prayers,
    todayISO,
    timerMode,
    timerDurationMin,
    timerSecondsLeft,
    timerRunning,
    timerTaskId,
    setTimerTaskId,
    startFocusSession,
    pauseFocusSession,
    toggleTimerRunning,
    resetTimer,
    extendTimerMinutes,
    switchTimerMode,
    addTask,
    toggleTask,
    toggleHabitDate,
    togglePrayerLogged,
    tapTasbih,
    updatePreferences,
    activeNotification,
    queuedNotificationCount,
    dismissActiveNotification,
    triggerPopupAction,
  } = useNazmli();

  const [nowMs, setNowMs] = useState(Date.now());
  const [quickNotes, setQuickNotes] = useState<QuickNoteItem[]>(() => loadQuickNotesStore().items);
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  useEffect(() => {
    return subscribeQuickNotes(() => setQuickNotes(loadQuickNotesStore().items));
  }, []);

  const linkedTask = data.tasks.find((t) => t.id === timerTaskId);
  const todayFocusMin = useMemo(
    () =>
      data.sessions
        .filter((s) => s.date === todayISO && s.mode === 'focus')
        .reduce((acc, s) => acc + s.durationMin, 0),
    [data.sessions, todayISO]
  );

  const dueHabitsToday = useMemo(
    () =>
      data.habits.filter(
        (h) => (data.preferences.islamicMode || !h.spiritual) && isHabitScheduledOnDate(h, todayISO)
      ),
    [data.habits, data.preferences.islamicMode, todayISO]
  );
  const nextDueHabit = useMemo(
    () => dueHabitsToday.find((h) => !h.completedDates.includes(todayISO)) ?? null,
    [dueHabitsToday, todayISO]
  );
  const activeTasbih = useMemo(() => {
    const phrases = [...TASBIH_PHRASES, ...(data.customDhikrPhrases ?? [])];
    const current = phrases[data.tasbih.phraseIndex % phrases.length] ?? TASBIH_PHRASES[0];
    return {
      count: data.tasbih.count,
      target: data.tasbih.target,
      phrase: current.en,
      phraseAr: current.ar,
    };
  }, [data.customDhikrPhrases, data.tasbih.count, data.tasbih.phraseIndex, data.tasbih.target]);

  const snapshot = useMemo<DesktopIslandSnapshot>(
    () => ({
      language: data.preferences.language,
      theme: data.preferences.theme,
      islamicMode: data.preferences.islamicMode,
      showTasbih: data.preferences.showTasbih,
      dockTop: data.preferences.desktopIslandDockTop,
      collapsedContent: data.preferences.desktopIslandCollapsedContent,
      accentColor: data.preferences.accentColor,
      bgColor: data.preferences.bgColor,
      secondaryColorMode: data.preferences.secondaryColorMode,
      secondaryColor: data.preferences.secondaryColor,
      updatedAt: new Date(nowMs).toISOString(),
      timer: {
        running: timerRunning,
        active: timerRunning || timerSecondsLeft < (timerMode === 'focus' ? timerDurationMin : timerMode === 'short-break' ? data.pomodoroShortMin ?? 5 : data.pomodoroLongMin ?? 15) * 60,
        mode: timerMode,
        endTimeMs: timerRunning ? nowMs + timerSecondsLeft * 1000 : null,
        remainingSeconds: timerSecondsLeft,
        durationMin: timerDurationMin,
        taskTitle: linkedTask?.title ?? '',
        autoStartBreaks: data.preferences.autoStartBreaks,
        shortBreakMin: data.pomodoroShortMin ?? 5,
        language: data.preferences.language,
      },
      prayers,
      prayedToday: data.prayedByDate[todayISO] ?? [],
      todayFocusMin,
      dailyFocusTarget: data.preferences.dailyFocusTarget,
      habitsDone: dueHabitsToday.filter((h) => h.completedDates.includes(todayISO)).length,
      habitsTotal: dueHabitsToday.length,
      nextHabit: nextDueHabit
        ? { id: nextDueHabit.id, name: nextDueHabit.name, nameAr: nextDueHabit.nameAr }
        : null,
      tasbih: activeTasbih,
      shortBreakMin: data.pomodoroShortMin ?? 5,
      longBreakMin: data.pomodoroLongMin ?? 15,
      tasks: data.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        dueDate: t.dueDate,
        startTime: t.startTime,
        durationMin: t.durationMin,
        priority: t.priority,
        completed: t.completed,
        failed: t.failed,
      })),
      notes: quickNotes,
      notification: activeNotification
        ? {
            id: activeNotification.id,
            eventId: activeNotification.eventId,
            title: activeNotification.title,
            body: activeNotification.body ?? '',
            subtitle: activeNotification.subtitle,
            kind: activeNotification.kind,
            timestamp: activeNotification.timestamp,
            durationMs: activeNotification.durationMs,
            priority: activeNotification.priority,
            actions: activeNotification.actions,
          }
        : null,
      waitingCount: queuedNotificationCount,
    }),
    [
      activeNotification,
      activeTasbih,
      data.pomodoroLongMin,
      data.pomodoroShortMin,
      data.prayedByDate,
      data.preferences,
      data.tasks,
      dueHabitsToday,
      linkedTask?.title,
      nextDueHabit,
      nowMs,
      prayers,
      queuedNotificationCount,
      quickNotes,
      timerDurationMin,
      timerMode,
      timerRunning,
      timerSecondsLeft,
      todayFocusMin,
      todayISO,
    ]
  );

  const handleAction = useCallback(
    (action: DesktopIslandAction) => {
      if (action.type === 'timer-start') {
        if (action.taskId) {
          setTimerTaskId(action.taskId);
          startFocusSession();
        } else if (!timerRunning) {
          toggleTimerRunning();
        }
      } else if (action.type === 'timer-toggle') {
        if (timerRunning) pauseFocusSession();
        else toggleTimerRunning();
      } else if (action.type === 'timer-reset') {
        resetTimer();
      } else if (action.type === 'timer-extend') {
        extendTimerMinutes(action.minutes ?? 5);
      } else if (action.type === 'timer-mode') {
        switchTimerMode(action.mode);
      } else if (action.type === 'task-complete') {
        const task = data.tasks.find((t) => t.id === action.taskId);
        if (task && !task.completed && !task.failed) toggleTask(task.id);
      } else if (action.type === 'task-add') {
        const clean = action.title.trim();
        if (clean) {
          addTask({
            title: clean,
            dueDate: todayISO,
            durationMin: 30,
            priority: 'medium',
            category: 'personal',
          });
        }
      } else if (action.type === 'note-add') {
        addQuickNoteItem(action.text);
      } else if (action.type === 'note-toggle-pin') {
        toggleQuickNotePinItem(action.id);
      } else if (action.type === 'note-delete') {
        deleteQuickNoteItem(action.id);
      } else if (action.type === 'note-to-task') {
        const removed = deleteQuickNoteItem(action.id);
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
      } else if (action.type === 'prayer-toggle') {
        togglePrayerLogged(action.prayer);
      } else if (action.type === 'habit-toggle') {
        toggleHabitDate(action.habitId, todayISO);
      } else if (action.type === 'tasbih-tap') {
        tapTasbih();
      } else if (action.type === 'notification-dismiss') {
        dismissActiveNotification();
      } else if (action.type === 'notification-action') {
        triggerPopupAction(action.actionId);
      } else if (action.type === 'island-hide') {
        updatePreferences({ desktopIslandEnabled: false });
      }
    },
    [
      addTask,
      data.tasks,
      dismissActiveNotification,
      extendTimerMinutes,
      pauseFocusSession,
      resetTimer,
      setTimerTaskId,
      startFocusSession,
      switchTimerMode,
      tapTasbih,
      timerRunning,
      todayISO,
      toggleHabitDate,
      togglePrayerLogged,
      toggleTask,
      toggleTimerRunning,
      triggerPopupAction,
      updatePreferences,
    ]
  );

  return (
    <DesktopIslandCore
      snapshot={snapshot}
      nowMs={nowMs}
      error={null}
      mode="overlay"
      onAction={handleAction}
      onCloseOverlay={() => updatePreferences({ desktopIslandEnabled: false })}
      onSetCollapsedContent={(content) => updatePreferences({ desktopIslandCollapsedContent: content })}
    />
  );
}

/**
 * Standalone route/window entry point used by both the native Windows Wails
 * `--island` helper process and direct browser preview (`/?island=1`).
 */
export function DesktopIslandWindow() {
  const isNative = Boolean(window.go?.main?.DesktopIslandBridge?.GetState);
  const [snapshot, setSnapshot] = useState<DesktopIslandSnapshot | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef('');
  const refreshTimeoutRef = useRef<number | null>(null);

  // Local interactive fallback state when previewed directly at /?island=1 without Wails
  const [localTimer, setLocalTimer] = useState<DesktopFocusTimerPayload>({
    running: false,
    active: false,
    mode: 'focus',
    endTimeMs: null,
    remainingSeconds: 25 * 60,
    durationMin: 25,
    taskTitle: '',
    autoStartBreaks: false,
    shortBreakMin: 5,
    language: 'en',
  });
  const [localPrayed, setLocalPrayed] = useState<PrayerKey[]>([]);
  const [localTasks, setLocalTasks] = useState<DesktopIslandSnapshot['tasks']>([]);
  const [localNotes, setLocalNotes] = useState<QuickNoteItem[]>(() => loadQuickNotesStore().items);
  const [localHabits, setLocalHabits] = useState<Array<{ id: string; name: string; nameAr?: string; done: boolean }>>([]);
  const [localTasbih, setLocalTasbih] = useState<{ count: number; target: number; phrase: string; phraseAr: string }>({
    count: 0,
    target: 33,
    phrase: TASBIH_PHRASES[0].en,
    phraseAr: TASBIH_PHRASES[0].ar,
  });
  const hasLoadedStorageRef = useRef(false);

  const reportError = useCallback((nextError: string | null) => {
    setError(nextError);
    if (nextError && errorRef.current !== nextError) console.error(nextError);
    errorRef.current = nextError ?? '';
  }, []);

  // Load real Nazmli state from localStorage in standalone browser mode and live-sync on storage updates
  useEffect(() => {
    if (isNative) return;
    const today = getTodayISO();
    const loadFromStorage = () => {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as Partial<AppDataState>) : null;
        const prefs = { ...DEFAULT_PREFERENCES, ...(parsed?.preferences ?? {}) };
        const prayers = calculatePrayerTimes({
          city: prefs.city,
          customLat: prefs.customLat,
          customLng: prefs.customLng,
          customTimezone: prefs.customTimezone,
          method: prefs.calculationMethod,
          asrMethod: prefs.asrMethod,
        });
        const tasks = Array.isArray(parsed?.tasks) ? parsed.tasks : [];
        const prayed = parsed?.prayedByDate?.[today] ?? [];
        const mappedTasks = tasks.map((t) => ({
          id: t.id,
          title: t.title,
          dueDate: t.dueDate,
          startTime: t.startTime,
          durationMin: t.durationMin,
          priority: t.priority,
          completed: t.completed,
          failed: t.failed,
        }));
        const loadedNotes = loadQuickNotesStore().items;
        const dueHabits = Array.isArray(parsed?.habits)
          ? parsed.habits
              .filter((h) => (prefs.islamicMode || !h.spiritual) && isHabitScheduledOnDate(h, today))
              .map((h) => ({
                id: h.id,
                name: h.name,
                nameAr: h.nameAr,
                done: h.completedDates.includes(today),
              }))
          : [];
        const phrases = [...TASBIH_PHRASES, ...(parsed?.customDhikrPhrases ?? [])];
        const tIdx = parsed?.tasbih?.phraseIndex ?? 0;
        const activePhrase = phrases[tIdx % phrases.length] ?? TASBIH_PHRASES[0];
        const tasbihSnapshot = {
          count: parsed?.tasbih?.count ?? 0,
          target: parsed?.tasbih?.target ?? 33,
          phrase: activePhrase.en,
          phraseAr: activePhrase.ar,
        };
        hasLoadedStorageRef.current = true;
        setLocalTasks(mappedTasks);
        setLocalPrayed(prayed);
        setLocalNotes(loadedNotes);
        setLocalHabits(dueHabits);
        setLocalTasbih(tasbihSnapshot);
        const todayFocusMin = Array.isArray(parsed?.sessions)
          ? parsed.sessions.filter((s) => s.date === today && s.mode === 'focus').reduce((acc, s) => acc + s.durationMin, 0)
          : 0;
        const nextDueHabit = dueHabits.find((h) => !h.done) ?? null;
        setSnapshot((prev) => ({
          language: prefs.language,
          theme: prefs.theme,
          islamicMode: prefs.islamicMode,
          showTasbih: prefs.showTasbih,
          dockTop: prefs.desktopIslandDockTop,
          collapsedContent: prefs.desktopIslandCollapsedContent,
          accentColor: prefs.accentColor,
          bgColor: prefs.bgColor,
          secondaryColorMode: prefs.secondaryColorMode,
          secondaryColor: prefs.secondaryColor,
          updatedAt: new Date().toISOString(),
          timer: prev?.timer ?? {
            running: false,
            active: false,
            mode: 'focus',
            endTimeMs: null,
            remainingSeconds: 25 * 60,
            durationMin: 25,
            taskTitle: '',
            autoStartBreaks: false,
            shortBreakMin: 5,
            language: prefs.language,
          },
          prayers,
          prayedToday: prayed,
          todayFocusMin,
          dailyFocusTarget: prefs.dailyFocusTarget,
          habitsDone: dueHabits.filter((h) => h.done).length,
          habitsTotal: dueHabits.length,
          nextHabit: nextDueHabit
            ? { id: nextDueHabit.id, name: nextDueHabit.name, nameAr: nextDueHabit.nameAr }
            : null,
          tasbih: tasbihSnapshot,
          shortBreakMin: parsed?.pomodoroShortMin ?? 5,
          longBreakMin: parsed?.pomodoroLongMin ?? 15,
          tasks: mappedTasks,
          notes: loadedNotes,
          notification: null,
          waitingCount: 0,
        }));
        reportError(null);
      } catch {
        reportError('Unable to load preview state.');
      }
    };
    loadFromStorage();
    const unsubNotes = subscribeQuickNotes(() => {
      setLocalNotes(loadQuickNotesStore().items);
    });
    const handleStorage = (event: StorageEvent) => {
      if (!event.key || event.key === STORAGE_KEY) {
        loadFromStorage();
      }
    };
    window.addEventListener('storage', handleStorage);
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      unsubNotes();
      window.removeEventListener('storage', handleStorage);
      window.clearInterval(tick);
    };
  }, [isNative, reportError]);

  // Keep standalone browser snapshot synced with interactive local edits
  useEffect(() => {
    if (isNative || !hasLoadedStorageRef.current) return;
    const nextHabit = localHabits.find((h) => !h.done) ?? null;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            timer: localTimer,
            tasks: localTasks,
            notes: localNotes,
            prayedToday: localPrayed,
            habitsDone: localHabits.filter((h) => h.done).length,
            habitsTotal: localHabits.length,
            nextHabit: nextHabit ? { id: nextHabit.id, name: nextHabit.name, nameAr: nextHabit.nameAr } : null,
            tasbih: localTasbih,
          }
        : prev
    );
  }, [isNative, localHabits, localNotes, localPrayed, localTasbih, localTasks, localTimer]);

  const nativeRefreshFnRef = useRef<(() => Promise<void>) | null>(null);

  // Native Wails polling loop
  useEffect(() => {
    if (!isNative) return;
    const bridge = window.go?.main?.DesktopIslandBridge;
    if (!bridge?.GetState) return;
    let cancelled = false;
    let inFlight = false;
    const refresh = async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const raw = await bridge.GetState?.();
        if (typeof raw !== 'string') throw new Error('Desktop Island state is unavailable.');
        setSnapshot(readSnapshot(raw));
        setNowMs(Date.now());
        reportError(null);
      } catch (cause) {
        reportError(cause instanceof Error ? cause.message : 'Failed to read Desktop Island state.');
      } finally {
        inFlight = false;
        if (refreshTimeoutRef.current !== null) window.clearTimeout(refreshTimeoutRef.current);
        if (!cancelled) refreshTimeoutRef.current = window.setTimeout(refresh, 750);
      }
    };
    nativeRefreshFnRef.current = refresh;
    void refresh();
    return () => {
      cancelled = true;
      nativeRefreshFnRef.current = null;
      if (refreshTimeoutRef.current !== null) window.clearTimeout(refreshTimeoutRef.current);
    };
  }, [isNative, reportError]);

  // Apply transparent window background only when inside native host
  useEffect(() => {
    if (!isNative) return;
    const root = document.documentElement;
    const body = document.body;
    const previousRootBackground = root.style.background;
    const previousBodyBackground = body.style.background;
    root.style.background = 'transparent';
    body.style.background = 'transparent';
    return () => {
      root.style.background = previousRootBackground;
      body.style.background = previousBodyBackground;
    };
  }, [isNative]);

  // Always apply the full resolved theme palette to the island root document
  useEffect(() => {
    const root = document.documentElement;
    let isAr = false;
    let theme: 'dark' | 'light' = 'dark';
    let bgColor = '';
    let accentColor = '';
    let secondaryColorMode: 'auto' | 'custom' = 'auto';
    let secondaryColor: string | undefined;

    if (snapshot && (snapshot.theme || snapshot.bgColor || snapshot.accentColor)) {
      isAr = snapshot.language === 'ar';
      theme = snapshot.theme === 'light' ? 'light' : 'dark';
      bgColor = snapshot.bgColor ?? '';
      accentColor = snapshot.accentColor ?? '';
      secondaryColorMode = snapshot.secondaryColorMode === 'custom' ? 'custom' : 'auto';
      secondaryColor = snapshot.secondaryColor;
    } else {
      try {
        const raw = localStorage.getItem(STORAGE_KEY);
        const parsed = raw ? (JSON.parse(raw) as Partial<AppDataState>) : null;
        if (parsed?.preferences) {
          isAr = parsed.preferences.language === 'ar';
          theme = parsed.preferences.theme === 'light' ? 'light' : 'dark';
          bgColor = parsed.preferences.bgColor ?? '';
          accentColor = parsed.preferences.accentColor ?? '';
          secondaryColorMode =
            parsed.preferences.secondaryColorMode === 'custom' ? 'custom' : 'auto';
          secondaryColor = parsed.preferences.secondaryColor;
        }
      } catch {
        // use dark fallback before first IPC snapshot arrives
      }
      if (snapshot?.language) {
        isAr = snapshot.language === 'ar';
      }
    }

    const isLight = theme === 'light';
    root.dir = isAr ? 'rtl' : 'ltr';
    root.lang = isAr ? 'ar' : 'en';

    const tokens = resolveThemeTokens({
      theme,
      bgColor: bgColor || (isLight ? '#F2F9F6' : '#071310'),
      accentColor: accentColor || (isLight ? '#0B724E' : '#36CE8F'),
      secondaryColorMode,
      secondaryColor,
    });
    applyThemeTokensToRoot(root, tokens);
  }, [snapshot]);

  const setNativeExpanded = useCallback(
    async (isExpanded: boolean) => {
      const setExpanded = window.go?.main?.DesktopIslandBridge?.SetIslandExpanded;
      if (!setExpanded) return false;
      try {
        await setExpanded(isExpanded);
        reportError(null);
        return true;
      } catch (cause) {
        reportError(cause instanceof Error ? cause.message : 'Failed to update the Desktop Island window.');
        return false;
      }
    },
    [reportError]
  );

  const sendAction = useCallback(
    (action: DesktopIslandAction) => {
      if (isNative) {
        const send = window.go?.main?.DesktopIslandBridge?.IslandAction;
        if (!send) {
          reportError('Desktop Island actions are unavailable.');
          return;
        }
        void send(JSON.stringify(action))
          .then(() => {
            window.setTimeout(() => {
              void nativeRefreshFnRef.current?.();
            }, 90);
          })
          .catch((cause) => {
            reportError(cause instanceof Error ? cause.message : 'Desktop Island action failed.');
          });
        return;
      }

      // Interactive standalone browser preview fallback
      const now = Date.now();
      if (action.type === 'timer-start') {
        const linked = action.taskId ? localTasks.find((t) => t.id === action.taskId) : undefined;
        setLocalTimer((prev) => {
          const nextMode = action.taskId ? 'focus' : prev.mode;
          const fallbackMins =
            nextMode === 'focus'
              ? prev.durationMin
              : nextMode === 'short-break'
                ? snapshot?.shortBreakMin ?? 5
                : snapshot?.longBreakMin ?? 15;
          const secs =
            prev.remainingSeconds > 0 && prev.mode === nextMode
              ? prev.remainingSeconds
              : fallbackMins * 60;
          return {
            ...prev,
            active: true,
            running: true,
            mode: nextMode,
            taskTitle: linked?.title ?? prev.taskTitle,
            remainingSeconds: secs,
            endTimeMs: now + secs * 1000,
          };
        });
      } else if (action.type === 'timer-toggle') {
        setLocalTimer((prev) => {
          if (prev.running) {
            const left = prev.endTimeMs ? Math.max(0, Math.ceil((prev.endTimeMs - now) / 1000)) : prev.remainingSeconds;
            return { ...prev, running: false, remainingSeconds: left, endTimeMs: null };
          }
          const left = Math.max(1, prev.remainingSeconds);
          return { ...prev, active: true, running: true, remainingSeconds: left, endTimeMs: now + left * 1000 };
        });
      } else if (action.type === 'timer-reset') {
        setLocalTimer((prev) => {
          const mins = prev.mode === 'focus' ? prev.durationMin : prev.mode === 'short-break' ? snapshot?.shortBreakMin ?? 5 : snapshot?.longBreakMin ?? 15;
          return { ...prev, running: false, active: false, remainingSeconds: mins * 60, endTimeMs: null };
        });
      } else if (action.type === 'timer-extend') {
        const addSec = (action.minutes ?? 5) * 60;
        setLocalTimer((prev) => {
          const cur = prev.running && prev.endTimeMs ? Math.max(0, Math.ceil((prev.endTimeMs - now) / 1000)) : prev.remainingSeconds;
          const next = cur + addSec;
          return { ...prev, active: true, remainingSeconds: next, endTimeMs: prev.running ? now + next * 1000 : null };
        });
      } else if (action.type === 'timer-mode') {
        const mins =
          action.mode === 'focus'
            ? localTimer.durationMin
            : action.mode === 'short-break'
              ? snapshot?.shortBreakMin ?? 5
              : snapshot?.longBreakMin ?? 15;
        setLocalTimer((prev) => ({
          ...prev,
          mode: action.mode,
          running: false,
          active: false,
          remainingSeconds: mins * 60,
          endTimeMs: null,
        }));
      } else if (action.type === 'task-complete') {
        setLocalTasks((prev) => prev.map((t) => (t.id === action.taskId ? { ...t, completed: true } : t)));
      } else if (action.type === 'task-add') {
        const clean = action.title.trim();
        if (clean) {
          setLocalTasks((prev) => [
            {
              id: `preview-${Date.now()}`,
              title: clean,
              dueDate: getTodayISO(),
              durationMin: 30,
              priority: 'medium',
              completed: false,
            },
            ...prev,
          ]);
        }
      } else if (action.type === 'note-add') {
        addQuickNoteItem(action.text);
      } else if (action.type === 'note-toggle-pin') {
        toggleQuickNotePinItem(action.id);
      } else if (action.type === 'note-delete') {
        deleteQuickNoteItem(action.id);
      } else if (action.type === 'note-to-task') {
        const removed = deleteQuickNoteItem(action.id);
        if (removed) {
          const taskFields = buildTaskFromNoteText(removed.text);
          setLocalTasks((prev) => [
            {
              id: `preview-${Date.now()}`,
              title: taskFields.title,
              dueDate: getTodayISO(),
              durationMin: 30,
              priority: 'medium',
              completed: false,
            },
            ...prev,
          ]);
        }
      } else if (action.type === 'prayer-toggle') {
        setLocalPrayed((prev) =>
          prev.includes(action.prayer) ? prev.filter((k) => k !== action.prayer) : [...prev, action.prayer]
        );
      } else if (action.type === 'habit-toggle') {
        setLocalHabits((prev) =>
          prev.map((h) => (h.id === action.habitId ? { ...h, done: !h.done } : h))
        );
      } else if (action.type === 'tasbih-tap') {
        setLocalTasbih((prev) => ({
          ...prev,
          count: prev.count >= prev.target ? 1 : prev.count + 1,
        }));
      }
    },
    [isNative, localTasks, localTimer.durationMin, reportError, snapshot?.longBreakMin, snapshot?.shortBreakMin]
  );

  return (
    <DesktopIslandCore
      snapshot={snapshot}
      nowMs={nowMs}
      error={error}
      mode={isNative ? 'native' : 'standalone-browser'}
      onAction={sendAction}
      onNativeExpandedChange={isNative ? setNativeExpanded : undefined}
      onSetCollapsedContent={(content) => {
        if (isNative) {
          sendAction({ type: 'island-mode', content });
        } else {
          setSnapshot((prev) => (prev ? { ...prev, collapsedContent: content } : prev));
        }
      }}
    />
  );
}
