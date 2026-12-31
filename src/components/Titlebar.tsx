import { useEffect, useMemo, useRef, useState } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { getT } from '../utils/i18n';
import { buildSearchItems } from '../utils/searchItems';
import { Icon } from './Icon';
import { QuickNotesDrawer } from './QuickNotesDrawer';
import { RosetteWatermark } from './RosetteWatermark';
import { getQuickNotesCount, subscribeQuickNotes } from '../utils/quickNotes';

type FullscreenDragState = {
  pointerId: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  started: boolean;
};

export function Titlebar() {
  const {
    data,
    activeView,
    searchQuery,
    setSearchQuery,
    setCommandOpen,
    setActiveView,
    setTaskDetailsId,
    setHabitCalendarId,
    openAddTaskModal,
    setDailyReviewOpen,
    setShortcutsOpen,
    startGuide,
    quickNotesOpen,
    setQuickNotesOpen,
    addTask,
    todayISO,
    prayers,
    timerRunning,
    toggleTimerRunning,
    allAyat,
    allAzkar,
    allDuaa,
    allDhikrPhrases,
    tapTasbih,
    setTasbihPhrase,
    triggerAyahNow,
    triggerAzkarNow,
    triggerDuaaNow,
    sendAyahItemNow,
    sendAzkarItemNow,
    sendDuaaItemNow,
    updatePreferences,
    switchThemeMode,
    isFullscreen,
    toggleFullscreen,
    markAllNotificationsRead,
    clearNotifications,
    pushNotification,
    triggerProactiveCheckInNow,
    handleWindowControl,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const t = getT(data.preferences.language);
  const [notifOpen, setNotifOpen] = useState(false);
  const [notesCount, setNotesCount] = useState<number>(() => getQuickNotesCount());

  useEffect(() => {
    return subscribeQuickNotes(() => setNotesCount(getQuickNotesCount()));
  }, []);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchActiveIndex, setSearchActiveIndex] = useState(0);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const fullscreenDragRef = useRef<FullscreenDragState | null>(null);
  const unreadCount = data.notifications.filter((n) => !n.read).length;

  const searchResults = useMemo(
    () =>
      buildSearchItems(
        {
          data,
          prayers,
          todayISO,
          timerRunning,
          allAyat,
          allAzkar,
          allDuaa,
          allDhikrPhrases,
          setActiveView,
          setTaskDetailsId,
          setHabitCalendarId,
          openAddTaskModal,
          setDailyReviewOpen,
          setShortcutsOpen,
          startGuide,
          setQuickNotesOpen,
          toggleTimerRunning,
          toggleFullscreen,
          switchThemeMode,
          updatePreferences,
          tapTasbih,
          setTasbihPhrase,
          triggerAyahNow,
          triggerAzkarNow,
          triggerDuaaNow,
          sendAyahItemNow,
          sendAzkarItemNow,
          sendDuaaItemNow,
          pushNotification,
        },
        searchQuery
      ),
    [
      data,
      prayers,
      todayISO,
      timerRunning,
      allAyat,
      allAzkar,
      allDuaa,
      allDhikrPhrases,
      setActiveView,
      setTaskDetailsId,
      setHabitCalendarId,
      openAddTaskModal,
      setDailyReviewOpen,
      setShortcutsOpen,
      startGuide,
      setQuickNotesOpen,
      toggleTimerRunning,
      toggleFullscreen,
      switchThemeMode,
      updatePreferences,
      tapTasbih,
      setTasbihPhrase,
      triggerAyahNow,
      triggerAzkarNow,
      triggerDuaaNow,
      sendAyahItemNow,
      sendAzkarItemNow,
      sendDuaaItemNow,
      pushNotification,
      searchQuery,
    ]
  );

  useEffect(() => {
    setSearchActiveIndex(0);
  }, [searchQuery, searchOpen]);

  useEffect(() => {
    if (searchOpen) {
      searchItemRefs.current[searchActiveIndex]?.scrollIntoView({ block: 'nearest' });
    }
  }, [searchActiveIndex, searchOpen]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (notifOpen) setNotifOpen(false);
      if (searchOpen) setSearchOpen(false);
    };
    if (notifOpen || searchOpen) document.addEventListener('mousedown', onOutside);
    if (notifOpen || searchOpen) document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [notifOpen, searchOpen]);

  const trimmedQuery = searchQuery.trim();

  const closeSearchDropdown = (clearQuery = false) => {
    setSearchOpen(false);
    if (clearQuery) setSearchQuery('');
    searchInputRef.current?.blur();
  };

  const handleQuickAddFromSearch = () => {
    if (!trimmedQuery) return;
    addTask({ title: trimmedQuery, dueDate: todayISO, durationMin: 25, priority: 'medium', category: 'personal' });
    closeSearchDropdown(true);
  };

  const fullscreenLabel = isFullscreen
    ? isAr ? 'إنهاء ملء الشاشة' : 'Exit fullscreen'
    : isAr ? 'ملء الشاشة' : 'Fullscreen';
  const pageTitle = activeView === 'home' ? null : t.nav[activeView];
  const hasWindowPositionApi = Boolean(
    window.runtime?.WindowGetPosition && window.runtime?.WindowSetPosition,
  );

  const handleTitlebarPointerDown = (event: React.PointerEvent<HTMLElement>) => {
    if (!isFullscreen || !hasWindowPositionApi || event.button !== 0 || !event.isPrimary) return;
    if (
      event.target instanceof Element &&
      event.target.closest('button, input, textarea, select, [role="button"], [role="switch"], .wails-no-drag')
    ) {
      return;
    }

    fullscreenDragRef.current = {
      pointerId: event.pointerId,
      startX: event.screenX,
      startY: event.screenY,
      lastX: event.screenX,
      lastY: event.screenY,
      started: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleTitlebarPointerMove = (event: React.PointerEvent<HTMLElement>) => {
    const drag = fullscreenDragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.lastX = event.screenX;
    drag.lastY = event.screenY;
    if (drag.started || Math.hypot(event.screenX - drag.startX, event.screenY - drag.startY) < 6) return;

    drag.started = true;
    toggleFullscreen();
    window.setTimeout(() => {
      void window.runtime?.WindowGetPosition?.().then((position) => {
        if (fullscreenDragRef.current !== drag) return;
        const setPosition = window.runtime?.WindowSetPosition;
        if (!setPosition) return;
        setPosition(
          Math.round(position.x + drag.lastX - drag.startX),
          Math.round(position.y + drag.lastY - drag.startY),
        );
      }).catch((error: unknown) => {
        console.error('Failed to move the window after exiting fullscreen.', error);
      });
    }, 120);
  };

  const handleTitlebarPointerEnd = (event: React.PointerEvent<HTMLElement>) => {
    if (fullscreenDragRef.current?.pointerId === event.pointerId) {
      fullscreenDragRef.current = null;
    }
  };

  return (
    <header
      className={`${isFullscreen && hasWindowPositionApi ? 'wails-no-drag' : 'wails-drag-region'} shrink-0 relative z-30 h-[52px] grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1fr)_minmax(14rem,34rem)_auto] xl:grid-cols-[minmax(0,1fr)_minmax(18rem,34rem)_minmax(0,1fr)] items-center gap-3 sm:gap-4 ps-4 pe-1 sm:ps-6 sm:pe-1 lg:ps-8 lg:pe-1 2xl:ps-12 2xl:pe-1 bg-nz-bg/95 border-b border-nz-outline-variant/50 select-none`}
      onPointerDown={handleTitlebarPointerDown}
      onPointerMove={handleTitlebarPointerMove}
      onPointerUp={handleTitlebarPointerEnd}
      onPointerCancel={handleTitlebarPointerEnd}
    >
      <div className="min-w-0 flex items-center justify-self-start w-full">
        {pageTitle && (
          <span
            key={activeView}
            title={pageTitle}
            className="md:hidden nz-view-enter min-w-0 max-w-full truncate font-display text-[17px] font-bold tracking-[-0.015em] rtl:tracking-normal leading-[1.2] text-nz-on-surface"
          >
            {pageTitle}
          </span>
        )}
      </div>
      {/* Center: Live Global Search Bar + Ctrl+K */}
      <div
        ref={searchBoxRef}
        data-tour="titlebar-search"
        className="wails-no-drag relative z-10 hidden w-full max-w-xl justify-self-center md:block"
      >
        <label className="relative flex items-center w-full">
          <Icon
            name="search"
            size={15}
            className={`absolute start-3 pointer-events-none transition-colors ${
              searchOpen || trimmedQuery ? 'text-nz-primary' : 'text-nz-on-surface-variant'
            }`}
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setSearchOpen(true);
            }}
            onFocus={() => setSearchOpen(true)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSearchOpen(true);
                setSearchActiveIndex((prev) => (searchResults.length > 0 ? (prev + 1) % searchResults.length : 0));
              } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSearchOpen(true);
                setSearchActiveIndex((prev) =>
                  searchResults.length > 0 ? (prev - 1 + searchResults.length) % searchResults.length : 0
                );
              } else if (e.key === 'Enter') {
                e.preventDefault();
                if (searchResults.length === 0 && trimmedQuery) {
                  handleQuickAddFromSearch();
                } else if (searchResults[searchActiveIndex]) {
                  searchResults[searchActiveIndex].action();
                  closeSearchDropdown(false);
                }
              } else if (e.key === 'Escape') {
                e.preventDefault();
                if (trimmedQuery) {
                  setSearchQuery('');
                } else {
                  closeSearchDropdown(false);
                }
              }
            }}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            aria-expanded={searchOpen}
            aria-controls="nz-titlebar-search-results"
            className="nz-input-field w-full ps-9 pe-22 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant"
          />
          <div className="absolute end-2 flex items-center gap-1">
            {trimmedQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  searchInputRef.current?.focus();
                }}
                aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                title={isAr ? 'مسح البحث' : 'Clear search'}
                className="nz-icon-btn-danger nz-icon-spin w-5 h-5 rounded-full border border-transparent flex items-center justify-center text-nz-on-surface-variant"
              >
                <Icon name="close" size={12} />
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setCommandOpen(true);
              }}
              className="nz-trigger-field px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-high border border-nz-outline-variant font-mono text-[11px] text-nz-on-surface-variant hover:text-nz-on-surface active:scale-[0.97]"
            >
              Ctrl+K
            </button>
          </div>
        </label>

        {searchOpen && (
          <div
            id="nz-titlebar-search-results"
            role="listbox"
            className="nz-dropdown-in absolute inset-x-0 mt-1.5 rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant shadow-2xl overflow-hidden z-50"
          >
            <div className="max-h-80 overflow-y-auto py-1">
              {trimmedQuery && (
                <button
                  type="button"
                  onClick={handleQuickAddFromSearch}
                  className="nz-option-row w-full px-3.5 py-2 flex items-center gap-2.5 text-start border-b border-nz-outline-variant/60"
                >
                  <Icon name="add_task" size={15} className="text-nz-primary shrink-0" />
                  <span className="font-body text-[12.5px] text-nz-on-surface truncate">
                    {isAr ? 'إضافة مهمة سريعة:' : 'Quick add task:'}{' '}
                    <strong className="font-semibold text-nz-primary">{trimmedQuery}</strong>
                  </span>
                </button>
              )}

              {searchResults.length === 0 ? (
                <div className="px-4 py-6 text-center font-body text-[12.5px] text-nz-on-surface-variant">
                  {isAr
                    ? 'لا توجد نتائج مطابقة — اضغط Enter لإضافة هذا النص كمهمة.'
                    : 'No matching results — press Enter to quick-add this as a task.'}
                </div>
              ) : (
                searchResults.map((item, idx) => {
                  const isActive = idx === searchActiveIndex;
                  return (
                    <button
                      key={item.id}
                      ref={(el) => {
                        searchItemRefs.current[idx] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      onMouseEnter={() => setSearchActiveIndex(idx)}
                      onClick={() => {
                        item.action();
                        closeSearchDropdown(false);
                      }}
                      className={`nz-option-row w-full px-3.5 py-2 flex items-center justify-between gap-3 text-start ${
                        isActive ? 'bg-nz-surface-high' : ''
                      }`}
                    >
                      <span className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          name={item.icon}
                          size={15}
                          className={isActive ? 'text-nz-primary shrink-0' : 'text-nz-on-surface-variant shrink-0'}
                        />
                        <span className="flex flex-col min-w-0">
                          <span
                            className={`font-label text-[12.5px] font-medium truncate ${
                              isActive ? 'text-nz-primary' : 'text-nz-on-surface'
                            }`}
                          >
                            {item.label}
                          </span>
                          <span className="font-body text-[11.5px] text-nz-on-surface-variant truncate">
                            {item.sub}
                          </span>
                        </span>
                      </span>
                      <span className="inline-flex items-center gap-2 shrink-0">
                        <span className="px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface border border-nz-outline-variant/70 font-mono text-[10px] text-nz-on-surface-variant">
                          {item.tag}
                        </span>
                        <Icon
                          name="arrow_forward"
                          size={13}
                          className={isActive ? 'text-nz-primary rtl:rotate-180' : 'text-nz-on-surface-variant/55 rtl:rotate-180'}
                        />
                      </span>
                    </button>
                  );
                })
              )}
            </div>

            <div className="px-3.5 py-1.5 border-t border-nz-outline-variant/75 bg-nz-surface flex items-center justify-between font-mono text-[10.5px] text-nz-on-surface-variant">
              <span>{isAr ? '↑↓ تنقل · Enter تنفيذ · Esc إغلاق' : '↑↓ Navigate · Enter Open · Esc Close'}</span>
              <span className="tabular-nums">
                {searchResults.length} {isAr ? 'نتيجة' : searchResults.length === 1 ? 'result' : 'results'}
              </span>
            </div>
          </div>
        )}
      </div>

      {/* Right: Actions & Window controls */}
      <div className="wails-no-drag flex items-center justify-self-end gap-2 shrink-0">
        <button
          type="button"
          data-tour="titlebar-search-mobile"
          onClick={() => setCommandOpen(true)}
          aria-label={isAr ? 'فتح البحث والأوامر السريعة' : 'Open search and quick commands'}
          className="md:hidden nz-icon-btn relative inline-flex items-center justify-center w-8 h-8 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface"
        >
          <Icon name="search" size={16} />
        </button>
        <div data-tour="titlebar-actions" className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={() => {
            setNotifOpen(false);
            setQuickNotesOpen((prev) => !prev);
          }}
          aria-pressed={quickNotesOpen}
          aria-label={isAr ? 'الملاحظات السريعة' : 'Quick notes'}
          title={isAr ? 'الملاحظات السريعة' : 'Quick notes'}
          className={`nz-icon-btn relative inline-flex items-center justify-center w-8 h-8 rounded-[var(--nz-radius)] border ${
            quickNotesOpen
              ? 'bg-nz-primary/14 border-nz-primary/50 text-nz-primary'
              : 'bg-nz-surface border-nz-outline-variant text-nz-on-surface'
          }`}
        >
          <Icon name="edit" size={15} />
          {notesCount > 0 && (
            <span className="absolute -top-1 -end-1 min-w-4 h-4 px-1 rounded-full bg-gold text-nz-on-gold font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
              {notesCount}
            </span>
          )}
        </button>
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={isAr ? 'الإشعارات' : 'Toggle popup notifications'}
            className={`nz-icon-btn relative inline-flex items-center justify-center w-8 h-8 rounded-[var(--nz-radius)] border ${
              notifOpen
                ? 'bg-nz-primary/14 border-nz-primary/50 text-nz-primary'
                : 'bg-nz-surface border-nz-outline-variant text-nz-on-surface'
            }`}
          >
            <Icon name={data.preferences.notificationsEnabled ? 'notifications' : 'notifications_off'} size={16} />
            {unreadCount > 0 && data.preferences.notificationsEnabled && (
              <span className="absolute -top-1 -end-1 min-w-4 h-4 px-1 rounded-full bg-nz-primary text-nz-on-primary font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="nz-dropdown-in nz-notif-card absolute end-0 mt-2 w-[348px] max-w-[calc(100vw-2rem)] rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant overflow-hidden z-50">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent via-nz-primary/45 to-transparent z-20"
              />
              <div className="relative overflow-hidden flex items-center justify-between px-3.5 py-2.5 border-b border-nz-outline-variant/80 bg-nz-surface/75">
                <div aria-hidden="true" data-tone="neutral" className="nz-notif-ambient pointer-events-none absolute inset-0" />
                <RosetteWatermark className="nz-notif-rosette absolute -top-6 -end-6 w-20 h-20 text-nz-primary" />
                <div className="relative z-10 flex items-center gap-2">
                  <img
                    src="/assets/nazmli-icon.png"
                    alt=""
                    aria-hidden="true"
                    className="nz-brand-icon w-4 h-4 object-contain select-none"
                  />
                  <span className="font-display text-[13px] font-semibold text-nz-on-surface">
                    {isAr ? 'الإشعارات' : 'Notifications'}
                  </span>
                </div>
                <div className="relative z-10 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => updatePreferences({ notificationsEnabled: !data.preferences.notificationsEnabled })}
                    className="nz-link-pill px-2 py-0.5 font-label text-[11px] font-medium text-nz-primary"
                  >
                    {data.preferences.notificationsEnabled ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تفعيل' : 'Enable')}
                  </button>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="nz-link-pill px-2 py-0.5 font-label text-[11px] text-nz-on-surface-variant hover:text-nz-on-surface"
                  >
                    {isAr ? 'تمييز كمقروء' : 'Mark read'}
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-nz-outline-variant/65">
                {data.notifications.length === 0 ? (
                  <div className="relative px-4 py-8 flex flex-col items-center justify-center gap-1.5 text-center">
                    <Icon name="notifications" size={18} className="text-nz-primary/70" />
                    <span className="font-body text-[13px] text-nz-on-surface-variant">
                      {isAr ? 'لا توجد إشعارات جديدة.' : "You're all caught up."}
                    </span>
                  </div>
                ) : (
                  data.notifications.map((n) => {
                    const isGold = n.kind === 'prayer' || n.kind === 'habit';
                    const isEmerald = n.kind === 'task' || n.kind === 'ayah' || n.kind === 'companion';
                    const iconName =
                      n.kind === 'prayer'
                        ? 'mosque'
                        : n.kind === 'task'
                          ? 'check_circle'
                          : n.kind === 'ayah'
                            ? 'menu_book'
                            : n.kind === 'habit'
                              ? 'spa'
                              : n.kind === 'companion'
                                ? 'auto_awesome'
                                : 'notifications';
                    const tileClass = isGold
                      ? 'bg-gold/12 border-gold/30 text-gold'
                      : isEmerald
                        ? 'bg-nz-primary/12 border-nz-primary/30 text-nz-primary'
                        : 'bg-nz-surface border-nz-outline-variant/80 text-nz-on-surface-variant';
                    return (
                      <div
                        key={n.id}
                        className={`px-3.5 py-2.5 flex items-start gap-2.5 transition-colors ${
                          n.read ? 'opacity-70' : 'bg-nz-surface/35'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`w-6 h-6 mt-0.5 rounded-[var(--nz-radius-sm)] border flex items-center justify-center shrink-0 ${tileClass}`}
                        >
                          <Icon name={iconName} size={13} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-display text-[12.5px] font-semibold text-nz-on-surface truncate">
                              {n.title}
                            </span>
                            <span className="font-mono text-[11px] text-nz-on-surface-variant/85 tabular-nums shrink-0">
                              {n.time}
                            </span>
                          </div>
                          <p className="font-body text-[12px] text-nz-on-surface-variant mt-0.5 whitespace-pre-line leading-relaxed">
                            {n.body}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div className="px-3.5 py-2 border-t border-nz-outline-variant/80 bg-nz-surface/75 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void triggerProactiveCheckInNow()}
                    className="nz-link-pill px-2 py-0.5 -ms-1 font-label text-[11px] font-medium text-nz-primary"
                  >
                    {isAr ? 'مراجعة سريعة' : 'Smart check-in'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      pushNotification(
                        isAr ? 'إشعار تجريبي' : 'Test notification',
                        isAr
                          ? 'هذا مثال على شكل الإشعار المنبثق.'
                          : 'This is a preview of a desktop notification.',
                        'system',
                        true,
                        { eventId: 'test-floating-alert' }
                      )
                    }
                    className="nz-link-pill px-2 py-0.5 font-label text-[11px] text-nz-on-surface-variant hover:text-nz-on-surface"
                  >
                    {isAr ? 'تنبيه تجريبي' : 'Test alert'}
                  </button>
                </div>
                {data.notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotifications}
                    className="nz-btn-danger px-2 py-0.5 -me-1 rounded-[var(--nz-radius-sm)] border border-transparent font-label text-[11px] text-nz-on-surface-variant"
                  >
                    {isAr ? 'مسح الكل' : 'Clear all'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
        </div>

        <div className="flex items-center gap-0.5 ps-2 ms-1 border-s border-nz-outline-variant" aria-label={isAr ? 'عناصر التحكم في النافذة' : 'Window controls'}>
          <button
            type="button"
            onClick={() => handleWindowControl('minimize')}
            aria-label={isAr ? 'تصغير' : 'Minimize to tray'}
            title={isAr ? 'تصغير' : 'Minimize to tray'}
            className="nz-icon-btn w-10 h-10 rounded-[var(--nz-radius)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
          >
            <Icon name="minimize" size={18} />
          </button>
          <button
            type="button"
            onClick={toggleFullscreen}
            aria-pressed={isFullscreen}
            aria-label={fullscreenLabel}
            title={fullscreenLabel}
            className={`nz-icon-btn w-10 h-10 rounded-[var(--nz-radius)] border flex items-center justify-center ${
              isFullscreen
                ? 'bg-nz-primary/15 border-nz-primary/40 text-nz-primary'
                : 'border-transparent text-nz-on-surface-variant'
            }`}
          >
            <Icon name={isFullscreen ? 'fullscreen_exit' : 'crop_square'} size={18} />
          </button>
          <button
            type="button"
            onClick={() => handleWindowControl('close')}
            aria-label={
              data.preferences.closeBehavior === 'tray'
                ? isAr ? 'إخفاء في الخلفية' : 'Close to tray'
                : isAr ? 'إنهاء نظملي' : 'Exit Nazmli'
            }
            title={
              data.preferences.closeBehavior === 'tray'
                ? isAr ? 'إخفاء في الخلفية' : 'Close to tray'
                : isAr ? 'إنهاء نظملي' : 'Exit Nazmli'
            }
            className="nz-icon-btn-danger nz-icon-spin w-10 h-10 rounded-[var(--nz-radius)] border border-transparent flex items-center justify-center text-nz-on-surface-variant"
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      </div>
      <QuickNotesDrawer
        open={quickNotesOpen}
        onClose={() => setQuickNotesOpen(false)}
        onCountChange={setNotesCount}
      />
    </header>
  );
}
