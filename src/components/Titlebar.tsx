import { useEffect, useRef, useState } from 'react';
import { useNazmli } from '../context/NazmliContext';
import { getT } from '../utils/i18n';
import { Icon } from './Icon';

export function Titlebar() {
  const {
    data,
    searchQuery,
    setSearchQuery,
    setCommandOpen,
    setActiveView,
    sidebarCollapsed,
    setSidebarCollapsed,
    updatePreferences,
    markAllNotificationsRead,
    clearNotifications,
    pushNotification,
    handleWindowControl,
    toggleFullscreen,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const t = getT(data.preferences.language);
  const [notifOpen, setNotifOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);
  const unreadCount = data.notifications.filter((n) => !n.read).length;

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    if (notifOpen) document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [notifOpen]);

  return (
    <header className="sticky top-0 z-30 h-[52px] flex items-center justify-between gap-4 px-4 bg-nz-surface-lowest border-b border-nz-outline-variant select-none">
      {/* Left: Brand */}
      <div className="flex items-center gap-3 min-w-0 shrink-0">
        <button
          type="button"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          aria-label={sidebarCollapsed ? (isAr ? 'توسيع القائمة الجانبية' : 'Expand sidebar') : (isAr ? 'طي القائمة الجانبية' : 'Collapse sidebar')}
          className="md:hidden inline-flex items-center justify-center w-8 h-8 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant hover:text-nz-on-surface"
        >
          <Icon name="menu" size={16} />
        </button>

        <button
          type="button"
          onClick={() => setActiveView('home')}
          className="flex items-center gap-2 focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary rounded-[var(--nz-radius)] px-1 py-0.5"
        >
          <img
            src="/assets/nazmli-icon.png"
            alt=""
            aria-hidden="true"
            className="nz-brand-icon w-[30px] h-[30px] object-contain shrink-0 select-none"
          />
          {data.preferences.language === 'ar' ? (
            <span
              role="img"
              aria-label="نظملي"
              className="nz-wordmark-ar h-[32px] shrink-0 select-none"
            />
          ) : (
            <span
              role="img"
              aria-label="Nazmli"
              className="nz-wordmark-en h-[22px] shrink-0 select-none"
            />
          )}
        </button>
      </div>

      {/* Center: Global Search / Ctrl+K */}
      <div className="flex-1 max-w-xl xl:max-w-2xl hidden sm:block">
        <label className="relative flex items-center w-full">
          <Icon
            name="search"
            size={15}
            className="text-nz-on-surface-variant absolute start-3 pointer-events-none"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onFocus={() => setCommandOpen(true)}
            placeholder={t.searchPlaceholder}
            aria-label={t.searchPlaceholder}
            className="w-full ps-9 pe-16 py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant font-body text-[13px] text-nz-on-surface placeholder:text-nz-on-surface-variant focus:outline-none focus-visible:ring-2 focus-visible:ring-nz-primary focus:border-nz-primary"
          />
          <button
            type="button"
            onClick={() => setCommandOpen(true)}
            className="absolute end-2 px-1.5 py-0.5 rounded-[var(--nz-radius-sm)] bg-nz-surface-high border border-nz-outline-variant font-mono text-[11px] text-nz-on-surface-variant hover:text-nz-on-surface"
          >
            Ctrl+K
          </button>
        </label>
      </div>

      {/* Right: Actions & Window controls */}
      <div className="flex items-center gap-2 shrink-0">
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
                      isAr ? 'تنبيه تجريبي من نظملي' : 'Nazmli Floating Alert',
                      isAr
                        ? 'الإشعارات جاهزة للظهور في بطاقة هادئة واحدة دون تكدس.'
                        : 'Alerts appear one at a time in your custom floating queue.',
                      'system',
                      true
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

        <button
          type="button"
          onClick={toggleFullscreen}
          aria-label={isAr ? 'ملء الشاشة F11' : 'Toggle fullscreen F11'}
          title={isAr ? 'ملء الشاشة (F11)' : 'Fullscreen (F11)'}
          className="inline-flex items-center justify-center w-8 h-8 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant hover:bg-nz-surface-high hover:text-nz-on-surface transition-colors"
        >
          <Icon name={data.preferences.screenMode === 'fullscreen' ? 'fullscreen_exit' : 'fullscreen'} size={15} />
        </button>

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
            aria-label={isAr ? 'تكبير النافذة' : 'Maximize window'}
            title={isAr ? 'تكبير / استعادة' : 'Maximize / restore'}
            className="w-7 h-7 rounded-[var(--nz-radius)] flex items-center justify-center text-nz-on-surface-variant hover:bg-nz-surface-high hover:text-nz-on-surface transition-colors"
          >
            <Icon name="crop_square" size={13} />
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
