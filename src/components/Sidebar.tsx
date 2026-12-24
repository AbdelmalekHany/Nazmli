import { useEffect, useState } from 'react';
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
    requestOSNotifications,
    focusPlannerAssistant,
  } = useNazmli();

  const isAr = data.preferences.language === 'ar';
  const t = getT(data.preferences.language);
  const phrase = allDhikrPhrases[data.tasbih.phraseIndex % allDhikrPhrases.length] ?? allDhikrPhrases[0];
  const mm = String(Math.floor(timerSecondsLeft / 60)).padStart(2, '0');
  const ss = String(timerSecondsLeft % 60).padStart(2, '0');

  const [confirmIslamicOff, setConfirmIslamicOff] = useState(false);

  useEffect(() => {
    if (!confirmIslamicOff) return;
    const id = window.setTimeout(() => setConfirmIslamicOff(false), 3500);
    return () => window.clearTimeout(id);
  }, [confirmIslamicOff]);

  const navItems: Array<{ id: ViewId; label: string; badge?: number; pill?: boolean; timerText?: string }> = [
    { id: 'home', label: t.nav.home },
    { id: 'today', label: t.nav.today, badge: todayPendingCount > 0 ? todayPendingCount : undefined },
    { id: 'planner', label: t.nav.planner },
    { id: 'tasks', label: t.nav.tasks, badge: pendingCount > 0 ? pendingCount : undefined, pill: true },
    { id: 'pomodoro', label: t.nav.pomodoro, timerText: timerRunning ? `${mm}:${ss}` : undefined },
    { id: 'habits', label: t.nav.habits },
    { id: 'analytics', label: t.nav.analytics },
  ];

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

  return (
    <aside
      className={`bg-nz-surface-low border-e border-nz-outline-variant/80 transition-all duration-150 shrink-0 ${
        sidebarCollapsed ? 'w-[68px]' : 'w-[210px] xl:w-[236px] 2xl:w-[256px]'
      }`}
    >
      <div className="sticky top-[52px] h-[calc(100vh-52px)] overflow-y-auto px-2.5 py-2 flex flex-col justify-between gap-2">
        {/* Top uncategorized primary navigation with counts & live running Focus pill */}
        <nav aria-label={isAr ? 'القائمة الرئيسية' : 'Primary Navigation'} className="flex flex-col gap-0.5 shrink-0">
          {navItems.map((item) => {
            const active = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveView(item.id)}
                title={sidebarCollapsed ? item.label : undefined}
                aria-current={active ? 'page' : undefined}
                className={`group flex items-center ${
                  sidebarCollapsed ? 'justify-center px-0' : 'justify-between px-3'
                } py-1.5 rounded-[var(--nz-radius)] transition-colors duration-120 whitespace-nowrap ${
                  active
                    ? 'bg-nz-surface-highest text-nz-primary shadow-[inset_0_0_0_1px_rgba(var(--nz-accent-rgb),0.18)]'
                    : 'text-nz-on-surface-variant hover:bg-nz-surface hover:text-nz-on-surface'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <SidebarIcon
                    name={item.id}
                    active={active}
                    running={item.id === 'pomodoro' && timerRunning}
                    size={18}
                    className="shrink-0 transition-transform duration-150 group-hover:scale-[1.06]"
                  />
                  {!sidebarCollapsed && (
                    <span className="font-label text-[13px] font-medium truncate">{item.label}</span>
                  )}
                </span>
                {!sidebarCollapsed && item.timerText && (
                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-nz-primary/15 border border-nz-primary/40 text-nz-primary font-mono text-[10px] font-semibold tabular-nums">
                    <span className="w-1.5 h-1.5 rounded-full bg-nz-primary" />
                    {item.timerText}
                  </span>
                )}
                {!sidebarCollapsed && !item.timerText && item.badge !== undefined && (
                  item.pill ? (
                    <span className="inline-flex items-center justify-center min-w-5 h-4.5 px-1.5 rounded-full bg-nz-primary/15 text-nz-primary font-mono text-[10.5px] font-semibold tabular-nums">
                      {item.badge}
                    </span>
                  ) : (
                    <span className="font-mono text-[11px] text-nz-on-surface-variant tabular-nums">
                      {item.badge}
                    </span>
                  )
                )}
              </button>
            );
          })}
        </nav>

        {/* Middle: Tasbih counter + Quick Access anchored at bottom of middle space */}
        {!sidebarCollapsed ? (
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
                    title={t.tasbih.reset}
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
                      title={isAr ? 'الذكر السابق' : 'Previous dhikr'}
                      className="w-6 h-6 rounded-[var(--nz-radius-sm)] inline-flex items-center justify-center text-nz-on-surface-variant hover:text-nz-primary hover:bg-nz-surface-high transition-colors shrink-0"
                    >
                      <Icon name="chevron_left" size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => cycleTasbihPhrase(1)}
                      title={isAr ? `${phrase.ar} — ${phrase.en}` : `${phrase.en} — ${phrase.meaning}`}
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
                      title={isAr ? 'الذكر التالي' : 'Next dhikr'}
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
                          title={`${item.en} (${item.meaning})`}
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
                    title={isAr ? 'تغيير الهدف (٣٣ / ٩٩ / ١٠٠)' : 'Cycle target (33 / 99 / 100)'}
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
                  className="w-full py-1 px-3 rounded-[var(--nz-radius)] bg-nz-surface-low border border-nz-primary/40 hover:bg-nz-primary hover:text-nz-on-primary text-nz-primary font-label text-[12px] font-semibold flex items-center justify-center gap-1 transition-colors active:scale-[0.98]"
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
                      className={`w-8 h-4 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                        data.preferences.islamicMode && !confirmIslamicOff
                          ? 'bg-nz-primary justify-end'
                          : confirmIslamicOff
                            ? 'bg-gold justify-end'
                            : 'bg-nz-surface-highest border border-nz-outline-variant justify-start'
                      }`}
                    >
                      <span className={`w-3 h-3 rounded-full ${data.preferences.islamicMode ? 'bg-nz-on-primary' : 'bg-nz-on-surface-variant'}`} />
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
                    className="inline-flex items-center p-0.5 rounded-[var(--nz-radius)] bg-nz-surface-low border border-nz-outline-variant shrink-0"
                    role="group"
                    aria-label="Theme"
                  >
                    <button
                      type="button"
                      onClick={() => updatePreferences({ theme: 'dark', bgColor: '#0B1513', bgPresetName: 'Velvet Forest' })}
                      className={`px-2 py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[11px] leading-none transition-colors ${
                        data.preferences.theme === 'dark' ? 'bg-nz-surface-highest text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                      }`}
                    >
                      {t.quickAccess.dark}
                    </button>
                    <button
                      type="button"
                      onClick={() => updatePreferences({ theme: 'light', bgColor: '#F1FCF8', bgPresetName: 'Soft Mint' })}
                      className={`px-2 py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[11px] leading-none transition-colors ${
                        data.preferences.theme === 'light' ? 'bg-nz-surface-highest text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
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
                    className={`w-8 h-4 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                      data.preferences.notificationsEnabled
                        ? 'bg-nz-primary justify-end'
                        : 'bg-nz-surface-highest border border-nz-outline-variant justify-start'
                    }`}
                  >
                    <span className={`w-3 h-3 rounded-full ${data.preferences.notificationsEnabled ? 'bg-nz-on-primary' : 'bg-nz-on-surface-variant'}`} />
                  </span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 pt-3 border-t border-nz-outline-variant/60 flex-1">
            {data.preferences.islamicMode && (
              <button
                type="button"
                onClick={tapTasbih}
                title={isAr ? `التسبيح: ${data.tasbih.count}/${data.tasbih.target}` : `Tasbih: ${data.tasbih.count}/${data.tasbih.target}`}
                className="w-10 h-10 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-primary/40 text-nz-primary font-mono text-[12px] font-semibold tabular-nums hover:bg-nz-primary hover:text-nz-on-primary transition-colors"
              >
                {data.tasbih.count}
              </button>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title={isAr ? 'توسيع القائمة الجانبية' : 'Expand sidebar'}
              className="w-10 h-10 mt-auto rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface-variant hover:text-nz-on-surface flex items-center justify-center"
            >
              <SidebarIcon name="expand" size={18} className="rtl:rotate-180" />
            </button>
          </div>
        )}

        {/* Bottom Controls: EN/عربي, Ask Nazmli -> Planner Assistant, Preferences */}
        <div className="flex flex-col gap-1 pt-2 border-t border-nz-outline-variant/60 shrink-0">
          {!sidebarCollapsed && (
            <div className="grid grid-cols-2 gap-1 p-0.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant" role="group" aria-label="Language">
              <button
                type="button"
                onClick={() => updatePreferences({ language: 'en' })}
                className={`py-0.5 rounded-[var(--nz-radius-sm)] font-label text-[12px] font-semibold transition-colors ${
                  data.preferences.language === 'en' ? 'bg-nz-surface-highest text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                onClick={() => updatePreferences({ language: 'ar' })}
                className={`py-0.5 rounded-[var(--nz-radius-sm)] font-arabic text-[14px] leading-none transition-colors ${
                  data.preferences.language === 'ar' ? 'bg-nz-surface-highest text-nz-primary' : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                }`}
              >
                عربي
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={focusPlannerAssistant}
            title={sidebarCollapsed ? t.askNazmli : (isAr ? 'الانتقال إلى مساعد نظملي في المخطط' : 'Jump to Nazmli Assistant in Planner')}
            className={`w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            } py-1.5 rounded-[var(--nz-radius)] bg-nz-surface border border-nz-outline-variant text-nz-on-surface hover:border-nz-primary/50 hover:bg-nz-surface-high transition-colors whitespace-nowrap`}
          >
            <SidebarIcon name="ask" active size={17} className="text-nz-primary shrink-0" />
            {!sidebarCollapsed && <span className="font-label text-[13px] font-medium truncate">{t.askNazmli}</span>}
          </button>

          <button
            type="button"
            onClick={() => setActiveView('preferences')}
            aria-current={activeView === 'preferences' ? 'page' : undefined}
            title={sidebarCollapsed ? t.nav.preferences : undefined}
            className={`group w-full flex items-center ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2.5 px-3'
            } py-1.5 rounded-[var(--nz-radius)] transition-colors whitespace-nowrap ${
              activeView === 'preferences'
                ? 'bg-nz-surface-highest text-nz-primary shadow-[inset_0_0_0_1px_rgba(var(--nz-accent-rgb),0.18)]'
                : 'text-nz-on-surface-variant hover:bg-nz-surface hover:text-nz-on-surface'
            }`}
          >
            <SidebarIcon
              name="preferences"
              active={activeView === 'preferences'}
              size={17}
              className="shrink-0 transition-transform duration-150 group-hover:rotate-[18deg]"
            />
            {!sidebarCollapsed && <span className="font-label text-[13px] font-medium truncate">{t.nav.preferences}</span>}
          </button>
        </div>
      </div>
    </aside>
  );
}
