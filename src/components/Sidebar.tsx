import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import type { FocusEvent, MouseEvent } from 'react';
import { useNazmli } from '../context/NazmliContext';
import type { ViewId } from '../types/nazmli';
import { getT } from '../utils/i18n';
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
  const autoCollapsed = viewportSize.width <= 1024 || viewportSize.height <= 820;
  const compactContent = viewportSize.height <= 820;
  const isSidebarCollapsed = sidebarCollapsed || (autoCollapsed && !responsiveExpanded);
  const hideSidebar = viewportSize.width <= 440 || viewportSize.height <= 500;

  const getTooltipTarget = (target: EventTarget | null) => {
    if (!(target instanceof Element)) return null;
    return target.closest<HTMLElement>('[data-sidebar-tooltip]');
  };

  const showSidebarTooltip = (target: HTMLElement | null) => {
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
    const isCollapsed = sidebarRect !== undefined && sidebarRect.width <= 80;
    setSidebarTooltip({
      label,
      top: rect.top + rect.height / 2,
      left: isRtl
        ? (isCollapsed ? sidebarRect.left : rect.left) - 8
        : (isCollapsed ? sidebarRect.right : rect.right) + 8,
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

  useEffect(() => {
    if (!confirmIslamicOff) return;
    const id = window.setTimeout(() => setConfirmIslamicOff(false), 3500);
    return () => window.clearTimeout(id);
  }, [confirmIslamicOff]);

  useEffect(() => {
    const updateViewportSize = () => {
      setResponsiveExpanded(false);
      setViewportSize((current) => {
        const next = { width: window.innerWidth, height: window.innerHeight };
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

  const tasbihQuickButton = data.preferences.islamicMode ? (
    <button
      type="button"
      onClick={tapTasbih}
      aria-label={isAr ? `التسبيح: ${data.tasbih.count}/${data.tasbih.target}` : `Tasbih: ${data.tasbih.count}/${data.tasbih.target}`}
      aria-describedby="nz-sidebar-tooltip"
      data-sidebar-tooltip={isAr ? `التسبيح: ${data.tasbih.count}/${data.tasbih.target}` : `Tasbih: ${data.tasbih.count}/${data.tasbih.target}`}
      className="w-10 h-10 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-primary/40 text-nz-primary font-mono text-[18px] font-semibold tabular-nums hover:bg-nz-primary hover:text-nz-on-primary transition-colors"
    >
      {data.tasbih.count}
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
      onMouseOver={handleSidebarMouseOver}
      onMouseOut={handleSidebarMouseOut}
      onFocusCapture={handleSidebarFocus}
      onBlurCapture={handleSidebarBlur}
      className={`relative z-20 h-full bg-nz-surface-low border-e border-nz-outline-variant/70 transition-[width] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] shrink-0 flex flex-col overflow-hidden ${
        isSidebarCollapsed ? 'w-[68px]' : 'w-[216px] xl:w-[238px] 2xl:w-[256px]'
      }`}
    >
      {/* Pinned brand header — icon center stays locked at exactly 34px in both expanded and collapsed states */}
      <div className={`wails-drag-region shrink-0 h-[56px] flex items-center justify-center select-none ${
        isSidebarCollapsed ? 'px-1' : 'px-2.5'
      }`}>
        <button
          type="button"
          onClick={() => setActiveView('home')}
          aria-label={isAr ? 'نظملي — الرئيسية' : 'Nazmli — Home'}
          aria-describedby="nz-sidebar-tooltip"
          data-sidebar-tooltip={isAr ? 'نظملي — الرئيسية' : 'Nazmli — Home'}
          className={`wails-no-drag group h-[40px] ${
            isSidebarCollapsed ? 'w-6 px-0' : 'w-full px-3'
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
            aria-hidden={isSidebarCollapsed || compactContent}
            className={`flex items-center overflow-hidden transition-[opacity,max-width,margin,transform] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
              isSidebarCollapsed || compactContent
                ? 'opacity-0 max-w-0 ms-0 -translate-x-1 rtl:translate-x-1 pointer-events-none'
                : 'opacity-100 max-w-[140px] ms-2.5 translate-x-0'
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
        className={`shrink-0 h-px bg-nz-outline-variant/40 transition-[margin] duration-250 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isSidebarCollapsed ? 'mx-3.5' : 'mx-5'
        }`}
      />

      <div className="wails-no-drag flex-1 min-h-0 overflow-hidden px-2.5 pb-2 pt-2.5 flex flex-col justify-between gap-2">
        {/* Top uncategorized primary navigation with counts & live running Focus pill */}
        <nav aria-label={isAr ? 'القائمة الرئيسية' : 'Primary Navigation'} className="flex flex-col gap-0.5 shrink-0">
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
                className={`group nz-nav-glow h-[34px] w-full flex items-center ${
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
                      size={20}
                      className={`shrink-0 transition-transform duration-150 group-hover:scale-[1.06] ${
                        active ? '' : 'text-nz-on-surface'
                      }`}
                    />
                  </span>
                  <span
                    className={`font-label text-[13px] font-medium truncate overflow-hidden transition-[opacity,max-width,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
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
                    <span className="w-1.5 h-1.5 rounded-full bg-nz-primary" />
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

        {/* Middle: Tasbih counter + Quick Access anchored at bottom of middle space */}
        {!isSidebarCollapsed && !compactContent ? (
          <div className="flex flex-col justify-between gap-2 flex-1 pt-2 border-t border-nz-outline-variant/60">
            {/* Tasbih Widget (shown when Islamic Mode is enabled) */}
            {data.preferences.islamicMode ? (
              <div className="p-2.5 rounded-[var(--nz-radius-md)] bg-nz-surface border border-nz-outline-variant/75 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-label text-[11px] font-semibold text-nz-primary tracking-wider uppercase truncate">
                    {t.tasbih.title}
                  </span>
                  <button
                    type="button"
                    onClick={resetTasbih}
                    aria-label={t.tasbih.reset}
                    aria-describedby="nz-sidebar-tooltip"
                    data-sidebar-tooltip={t.tasbih.reset}
                    className="inline-flex items-center justify-center w-6 h-6 rounded-[var(--nz-radius-sm)] text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface-high transition-colors"
                  >
                    <Icon name="refresh" size={13} />
                  </button>
                </div>

                {/* Clear bordered dhikr phrase stepper with dots */}
                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between gap-1 p-1 rounded-[var(--nz-radius)] bg-nz-surface-low border border-nz-outline-variant/80">
                    <button
                      type="button"
                      onClick={() => cycleTasbihPhrase(-1)}
                      aria-label={isAr ? 'الذكر السابق' : 'Previous dhikr phrase'}
                      aria-describedby="nz-sidebar-tooltip"
                      data-sidebar-tooltip={isAr ? 'الذكر السابق' : 'Previous dhikr'}
                      className="w-6 h-6 rounded-[var(--nz-radius-sm)] inline-flex items-center justify-center text-nz-on-surface-variant hover:text-nz-primary hover:bg-nz-surface-high transition-colors shrink-0"
                    >
                      <Icon name="chevron_left" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleTasbihPhrase(1)}
                      aria-describedby="nz-sidebar-tooltip"
                      data-sidebar-tooltip={isAr ? `${phrase.ar} — ${phrase.en}` : `${phrase.en} — ${phrase.meaning}`}
                      className="flex-1 min-w-0 text-center px-0.5 truncate focus:outline-none"
                    >
                      <span
                        className={`block truncate text-nz-on-surface ${
                          isAr
                            ? 'font-arabic text-[14px] leading-tight'
                            : 'font-label text-[12px] font-semibold'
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
                      className="w-6 h-6 rounded-[var(--nz-radius-sm)] inline-flex items-center justify-center text-nz-on-surface-variant hover:text-nz-primary hover:bg-nz-surface-high transition-colors shrink-0"
                    >
                      <Icon name="chevron_right" size={14} />
                    </button>
                  </div>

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
                          className={`h-1.5 rounded-full transition-all ${
                            active ? 'w-4 bg-nz-primary' : 'w-1.5 bg-nz-outline-variant hover:bg-nz-primary/60'
                          }`}
                        />
                      );
                    })}
                  </div>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-display text-[22px] leading-none text-nz-on-surface tabular-nums">
                    {data.tasbih.count}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const next = data.tasbih.target === 33 ? 99 : data.tasbih.target === 99 ? 100 : 33;
                      setTasbihTarget(next);
                    }}
                    aria-describedby="nz-sidebar-tooltip"
                    data-sidebar-tooltip={isAr ? 'تغيير الهدف (٣٣ / ٩٩ / ١٠٠)' : 'Cycle target (33 / 99 / 100)'}
                    className="font-mono text-[12px] text-nz-on-surface-variant hover:text-nz-primary tabular-nums transition-colors"
                  >
                    / {data.tasbih.target}
                  </button>
                </div>
                <div className="w-full h-1 rounded-full bg-nz-surface-highest overflow-hidden">
                  <div
                    className="h-full rounded-full bg-nz-primary transition-all duration-150"
                    style={{ width: `${Math.min(100, Math.round((data.tasbih.count / Math.max(1, data.tasbih.target)) * 100))}%` }}
                  />
                </div>
                <button
                  type="button"
                  onClick={tapTasbih}
                  className="nz-glow-chip w-full py-1 px-3 rounded-[var(--nz-radius)] bg-nz-surface-low border border-nz-primary/40 hover:bg-nz-primary hover:text-nz-on-primary text-nz-primary font-label text-[12px] font-semibold flex items-center justify-center gap-1"
                >
                  <Icon name="add" size={13} />
                  <span>{t.tasbih.count}</span>
                </button>
              </div>
            ) : (
              <div />
            )}

            {/* Quick Access: strictly 3 controls (Islamic Mode, Theme Dark/Light, Notifications) */}
            <div className="p-2.5 rounded-[var(--nz-radius-md)] bg-nz-surface border border-nz-outline-variant/75 flex flex-col gap-2 mt-auto">
              <div className="flex items-center justify-between">
                <span className="font-label text-[11px] font-semibold text-nz-on-surface-variant tracking-wider uppercase">
                  {t.quickAccess.title}
                </span>
                <SidebarIcon name="quick-access" size={15} className="text-nz-primary" />
              </div>

              <div className="flex flex-col gap-1.5">
                <div className="flex flex-col gap-1">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={data.preferences.islamicMode}
                    onClick={handleToggleIslamic}
                    className="flex items-center justify-between gap-2 text-start w-full"
                  >
                    <span className="font-body text-[12.5px] text-nz-on-surface truncate">
                      {t.quickAccess.islamicMode}
                    </span>
                    <span
                      data-checked={data.preferences.islamicMode}
                      data-tone={confirmIslamicOff ? 'gold' : undefined}
                      className="nz-switch-track nz-switch-track-sm w-8 h-4"
                    >
                      <span className="nz-switch-knob w-3 h-3" />
                    </span>
                  </button>
                  {confirmIslamicOff && (
                    <button
                      type="button"
                      onClick={handleToggleIslamic}
                      className="text-start font-label text-[11px] text-gold hover:underline"
                    >
                      {data.preferences.language === 'ar' ? 'اضغط مرة أخرى للإخفاء' : 'Tap again to remove'}
                    </button>
                  )}
                </div>

                <div className="flex items-center justify-between gap-1">
                  <span className="font-body text-[12.5px] text-nz-on-surface truncate">
                    {t.quickAccess.theme}
                  </span>
                  <div
                    className="nz-seg-group grid-cols-2 shrink-0 min-w-[92px]"
                    role="group"
                    aria-label="Theme"
                  >
                    <span
                      aria-hidden="true"
                      className={`nz-seg-thumb w-[calc(50%-2px)] ${
                        data.preferences.theme === 'light' ? 'translate-x-full rtl:-translate-x-full' : 'translate-x-0'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => switchThemeMode('dark')}
                      className={`nz-seg-btn px-2 py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[11px] leading-none text-center ${
                        data.preferences.theme === 'dark' ? 'text-nz-primary font-semibold' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                      }`}
                    >
                      {t.quickAccess.dark}
                    </button>
                    <button
                      type="button"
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
                  className="flex items-center justify-between gap-2 text-start"
                >
                  <span className="font-body text-[12.5px] text-nz-on-surface truncate">
                    {t.quickAccess.notifications}
                  </span>
                  <span
                    data-checked={data.preferences.notificationsEnabled}
                    className="nz-switch-track nz-switch-track-sm w-8 h-4"
                  >
                    <span className="nz-switch-knob w-3 h-3" />
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : isSidebarCollapsed ? (
          <div className="flex flex-col items-center gap-2 pt-3 border-t border-nz-outline-variant/60 flex-1">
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
              className="w-8 h-8 mt-auto rounded-[var(--nz-radius)] text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface flex items-center justify-center"
            >
              <SidebarIcon name="expand" size={18} className="rtl:rotate-180" />
            </button>
          </div>
        ) : (
          <div className="flex-1 min-h-0 flex flex-col items-center">
            {compactContent && (
              <>
                {tasbihQuickButton}
                <button
                  type="button"
                  onClick={() => {
                    setSidebarCollapsed(true);
                    setResponsiveExpanded(false);
                  }}
                  aria-label={isAr ? 'طي القائمة الجانبية' : 'Collapse sidebar'}
                  aria-describedby="nz-sidebar-tooltip"
                  data-sidebar-tooltip={isAr ? 'طي القائمة الجانبية' : 'Collapse sidebar'}
                  className="w-8 h-8 mt-auto rounded-[var(--nz-radius)] text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface flex items-center justify-center"
                >
                  <SidebarIcon name="expand" size={18} className="rotate-180 rtl:rotate-0" />
                </button>
              </>
            )}
          </div>
        )}

        {/* Bottom Controls: EN/عربي, Ask Nazmli -> Planner Assistant, Preferences */}
        <div className="flex flex-col gap-1 pt-2 border-t border-nz-outline-variant/60 shrink-0">
          {!isSidebarCollapsed && !compactContent && (
            <div className="flex items-center gap-1.5">
              <div className="nz-seg-group flex-1 min-w-0 grid-cols-2 bg-nz-surface" role="group" aria-label="Language">
                <span
                  aria-hidden="true"
                  className={`nz-seg-thumb w-[calc(50%-2px)] ${
                    data.preferences.language === 'ar' ? 'translate-x-full rtl:-translate-x-full' : 'translate-x-0'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => updatePreferences({ language: 'en' })}
                  className={`nz-seg-btn py-1 rounded-[var(--nz-radius-sm)] font-label text-[12px] font-semibold ${
                    data.preferences.language === 'en' ? 'text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => updatePreferences({ language: 'ar' })}
                  className={`nz-seg-btn py-1 rounded-[var(--nz-radius-sm)] font-arabic text-[14px] leading-none ${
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
                className="w-[30px] h-[30px] shrink-0 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant/80 text-nz-on-surface-variant hover:text-nz-primary hover:border-nz-primary/40 hover:bg-nz-surface-high flex items-center justify-center transition-colors"
              >
                <SidebarIcon name="expand" size={18} className="rotate-180 rtl:rotate-0" />
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={focusPlannerAssistant}
            aria-describedby="nz-sidebar-tooltip"
            data-sidebar-tooltip={isSidebarCollapsed ? t.askNazmli : (isAr ? 'الانتقال إلى مساعد نظملي في المخطط' : 'Jump to Nazmli Assistant in Planner')}
            className={`group nz-btn-glow w-full h-[36px] mt-1 flex items-center ${
              isSidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3'
            } rounded-[var(--nz-radius)] bg-nz-primary text-nz-on-primary font-semibold whitespace-nowrap overflow-hidden`}
          >
            <span className="flex items-center min-w-0">
              <span className="w-6 h-6 flex items-center justify-center shrink-0">
                <SidebarIcon name="ask" size={18} className="shrink-0 text-nz-on-primary" />
              </span>
              <span
                className={`font-label text-[13px] font-semibold truncate overflow-hidden transition-[opacity,max-width,margin] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  isSidebarCollapsed
                    ? 'opacity-0 max-w-0 ms-0 pointer-events-none'
                    : 'opacity-100 max-w-[140px] ms-2'
                }`}
              >
                {t.askNazmli}
              </span>
            </span>
            {!isSidebarCollapsed && (
              <Icon
                name="arrow_forward"
                size={14}
                strokeWidth={2.2}
                className="shrink-0 opacity-80 transition-transform duration-150 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
              />
            )}
          </button>

          <div className="pt-1.5 mt-1 border-t border-nz-outline-variant/50">
            <button
              type="button"
              onClick={() => setActiveView('preferences')}
              aria-current={activeView === 'preferences' ? 'page' : undefined}
              aria-describedby={isSidebarCollapsed ? 'nz-sidebar-tooltip' : undefined}
              data-sidebar-tooltip={isSidebarCollapsed ? t.nav.preferences : undefined}
              className={`group nz-nav-glow h-[34px] w-full flex items-center ${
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
                    : 'opacity-100 max-w-[140px] ms-2'
                }`}
              >
                {t.nav.preferences}
              </span>
            </button>
          </div>
        </div>
      </div>
      {sidebarTooltip &&
        createPortal(
          <span
            id="nz-sidebar-tooltip"
            role="tooltip"
            className="fixed z-[1000] max-w-[220px] px-2.5 py-1.5 rounded-[var(--nz-radius-sm)] border border-nz-outline-variant bg-nz-surface-high text-nz-on-surface font-label text-label-sm font-medium leading-snug shadow-[0_6px_18px_rgba(0,0,0,0.35)] pointer-events-none"
            style={{
              top: sidebarTooltip.top,
              left: sidebarTooltip.left,
              transform: sidebarTooltip.isRtl ? 'translate(-100%, -50%)' : 'translateY(-50%)',
            }}
          >
            {sidebarTooltip.label}
          </span>,
          document.body
        )}
    </aside>
  );
}
