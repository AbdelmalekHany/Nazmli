import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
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
  Play,
  Sparkles,
  Sun,
  SunMedium,
  Sunset,
  X,
} from 'lucide-react';
import './DesktopIslandWindow.css';
import type {
  DesktopIslandAction,
  DesktopIslandSnapshot,
  DesktopFocusTimerPayload,
  DesktopNotificationPayload,
} from '../utils/desktopBridge';
import type { PrayerKey, PrayerSchedule } from '../types/nazmli';

const ANIMATION_MS = 320;
const HOVER_EXIT_DELAY_MS = 300;

type IslandTab = 'focus' | 'prayers' | 'tasks' | 'alerts';
type IslandDragState = {
  pointerId: number;
  startScreenX: number;
  startScreenY: number;
  startWindowX: number | null;
  startWindowY: number | null;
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

function modeLabel(mode: DesktopFocusTimerPayload['mode'], isAr: boolean): string {
  if (isAr) {
    if (mode === 'focus') return 'تركيز';
    return mode === 'short-break' ? 'استراحة قصيرة' : 'استراحة طويلة';
  }
  if (mode === 'focus') return 'Focus';
  return mode === 'short-break' ? 'Short break' : 'Long break';
}

function formatClock(seconds: number, isAr: boolean): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  const formatter = new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US', {
    minimumIntegerDigits: 2,
    useGrouping: false,
  });
  return `${formatter.format(minutes)}:${formatter.format(remainder)}`;
}

function collapsedPillInfo(
  content: NonNullable<DesktopIslandSnapshot['collapsedContent']>,
  timer: DesktopFocusTimerPayload | null,
  remainingSeconds: number,
  nextPrayer: PrayerSchedule['nextPrayer'] | undefined,
  prayerCountdown: string,
  nextTask: DesktopIslandSnapshot['tasks'][number] | undefined,
  isAr: boolean,
  nowMs: number
): { icon: ReactNode; label: string; value: string } {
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
      value: timer
        ? formatClock(remainingSeconds, isAr)
        : isAr ? 'جاهز' : 'Ready',
    };
  }
  if (content === 'task') {
    return {
      icon: <ListChecks aria-hidden="true" />,
      label: isAr ? 'المهمة التالية' : 'Next task',
      value: nextTask?.title ?? (isAr ? 'لا توجد مهام' : 'No upcoming task'),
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

function prayerIcon(key: PrayerKey) {
  if (key === 'fajr') return <MoonStar aria-hidden="true" />;
  if (key === 'dhuhr') return <Sun aria-hidden="true" />;
  if (key === 'asr') return <SunMedium aria-hidden="true" />;
  if (key === 'maghrib') return <Sunset aria-hidden="true" />;
  return <Moon aria-hidden="true" />;
}

function sortedTasks(tasks: DesktopIslandSnapshot['tasks']) {
  return tasks
    .filter((task) => !task.completed && !task.failed)
    .slice()
    .sort((a, b) => {
      const aTime = Date.parse(`${a.dueDate}T${a.startTime || '23:59'}:00`);
      const bTime = Date.parse(`${b.dueDate}T${b.startTime || '23:59'}:00`);
      return aTime - bTime;
    });
}

function taskTimeLabel(dueDate: string, startTime: string | undefined, isAr: boolean): string {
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
  return startTime ? `${dayLabel} · ${startTime}` : dayLabel;
}

function actionLabel(notification: DesktopNotificationPayload, isAr: boolean): string {
  return notification.actions?.[0]?.label ?? (isAr ? 'فتح' : 'Open');
}

export function DesktopIslandWindow() {
  const [snapshot, setSnapshot] = useState<DesktopIslandSnapshot | null>(null);
  const [nowMs, setNowMs] = useState(Date.now());
  const [expanded, setExpanded] = useState(false);
  const [showExpandedContent, setShowExpandedContent] = useState(false);
  const [activeTab, setActiveTab] = useState<IslandTab>('focus');
  const [error, setError] = useState<string | null>(null);
  const errorRef = useRef('');
  const pointerInsideRef = useRef(false);
  const pointerScreenPositionRef = useRef<{ x: number; y: number } | null>(null);
  const expandedRef = useRef(false);
  const surfaceRef = useRef<HTMLElement | null>(null);
  const islandDragRef = useRef<IslandDragState | null>(null);
  const regionTimeoutRef = useRef<number | null>(null);
  const hoverCloseTimeoutRef = useRef<number | null>(null);
  const refreshTimeoutRef = useRef<number | null>(null);

  const reportError = useCallback((nextError: string | null) => {
    setError(nextError);
    if (nextError && errorRef.current !== nextError) {
      console.error(nextError);
    }
    errorRef.current = nextError ?? '';
  }, []);

  useEffect(() => {
    const bridge = window.go?.main?.DesktopIslandBridge;
    if (!bridge?.GetState) {
      reportError('Desktop Island requires the Nazmli Windows desktop host.');
      return;
    }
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
        reportError(
          cause instanceof Error ? cause.message : 'Failed to read Desktop Island state.'
        );
      } finally {
        inFlight = false;
        if (!cancelled) refreshTimeoutRef.current = window.setTimeout(refresh, 1000);
      }
    };
    void refresh();
    return () => {
      cancelled = true;
      if (refreshTimeoutRef.current !== null) {
        window.clearTimeout(refreshTimeoutRef.current);
      }
    };
  }, [reportError]);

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
    root.style.background = 'transparent';
    body.style.background = 'transparent';
    return () => {
      root.style.background = previous.rootBackground;
      body.style.background = previous.bodyBackground;
      root.dir = previous.direction;
      root.lang = previous.language;
      root.classList.toggle('dark', previous.dark);
      if (previous.primary) root.style.setProperty('--nz-primary', previous.primary);
      else root.style.removeProperty('--nz-primary');
    };
  }, []);

  useEffect(() => {
    if (!snapshot) return;
    const root = document.documentElement;
    const isAr = snapshot.language === 'ar';
    root.dir = isAr ? 'rtl' : 'ltr';
    root.lang = isAr ? 'ar' : 'en';
    root.classList.toggle('dark', snapshot.theme !== 'light');
    if (snapshot.accentColor) root.style.setProperty('--nz-primary', snapshot.accentColor);
  }, [snapshot]);

  const setNativeExpanded = useCallback(async (isExpanded: boolean) => {
    const setExpanded = window.go?.main?.DesktopIslandBridge?.SetIslandExpanded;
    if (!setExpanded) {
      reportError('Desktop Island window controls are unavailable.');
      return false;
    }
    try {
      await setExpanded(isExpanded);
      reportError(null);
      return true;
    } catch (cause) {
      reportError(cause instanceof Error ? cause.message : 'Failed to update the Desktop Island window.');
      return false;
    }
  }, [reportError]);

  const startIslandDrag = useCallback(async (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    const markMoved = window.go?.main?.DesktopIslandBridge?.MarkIslandMoved;
    const getPosition = window.runtime?.WindowGetPosition;
    if (!markMoved || !getPosition || !window.runtime?.WindowSetPosition) {
      reportError('Desktop Island movement is unavailable.');
      return;
    }

    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const drag: IslandDragState = {
      pointerId: event.pointerId,
      startScreenX: event.screenX,
      startScreenY: event.screenY,
      startWindowX: null,
      startWindowY: null,
    };
    islandDragRef.current = drag;
    try {
      const [, position] = await Promise.all([markMoved(), getPosition()]);
      if (islandDragRef.current === drag) {
        drag.startWindowX = position.x;
        drag.startWindowY = position.y;
      }
    } catch (cause) {
      islandDragRef.current = null;
      reportError(cause instanceof Error ? cause.message : 'Failed to move Desktop Island.');
    }
  }, [reportError]);

  const moveIsland = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    const drag = islandDragRef.current;
    const setPosition = window.runtime?.WindowSetPosition;
    if (
      !drag ||
      drag.pointerId !== event.pointerId ||
      drag.startWindowX === null ||
      drag.startWindowY === null ||
      !setPosition
    ) {
      return;
    }
    setPosition(
      Math.round(drag.startWindowX + event.screenX - drag.startScreenX),
      Math.round(drag.startWindowY + event.screenY - drag.startScreenY)
    );
  }, []);

  const stopIslandDrag = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (islandDragRef.current?.pointerId === event.pointerId) {
      islandDragRef.current = null;
    }
  }, []);

  const startIslandHeaderDrag = useCallback((event: ReactPointerEvent<HTMLElement>) => {
    if (event.target instanceof Element && event.target.closest('button')) return;
    void startIslandDrag(event);
  }, [startIslandDrag]);

  const openIsland = useCallback(() => {
    if (hoverCloseTimeoutRef.current !== null) {
      window.clearTimeout(hoverCloseTimeoutRef.current);
      hoverCloseTimeoutRef.current = null;
    }
    if (expandedRef.current) return;
    if (regionTimeoutRef.current !== null) {
      window.clearTimeout(regionTimeoutRef.current);
      regionTimeoutRef.current = null;
    }
    expandedRef.current = true;
    void setNativeExpanded(true).then((updated) => {
      if (!updated) {
        expandedRef.current = false;
        return;
      }
      if (expandedRef.current) {
        setShowExpandedContent(true);
        setExpanded(true);
      }
    });
  }, [setNativeExpanded]);

  const collapseIsland = useCallback(() => {
    expandedRef.current = false;
    setExpanded(false);
    if (regionTimeoutRef.current !== null) window.clearTimeout(regionTimeoutRef.current);
    regionTimeoutRef.current = window.setTimeout(() => {
      setShowExpandedContent(false);
      void setNativeExpanded(false);
      regionTimeoutRef.current = null;
    }, ANIMATION_MS);
  }, [setNativeExpanded]);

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
      if (pointerInsideRef.current || pointerIsOverSurface()) {
        pointerInsideRef.current = true;
        return;
      }
      if (expandedRef.current) collapseIsland();
    }, HOVER_EXIT_DELAY_MS);
  }, [collapseIsland, pointerIsOverSurface]);

  useEffect(
    () => () => {
      if (regionTimeoutRef.current !== null) window.clearTimeout(regionTimeoutRef.current);
      if (hoverCloseTimeoutRef.current !== null) window.clearTimeout(hoverCloseTimeoutRef.current);
    },
    []
  );

  const sendAction = useCallback(
    async (action: DesktopIslandAction) => {
      const send = window.go?.main?.DesktopIslandBridge?.IslandAction;
      if (!send) {
        reportError('Desktop Island actions are unavailable.');
        return;
      }
      try {
        await send(JSON.stringify(action));
        reportError(null);
      } catch (cause) {
        reportError(cause instanceof Error ? cause.message : 'Desktop Island action failed.');
      }
    },
    [reportError]
  );

  const isAr = snapshot?.language === 'ar';
  const timer = snapshot?.timer?.active ? snapshot.timer : null;
  const remainingSeconds = timer
    ? timer.running && timer.endTimeMs
      ? Math.max(0, Math.ceil((timer.endTimeMs - nowMs) / 1000))
      : Math.max(0, timer.remainingSeconds)
    : 0;
  const nextPrayer = snapshot?.prayers?.nextPrayer;
  const tasks = useMemo(() => sortedTasks(snapshot?.tasks ?? []), [snapshot?.tasks]);
  const prayerRemainingMs = useMemo(() => {
    if (!nextPrayer || !snapshot?.updatedAt) return 0;
    const updatedAt = Date.parse(snapshot.updatedAt);
    return Number.isNaN(updatedAt)
      ? nextPrayer.minutesUntil * 60_000
      : Math.max(0, updatedAt + nextPrayer.minutesUntil * 60_000 - nowMs);
  }, [nextPrayer, nowMs, snapshot?.updatedAt]);
  const prayerCountdown = formatPrayerCountdown(prayerRemainingMs, isAr ?? false);
  const collapsedInfo = collapsedPillInfo(
    snapshot?.collapsedContent ?? 'next-prayer',
    timer,
    remainingSeconds,
    nextPrayer,
    prayerCountdown,
    tasks[0],
    isAr ?? false,
    nowMs
  );

  const tabs: Array<{ id: IslandTab; label: string; icon: ReactNode }> = [
    {
      id: 'focus',
      label: isAr ? 'التركيز' : 'Focus',
      icon: <Clock3 aria-hidden="true" />,
    },
    {
      id: 'prayers',
      label: isAr ? 'الصلوات' : 'Prayers',
      icon: <MoonStar aria-hidden="true" />,
    },
    {
      id: 'tasks',
      label: isAr ? 'المهام' : 'Tasks',
      icon: <ListChecks aria-hidden="true" />,
    },
    {
      id: 'alerts',
      label: isAr ? 'التنبيهات' : 'Alerts',
      icon: <Bell aria-hidden="true" />,
    },
  ];

  return (
    <main className="desktop-island-viewport">
      <section
        ref={surfaceRef}
        className={`desktop-island-surface ${expanded ? 'is-expanded' : ''}`}
        onMouseEnter={(event) => {
          pointerInsideRef.current = true;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          if (!islandDragRef.current) openIsland();
        }}
        onMouseLeave={(event) => {
          pointerInsideRef.current = false;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          if (!islandDragRef.current) scheduleHoverCollapse();
        }}
        onMouseMove={(event) => {
          pointerInsideRef.current = true;
          pointerScreenPositionRef.current = { x: event.screenX, y: event.screenY };
          if (!islandDragRef.current) openIsland();
        }}
        dir={isAr ? 'rtl' : 'ltr'}
      >
        <div className="desktop-island-material" aria-hidden="true" />
        <div
          className={`desktop-island-collapsed ${expanded ? 'is-hidden' : ''}`}
          role="group"
          aria-label={isAr ? 'مرر المؤشر لفتح الجزيرة العائمة' : 'Hover to expand Desktop Island'}
          aria-hidden={expanded}
          title={isAr ? 'مرر المؤشر لفتح الجزيرة العائمة' : 'Hover to expand'}
          onPointerDown={startIslandDrag}
          onPointerMove={moveIsland}
          onPointerUp={stopIslandDrag}
          onPointerCancel={stopIslandDrag}
        >
          <span className="desktop-island-brand-mark">
            {collapsedInfo.icon}
          </span>
          <span className="desktop-island-collapsed-copy">
            <span>{snapshot ? collapsedInfo.label : 'Nazmli'}</span>
            <strong>
              {snapshot
                ? collapsedInfo.value
                : isAr ? 'جارٍ الاتصال' : 'Connecting'}
            </strong>
          </span>
          {(snapshot?.notification || tasks.length > 0) && (
            <span className="desktop-island-activity-dot" aria-label={isAr ? 'نشاط جديد' : 'Activity'} />
          )}
        </div>
        {showExpandedContent && (
          <div className="desktop-island-expanded" aria-hidden={!expanded} inert={!expanded}>
            <header
              className="desktop-island-header"
              onPointerDown={startIslandHeaderDrag}
              onPointerMove={moveIsland}
              onPointerUp={stopIslandDrag}
              onPointerCancel={stopIslandDrag}
            >
              <div
                className="desktop-island-wordmark"
              >
                <span className="desktop-island-brand-mark">
                  <Sparkles aria-hidden="true" />
                </span>
                <span>Nazmli</span>
                {error && <span className="desktop-island-error-dot" title={error} />}
              </div>
              <div className="desktop-island-header-actions">
                <button
                  type="button"
                  className="desktop-island-icon-button"
                  onClick={collapseIsland}
                  title={isAr ? 'تصغير الجزيرة' : 'Collapse island'}
                  aria-label={isAr ? 'تصغير الجزيرة' : 'Collapse island'}
                >
                  <ChevronUp aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="desktop-island-icon-button desktop-island-hide"
                  onClick={() => void sendAction({ type: 'island-hide' })}
                  title={isAr ? 'إخفاء الجزيرة حتى إعادة تفعيلها من الإعدادات' : 'Hide island; re-enable it in Preferences'}
                  aria-label={isAr ? 'إخفاء الجزيرة' : 'Hide Desktop Island'}
                >
                  <X aria-hidden="true" />
                </button>
              </div>
            </header>

            {error && (
              <p className="desktop-island-error-message" role="alert">
                {error}
              </p>
            )}

            <nav className="desktop-island-tabs" role="tablist" aria-label={isAr ? 'أقسام الجزيرة' : 'Island sections'}>
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  className="desktop-island-tab"
                  onClick={() => setActiveTab(tab.id)}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                  {tab.id === 'alerts' && snapshot?.notification && (
                    <span className="desktop-island-tab-dot" aria-label={isAr ? 'إشعار جديد' : 'New alert'} />
                  )}
                </button>
              ))}
            </nav>

            <div className="desktop-island-content" role="tabpanel">
              {activeTab === 'focus' && (
                <FocusPanel
                  timer={timer}
                  remainingSeconds={remainingSeconds}
                  isAr={isAr ?? false}
                  onStart={() => void sendAction({ type: 'timer-start' })}
                  onToggle={() => void sendAction({ type: 'timer-toggle' })}
                />
              )}
              {activeTab === 'prayers' && (
                <PrayerPanel
                  prayers={snapshot?.prayers ?? null}
                  countdown={prayerCountdown}
                  isAr={isAr ?? false}
                />
              )}
              {activeTab === 'tasks' && (
                <TaskPanel
                  tasks={tasks}
                  isAr={isAr ?? false}
                  onComplete={(taskId) => void sendAction({ type: 'task-complete', taskId })}
                />
              )}
              {activeTab === 'alerts' && (
                <AlertPanel
                  notification={snapshot?.notification ?? null}
                  waitingCount={snapshot?.waitingCount ?? 0}
                  isAr={isAr ?? false}
                  onDismiss={(id) => void sendAction({ type: 'notification-dismiss', id })}
                  onAction={(id, actionId) =>
                    void sendAction({ type: 'notification-action', id, actionId })
                  }
                />
              )}
            </div>
          </div>
        )}
      </section>
    </main>
  );
}

function FocusPanel({
  timer,
  remainingSeconds,
  isAr,
  onStart,
  onToggle,
}: {
  timer: DesktopFocusTimerPayload | null;
  remainingSeconds: number;
  isAr: boolean;
  onStart: () => void;
  onToggle: () => void;
}) {
  if (!timer) {
    return (
      <section className="desktop-island-focus-empty">
        <span className="desktop-island-prayer-icon"><Clock3 aria-hidden="true" /></span>
        <div className="desktop-island-focus-empty-copy">
          <strong>{isAr ? 'هل أنت مستعد للتركيز؟' : 'Ready to focus?'}</strong>
          <span>{isAr ? 'ابدأ جلسة بومودورو الحالية' : 'Start a Pomodoro session with your current settings.'}</span>
        </div>
        <button type="button" className="desktop-island-primary-button" onClick={onStart}>
          <Play aria-hidden="true" />
          <span>{isAr ? 'ابدأ' : 'Start focus'}</span>
        </button>
      </section>
    );
  }

  const progress = Math.min(
    100,
    Math.max(0, 100 - (remainingSeconds / Math.max(1, timer.durationMin * 60)) * 100)
  );
  return (
    <section className="desktop-island-focus">
      <span
        className="desktop-island-focus-ring"
        style={{
          background: `conic-gradient(var(--nz-primary, #8fc6a8) ${progress}%, color-mix(in srgb, var(--nz-on-surface, #f3f5f2) 13%, transparent) ${progress}%)`,
        }}
        aria-hidden="true"
      >
        <span className="desktop-island-focus-ring-core">
          {timer.mode === 'focus' ? <Clock3 aria-hidden="true" /> : <Sparkles aria-hidden="true" />}
        </span>
      </span>
      <div className="desktop-island-focus-copy">
        <span className="desktop-island-eyebrow">
          {modeLabel(timer.mode, isAr)}
        </span>
        <strong>{formatClock(remainingSeconds, isAr)}</strong>
        {timer.taskTitle && <span className="desktop-island-muted">{timer.taskTitle}</span>}
      </div>
      <button
        type="button"
        className="desktop-island-control"
        onClick={onToggle}
        aria-label={
          timer.running
            ? isAr ? 'إيقاف المؤقت مؤقتًا' : 'Pause timer'
            : isAr ? 'استئناف المؤقت' : 'Resume timer'
        }
      >
        {timer.running ? <Pause aria-hidden="true" /> : <Play aria-hidden="true" />}
      </button>
    </section>
  );
}

function PrayerPanel({
  prayers,
  countdown,
  isAr,
}: {
  prayers: PrayerSchedule | null;
  countdown: string;
  isAr: boolean;
}) {
  if (!prayers) {
    return <EmptyState message={isAr ? 'مواعيد الصلاة غير متاحة' : 'Prayer schedule is unavailable'} />;
  }

  return (
    <div className="desktop-island-prayer-list">
      {PRAYER_KEYS.map((key) => {
        const isNext = prayers.nextPrayer.key === key;
        return (
          <div className={`desktop-island-prayer-row ${isNext ? 'is-next' : ''}`} key={key}>
            <span className="desktop-island-row-icon">{prayerIcon(key)}</span>
            <span className="desktop-island-row-label">{isAr ? PRAYER_LABELS[key].ar : PRAYER_LABELS[key].en}</span>
            {isNext && <span className="desktop-island-prayer-next">{countdown}</span>}
            <strong className="desktop-island-row-value">{prayers[key]}</strong>
          </div>
        );
      })}
    </div>
  );
}

function TaskPanel({
  tasks,
  isAr,
  onComplete,
}: {
  tasks: DesktopIslandSnapshot['tasks'];
  isAr: boolean;
  onComplete: (taskId: string) => void;
}) {
  if (tasks.length === 0) {
    return <EmptyState message={isAr ? 'لا توجد مهام مفتوحة' : 'No open tasks'} />;
  }

  return (
    <div className="desktop-island-task-list">
      {tasks.slice(0, 5).map((task) => (
        <div className="desktop-island-task-row" key={task.id}>
          <span className="desktop-island-row-icon"><ListChecks aria-hidden="true" /></span>
          <span className="desktop-island-task-copy">
            <strong>{task.title}</strong>
            <span>{taskTimeLabel(task.dueDate, task.startTime, isAr)}</span>
          </span>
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
      ))}
      {tasks.length > 5 && (
        <span className="desktop-island-more">
          {isAr ? `و ${tasks.length - 5} مهام أخرى` : `And ${tasks.length - 5} more`}
        </span>
      )}
    </div>
  );
}

function AlertPanel({
  notification,
  waitingCount,
  isAr,
  onDismiss,
  onAction,
}: {
  notification: DesktopNotificationPayload | null;
  waitingCount: number;
  isAr: boolean;
  onDismiss: (id: string) => void;
  onAction: (id: string, actionId: string) => void;
}) {
  if (!notification) {
    return <EmptyState message={isAr ? 'لا توجد تنبيهات جديدة' : 'You’re all caught up'} />;
  }

  const firstAction = notification.actions?.[0];
  return (
    <section className="desktop-island-alert">
      <div className="desktop-island-alert-heading">
        <span className="desktop-island-prayer-icon"><Bell aria-hidden="true" /></span>
        <div className="desktop-island-notification-copy">
          <strong>{notification.title}</strong>
          <span>{notification.body}</span>
        </div>
      </div>
      {waitingCount > 0 && (
        <span className="desktop-island-more">
          {isAr ? `${waitingCount} تنبيهات أخرى في الانتظار` : `${waitingCount} more waiting`}
        </span>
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
    </section>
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

function formatPrayerCountdown(milliseconds: number, isAr: boolean): string {
  const totalMinutes = Math.max(0, Math.ceil(milliseconds / 60_000));
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const formatter = new Intl.NumberFormat(isAr ? 'ar-EG' : 'en-US', { useGrouping: false });
  return hours > 0
    ? `${formatter.format(hours)}h ${formatter.format(minutes)}m`
    : `${formatter.format(minutes)}m`;
}
