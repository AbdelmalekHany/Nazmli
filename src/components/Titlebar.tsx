import { useEffect, useMemo, useRef, useState } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { getT } from '../utils/i18n';
import { buildSearchItems } from '../utils/searchItems';
import { Icon } from './Icon';

export function Titlebar() {
  const {
    data,
    searchQuery,
    setSearchQuery,
    setCommandOpen,
    setActiveView,
    setTaskDetailsId,
    setHabitCalendarId,
    openAddTaskModal,
    setDailyReviewOpen,
    setShortcutsOpen,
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
    handleWindowControl,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const t = getT(data.preferences.language);
  const [notifOpen, setNotifOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchActiveIndex, setSearchActiveIndex] = useState(0);
  const popoverRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const searchItemRefs = useRef<Array<HTMLButtonElement | null>>([]);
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
    if (notifOpen || searchOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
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

  return (
    <header className="wails-drag-region shrink-0 relative z-30 h-[52px] flex items-center justify-between gap-4 px-4 bg-nz-surface-lowest border-b border-nz-outline-variant select-none">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_360px_120%_at_0%_50%,rgba(var(--nz-accent-rgb),0.08),transparent_72%)] rtl:bg-[radial-gradient(ellipse_360px_120%_at_100%_50%,rgba(var(--nz-accent-rgb),0.08),transparent_72%)]"
      />

      {/* Left: Brand */}
      <div className="wails-no-drag relative flex items-center min-w-0 shrink-0">
        <button
          type="button"
          onClick={() => setActiveView('home')}
          className="group flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary rounded-[var(--nz-radius)] px-1.5 py-1 hover:bg-nz-surface/55 transition-colors"
        >
          <span className="relative w-[28px] h-[28px] flex items-center justify-center shrink-0">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -inset-1 rounded-full bg-[radial-gradient(circle,rgba(var(--nz-accent-rgb),0.22)_0%,transparent_72%)] opacity-80 group-hover:opacity-100 transition-opacity"
            />
            <img
              src="/assets/nazmli-icon.png"
              alt=""
              aria-hidden="true"
              className="nz-brand-icon relative w-full h-full object-contain select-none"
            />
          </span>
          {data.preferences.language === 'ar' ? (
            <span
              role="img"
              aria-label="نظملي"
              className="nz-wordmark-ar h-[25px] shrink-0 select-none group-hover:brightness-110"
            />
          ) : (
            <span
              role="img"
              aria-label="Nazmli"
              className="nz-wordmark-en h-[18px] translate-y-[0.5px] shrink-0 select-none group-hover:brightness-110"
            />
          )}
        </button>
      </div>

      {/* Center: Live Global Search Bar + Ctrl+K */}
      <div ref={searchBoxRef} className="wails-no-drag relative flex-1 max-w-xl xl:max-w-2xl hidden sm:block">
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
            className="w-full ps-9 pe-22 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary focus:border-nz-primary transition-colors"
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
                className="w-5 h-5 rounded-full flex items-center justify-center text-nz-on-surface-variant hover:text-nz-on-surface hover:bg-nz-surface-highest transition-colors"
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
              className="px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-high border border-nz-outline-variant font-mono text-[11px] text-nz-on-surface-variant hover:text-nz-on-surface"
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
                  className="w-full px-3.5 py-2 flex items-center gap-2.5 hover:bg-nz-surface-high text-start border-b border-nz-outline-variant/60 transition-colors"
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
                      className={`w-full px-3.5 py-2 flex items-center justify-between gap-3 text-start transition-colors ${
                        isActive ? 'bg-nz-surface-high' : 'hover:bg-nz-surface-high/60'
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
      <div className="wails-no-drag flex items-center gap-2 shrink-0">
        <div className="relative" ref={popoverRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            aria-label={isAr ? 'الإشعارات' : 'Toggle popup notifications'}
            className="relative inline-flex items-center justify-center w-8 h-8 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:bg-nz-surface-high transition-colors"
          >
            <Icon name={data.preferences.notificationsEnabled ? 'notifications' : 'notifications_off'} size={16} />
            {unreadCount > 0 && data.preferences.notificationsEnabled && (
              <span className="absolute -top-1 -end-1 min-w-4 h-4 px-1 rounded-full bg-nz-primary text-nz-on-primary font-mono text-[10px] font-semibold flex items-center justify-center tabular-nums">
                {unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute end-0 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-[var(--nz-radius-md)] bg-nz-surface-low border border-nz-outline-variant shadow-2xl overflow-hidden z-50">
              <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-nz-outline-variant bg-nz-surface">
                <span className="font-label text-[12px] font-semibold text-nz-on-surface">
                  {isAr ? 'الإشعارات' : 'Notifications'}
                </span>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => updatePreferences({ notificationsEnabled: !data.preferences.notificationsEnabled })}
                    className="font-label text-[11px] font-medium text-nz-primary hover:underline"
                  >
                    {data.preferences.notificationsEnabled ? (isAr ? 'إيقاف مؤقت' : 'Pause') : (isAr ? 'تفعيل' : 'Enable')}
                  </button>
                  <button
                    type="button"
                    onClick={markAllNotificationsRead}
                    className="font-label text-[11px] text-nz-on-surface-variant hover:text-nz-on-surface"
                  >
                    {isAr ? 'تحديد كمقروء' : 'Mark read'}
                  </button>
                </div>
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-nz-outline-variant">
                {data.notifications.length === 0 ? (
                  <div className="px-4 py-8 text-center font-body text-[13px] text-nz-on-surface-variant">
                    {isAr ? 'لا توجد إشعارات جديدة.' : "You're all caught up."}
                  </div>
                ) : (
                  data.notifications.map((n) => (
                    <div
                      key={n.id}
                      className={`px-3.5 py-2.5 flex items-start gap-2.5 ${n.read ? 'opacity-70' : 'bg-nz-surface/40'}`}
                    >
                      <Icon
                        name={n.kind === 'prayer' ? 'mosque' : n.kind === 'task' ? 'check_circle' : n.kind === 'ayah' ? 'menu_book' : 'info'}
                        size={15}
                        className="text-nz-primary mt-0.5 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-[12px] font-semibold text-nz-on-surface truncate">{n.title}</span>
                          <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums shrink-0">{n.time}</span>
                        </div>
                        <p className="font-body text-[12px] text-nz-on-surface-variant mt-0.5 whitespace-pre-line leading-relaxed">{n.body}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>

              <div className="px-3.5 py-2 border-t border-nz-outline-variant bg-nz-surface flex items-center justify-between gap-2">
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
                  className="font-label text-[11px] font-medium text-nz-primary hover:underline"
                >
                  {isAr ? 'إرسال تنبيه تجريبي' : 'Send test alert'}
                </button>
                {data.notifications.length > 0 && (
                  <button
                    type="button"
                    onClick={clearNotifications}
                    className="font-label text-[11px] text-nz-on-surface-variant hover:text-nz-on-surface"
                  >
                    {isAr ? 'مسح الكل' : 'Clear all'}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <div className="flex items-center gap-0.5 ps-2 ms-1 border-s border-nz-outline-variant" aria-label={isAr ? 'عناصر التحكم في النافذة' : 'Window controls'}>
          <button
            type="button"
            onClick={() => handleWindowControl('minimize')}
            aria-label={isAr ? 'تصغير إلى شريط النظام' : 'Minimize to tray'}
            title={isAr ? 'تصغير إلى شريط النظام' : 'Minimize to tray'}
            className="w-7 h-7 rounded-[var(--nz-radius)] flex items-center justify-center text-nz-on-surface-variant hover:bg-nz-surface-high hover:text-nz-on-surface transition-colors"
          >
            <Icon name="minimize" size={14} />
          </button>
          <button
            type="button"
            onClick={() => handleWindowControl('maximize')}
            aria-pressed={isFullscreen}
            aria-label={fullscreenLabel}
            title={fullscreenLabel}
            className={`w-7 h-7 rounded-[var(--nz-radius)] flex items-center justify-center transition-colors ${
              isFullscreen
                ? 'bg-nz-primary/15 border border-nz-primary/40 text-nz-primary hover:bg-nz-primary/25'
                : 'text-nz-on-surface-variant hover:bg-nz-surface-high hover:text-nz-on-surface'
            }`}
          >
            <Icon name={isFullscreen ? 'fullscreen_exit' : 'crop_square'} size={13} />
          </button>
          <button
            type="button"
            onClick={() => handleWindowControl('close')}
            aria-label={isAr ? 'إغلاق إلى شريط النظام' : 'Close to tray'}
            title={
              data.preferences.closeBehavior === 'tray'
                ? isAr ? 'إغلاق إلى شريط النظام' : 'Close to tray'
                : isAr ? 'إنهاء نظملي' : 'Exit Nazmli'
            }
            className="w-7 h-7 rounded-[var(--nz-radius)] flex items-center justify-center text-nz-on-surface-variant hover:bg-nz-secondary-container hover:text-nz-on-secondary-container transition-colors"
          >
            <Icon name="close" size={15} />
          </button>
        </div>
      </div>
    </header>
  );
}
