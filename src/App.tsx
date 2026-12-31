import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { CommandPalette } from './components/CommandPalette';
import { DesktopPopupWindow } from './components/DesktopPopupWindow';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ClickRippleEffect } from './components/ClickRippleEffect';
import { CelebrationLayer } from './components/CelebrationLayer';
import { DesktopIslandWindow, InAppIslandOverlay } from './components/DesktopIslandWindow';
import { QuickAddFab } from './components/QuickAddFab';
import { Sidebar } from './components/Sidebar';
import { Titlebar } from './components/Titlebar';
import { SidebarIcon } from './components/SidebarIcons';
import { ToastStack } from './components/ToastStack';
import { HomeView } from './components/views/HomeView';
import { FirstRunGuide } from './components/FirstRunGuide';
import {
  AddTaskModal,
  DailyReviewModal,
  FirstRunSetupModal,
  HabitCalendarModal,
  TaskDetailsModal,
} from './components/Modals';
import { ShortcutsModal } from './components/ShortcutsModal';
import { WindowsPopupPreview } from './components/WindowsPopupPreview';
import { NazmliProvider, useNazmli } from './context/NazmliContext';
import { isDesktopIslandWindowMode, isNativeHostAvailable, isPopupWindowMode } from './utils/desktopBridge';
import { getCanvasBackgroundStyle } from './utils/backgroundStyles';
import { resolveThemeTokens } from './utils/theme';

const AnalyticsView = lazy(() =>
  import('./components/views/AnalyticsView').then(({ AnalyticsView }) => ({ default: AnalyticsView })),
);
const HabitsView = lazy(() =>
  import('./components/views/HabitsView').then(({ HabitsView }) => ({ default: HabitsView })),
);
const PlannerView = lazy(() =>
  import('./components/views/PlannerView').then(({ PlannerView }) => ({ default: PlannerView })),
);
const PomodoroView = lazy(() =>
  import('./components/views/PomodoroView').then(({ PomodoroView }) => ({ default: PomodoroView })),
);
const PreferencesView = lazy(() =>
  import('./components/views/PreferencesView').then(({ PreferencesView }) => ({ default: PreferencesView })),
);
const TasksView = lazy(() =>
  import('./components/views/TasksView').then(({ TasksView }) => ({ default: TasksView })),
);
const TodayView = lazy(() =>
  import('./components/views/TodayView').then(({ TodayView }) => ({ default: TodayView })),
);

function getCompactNavLabel(viewId: string, isAr: boolean): string {
  if (isAr) {
    switch (viewId) {
      case 'home': return 'الرئيسية';
      case 'today': return 'اليوم';
      case 'planner': return 'المخطط';
      case 'tasks': return 'المهام';
      case 'pomodoro': return 'التركيز';
      case 'habits': return 'العادات';
      case 'analytics': return 'التحليلات';
      case 'preferences': return 'الإعدادات';
      default: return viewId;
    }
  }
  switch (viewId) {
    case 'home': return 'Home';
    case 'today': return 'Today';
    case 'planner': return 'Planner';
    case 'tasks': return 'Tasks';
    case 'pomodoro': return 'Focus';
    case 'habits': return 'Habits';
    case 'analytics': return 'Analytics';
    case 'preferences': return 'Settings';
    default: return viewId;
  }
}

function NazmliShell() {
  const { data, activeView, setActiveView } = useNazmli();
  const { bgStyle, patternIntensity, theme, bgColor, accentColor, secondaryColorMode, secondaryColor } =
    data.preferences;
  const mainScrollRef = useRef<HTMLElement>(null);
  const [compactNavVisible, setCompactNavVisible] = useState(() =>
    typeof window === 'undefined' ? false : window.innerWidth <= 440 || window.innerHeight <= 500
  );
  const fitViewport = activeView === 'today';

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [activeView]);

  useEffect(() => {
    const updateCompactNavigation = () => {
      setCompactNavVisible(window.innerWidth <= 440 || window.innerHeight <= 500);
    };
    window.addEventListener('resize', updateCompactNavigation);
    return () => window.removeEventListener('resize', updateCompactNavigation);
  }, []);

  const canvasClass = useMemo(() => {
    if (bgStyle === 'moving-glow') return 'canvas-surface canvas-style-moving-glow';
    if (bgStyle === 'soft-glow') return 'canvas-surface canvas-style-soft-glow';
    if (bgStyle === 'dots') return 'canvas-surface canvas-style-dots';
    if (bgStyle === 'grid') return 'canvas-surface canvas-style-grid';
    if (bgStyle === 'plain') return 'canvas-surface canvas-style-plain';
    return 'canvas-surface';
  }, [bgStyle]);

  const canvasInlineStyle = useMemo<React.CSSProperties>(() => {
    const tokens = resolveThemeTokens({
      theme,
      bgColor,
      accentColor,
      secondaryColorMode,
      secondaryColor,
    });
    return getCanvasBackgroundStyle({
      bgStyle,
      patternIntensity,
      theme,
      tokens,
    });
  }, [bgStyle, patternIntensity, theme, bgColor, accentColor, secondaryColorMode, secondaryColor]);

  return (
    <div className="h-screen overflow-hidden flex bg-nz-bg text-nz-on-surface font-body selection:bg-nz-primary-container selection:text-nz-on-primary-container">
      <Sidebar />
      <div className="relative flex-1 min-w-0 min-h-0 flex flex-col overflow-hidden">
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${canvasClass}`} style={canvasInlineStyle} />
        <Titlebar />
        <main
          ref={mainScrollRef}
          id="nz-main-scroll"
          className={`relative z-10 wails-no-drag flex-1 min-w-0 min-h-0 overscroll-y-contain px-4 sm:px-6 lg:px-8 2xl:px-12 pt-3 lg:pt-4 ${
            fitViewport ? 'pb-0 overflow-hidden' : 'pb-5 lg:pb-6 overflow-y-auto'
          }`}
        >
          <div
            key={activeView}
            className={`nz-view-enter w-full flex flex-col ${
              fitViewport ? 'h-full min-h-0' : 'min-h-full'
            }`}
          >
            <Suspense
              fallback={
                <div
                  className="flex min-h-[40vh] items-center justify-center"
                  role="status"
                  aria-label={data.preferences.language === 'ar' ? 'جارٍ تحميل الصفحة' : 'Loading view'}
                >
                  <span className="h-5 w-5 animate-spin rounded-full border-2 border-nz-outline/30 border-t-nz-primary" />
                </div>
              }
            >
              {activeView === 'home' && <HomeView />}
              {activeView === 'today' && <TodayView />}
              {activeView === 'planner' && <PlannerView />}
              {activeView === 'tasks' && <TasksView />}
              {activeView === 'pomodoro' && <PomodoroView />}
              {activeView === 'habits' && <HabitsView />}
              {activeView === 'analytics' && <AnalyticsView />}
              {activeView === 'preferences' && <PreferencesView />}
            </Suspense>
          </div>
        </main>
        {compactNavVisible && (
          <nav
            data-tour="compact-nav"
            aria-label={data.preferences.language === 'ar' ? 'التنقل الأساسي' : 'Primary navigation'}
            className="relative z-40 shrink-0 h-[64px] px-1 pb-[env(safe-area-inset-bottom)] border-t border-nz-outline-variant/70 bg-nz-surface-low flex items-stretch justify-around"
          >
            {([
              ['home', 'home'],
              ['today', 'today'],
              ['planner', 'planner'],
              ['tasks', 'tasks'],
              ['pomodoro', 'pomodoro'],
              ['habits', 'habits'],
              ['analytics', 'analytics'],
              ['preferences', 'preferences'],
            ] as const).map(([viewId, icon]) => {
              const active = activeView === viewId;
              const label = getCompactNavLabel(viewId, data.preferences.language === 'ar');
              return (
                <button
                  key={viewId}
                  type="button"
                  onClick={() => setActiveView(viewId)}
                  aria-label={label}
                  aria-current={active ? 'page' : undefined}
                  className={`min-w-0 flex-1 px-0.5 flex flex-col items-center justify-center gap-1 font-label text-[10px] ${
                    active
                      ? 'text-nz-primary'
                      : 'text-nz-on-surface-variant hover:text-nz-on-surface'
                  }`}
                >
                  <span className={`w-8 h-7 rounded-[var(--nz-radius)] flex items-center justify-center ${
                    active ? 'bg-nz-primary/12' : ''
                  }`}>
                    <SidebarIcon name={icon} active={active} size={17} />
                  </span>
                  <span className="w-full truncate text-center">{label}</span>
                </button>
              );
            })}
          </nav>
        )}
      </div>
      <CommandPalette />
      <AddTaskModal />
      <TaskDetailsModal />
      <DailyReviewModal />
      <HabitCalendarModal />
      <FirstRunSetupModal />
      <FirstRunGuide />
      <ShortcutsModal />
      <WindowsPopupPreview />
      {!isNativeHostAvailable() && data.preferences.desktopIslandEnabled && <InAppIslandOverlay />}
      <QuickAddFab compactNavVisible={compactNavVisible} />
      <ToastStack />
      <CelebrationLayer />
      <ClickRippleEffect />
    </div>
  );
}

export default function App() {
  if (isDesktopIslandWindowMode()) {
    return (
      <ErrorBoundary>
        <DesktopIslandWindow />
        <CelebrationLayer />
      </ErrorBoundary>
    );
  }
  if (isPopupWindowMode()) {
    return (
      <ErrorBoundary>
        <DesktopPopupWindow />
      </ErrorBoundary>
    );
  }
  return (
    <ErrorBoundary>
      <NazmliProvider>
        <NazmliShell />
      </NazmliProvider>
    </ErrorBoundary>
  );
}
