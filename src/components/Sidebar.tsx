import { createPortal } from 'react-dom';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent, PointerEvent as ReactPointerEvent } from 'react';
import { useNazmli } from '../context/NazmliContext';
import type { ViewId } from '../types/nazmli';
import { getT } from '../utils/i18n';
import {
  SIDEBAR_COLLAPSED_WIDTH,
  SIDEBAR_MIN_WIDTH,
  clampSidebarWidth,
  computeSidebarDragResult,
  getEffectiveMaxSidebarWidth,
  getSidebarHeightTier,
  getSidebarLayoutMode,
  resolveSidebarWidth,
} from '../utils/sidebarLayout';
import {
  getCompactTasbihFontClass,
  getNextTasbihTarget,
  getTasbihPercent,
  getTasbihRingMetrics,
  isTasbihComplete,
} from '../utils/tasbih';
import { Icon } from './Icon';
import { SidebarIcon } from './SidebarIcons';

export function Sidebar() {
  const {
    data,
    activeView,
    setActiveView,
    sidebarCollapsed,
    setSidebarCollapsed,
    pendingCount,
    todayPendingCount,
    timerRunning,
    timerSecondsLeft,
    allDhikrPhrases,
    tapTasbih,
    resetTasbih,
    setTasbihTarget,
    cycleTasbihPhrase,
    setTasbihPhrase,
    updatePreferences,
    switchThemeMode,
    requestOSNotifications,
    focusPlannerAssistant,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const t = getT(data.preferences.language);
  const phrase = allDhikrPhrases[data.tasbih.phraseIndex % allDhikrPhrases.length] ?? allDhikrPhrases[0];
  const mm = String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0');
  const ss = String(timerSecondsLeft % 60).padStart(2, '0');

  const [confirmIslamicOff, setConfirmIslamicOff] = useState(false);
  const [viewportSize, setViewportSize] = useState(() => ({
    width: typeof window === 'undefined' ? 1280 : window.innerWidth,
    height: typeof window === 'undefined' ? 800 : window.innerHeight,
  }));
  const [responsiveExpanded, setResponsiveExpanded] = useState(false);
  const [sidebarTooltip, setSidebarTooltip] = useState<{
    label: string;
    top: number;
    left: number;
    isRtl: boolean;
  } | null>(null);
  const tooltipTargetRef = useRef<HTMLElement | null>(null);
  const [tasbihTapSeq, setTasbihTapSeq] = useState(0);
  const [isResizing, setIsResizing] = useState(false);
  const [dragPreview, setDragPreview] = useState<{ collapsed: boolean; width: number } | null>(null);
  const dragStateRef = useRef<{
    pointerId: number;
    startX: number;
    startWidth: number;
    wasCollapsed: boolean;
    isRtl: boolean;
    latestCollapsed: boolean;
    latestWidth: number;
  } | null>(null);
  const sidebarRef = useRef<HTMLElement | null>(null);

  const { hideSidebar, autoCollapsed } = getSidebarLayoutMode(
    viewportSize.width,
    viewportSize.height
  );
  const heightTier = getSidebarHeightTier(viewportSize.height);
  const isCompactOrTight = heightTier !== 'spacious';
  const isTightOrMicro = heightTier === 'tight' || heightTier === 'micro';
  const isMicro = heightTier === 'micro';
  const baseCollapsed = sidebarCollapsed || (autoCollapsed && !responsiveExpanded);
  const resolvedExpandedWidth = resolveSidebarWidth(
    data.preferences.sidebarWidth,
    viewportSize.width
  );
  const effectiveMaxWidth = getEffectiveMaxSidebarWidth(viewportSize.width);
  const isSidebarCollapsed = dragPreview ? dragPreview.collapsed : baseCollapsed;
  const renderedWidth = isSidebarCollapsed
    ? SIDEBAR_COLLAPSED_WIDTH
    : dragPreview
      ? dragPreview.width
      : resolvedExpandedWidth;
  const tasbihComplete = isTasbihComplete(data.tasbih.count, data.tasbih.target);
  const tasbihPercent = getTasbihPercent(data.tasbih.count, data.tasbih.target);
  const tasbihRing = getTasbihRingMetrics(data.tasbih.count, data.tasbih.target, 16);

  const handleTapTasbih = () => {
    tapTasbih();
    setTasbihTapSeq((s) => s + 1);
  };

  const getTooltipTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return null;
    return target.closest<HTMLElement>('[data-sidebar-tooltip]');
  };

  const showSidebarTooltip = (target: HTMLElement | null) => {
    if (isResizing) {
      tooltipTargetRef.current = null;
      setSidebarTooltip(null);
      return;
    }
    const label = target?.dataset.sidebarTooltip;
    if (!target || !label) {
      tooltipTargetRef.current = null;
      setSidebarTooltip(null);
      return;
    }
    if (tooltipTargetRef.current === target) return;

    tooltipTargetRef.current = target;
    const rect = target.getBoundingClientRect();
    const sidebarRect = target.closest('aside')?.getBoundingClientRect();
    const isRtl = document.documentElement.dir === 'rtl';
    setSidebarTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: isRtl
        ? (isSidebarCollapsed && sidebarRect ? sidebarRect.left : rect.left) - 8
        : (isSidebarCollapsed && sidebarRect ? sidebarRect.right : rect.right) + 8,
      isRtl,
    });
  };

  const handleSidebarMouseOver = (event: MouseEvent<HTMLElement>) => {
    showSidebarTooltip(getTooltipTarget(event.target));
  };

  const handleSidebarMouseOut = (event: MouseEvent<HTMLElement>) => {
    showSidebarTooltip(getTooltipTarget(event.relatedTarget));
  };

  const handleSidebarFocus = (event: FocusEvent<HTMLElement>) => {
    showSidebarTooltip(getTooltipTarget(event.target));
  };

  const handleSidebarBlur = (event: FocusEvent<HTMLElement>) => {
    showSidebarTooltip(getTooltipTarget(event.relatedTarget));
  };

  const commitSidebarResize = useCallback(
    (collapsed: boolean, width: number) => {
      if (collapsed) {
        setSidebarCollapsed(true);
        setResponsiveExpanded(false);
      } else {
        setSidebarCollapsed(false);
        setResponsiveExpanded(true);
        updatePreferences({ sidebarWidth: clampSidebarWidth(width, window.innerWidth) });
      }
    },
    [setSidebarCollapsed, updatePreferences]
  );

  const handleResizePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    event.stopPropagation();

    const isRtl = document.documentElement.dir === 'rtl';
    const currentWidth = resolvedExpandedWidth;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startWidth: currentWidth,
      wasCollapsed: baseCollapsed,
      isRtl,
      latestCollapsed: baseCollapsed,
      latestWidth: currentWidth,
    };
    setSidebarTooltip(null);
    tooltipTargetRef.current = null;
    setIsResizing(true);
    setDragPreview({ collapsed: baseCollapsed, width: currentWidth });
    document.body.style.cursor = 'col-resize';
    document.body.style.userSelect = 'none';
  };

  const handleResizeDoubleClick = () => {
    updatePreferences({ sidebarWidth: undefined });
    if (baseCollapsed) {
      setSidebarCollapsed(false);
      setResponsiveExpanded(true);
    }
  };

  const handleResizeKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const isRtl = document.documentElement.dir === 'rtl';
    const step = event.shiftKey ? 32 : 16;

    if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      event.preventDefault();
      const growKey = isRtl ? 'ArrowLeft' : 'ArrowRight';
      const delta = event.key === growKey ? step : -step;
      if (baseCollapsed && event.key === growKey) {
        commitSidebarResize(false, SIDEBAR_MIN_WIDTH);
        return;
      }
      if (!baseCollapsed) {
        const nextWidth = resolvedExpandedWidth + delta;
        if (nextWidth < SIDEBAR_MIN_WIDTH && delta < 0 && event.shiftKey) {
          commitSidebarResize(true, resolvedExpandedWidth);
        } else {
          commitSidebarResize(false, clampSidebarWidth(nextWidth, viewportSize.width));
        }
      }
    } else if (event.key === 'Home') {
      event.preventDefault();
      commitSidebarResize(false, SIDEBAR_MIN_WIDTH);
    } else if (event.key === 'End') {
      event.preventDefault();
      commitSidebarResize(false, effectiveMaxWidth);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      handleResizeDoubleClick();
    }
  };

  useEffect(() => {
    if (!isResizing) return;

    const handlePointerMove = (event: PointerEvent) => {
      const drag = dragStateRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      const result = computeSidebarDragResult({
        startWidth: drag.startWidth,
        deltaX: event.clientX - drag.startX,
        isRtl: drag.isRtl,
        viewportWidth: window.innerWidth,
        wasCollapsed: drag.wasCollapsed,
      });
      drag.latestCollapsed = result.collapsed;
      drag.latestWidth = result.width;
      setDragPreview(result);
    };

    const finishDrag = (event: PointerEvent, cancel = false) => {
      const drag = dragStateRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;
      dragStateRef.current = null;
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
      setIsResizing(false);
      setDragPreview(null);
      if (!cancel) {
        commitSidebarResize(drag.latestCollapsed, drag.latestWidth);
      }
    };

    const handleUp = (event: PointerEvent) => finishDrag(event, false);
    const handleCancel = (event: PointerEvent) => finishDrag(event, true);

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handleUp);
    window.addEventListener('pointercancel', handleCancel);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handleUp);
      window.removeEventListener('pointercancel', handleCancel);
      document.body.style.cursor = '';
      document.body.style.userSelect = '';
    };
  }, [isResizing, commitSidebarResize]);

  useEffect(() => {
    if (!confirmIslamicOff) return;
    const id = window.setTimeout(() => setConfirmIslamicOff(false), 3500);
    return () => window.clearTimeout(id);
  }, [confirmIslamicOff]);

  useEffect(() => {
    const updateViewportSize = () => {
      setViewportSize((current) => {
        const next = { width: window.innerWidth, height: window.innerHeight };
        if (current.width !== next.width && next.width <= 960 && current.width > 960) {
          setResponsiveExpanded(false);
        }
        return current.width === next.width && current.height === next.height ? current : next;
      });
    };

    window.addEventListener('resize', updateViewportSize);
    return () => window.removeEventListener('resize', updateViewportSize);
  }, []);

  const navItems: Array<{ id: ViewId; label: string; badge?: number; pill?: boolean; timerText?: string }> = [
    { id: 'home', label: t.nav.home },
    { id: 'today', label: t.nav.today, badge: todayPendingCount > 0 ? todayPendingCount : undefined },
    { id: 'planner', label: t.nav.planner },
    { id: 'tasks', label: t.nav.tasks, badge: pendingCount > 0 ? pendingCount : undefined, pill: true },
    { id: 'pomodoro', label: t.nav.pomodoro, timerText: timerRunning ? `${mm}:${ss}` : undefined },
    { id: 'habits', label: t.nav.habits },
    { id: 'analytics', label: t.nav.analytics },
  ];

  const showTasbih = data.preferences.islamicMode && data.preferences.showTasbih;

  const tasbihQuickButton = showTasbih ? (
    <button
      type="button"
      onClick={handleTapTasbih}
      data-complete={tasbihComplete}
      aria-label={isAr ? `التسبيح: ${data.tasbih.count}/${data.tasbih.target}` : `Tasbih: ${data.tasbih.count}/${data.tasbih.target}`}
      aria-describedby="nz-sidebar-tooltip"
      data-sidebar-tooltip={isAr ? `التسبيح: ${data.tasbih.count}/${data.tasbih.target}` : `Tasbih: ${data.tasbih.count}/${data.tasbih.target}`}
      className="nz-tasbih-dial relative overflow-visible w-10 h-10 rounded-[var(--nz-radius)] flex items-center justify-center shrink-0"
    >
      {tasbihTapSeq > 0 && (
        <span
          key={`compact-plus-${tasbihTapSeq}`}
          aria-hidden="true"
          className={`nz-float-plus-one ${tasbihComplete ? 'is-gold' : ''}`}
        >
          +1
        </span>
      )}
      <svg
        width="38"
        height="38"
        viewBox="0 0 38 38"
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 m-auto -rotate-90"
      >
        <circle
          cx="19"
          cy="19"
          r="16"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          opacity="0.14"
        />
        <circle
          cx="19"
          cy="19"
          r="16"
          fill="none"
          stroke={tasbihComplete ? 'var(--nz-gold)' : 'var(--nz-primary)'}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeDasharray={tasbihRing.circumference}
          strokeDashoffset={tasbihRing.dashOffset}
          className="transition-[stroke-dashoffset,stroke] duration-200 ease-out"
        />
      </svg>
      <span
        key={tasbihTapSeq > 0 ? `compact-${tasbihTapSeq}` : 'compact-init'}
        className={`relative z-10 font-mono font-semibold tabular-nums leading-none ${getCompactTasbihFontClass(data.tasbih.count)} ${
          tasbihTapSeq > 0 ? 'nz-tasbih-pop' : ''
        }`}
      >
        {data.tasbih.count}
      </span>
    </button>
  ) : null;

  const handleToggleIslamic = () => {
    if (data.preferences.islamicMode) {
      if (!confirmIslamicOff) {
        setConfirmIslamicOff(true);
        return;
      }
      setConfirmIslamicOff(false);
      updatePreferences({ islamicMode: false });
    } else {
      setConfirmIslamicOff(false);
      updatePreferences({ islamicMode: true });
    }
  };

  const handleToggleNotifications = async () => {
    const next = !data.preferences.notificationsEnabled;
    updatePreferences({ notificationsEnabled: next });
    if (next) await requestOSNotifications();
  };

  if (hideSidebar) return null;

  return (
    <aside
      ref={sidebarRef}
      onMouseOver={handleSidebarMouseOver}
      onMouseOut={handleSidebarMouseOut}
      onFocusCapture={handleSidebarFocus}
      onBlurCapture={handleSidebarBlur}
      style={{ width: `${renderedWidth}px` }}
      className={`relative z-20 h-full bg-nz-surface-low border-e border-nz-outline-variant/70 shrink-0 flex flex-col overflow-visible ${
        isResizing ? 'transition-none' : 'transition-[width] duration-260 ease-[cubic-bezier(0.16,1,0.3,1)]'
      }`}
    >
      {/* Drag-to-resize handle on the trailing edge */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label={isAr ? 'تغيير عرض القائمة الجانبية' : 'Resize sidebar'}
        aria-valuemin={SIDEBAR_MIN_WIDTH}
        aria-valuemax={effectiveMaxWidth}
        aria-valuenow={renderedWidth}
        tabIndex={0}
        onPointerDown={handleResizePointerDown}
        onDoubleClick={handleResizeDoubleClick}
        onKeyDown={handleResizeKeyDown}
        data-testid="sidebar-resize-handle"
        title={isAr ? 'اسحب لتغيير العرض · انقر مرتين لإعادة الضبط' : 'Drag to resize · Double-click to reset'}
        className="wails-no-drag group/resize absolute inset-y-0 -end-1 w-2.5 z-40 cursor-col-resize touch-none select-none flex items-center justify-center focus:outline-none focus-visible:ring-0"
      >
        <span
          aria-hidden="true"
          className={`h-full w-[2px] rounded-full transition-opacity duration-150 ${
            isResizing
              ? 'bg-nz-primary opacity-90'
              : 'bg-nz-primary/60 opacity-0 group-hover/resize:opacity-100 group-focus-visible/resize:opacity-100'
          }`}
        />
      </div>

      {/* Inner clipped layout wrapper so the resize hit zone can straddle the border */}
      <div className="h-full w-full flex flex-col overflow-hidden">
      {/* Pinned brand header — icon center stays locked at exactly 34px in both expanded and collapsed states */}
      <div className={`wails-drag-region shrink-0 flex items-center justify-center select-none ${
        heightTier === 'micro'
          ? 'h-[36px]'
          : heightTier === 'tight'
            ? 'h-[40px]'
            : heightTier === 'compact'
              ? 'h-[46px]'
              : 'h-[56px]'
      } ${
        isSidebarCollapsed ? 'px-1' : 'px-2.5'
      }`}>
        <button
          type="button"
          onClick={() => setActiveView('home')}
          aria-label={isAr ? 'نظملي — الرئيسية' : 'Nazmli — Home'}
          aria-describedby="nz-sidebar-tooltip"
          data-sidebar-tooltip={isAr ? 'نظملي — الرئيسية' : 'Nazmli — Home'}
          className={`wails-no-drag group ${
            heightTier === 'micro'
              ? 'h-[30px]'
              : heightTier === 'tight'
                ? 'h-[32px]'
                : heightTier === 'compact'
                  ? 'h-[36px]'
                  : 'h-[40px]'
          } ${
            isSidebarCollapsed ? 'w-10 justify-center px-0' : 'w-full px-3'
          } flex items-center rounded-[var(--nz-radius)] hover:bg-nz-surface/55 active:scale-[0.98] transition-[background-color,transform] duration-150 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary overflow-hidden`}
        >
          <span className="w-6 h-6 flex items-center justify-center shrink-0">
            <img
              src="/assets/nazmli-icon.png"
              alt=""
              aria-hidden="true"
              className="nz-brand-icon w-[24px] h-[24px] object-contain shrink-0 select-none"
            />
          </span>
          <span
            aria-hidden={isSidebarCollapsed}
            className={`flex items-center min-w-0 overflow-hidden transition-[opacity,max-width,margin,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isSidebarCollapsed
                ? 'invisible opacity-0 max-w-0 w-0 ms-0 -translate-x-1 rtl:translate-x-1 pointer-events-none'
                : 'opacity-100 max-w-[160px] ms-2.5 translate-x-0'
            }`}
          >
            {data.preferences.language === 'ar' ? (
              <span
                role="img"
                aria-label="نظملي"
                className="nz-wordmark-ar h-[22px] shrink-0 select-none"
              />
            ) : (
              <span
                role="img"
                aria-label="Nazmli"
                className="nz-wordmark-en h-[16px] translate-y-[0.5px] shrink-0 select-none"
              />
            )}
          </span>
        </button>
      </div>

      {/* Subtle inset hairline tying logo cleanly to the nav list below */}
      <div
        aria-hidden="true"
        className={`shrink-0 h-px bg-nz-outline-variant/40 nz-line-flow-subtle transition-[margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isSidebarCollapsed ? 'mx-3.5' : 'mx-5'
        }`}
      />

      <div className={`wails-no-drag flex-1 min-h-0 px-2.5 flex flex-col justify-between ${
        heightTier === 'micro'
          ? 'py-1 gap-1'
          : heightTier === 'tight'
            ? 'py-1 gap-1'
            : heightTier === 'compact'
              ? 'py-1.5 gap-1.5'
              : 'pt-2.5 pb-2 gap-2'
      }`}>
        {/* Top uncategorized primary navigation with counts & live running Focus pill */}
        <nav data-tour="sidebar-nav" aria-label={isAr ? 'القائمة الرئيسية' : 'Primary Navigation'} className={`flex flex-col shrink-0 ${
          isMicro ? 'gap-0' : isTightOrMicro ? 'gap-[1px]' : 'gap-0.5'
        }`}>
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                aria-describedby={isSidebarCollapsed ? 'nz-sidebar-tooltip' : undefined}
                data-sidebar-tooltip={isSidebarCollapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`group nz-nav-glow ${
                  heightTier === 'micro'
                    ? 'h-[24px]'
                    : heightTier === 'tight'
                      ? 'h-[27px]'
                      : heightTier === 'compact'
                        ? 'h-[30px]'
                        : 'h-[34px]'
                } w-full flex items-center ${
                  isSidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3'
                } rounded-[var(--nz-radius)] whitespace-nowrap overflow-hidden ${
                  active
                    ? 'bg-nz-surface-highest text-nz-primary nz-active-glow'
                    : 'text-nz-on-surface-variant hover:bg-nz-surface hover:text-nz-on-surface'
                }`}
              >
                <span className="flex items-center min-w-0">
                  <span className="w-6 h-6 flex items-center justify-center shrink-0">
                    <SidebarIcon
                      name={item.id}
                      active={active}
                      running={item.id === 'pomodoro' && timerRunning}
                      size={isTightOrMicro ? 18 : 20}
                      className={`shrink-0 transition-transform duration-150 group-hover:scale-[1.06] ${
                        active ? 'nz-nav-active-pop' : 'text-nz-on-surface'
                      }`}
                    />
                  </span>
                  <span
                    className={`font-label ${isMicro ? 'text-[12px]' : 'text-[13px]'} font-medium truncate overflow-hidden transition-[opacity,max-width,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                      isSidebarCollapsed
                        ? 'opacity-0 max-w-0 ms-0 pointer-events-none'
                        : 'opacity-100 max-w-[140px] ms-2'
                    }`}
                  >
                    {item.label}
                  </span>
                </span>
                {!isSidebarCollapsed && item.timerText && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-nz-primary/15 border border-nz-primary/40 text-nz-primary font-mono text-[10px] font-semibold tabular-nums shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-nz-primary nz-focus-dot-live" />
                    {item.timerText}
                  </span>
                )}
                {!isSidebarCollapsed && !item.timerText && item.badge !== undefined && (
                  item.pill ? (
                    <span className="inline-flex items-center justify-center min-w-5 h-4.5 px-1.5 rounded-full bg-nz-primary/15 text-nz-primary font-mono text-[10.5px] font-semibold tabular-nums shrink-0">
                      {item.badge}
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums shrink-0">
                      {item.badge}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </nav>

        {/* Middle: Tasbih counter + Quick Access (adapts height smoothly without scrolling) */}
        {!isSidebarCollapsed ? (
          <div className={`flex flex-col justify-between flex-1 min-h-0 overflow-hidden border-t border-nz-outline-variant/60 ${
            isTightOrMicro
              ? 'gap-1 pt-1'
              : isCompactOrTight
                ? 'gap-1.5 pt-1.5'
                : 'gap-2 pt-2'
          }`}>
            {/* Tasbih Widget (shown when Islamic Mode & Show Tasbih are enabled) */}
            {showTasbih ? (
              <div data-tour="sidebar-tasbih" className={`rounded-[var(--nz-radius-md)] bg-nz-surface border border-nz-outline-variant/75 flex flex-col shrink-0 ${
                isTightOrMicro
                  ? 'p-1.5 gap-1'
                  : isCompactOrTight
                    ? 'p-2 gap-1'
                    : 'p-2.5 gap-1.5'
              }`}>
                {!isMicro && (
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-label text-[11px] font-semibold text-nz-primary tracking-wider uppercase truncate">
                      {t.tasbih.title}
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      {isTightOrMicro && (
                        <button
                          type="button"
                          onClick={() => setTasbihTarget(getNextTasbihTarget(data.tasbih.target))}
                          aria-describedby="nz-sidebar-tooltip"
                          data-sidebar-tooltip={isAr ? 'تغيير الهدف (٣٣ / ٩٩ / ١٠٠)' : 'Cycle target (33 / 99 / 100)'}
                          className="nz-link-pill px-1.5 py-0.5 font-mono text-[11.5px] font-semibold tabular-nums"
                        >
                          <span className={tasbihComplete ? 'text-gold' : 'text-nz-on-surface'}>{data.tasbih.count}</span>
                          <span className="text-nz-on-surface-variant">/{data.tasbih.target}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={resetTasbih}
                        aria-label={t.tasbih.reset}
                        aria-describedby="nz-sidebar-tooltip"
                        data-sidebar-tooltip={t.tasbih.reset}
                        className="nz-icon-btn-danger nz-icon-spin inline-flex items-center justify-center w-5 h-5 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant"
                      >
                        <Icon name="refresh" size={12.5} />
                      </button>
                    </div>
                  </div>
                )}

                {/* Clear bordered dhikr phrase stepper with optional dots */}
                <div className={`flex flex-col ${isCompactOrTight ? 'gap-1' : 'gap-1.5'}`}>
                  <div className="flex items-center gap-1">
                    <div className={`flex-1 min-w-0 flex items-center justify-between gap-0.5 rounded-[var(--nz-radius)] bg-nz-surface-low border border-nz-outline-variant/80 ${
                      isCompactOrTight ? 'p-0.5' : 'p-1'
                    }`}>
                      <button
                        type="button"
                        onClick={() => cycleTasbihPhrase(-1)}
                        aria-label={isAr ? 'الذكر السابق' : 'Previous dhikr phrase'}
                        aria-describedby="nz-sidebar-tooltip"
                        data-sidebar-tooltip={isAr ? 'الذكر السابق' : 'Previous dhikr'}
                        className={`nz-icon-btn nz-icon-nudge-start ${isTightOrMicro ? 'w-5 h-5' : 'w-6 h-6'} rounded-[var(--nz-radius-sm)] border border-transparent inline-flex items-center justify-center text-nz-on-surface-variant shrink-0`}
                      >
                        <Icon name="chevron_left" size={isTightOrMicro ? 12 : 14} />
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleTasbihPhrase(1)}
                        aria-describedby="nz-sidebar-tooltip"
                        data-sidebar-tooltip={isAr ? `${phrase.ar} — ${phrase.en}` : `${phrase.en} — ${phrase.meaning}`}
                        className="group flex-1 min-w-0 text-center px-1 py-0.5 rounded-[var(--nz-radius-sm)] hover:bg-nz-surface-high/65 transition-colors truncate focus:outline-none"
                      >
                        <span
                          className={`block truncate text-nz-on-surface group-hover:text-nz-primary transition-colors ${
                            isAr
                              ? `font-arabic ${isTightOrMicro ? 'text-[12.5px]' : 'text-[14px]'} leading-tight`
                              : `font-label ${isTightOrMicro ? 'text-[11px]' : 'text-[12px]'} font-semibold`
                          }`}
                        >
                          {isAr ? phrase.ar : phrase.en}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleTasbihPhrase(1)}
                        aria-label={isAr ? 'الذكر التالي' : 'Next dhikr phrase'}
                        aria-describedby="nz-sidebar-tooltip"
                        data-sidebar-tooltip={isAr ? 'الذكر التالي' : 'Next dhikr'}
                        className={`nz-icon-btn nz-icon-nudge-end ${isTightOrMicro ? 'w-5 h-5' : 'w-6 h-6'} rounded-[var(--nz-radius-sm)] border border-transparent inline-flex items-center justify-center text-nz-on-surface-variant shrink-0`}
                      >
                        <Icon name="chevron_right" size={isTightOrMicro ? 12 : 14} />
                      </button>
                    </div>
                    {isMicro && (
                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => setTasbihTarget(getNextTasbihTarget(data.tasbih.target))}
                          aria-describedby="nz-sidebar-tooltip"
                          data-sidebar-tooltip={isAr ? 'تغيير الهدف (٣٣ / ٩٩ / ١٠٠)' : 'Cycle target (33 / 99 / 100)'}
                          className="nz-link-pill px-1 py-0.5 font-mono text-[11px] font-semibold tabular-nums"
                        >
                          <span className={tasbihComplete ? 'text-gold' : 'text-nz-on-surface'}>{data.tasbih.count}</span>
                          <span className="text-nz-on-surface-variant">/{data.tasbih.target}</span>
                        </button>
                        <button
                          type="button"
                          onClick={resetTasbih}
                          aria-label={t.tasbih.reset}
                          aria-describedby="nz-sidebar-tooltip"
                          data-sidebar-tooltip={t.tasbih.reset}
                          className="nz-icon-btn-danger nz-icon-spin inline-flex items-center justify-center w-5 h-5 rounded-[var(--nz-radius-sm)] border border-transparent text-nz-on-surface-variant"
                        >
                          <Icon name="refresh" size={12} />
                        </button>
                      </div>
                    )}
                  </div>

                  {!isCompactOrTight && (
                    <div className="flex items-center justify-center gap-1.5 flex-wrap" role="tablist" aria-label={isAr ? 'عبارات الذكر' : 'Dhikr phrases'}>
                      {allDhikrPhrases.map((item, idx) => {
                        const active = idx === data.tasbih.phraseIndex % allDhikrPhrases.length;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            aria-label={data.preferences.language === 'ar' ? item.ar : item.en}
                            aria-describedby="nz-sidebar-tooltip"
                            data-sidebar-tooltip={`${item.en} (${item.meaning})`}
                            onClick={() => setTasbihPhrase(idx)}
                            className={`h-1.5 rounded-full transition-all duration-150 hover:scale-125 active:scale-95 ${
                              active ? 'w-4 bg-nz-primary' : 'w-1.5 bg-nz-outline-variant hover:bg-nz-primary/70'
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>

                {!isTightOrMicro && (
                  <div className="flex items-baseline justify-between gap-2">
                    <span
                      key={tasbihTapSeq > 0 ? `expanded-${tasbihTapSeq}` : 'expanded-init'}
                      className={`font-display leading-none tabular-nums ${
                        isCompactOrTight ? 'text-[18px]' : 'text-[22px]'
                      } ${
                        tasbihComplete ? 'text-gold' : 'text-nz-on-surface'
                      } ${tasbihTapSeq > 0 ? 'nz-tasbih-pop' : ''}`}
                    >
                      {data.tasbih.count}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTasbihTarget(getNextTasbihTarget(data.tasbih.target))}
                      aria-describedby="nz-sidebar-tooltip"
                      data-sidebar-tooltip={isAr ? 'تغيير الهدف (٣٣ / ٩٩ / ١٠٠)' : 'Cycle target (33 / 99 / 100)'}
                      className="nz-link-pill px-1.5 py-0.5 -me-1 font-mono text-[12px] text-nz-on-surface-variant hover:text-nz-primary tabular-nums"
                    >
                      / {data.tasbih.target}
                    </button>
                  </div>
                )}

                <div className="w-full h-1 rounded-full bg-nz-surface-highest overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-150 ${
                      tasbihComplete ? 'bg-gold nz-bar-shimmer' : 'bg-nz-primary'
                    }`}
                    style={{ width: `${tasbihPercent}%` }}
                  />
                </div>
                <div className="relative">
                  {tasbihTapSeq > 0 && (
                    <span
                      key={`expanded-plus-${tasbihTapSeq}`}
                      aria-hidden="true"
                      className={`nz-float-plus-one ${tasbihComplete ? 'is-gold' : ''}`}
                    >
                      +1
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={handleTapTasbih}
                    data-complete={tasbihComplete}
                    aria-label={isAr ? `${t.tasbih.count} (${data.tasbih.count} من ${data.tasbih.target})` : `${t.tasbih.count} (${data.tasbih.count} of ${data.tasbih.target})`}
                    className={`group nz-tasbih-btn w-full ${
                      heightTier === 'micro'
                        ? 'h-[26px]'
                        : heightTier === 'tight'
                          ? 'h-[28px]'
                          : heightTier === 'compact'
                            ? 'h-[32px]'
                            : 'h-[38px]'
                    } px-2 rounded-[var(--nz-radius)] flex items-center justify-between whitespace-nowrap`}
                  >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className={`nz-tasbih-emblem ${isTightOrMicro ? 'w-[20px] h-[20px]' : isCompactOrTight ? 'w-[22px] h-[22px]' : 'w-[26px] h-[26px]'} rounded-[var(--nz-radius-sm)] flex items-center justify-center shrink-0`}>
                      <SidebarIcon name="tasbih" size={isTightOrMicro ? 13 : 15} />
                    </span>
                    <span className={`font-label ${isTightOrMicro ? 'text-[11.5px]' : 'text-[12.5px]'} font-semibold truncate`}>
                      {t.tasbih.count}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 shrink-0 pe-0.5" aria-hidden="true">
                    {tasbihComplete ? (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" className="text-gold">
                        <path
                          d="M5 12.5L9.5 17L19 7.5"
                          stroke="currentColor"
                          strokeWidth="2.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <span className="font-mono text-[10.5px] font-medium text-nz-on-surface-variant/75 group-hover:text-nz-primary transition-colors">
                        T
                      </span>
                    )}
                  </span>
                </button>
                </div>
              </div>
            ) : (
              <div />
            )}

            {/* Quick Access: strictly 3 controls (Islamic Mode, Theme Dark/Light, Notifications) */}
            <div data-tour="sidebar-quick-access" className={`rounded-[var(--nz-radius-md)] bg-nz-surface border border-nz-outline-variant/75 flex flex-col mt-auto shrink-0 ${
              isTightOrMicro
                ? 'p-1.5 gap-1'
                : isCompactOrTight
                  ? 'p-2 gap-1'
                  : 'p-2.5 gap-2'
            }`}>
              {!isMicro && (
                <div className="flex items-center justify-between">
                  <span className="font-label text-[11px] font-semibold text-nz-on-surface-variant tracking-wider uppercase">
                    {t.quickAccess.title}
                  </span>
                  <SidebarIcon name="quick-access" size={isTightOrMicro ? 13 : 15} className="text-nz-primary" />
                </div>
              )}

              <div className={`flex flex-col ${isMicro ? 'gap-0.5' : isCompactOrTight ? 'gap-1' : 'gap-1.5'}`}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={data.preferences.islamicMode}
                  onClick={handleToggleIslamic}
                  className={`nz-switch-row flex items-center justify-between gap-2 text-start w-full px-1.5 ${
                    isCompactOrTight ? 'py-0.5' : 'py-1'
                  } -mx-1.5 rounded-[var(--nz-radius-sm)]`}
                >
                  <span className={`font-body ${isMicro ? 'text-[11.5px]' : 'text-[12.5px]'} truncate ${
                    confirmIslamicOff ? 'text-gold font-medium' : 'text-nz-on-surface'
                  }`}>
                    {confirmIslamicOff
                      ? (isAr ? 'اضغط مجدداً للإخفاء' : 'Tap again to remove')
                      : t.quickAccess.islamicMode}
                  </span>
                  <span
                    data-checked={data.preferences.islamicMode}
                    data-tone={confirmIslamicOff ? 'gold' : undefined}
                    className="nz-switch-track nz-switch-track-sm w-8 h-4 shrink-0"
                  >
                    <span className="nz-switch-knob w-3 h-3" />
                  </span>
                </button>

                <div className="flex items-center justify-between gap-1">
                  <span className={`font-body ${isMicro ? 'text-[11.5px]' : 'text-[12.5px]'} text-nz-on-surface truncate`}>
                    {t.quickAccess.theme}
                  </span>
                  <div
                    className="nz-seg-group grid-cols-2 shrink-0 min-w-[78px]"
                    role="group"
                    aria-label={data.preferences.language === 'ar' ? 'المظهر' : 'Theme'}
                  >
                    <span
                      aria-hidden="true"
                      className={`nz-seg-thumb w-[calc(50%-2px)] ${
                        data.preferences.theme === 'light' ? 'translate-x-full rtl:-translate-x-full' : 'translate-x-0'
                      }`}
                    />
                    <button
                      type="button"
                      aria-pressed={data.preferences.theme === 'dark'}
                      onClick={() => switchThemeMode('dark')}
                      className={`nz-seg-btn px-2 py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[11px] leading-none text-center ${
                        data.preferences.theme === 'dark' ? 'text-nz-primary font-semibold' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                      }`}
                    >
                      {t.quickAccess.dark}
                    </button>
                    <button
                      type="button"
                      aria-pressed={data.preferences.theme === 'light'}
                      onClick={() => switchThemeMode('light')}
                      className={`nz-seg-btn px-2 py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[11px] leading-none text-center ${
                        data.preferences.theme === 'light' ? 'text-nz-primary font-semibold' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                      }`}
                    >
                      {t.quickAccess.light}
                    </button>
                  </div>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={data.preferences.notificationsEnabled}
                  onClick={handleToggleNotifications}
                  className={`nz-switch-row flex items-center justify-between gap-2 text-start w-full px-1.5 ${
                    isCompactOrTight ? 'py-0.5' : 'py-1'
                  } -mx-1.5 rounded-[var(--nz-radius-sm)]`}
                >
                  <span className={`font-body ${isMicro ? 'text-[11.5px]' : 'text-[12.5px]'} text-nz-on-surface truncate`}>
                    {t.quickAccess.notifications}
                  </span>
                  <span
                    data-checked={data.preferences.notificationsEnabled}
                    className="nz-switch-track nz-switch-track-sm w-8 h-4 shrink-0"
                  >
                    <span className="nz-switch-knob w-3 h-3" />
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className={`flex flex-col items-center border-t border-nz-outline-variant/60 flex-1 min-h-0 ${
            isTightOrMicro ? 'gap-1.5 pt-2' : 'gap-2 pt-3'
          }`}>
            {tasbihQuickButton}
            <button
              type="button"
              onClick={() => {
                setSidebarCollapsed(false);
                setResponsiveExpanded(true);
              }}
              aria-label={isAr ? 'توسيع القائمة الجانبية' : 'Expand sidebar'}
              aria-describedby="nz-sidebar-tooltip"
              data-sidebar-tooltip={isAr ? 'توسيع القائمة الجانبية' : 'Expand sidebar'}
              className="nz-icon-btn w-8 h-8 mt-auto rounded-[var(--nz-radius)] border border-transparent text-nz-on-surface-variant flex items-center justify-center"
            >
              <SidebarIcon name="expand" size={18} className="rtl:rotate-180" />
            </button>
          </div>
        )}

        {/* Bottom Controls: EN/عربي, Ask Nazmli -> Planner Assistant, Preferences */}
        <div className={`flex flex-col ${isTightOrMicro ? 'gap-0.5 pt-1' : isCompactOrTight ? 'gap-1 pt-1.5' : 'gap-1 pt-2'} border-t border-nz-outline-variant/60 shrink-0`}>
          {!isSidebarCollapsed && (
            <div className="flex items-center gap-1.5">
              <div className="nz-seg-group flex-1 min-w-0 grid-cols-2 bg-nz-surface" role="group" aria-label={data.preferences.language === 'ar' ? 'اللغة' : 'Language'}>
                <span
                  aria-hidden="true"
                  className={`nz-seg-thumb w-[calc(50%-2px)] ${
                    data.preferences.language === 'ar' ? 'translate-x-full rtl:-translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  aria-pressed={data.preferences.language === 'en'}
                  onClick={() => updatePreferences({ language: 'en' })}
                  className={`nz-seg-btn ${isTightOrMicro ? 'py-0.5 text-[11px]' : 'py-1 text-[12px]'} rounded-[var(--nz-radius-sm)] font-label font-semibold ${
                    data.preferences.language === 'en' ? 'text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  aria-pressed={data.preferences.language === 'ar'}
                  onClick={() => updatePreferences({ language: 'ar' })}
                  className={`nz-seg-btn ${isTightOrMicro ? 'py-0.5 text-[12.5px]' : 'py-1 text-[14px]'} rounded-[var(--nz-radius-sm)] font-arabic leading-none ${
                    data.preferences.language === 'ar' ? 'text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  عربي
                </button>
              </div>
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                aria-label={isAr ? 'طي القائمة الجانبية' : 'Collapse sidebar'}
                aria-describedby="nz-sidebar-tooltip"
                data-sidebar-tooltip={isAr ? 'طي القائمة الجانبية' : 'Collapse sidebar'}
                className={`nz-icon-btn ${isTightOrMicro ? 'w-[26px] h-[26px]' : 'w-[30px] h-[30px]'} shrink-0 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/80 text-nz-on-surface-variant flex items-center justify-center`}
              >
                <SidebarIcon name="expand" size={isTightOrMicro ? 15 : 18} className="rotate-180 rtl:rotate-0" />
              </button>
            </div>
          )}

          <button
            type="button"
            data-tour="sidebar-ask"
            onClick={focusPlannerAssistant}
            data-active={activeView === 'planner'}
            aria-label={t.askNazmli}
            aria-describedby="nz-sidebar-tooltip"
            data-sidebar-tooltip={isSidebarCollapsed ? t.askNazmli : (isAr ? 'الانتقال إلى اسأل نظملي في المخطط' : 'Jump to Ask Nazmli in Planner')}
            className={`group nz-ask-trigger ${isCompactOrTight ? 'mt-0.5' : 'mt-1'} flex items-center rounded-[var(--nz-radius)] whitespace-nowrap ${
              isSidebarCollapsed
                ? 'w-10 h-10 mx-auto justify-center px-0'
                : `w-full ${
                    heightTier === 'micro'
                      ? 'h-[26px]'
                      : heightTier === 'tight'
                        ? 'h-[30px]'
                        : heightTier === 'compact'
                          ? 'h-[34px]'
                          : 'h-[38px]'
                  } justify-between px-2`
            }`}
          >
            <span className={`flex items-center min-w-0 ${isSidebarCollapsed ? 'justify-center' : 'gap-2'}`}>
              <span className={`nz-ask-emblem ${isTightOrMicro ? 'w-[20px] h-[20px]' : isCompactOrTight ? 'w-[22px] h-[22px]' : 'w-[26px] h-[26px]'} rounded-[var(--nz-radius-sm)] flex items-center justify-center shrink-0`}>
                <SidebarIcon name="ask" size={isTightOrMicro ? 13 : 16} />
              </span>
              {!isSidebarCollapsed && (
                <span className={`font-label ${isTightOrMicro ? 'text-[12px]' : 'text-[13px]'} font-semibold truncate text-nz-on-surface group-hover:text-nz-primary transition-colors`}>
                  {t.askNazmli}
                </span>
              )}
            </span>
            {!isSidebarCollapsed && (
              <span className="flex items-center gap-1.5 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-gold/85" aria-hidden="true" />
                <Icon
                  name="arrow_forward"
                  size={13}
                  strokeWidth={2.2}
                  className="text-nz-primary/80 group-hover:text-nz-primary transition-transform duration-150 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
                />
              </span>
            )}
          </button>

          <div className={`${isTightOrMicro ? 'pt-0.5 mt-0.5' : 'pt-1.5 mt-1'} border-t border-nz-outline-variant/50`}>
            <button
              type="button"
              data-tour="sidebar-prefs"
              onClick={() => setActiveView('preferences')}
              aria-current={activeView === 'preferences' ? 'page' : undefined}
              aria-describedby={isSidebarCollapsed ? 'nz-sidebar-tooltip' : undefined}
              data-sidebar-tooltip={isSidebarCollapsed ? t.nav.preferences : undefined}
              className={`group nz-nav-glow ${
                heightTier === 'micro'
                  ? 'h-[24px]'
                  : heightTier === 'tight'
                    ? 'h-[27px]'
                    : heightTier === 'compact'
                      ? 'h-[30px]'
                      : 'h-[34px]'
              } w-full flex items-center ${
                isSidebarCollapsed ? 'justify-center px-0' : 'justify-start px-3'
              } rounded-[var(--nz-radius)] whitespace-nowrap overflow-hidden ${
                activeView === 'preferences'
                  ? 'bg-nz-surface-highest text-nz-primary nz-active-glow'
                  : 'text-nz-on-surface-variant hover:bg-nz-surface hover:text-nz-on-surface'
              }`}
            >
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <SidebarIcon
                  name="preferences"
                  active={activeView === 'preferences'}
                  size={19}
                  className={`shrink-0 transition-transform duration-150 group-hover:rotate-[18deg] ${
                    activeView === 'preferences' ? '' : 'text-nz-on-surface'
                  }`}
                />
              </span>
              <span
                className={`font-label text-[13px] font-medium truncate overflow-hidden transition-[opacity,max-width,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isSidebarCollapsed
                    ? 'opacity-0 max-w-0 ms-0 pointer-events-none'
                    : 'opacity-100 max-w-[160px] ms-2'
                }`}
              >
                {t.nav.preferences}
              </span>
            </button>
          </div>
        </div>
      </div>
      </div>
      {sidebarTooltip &&
        createPortal(
          <span
            id="nz-sidebar-tooltip"
            role="tooltip"
            className="nz-tooltip-in fixed z-[1000] max-w-[220px] px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface-high text-nz-on-surface font-label text-label-sm font-medium leading-snug shadow-[0_6px_18px_rgba(0,0,0,0.14)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.35)] pointer-events-none"
            style={{
              top: sidebarTooltip.top,
              left: sidebarTooltip.left,
            }}
          >
            {sidebarTooltip.label}
          </span>,
          document.body
        )}
    </aside>
  );
}
