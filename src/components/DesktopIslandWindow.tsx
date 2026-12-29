import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import {
  Bell,
  Check,
  ChevronUp,
  Clock3,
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
  Sun,
  SunMedium,
  Sunset,
  X,
} from 'lucide-react';
import './DesktopIslandWindow.css';
import { RosetteWatermark } from './RosetteWatermark';
import { useNazmli } from '../context/NazmliContext';
import { DEFAULT_PREFERENCES } from '../data/defaults';
import { calculatePrayerTimes } from '../utils/prayerTimes';
import { resolveThemeTokens } from '../utils/theme';
import type {
  DesktopFocusTimerPayload,
  DesktopIslandAction,
  DesktopIslandSnapshot,
  DesktopNotificationPayload,
} from '../utils/desktopBridge';
import type { AppDataState, DesktopIslandCollapsedContent, PrayerKey, PrayerSchedule } from '../types/nazmli';

const ANIMATION_MS = 380;
const HOVER_EXIT_DELAY_MS = 300;
const COLLAPSE_REOPEN_COOLDOWN_MS = 550;
const STORAGE_KEY = 'nazmli_desktop_state_v2';

type IslandTab = 'focus' | 'prayers' | 'tasks' | 'alerts';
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
      const aTime = Date.parse(`${a.dueDate}T${a.startTime || '23:59'}:00`);
      const bTime = Date.parse(`${b.dueDate}T${b.startTime || '23:59'}:00`);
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
      icon: <Clock3 aria-hidden="true" />,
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
  if (mode === 'task') return 'tasks';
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
      snapshot?.collapsedContent ?? (snapshot?.islamicMode !== false ? 'next-prayer' : 'focus'),
      snapshot?.islamicMode !== false
    )
  );
  const [tabDirection, setTabDirection] = useState<'none' | 'forward' | 'backward'>('none');
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const pointerInsideRef = useRef(false);
  const pointerScreenPositionRef = useRef<{ x: number; y: number } | null>(null);
  const expandedRef = useRef(false);
  const pinnedRef = useRef(false);
  const inputFocusedRef = useRef(false);
  const surfaceRef = useRef<HTMLElement | null>(null);
  const islandDragRef = useRef<IslandDragState | null>(null);
  const dragFrameRef = useRef<number | null>(null);
  const pendingDragPosRef = useRef<{ x: number; y: number } | null>(null);
  const collapseCooldownUntilRef = useRef<number>(0);
  const regionTimeoutRef = useRef<number | null>(null);
  const hoverCloseTimeoutRef = useRef<number | null>(null);
  const openFrameRef = useRef<number | null>(null);
  const openingRef = useRef(false);
  const openAbortRef = useRef(false);

  useEffect(() => {
    pinnedRef.current = pinned;
  }, [pinned]);

  useEffect(() => {
    inputFocusedRef.current = inputFocused;
  }, [inputFocused]);

  const isAr = snapshot?.language === 'ar';
  const islamicMode = snapshot?.islamicMode !== false;

  const tabs = useMemo<Array<{ id: IslandTab; label: string; icon: ReactNode }>>(() => {
    const items: Array<{ id: IslandTab; label: string; icon: ReactNode }> = [
      { id: 'focus', label: isAr ? 'التركيز' : 'Focus', icon: <Clock3 aria-hidden="true" /> },
    ];
    if (islamicMode) {
      items.push({ id: 'prayers', label: isAr ? 'الصلوات' : 'Prayers', icon: <MoonStar aria-hidden="true" /> });
    }
    items.push(
      { id: 'tasks', label: isAr ? 'المهام' : 'Tasks', icon: <ListChecks aria-hidden="true" /> },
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

  const rawCollapsedChoice: DesktopIslandCollapsedContent =
    pillModeOverride ?? snapshot?.collapsedContent ?? (islamicMode ? 'next-prayer' : 'focus');
  const effectiveCollapsedChoice: DesktopIslandCollapsedContent =
    rawCollapsedChoice === 'next-prayer' && !islamicMode ? 'focus' : rawCollapsedChoice;

  const lastSyncedModeRef = useRef<DesktopIslandCollapsedContent>(effectiveCollapsedChoice);
  useEffect(() => {
    if (lastSyncedModeRef.current !== effectiveCollapsedChoice) {
      lastSyncedModeRef.current = effectiveCollapsedChoice;
      setActiveTab(defaultTabForMode(effectiveCollapsedChoice, islamicMode));
    }
  }, [effectiveCollapsedChoice, islamicMode]);

  const selectTabWithDirection = useCallback(
    (nextTab: IslandTab) => {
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
    Array<{ id: DesktopIslandCollapsedContent; label: string; icon: ReactNode }>
  >(() => {
    const items: Array<{ id: DesktopIslandCollapsedContent; label: string; icon: ReactNode }> = [];
    if (islamicMode) {
      items.push({
        id: 'next-prayer',
        label: isAr ? 'الصلاة' : 'Prayer',
        icon: <MoonStar aria-hidden="true" />,
      });
    }
    items.push(
      { id: 'clock', label: isAr ? 'الساعة' : 'Clock', icon: <Clock3 aria-hidden="true" /> },
      { id: 'focus', label: isAr ? 'التركيز' : 'Focus', icon: <Sparkles aria-hidden="true" /> },
      { id: 'task', label: isAr ? 'المهمة' : 'Task', icon: <ListChecks aria-hidden="true" /> }
    );
    return items;
  }, [isAr, islamicMode]);

  const revealExpanded = useCallback(() => {
    if (openFrameRef.current !== null) {
      window.cancelAnimationFrame(openFrameRef.current);
      openFrameRef.current = null;
    }
    expandedRef.current = true;
    setTabDirection('none');
    setShowExpandedContent(true);
    openFrameRef.current = window.requestAnimationFrame(() => {
      openFrameRef.current = window.requestAnimationFrame(() => {
        openFrameRef.current = null;
        if (!expandedRef.current) return;
        setExpanded(true);
      });
    });
  }, []);

  const openIsland = useCallback(() => {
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
        if (!updated || openAbortRef.current || Date.now() < collapseCooldownUntilRef.current) {
          if (updated && openAbortRef.current) {
            void onNativeExpandedChange(false);
          }
          return;
        }
        revealExpanded();
      });
      return;
    }
    revealExpanded();
  }, [mode, onNativeExpandedChange, revealExpanded]);

  const collapseIsland = useCallback(
    (force = false) => {
      if (!force && (pinnedRef.current || inputFocusedRef.current)) return;
      openAbortRef.current = true;
      if (openFrameRef.current !== null) {
        window.cancelAnimationFrame(openFrameRef.current);
        openFrameRef.current = null;
      }
      if (force) {
        collapseCooldownUntilRef.current = Date.now() + COLLAPSE_REOPEN_COOLDOWN_MS;
        setPinned(false);
      }
      expandedRef.current = false;
      setExpanded(false);
      if (regionTimeoutRef.current !== null) window.clearTimeout(regionTimeoutRef.current);
      regionTimeoutRef.current = window.setTimeout(() => {
        setShowExpandedContent(false);
        if (mode === 'native' && onNativeExpandedChange) {
          void onNativeExpandedChange(false);
        }
        regionTimeoutRef.current = null;
      }, ANIMATION_MS + 40);
    },
    [mode, onNativeExpandedChange]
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

  useEffect(
    () => () => {
      if (regionTimeoutRef.current !== null) window.clearTimeout(regionTimeoutRef.current);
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
    async (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0 || !event.isPrimary) return;
      if (event.target instanceof Element && event.target.closest('button, input')) return;

      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);

      const drag: IslandDragState = {
        pointerId: event.pointerId,
        startScreenX: event.screenX,
        startScreenY: event.screenY,
        startWindowX: null,
        startWindowY: null,
        startOffsetX: offset.x,
        startOffsetY: offset.y,
        moved: false,
      };
      islandDragRef.current = drag;
      setIsDragging(true);

      if (mode === 'native') {
        const markMoved = window.go?.main?.DesktopIslandBridge?.MarkIslandMoved;
        const getPosition = window.runtime?.WindowGetPosition;
        if (!markMoved || !getPosition || !window.runtime?.WindowSetPosition) {
          islandDragRef.current = null;
          setIsDragging(false);
          return;
        }
        try {
          const [, position] = await Promise.all([markMoved(), getPosition()]);
          if (islandDragRef.current === drag) {
            drag.startWindowX = position.x;
            drag.startWindowY = position.y;
          }
        } catch {
          islandDragRef.current = null;
          setIsDragging(false);
        }
      }
    },
    [mode, offset.x, offset.y]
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
        const setPosition = window.runtime?.WindowSetPosition;
        if (drag.startWindowX === null || drag.startWindowY === null || !setPosition) return;
        pendingDragPosRef.current = {
          x: Math.round(drag.startWindowX + dx),
          y: Math.round(drag.startWindowY + dy),
        };
        if (dragFrameRef.current === null) {
          dragFrameRef.current = window.requestAnimationFrame(() => {
            dragFrameRef.current = null;
            const pos = pendingDragPosRef.current;
            pendingDragPosRef.current = null;
            if (pos) window.runtime?.WindowSetPosition?.(pos.x, pos.y);
          });
        }
      } else {
        const maxX = Math.max(0, (window.innerWidth - 404) / 2);
        const maxY = Math.max(0, window.innerHeight - 332);
        setOffset({
          x: Math.max(-maxX, Math.min(maxX, drag.startOffsetX + dx)),
          y: Math.max(0, Math.min(maxY, drag.startOffsetY + dy)),
        });
      }
    },
    [mode]
  );

  const stopIslandDrag = useCallback(
    (event: ReactPointerEvent<HTMLElement>, allowClickToggle = false) => {
      const drag = islandDragRef.current;
      if (drag?.pointerId !== event.pointerId) return;
      islandDragRef.current = null;
      if (dragFrameRef.current !== null) {
        window.cancelAnimationFrame(dragFrameRef.current);
        dragFrameRef.current = null;
      }
      const pos = pendingDragPosRef.current;
      pendingDragPosRef.current = null;
      if (pos && mode === 'native') {
        window.runtime?.WindowSetPosition?.(pos.x, pos.y);
      }
      setIsDragging(false);
      if (allowClickToggle && !drag.moved) {
        setPinned(true);
        openIsland();
      }
    },
    [mode, openIsland]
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
  const isPillGold =
    (effectivePillMode === 'next-prayer' && islamicMode && !timer?.running) ||
    (effectivePillMode === 'focus' && isBreak && timerActive);

  // Subtle gold atmosphere when viewing prayers, during breaks, or when prayer is imminent
  const isGoldTone =
    (expanded && activeTab === 'prayers') ||
    (expanded && activeTab === 'focus' && isBreak) ||
    (!timer?.running && prayerNear && effectiveCollapsedChoice === 'next-prayer');

  const pillRingPct =
    effectivePillMode === 'focus'
      ? timerProgress
      : effectivePillMode === 'next-prayer' && islamicMode
        ? prayerProgress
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
  ]
    .filter(Boolean)
    .join(' ');

  const surfaceStyle =
    mode !== 'native' && (offset.x !== 0 || offset.y !== 0)
      ? { transform: `translate3d(${offset.x}px, ${offset.y}px, 0)` }
      : undefined;

  return (
    <main className={viewportClass}>
      <section
        ref={surfaceRef}
        style={surfaceStyle}
        className={`desktop-island-surface ${expanded ? 'is-expanded' : ''} ${isGoldTone ? 'is-gold-tone' : ''} ${isDragging ? 'is-dragging' : ''}`}
        onMouseEnter={(event) => {
          pointerInsideRef.current = true;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          if (!islandDragRef.current && Date.now() >= collapseCooldownUntilRef.current) {
            openIsland();
          }
        }}
        onMouseLeave={(event) => {
          pointerInsideRef.current = false;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          if (!islandDragRef.current) scheduleHoverCollapse();
        }}
        onMouseMove={(event) => {
          pointerInsideRef.current = true;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          if (!islandDragRef.current && Date.now() >= collapseCooldownUntilRef.current) {
            openIsland();
          }
        }}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div
          className={`desktop-island-material is-mode-${effectivePillMode} ${effectivePillMode === 'task' ? (nextTask ? `is-priority-${nextTask.priority}` : 'is-all-clear') : ''} ${isPillGold ? 'is-pill-gold' : ''} ${effectivePillMode === 'next-prayer' && prayerNear ? 'is-prayer-near' : ''}`}
        >
          <RosetteWatermark className="desktop-island-rosette" aria-hidden="true" />

          {/* Collapsed Pill (exact 168 x 52 footprint inside morphing shell) */}
          <div
            className={`desktop-island-collapsed is-mode-${effectivePillMode} ${effectivePillMode === 'task' ? (nextTask ? `is-priority-${nextTask.priority}` : 'is-all-clear') : ''} ${expanded ? 'is-hidden' : ''} ${isPillGold ? 'is-gold' : ''} ${effectivePillMode === 'next-prayer' && prayerNear ? 'is-prayer-near' : ''}`}
          data-pill-mode={effectivePillMode}
          role="group"
          aria-label={isAr ? 'مرر المؤشر أو اضغط لفتح الجزيرة العائمة' : 'Hover or click to expand Desktop Island'}
          aria-hidden={expanded}
          title={isAr ? 'مرر أو اضغط للتوسيع · اسحب للنقل' : 'Hover or click to expand · Drag to move'}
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
                ) : islamicMode && nextPrayer ? (
                  <span className="desktop-island-clock-side" aria-label={`${isAr ? nextPrayer.labelAr : nextPrayer.label} ${prayerCountdown}`}>
                    <span className="desktop-island-clock-divider" aria-hidden="true" />
                    <span className="desktop-island-clock-chip is-gold">
                      <small>{prayerCountdown}</small>
                    </span>
                  </span>
                ) : (
                  <span className="desktop-island-clock-live" aria-hidden="true" />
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
                  <span className="desktop-island-pill-top-row">
                    <span className="desktop-island-pill-kicker">
                      {nextTask
                        ? nextTask.startTime
                          ? nextTask.startTime
                          : nextTask.priority === 'high'
                            ? isAr ? 'عالية' : 'High'
                            : nextTask.priority === 'medium'
                              ? isAr ? 'متوسطة' : 'Medium'
                              : isAr ? 'التالية' : 'Next'
                        : isAr ? 'مكتمل' : 'All clear'}
                    </span>
                    {nextTask && nextTask.durationMin && nextTask.durationMin > 0 ? (
                      <span className="desktop-island-pill-subtle-meta">
                        {nextTask.durationMin}{isAr ? 'د' : 'm'}
                      </span>
                    ) : totalTasksCount > 0 ? (
                      <span className="desktop-island-pill-subtle-meta">
                        {completedTasksCount}/{totalTasksCount}
                      </span>
                    ) : null}
                  </span>
                  <strong>{nextTask ? nextTask.title : isAr ? 'لا توجد مهام متبقية' : 'No open tasks'}</strong>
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
                      <Clock3 aria-hidden="true" />
                    )}
                  </span>
                </span>
                <span className="desktop-island-collapsed-copy">
                  <span className="desktop-island-pill-top-row">
                    <span className="desktop-island-pill-kicker">
                      {timer?.running
                        ? timerMode === 'long-break'
                          ? isAr ? 'راحة' : 'Long'
                          : timerMode === 'short-break'
                            ? isAr ? 'استراحة' : 'Break'
                            : isAr ? 'التركيز' : 'Focus'
                        : timerActive
                          ? isAr ? 'متوقف' : 'Paused'
                          : isAr ? 'التركيز' : 'Focus'}
                    </span>
                    <span className="desktop-island-pill-subtle-meta">
                      {(snapshot.todayFocusMin ?? 0) > 0
                        ? `${snapshot.todayFocusMin ?? 0}${isAr ? 'د' : 'm'}`
                        : `/${snapshot.dailyFocusTarget ?? 120}${isAr ? 'د' : 'm'}`}
                    </span>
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
                      ? isAr ? 'إيقاف المؤقت مؤقتًا' : 'Pause timer'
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
                    <span className="desktop-island-pill-badge is-gold">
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
            (effectivePillMode === 'task' && totalTasksCount > 0)) && (
            <span className="desktop-island-pill-rail" aria-hidden="true">
              <span
                className="desktop-island-pill-rail-fill"
                style={{
                  width: `${effectivePillMode === 'task' ? taskCompletionPct : pillRingPct}%`,
                }}
              />
            </span>
          )}
        </div>

        {/* Expanded Panel (exact 404 x 288 footprint) */}
        {showExpandedContent && (
          <div
            className="desktop-island-expanded"
            aria-hidden={!expanded}
            inert={!expanded}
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
                  title={isAr ? 'مظهر الجزيرة عند التصغير' : 'Switch minimized pill view'}
                  aria-label={isAr ? 'مظهر الجزيرة عند التصغير' : 'Switch minimized pill view'}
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
                      ? isAr ? 'إلغاء تثبيت الجزيرة' : 'Unpin island'
                      : isAr ? 'تثبيت الجزيرة مفتوحة' : 'Keep island pinned open'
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
                  title={isAr ? 'تصغير الجزيرة' : 'Collapse island'}
                  aria-label={isAr ? 'تصغير الجزيرة' : 'Collapse island'}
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
                  title={isAr ? 'إخفاء الجزيرة' : 'Hide Desktop Island'}
                  aria-label={isAr ? 'إخفاء الجزيرة' : 'Hide Desktop Island'}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            </header>

            <div
              className={`desktop-island-mode-menu ${modeMenuOpen ? 'is-open' : ''}`}
              role="menu"
              aria-label={isAr ? 'محتوى الجزيرة عند التصغير' : 'Minimized pill view'}
              aria-hidden={!modeMenuOpen}
              inert={!modeMenuOpen}
            >
              <span className="desktop-island-mode-menu-label">
                {isAr ? 'الوضع المصغر:' : 'Minimized:'}
              </span>
              <div className="desktop-island-mode-menu-grid">
                {pillModeOptions.map((option) => {
                  const active = effectiveCollapsedChoice === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      role="menuitemradio"
                      aria-checked={active}
                      className={`desktop-island-mode-menu-btn ${active ? 'is-active' : ''} ${option.id === 'next-prayer' ? 'is-gold' : ''}`}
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
              className="desktop-island-tabs"
              role="tablist"
              aria-label={isAr ? 'أقسام الجزيرة' : 'Island sections'}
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
        )}
        </div>
      </section>

      {mode === 'standalone-browser' && (
        <div className="desktop-island-preview-caption">
          {isAr
            ? 'معاينة تفاعلية للجزيرة العائمة — مرر المؤشر فوقها أو اسحبها في الشاشة'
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
                  transformOrigin: '50px 50px',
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
            <small>{timer?.running ? (isAr ? 'جاري' : 'live') : `${Math.round(progressPct)}%`}</small>
          </span>
        </div>

        <div className="desktop-island-focus-meta">
          <span className="desktop-island-focus-label">{modeLabel(mode, isAr)}</span>
          <div className="desktop-island-focus-task">
            {isBreak
              ? isAr ? 'استرح وجدد نشاطك' : 'Step away and recharge'
              : timer?.taskTitle || nextTaskTitle || (isAr ? 'جلسة عمل عميق' : 'Deep work session')}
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

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onAddTask(clean);
    setDraft('');
  };

  return (
    <div className="desktop-island-task-panel">
      <form className="desktop-island-quick-add" onSubmit={handleSubmit}>
        <Plus aria-hidden="true" />
        <input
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
          <span>{isAr ? 'هدوء تام — لا توجد تنبيهات جديدة' : 'Quiet & caught up'}</span>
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
    togglePrayerLogged,
    updatePreferences,
    activeNotification,
    queuedNotificationCount,
    dismissActiveNotification,
    triggerPopupAction,
  } = useNazmli();

  const [nowMs, setNowMs] = useState(Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const linkedTask = data.tasks.find((t) => t.id === timerTaskId);
  const todayFocusMin = useMemo(
    () =>
      data.sessions
        .filter((s) => s.date === todayISO && s.mode === 'focus')
        .reduce((acc, s) => acc + s.durationMin, 0),
    [data.sessions, todayISO]
  );

  const snapshot = useMemo<DesktopIslandSnapshot>(
    () => ({
      language: data.preferences.language,
      theme: data.preferences.theme,
      islamicMode: data.preferences.islamicMode,
      collapsedContent: data.preferences.desktopIslandCollapsedContent,
      accentColor: data.preferences.accentColor,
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
      habitsDone: data.habits.filter((h) => h.completedDates.includes(todayISO)).length,
      habitsTotal: data.habits.length,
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
      data.habits,
      data.pomodoroLongMin,
      data.pomodoroShortMin,
      data.prayedByDate,
      data.preferences,
      data.tasks,
      linkedTask?.title,
      nowMs,
      prayers,
      queuedNotificationCount,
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
      } else if (action.type === 'prayer-toggle') {
        togglePrayerLogged(action.prayer);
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
      timerRunning,
      todayISO,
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

  const reportError = useCallback((nextError: string | null) => {
    setError(nextError);
    if (nextError && errorRef.current !== nextError) console.error(nextError);
    errorRef.current = nextError ?? '';
  }, []);

  // Load real Nazmli state from localStorage in standalone browser mode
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
        setLocalTasks(
          tasks.map((t) => ({
            id: t.id,
            title: t.title,
            dueDate: t.dueDate,
            startTime: t.startTime,
            durationMin: t.durationMin,
            priority: t.priority,
            completed: t.completed,
            failed: t.failed,
          }))
        );
        setLocalPrayed(prayed);
        const todayFocusMin = Array.isArray(parsed?.sessions)
          ? parsed.sessions.filter((s) => s.date === today && s.mode === 'focus').reduce((acc, s) => acc + s.durationMin, 0)
          : 0;
        const habits = Array.isArray(parsed?.habits) ? parsed.habits : [];
        setSnapshot((prev) => ({
          language: prefs.language,
          theme: prefs.theme,
          islamicMode: prefs.islamicMode,
          collapsedContent: prefs.desktopIslandCollapsedContent,
          accentColor: prefs.accentColor,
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
          habitsDone: habits.filter((h) => h.completedDates.includes(today)).length,
          habitsTotal: habits.length,
          shortBreakMin: parsed?.pomodoroShortMin ?? 5,
          longBreakMin: parsed?.pomodoroLongMin ?? 15,
          tasks: tasks.map((t) => ({
            id: t.id,
            title: t.title,
            dueDate: t.dueDate,
            startTime: t.startTime,
            durationMin: t.durationMin,
            priority: t.priority,
            completed: t.completed,
            failed: t.failed,
          })),
          notification: null,
          waitingCount: 0,
        }));
        reportError(null);
      } catch {
        reportError('Unable to load preview state.');
      }
    };
    loadFromStorage();
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(tick);
  }, [isNative, reportError]);

  // Keep standalone browser snapshot synced with interactive local edits
  useEffect(() => {
    if (isNative) return;
    setSnapshot((prev) =>
      prev
        ? {
            ...prev,
            timer: localTimer,
            tasks: localTasks,
            prayedToday: localPrayed,
          }
        : prev
    );
  }, [isNative, localPrayed, localTasks, localTimer]);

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
    const root = document.documentElement;
    const body = document.body;
    const previous = {
      rootBackground: root.style.background,
      bodyBackground: body.style.background,
      direction: root.dir,
      language: root.lang,
      primary: root.style.getPropertyValue('--nz-primary'),
      dark: root.classList.contains('dark'),
    };
    if (isNative) {
      root.style.background = 'transparent';
      body.style.background = 'transparent';
    }
    return () => {
      root.style.background = previous.rootBackground;
      body.style.background = previous.bodyBackground;
      root.dir = previous.direction;
      root.lang = previous.language;
      root.classList.toggle('dark', previous.dark);
      if (previous.primary) root.style.setProperty('--nz-primary', previous.primary);
      else root.style.removeProperty('--nz-primary');
    };
  }, [isNative]);

  useEffect(() => {
    if (!snapshot) return;
    const root = document.documentElement;
    const isAr = snapshot.language === 'ar';
    const isLight = snapshot.theme === 'light';
    root.dir = isAr ? 'rtl' : 'ltr';
    root.lang = isAr ? 'ar' : 'en';
    root.classList.toggle('dark', !isLight);
    if (snapshot.accentColor) {
      const tokens = resolveThemeTokens({
        theme: isLight ? 'light' : 'dark',
        bgColor: isLight ? '#F2F9F6' : '#071310',
        accentColor: snapshot.accentColor,
        secondaryColorMode: 'auto',
      });
      root.style.setProperty('--nz-primary', tokens.primary);
      root.style.setProperty('--nz-on-primary', tokens.onPrimary);
      root.style.setProperty('--nz-gold', tokens.gold);
      root.style.setProperty('--nz-on-gold', tokens.onGold);
      root.style.setProperty('--nz-accent-rgb', tokens.accentRgb);
      root.style.setProperty('--nz-gold-rgb', tokens.goldRgb);
    }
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
      } else if (action.type === 'prayer-toggle') {
        setLocalPrayed((prev) =>
          prev.includes(action.prayer) ? prev.filter((k) => k !== action.prayer) : [...prev, action.prayer]
        );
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
