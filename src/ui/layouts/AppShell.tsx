import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  Bell,
  Briefcase,
  CalendarRange,
  Database,
  Flame,
  Globe,
  LayoutDashboard,
  Moon,
  Plus,
  Play,
  Search,
  Settings,
  ShieldCheck,
  Sun,
  type LucideIcon,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  PRIMARY_NAV_HUBS,
  getHubForSection,
  type NavHubId,
  type NavSectionId,
} from '@/domain/models/navigation';
import { useSettingsStore } from '@/application/stores/useSettingsStore';
import { AppIcon } from '@/ui/design-system/AppIcon';
import { useSlidingIndicator } from '@/ui/design-system/useSlidingIndicator';
import { QuickJumpModal } from '@/ui/components/QuickJumpModal';
import {
  NotificationDrawer,
  QuickAddModal,
} from '@/ui/components/HeaderPopovers';
import { AmbientBackground } from '@/ui/components/AmbientBackground';
import { NazmliBrand } from '@/ui/components/NazmliBrand';
import { DayHorizon } from '@/ui/components/DayHorizon';
import {
  useDockProximity,
  usePointerGlow,
  useScrolled,
} from '@/ui/design-system/motion';

const HUB_ICONS: Record<NavHubId, LucideIcon> = {
  dashboard: LayoutDashboard,
  schedule: CalendarRange,
  work: Briefcase,
  focusHabits: Flame,
  progress: BarChart3,
};

export interface AppShellProps {
  activeSection: NavSectionId;
  onSelectSection: (section: NavSectionId) => void;
  children: React.ReactNode;
}

export function AppShell({
  activeSection,
  onSelectSection,
  children,
}: AppShellProps) {
  const { t } = useTranslation();
  const [quickJumpOpen, setQuickJumpOpen] = useState(false);
  const [quickAddOpen, setQuickAddOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [lastHubSection, setLastHubSection] = useState<
    Partial<Record<NavHubId, NavSectionId>>
  >({});

  const settings = useSettingsStore((s) => s.settings);
  const storageDurability = useSettingsStore((s) => s.storageDurability);
  const setLanguage = useSettingsStore((s) => s.setLanguage);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);

  const activeHub = getHubForSection(activeSection);
  const activeHubDefinition = activeHub
    ? PRIMARY_NAV_HUBS.find((h) => h.id === activeHub)
    : undefined;
  const subTabs =
    activeHubDefinition && activeHubDefinition.sections.length > 1
      ? activeHubDefinition.sections
      : null;

  const dockIndicator = useSlidingIndicator(activeHub, [
    settings.language,
    settings.textSize,
    activeHub,
  ]);
  const subTabIndicator = useSlidingIndicator(subTabs ? activeSection : null, [
    settings.language,
    settings.textSize,
    activeHub,
    activeSection,
  ]);

  const scrolled = useScrolled(8);
  const headerRef = usePointerGlow<HTMLElement>();
  const dockRowRef = useRef<HTMLDivElement | null>(null);
  useDockProximity(dockRowRef);
  const [langTurns, setLangTurns] = useState(0);

  useEffect(() => {
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setQuickAddOpen(false);
        setNotificationsOpen(false);
        setQuickJumpOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  const handleSelectSection = (section: NavSectionId) => {
    const hub = getHubForSection(section);
    if (hub) {
      setLastHubSection((prev) => ({ ...prev, [hub]: section }));
    }
    onSelectSection(section);
  };

  const handleSelectHub = (hubId: NavHubId) => {
    const hubDef = PRIMARY_NAV_HUBS.find((h) => h.id === hubId);
    if (!hubDef) return;
    const remembered = lastHubSection[hubId];
    const targetSection =
      remembered && hubDef.sections.includes(remembered)
        ? remembered
        : hubDef.sections[0];
    if (targetSection) {
      handleSelectSection(targetSection);
    }
  };

  const toggleLanguage = () => {
    setLangTurns((turns) => turns + 1);
    void setLanguage(settings.language === 'en' ? 'ar' : 'en');
  };

  const toggleTheme = () => {
    void setThemeMode(settings.themeMode === 'light' ? 'dark' : 'light');
  };

  const activeTitle =
    activeSection === 'settings'
      ? t('settings.title')
      : t(`sections.${activeSection}.title`);

  return (
    <div className="nz-app-shell flex min-h-screen flex-col bg-[var(--nz-bg-canvas)] text-[var(--nz-text-primary)]">
      <AmbientBackground />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-[var(--nz-radius-control)] focus:bg-[var(--nz-accent-primary)] focus:px-3 focus:py-2 focus:text-sm focus:font-medium focus:text-[var(--nz-accent-contrast)]"
      >
        {t('app.skipToContent')}
      </a>

      {/* Floating glass capsule header. Detaches on scroll; its edge and the
          day-horizon line take the color of the hub you are in. */}
      <header
        ref={headerRef}
        data-hub={activeHub ?? 'none'}
        data-scrolled={scrolled ? 'true' : 'false'}
        className="nz-topbar nz-hubtint sticky top-0 z-30 px-2 pt-2 sm:px-4 sm:pt-3"
      >
        <div className="nz-topbar-bar mx-auto grid w-full max-w-[1640px] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 sm:px-5 md:grid-cols-[minmax(0,1fr)_minmax(14rem,20rem)_minmax(0,1fr)]">
          {/* Start Zone: Brand Mark & Active Hub/Sub-View Context */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => handleSelectSection('dashboard')}
              className="flex shrink-0 items-center gap-2.5 rounded-[var(--nz-radius-control)] pe-1 text-start"
            >
              <NazmliBrand />
            </button>

            <span
              aria-hidden="true"
              className="h-5 w-px shrink-0 bg-[var(--nz-border-subtle)]"
            />

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                {activeHub && (
                  <span className="hidden items-center gap-1.5 rounded-[var(--nz-radius-pill)] bg-[var(--nz-bg-elevated)] py-0.5 ps-2 pe-2.5 text-[11px] font-medium text-[var(--nz-text-muted)] xl:inline-flex">
                    <i aria-hidden="true" className="nz-hub-dot" />
                    {t(`hubs.${activeHub}`)}
                  </span>
                )}
                <h1
                  key={activeSection}
                  className="nz-title-in truncate text-sm font-semibold text-[var(--nz-text-primary)] sm:text-base"
                >
                  {activeTitle}
                </h1>
              </div>
            </div>
          </div>

          {/* Center Zone: Compact Global Search & Quick-Jump Trigger (Ctrl+K) */}
          <div className="hidden justify-center md:flex">
            <button
              type="button"
              onClick={() => setQuickJumpOpen(true)}
              aria-label={t('header.quickJumpAria')}
              data-glow
              className="nz-pressable nz-search-pill flex w-full max-w-xs items-center justify-between gap-3 rounded-[var(--nz-radius-pill)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] px-3.5 py-1.5 text-xs text-[var(--nz-text-muted)] shadow-[var(--nz-shadow-xs)] hover:border-[var(--nz-border-strong)] hover:bg-[var(--nz-bg-surface)] hover:text-[var(--nz-text-primary)]"
            >
              <span className="flex min-w-0 items-center gap-2">
                <AppIcon icon={Search} className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t('header.quickJumpLabel')}</span>
              </span>
              <kbd className="shrink-0 rounded border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-1.5 py-0.5 font-[var(--nz-font-mono)] text-[10px] font-medium text-[var(--nz-text-muted)]">
                Ctrl+K
              </kbd>
            </button>
          </div>

          {/* End Zone: Grouped Utility Controls */}
          <div className="flex shrink-0 items-center justify-end">
            <div className="inline-flex items-center gap-1 rounded-[var(--nz-radius-pill)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-surface)] px-1 py-1 shadow-[var(--nz-shadow-sm)]">
              {/* Mobile Quick-Jump Trigger */}
              <button
                type="button"
                onClick={() => setQuickJumpOpen(true)}
                aria-label={t('header.quickJumpAria')}
                title={t('header.quickJumpAria')}
                className="nz-pressable inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--nz-text-secondary)] hover:bg-[var(--nz-bg-surface)] hover:text-[var(--nz-text-primary)] md:hidden"
              >
                <AppIcon icon={Search} className="h-4 w-4" />
              </button>

              {/* Quick Action (+ Add) */}
              <button
                type="button"
                onClick={() => setQuickAddOpen(true)}
                aria-label={t('header.quickAddAria')}
                title={t('header.quickAddAria')}
                className="nz-pressable nz-add-btn inline-flex h-8 items-center gap-1 rounded-full px-2.5 text-xs font-semibold text-[var(--nz-on-accent)] shadow-[var(--nz-glow-accent)]"
              >
                <AppIcon icon={Plus} className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">{t('header.quickAdd')}</span>
              </button>

              {/* Notification Center Bell */}
              <button
                type="button"
                onClick={() => setNotificationsOpen(true)}
                aria-label={t('header.notificationsAria')}
                title={t('header.notificationsAria')}
                className="nz-pressable nz-bell inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--nz-text-secondary)] hover:bg-[var(--nz-bg-elevated)] hover:text-[var(--nz-text-primary)]"
              >
                <AppIcon icon={Bell} className="h-4 w-4" />
              </button>

              <span
                aria-hidden="true"
                className="hidden h-4 w-px bg-[var(--nz-border-subtle)] sm:block"
              />

              {/* Language Toggle */}
              <button
                type="button"
                onClick={toggleLanguage}
                className="nz-pressable inline-flex h-8 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-[var(--nz-text-primary)] hover:bg-[var(--nz-bg-surface)]"
              >
                <AppIcon
                  icon={Globe}
                  className="nz-globe h-3.5 w-3.5 text-[var(--nz-accent-primary)]"
                  style={{ transform: `rotate(${langTurns * 180}deg)` }}
                />
                <span>{t('header.quickLanguage')}</span>
              </button>

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={toggleTheme}
                aria-label={
                  settings.themeMode === 'light'
                    ? t('header.quickThemeLight')
                    : t('header.quickThemeDark')
                }
                title={
                  settings.themeMode === 'light'
                    ? t('header.quickThemeLight')
                    : t('header.quickThemeDark')
                }
                className="nz-pressable inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--nz-text-secondary)] hover:bg-[var(--nz-bg-surface)] hover:text-[var(--nz-text-primary)]"
              >
                <span className="nz-theme-swap" data-mode={settings.themeMode}>
                  <AppIcon icon={Moon} className="nz-theme-moon h-4 w-4" />
                  <AppIcon icon={Sun} className="nz-theme-sun h-4 w-4" />
                </span>
              </button>

              {/* Storage Status Pill */}
              <button
                type="button"
                onClick={() => handleSelectSection('settings')}
                title={t(`header.storageBadge.${storageDurability.state}`)}
                className="nz-pressable hidden items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium text-[var(--nz-text-secondary)] hover:bg-[var(--nz-bg-surface)] hover:text-[var(--nz-text-primary)] xl:inline-flex"
              >
                <AppIcon
                  icon={
                    storageDurability.state === 'persisted'
                      ? ShieldCheck
                      : Database
                  }
                  className={`h-3.5 w-3.5 ${
                    storageDurability.state === 'persisted'
                      ? 'text-[var(--nz-status-success-text)]'
                      : 'text-[var(--nz-text-muted)]'
                  }`}
                />
                <span className="whitespace-nowrap">{t(`header.storageBadge.${storageDurability.state}`)}</span>
              </button>

              {/* Settings Button */}
              <button
                type="button"
                onClick={() => handleSelectSection('settings')}
                aria-label={t('header.openSettings')}
                aria-current={activeSection === 'settings' ? 'page' : undefined}
                title={t('header.openSettings')}
                className={`nz-pressable nz-gear inline-flex h-8 w-8 items-center justify-center rounded-full ${
                  activeSection === 'settings'
                    ? 'bg-[var(--nz-accent-soft)] text-[var(--nz-accent-primary)] ring-1 ring-[var(--nz-accent-ring)]'
                    : 'text-[var(--nz-text-secondary)] hover:bg-[var(--nz-bg-surface)] hover:text-[var(--nz-text-primary)]'
                }`}
              >
                <AppIcon icon={Settings} className="h-4 w-4" />
              </button>
            </div>
          </div>
          <DayHorizon />
        </div>
      </header>

      {/* Open-Canvas Main Workspace (bottom padding clears floating pill dock) */}
      <main
        id="main-content"
        className="mx-auto w-full max-w-[82rem] flex-1 px-4 pt-5 pb-28 sm:px-6 sm:pt-6 sm:pb-32 lg:px-8"
      >
        {/* Contextual Segmented Sub-Tabs for Multi-View Hubs */}
        {subTabs && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div
              ref={subTabIndicator.containerRef}
              role="tablist"
              aria-label={activeHub ? t(`hubs.${activeHub}`) : undefined}
              className="relative inline-flex max-w-full items-center gap-1 rounded-[var(--nz-radius-pill)] border border-[var(--nz-border-subtle)] bg-[var(--nz-bg-card-muted)] p-1 shadow-[var(--nz-shadow-xs)]"
            >
              {subTabIndicator.rect.ready && (
                <span
                  aria-hidden="true"
                  className="nz-glide-pill pointer-events-none absolute top-1 bottom-1 left-0 rounded-[var(--nz-radius-pill)] bg-[var(--nz-bg-surface)] shadow-[var(--nz-shadow-xs)] ring-1 ring-[var(--nz-border-subtle)]"
                  style={{
                    width: `${subTabIndicator.rect.width}px`,
                    transform: `translate3d(${subTabIndicator.rect.x}px, 0, 0)`,
                  }}
                />
              )}

              {subTabs.map((tabSection) => {
                const isSelected = activeSection === tabSection;
                return (
                  <button
                    key={tabSection}
                    ref={subTabIndicator.setItemRef(tabSection)}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => handleSelectSection(tabSection)}
                    className={`nz-pressable relative z-10 rounded-[var(--nz-radius-pill)] px-4 py-1.5 text-xs font-semibold sm:text-sm ${
                      isSelected
                        ? `${
                            subTabIndicator.rect.ready
                              ? ''
                              : 'bg-[var(--nz-bg-surface)] shadow-[var(--nz-shadow-xs)] ring-1 ring-[var(--nz-border-subtle)]'
                          } text-[var(--nz-accent-primary)]`
                        : 'text-[var(--nz-text-muted)] hover:text-[var(--nz-text-primary)]'
                    }`}
                  >
                    {t(`nav.sections.${tabSection}`)}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div key={activeSection} className="nz-view-enter">
          {children}
        </div>
      </main>

      {/* Floating dock (5 primary hubs + quick-focus orb). It takes on the
          color of the active hub; items lift toward the cursor. */}
      <div
        className="pointer-events-none fixed inset-x-0 bottom-3 z-30 flex justify-center px-3 sm:bottom-5"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <div
          data-hub={activeHub ?? 'none'}
          className="nz-dock-wrap nz-hubtint pointer-events-auto"
        >
          <span aria-hidden="true" className="nz-dock-glow" />
          <nav
            aria-label={t('hubs.dockLabel')}
            className="nz-floating-dock nz-dock"
          >
            <div
              ref={(node) => {
                dockIndicator.containerRef.current = node;
                dockRowRef.current = node;
              }}
              className="relative flex items-center gap-0.5 sm:gap-1"
            >
              {dockIndicator.rect.ready && (
                <span
                  aria-hidden="true"
                  className="nz-glide-pill nz-dock-pill pointer-events-none absolute inset-y-0 left-0 rounded-[var(--nz-radius-pill)]"
                  style={{
                    width: `${dockIndicator.rect.width}px`,
                    transform: `translate3d(${dockIndicator.rect.x}px, 0, 0)`,
                  }}
                />
              )}

              <span aria-hidden="true" className="nz-dock-divider" />
              {PRIMARY_NAV_HUBS.map((hub) => {
                const Icon = HUB_ICONS[hub.id];
                const isActive = activeHub === hub.id;
                return (
                  <span key={hub.id} className="nz-dock-slot">
                    <button
                      ref={dockIndicator.setItemRef(hub.id)}
                      type="button"
                      data-dock-item
                      onClick={() => handleSelectHub(hub.id)}
                      aria-current={isActive ? 'page' : undefined}
                      className={`nz-dock-item ${
                        isActive && !dockIndicator.rect.ready
                          ? 'nz-dock-fallback'
                          : ''
                      }`}
                    >
                      <span className="nz-dock-item__inner">
                        <AppIcon
                          icon={Icon}
                          className="h-4 w-4 shrink-0"
                          strokeWidth={isActive ? 2.2 : 1.85}
                        />
                        <span className="nz-dock-label">
                          {t(`hubs.${hub.id}`)}
                        </span>
                      </span>
                    </button>
                    {!isActive && (
                      <span aria-hidden="true" className="nz-dock-tip">
                        {t(`hubs.${hub.id}`)}
                      </span>
                    )}
                  </span>
                );
              })}
              <span aria-hidden="true" className="nz-dock-divider" />
              <button
                type="button"
                onClick={() => handleSelectSection('focus')}
                aria-label={t('quickAdd.actions.focus')}
                title={t('quickAdd.actions.focus')}
                className="nz-orb"
                style={{
                  background:
                    'radial-gradient(circle at 30% 25%, var(--nz-hero-sky-horizon), var(--nz-sun) 55%, var(--nz-coral))',
                }}
              >
                <span aria-hidden="true" className="nz-orb__rays" />
                <AppIcon icon={Play} className="h-5 w-5" />
              </button>
            </div>
          </nav>
        </div>
      </div>

      {/* Header Utility Overlays */}
      <QuickJumpModal
        open={quickJumpOpen}
        activeSection={activeSection}
        onClose={() => setQuickJumpOpen(false)}
        onSelectSection={handleSelectSection}
      />
      <QuickAddModal
        open={quickAddOpen}
        onClose={() => setQuickAddOpen(false)}
        onNavigate={handleSelectSection}
      />
      <NotificationDrawer
        open={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
      />
    </div>
  );
}
