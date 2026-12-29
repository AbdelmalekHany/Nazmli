import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { CommandPalette } from './components/CommandPalette';
import { DesktopPopupWindow } from './components/DesktopPopupWindow';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ClickRippleEffect } from './components/ClickRippleEffect';
import { DesktopIslandWindow, InAppIslandOverlay } from './components/DesktopIslandWindow';
import { Sidebar } from './components/Sidebar';
import { Titlebar } from './components/Titlebar';
import { SidebarIcon } from './components/SidebarIcons';
import { ToastStack } from './components/ToastStack';
import { HomeView } from './components/views/HomeView';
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

  const canvasInlineStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (
      bgStyle !== 'geometric' &&
      bgStyle !== 'rings' &&
      bgStyle !== 'waves' &&
      bgStyle !== 'constellation' &&
      bgStyle !== 'lattice'
    ) {
      return undefined;
    }
    const tokens = resolveThemeTokens({
      theme,
      bgColor,
      accentColor,
      secondaryColorMode,
      secondaryColor,
    });
    const primaryEnc = encodeURIComponent(tokens.primary);
    const goldEnc = encodeURIComponent(tokens.gold);
    const strokeAlpha = patternIntensity === 'vivid' ? 0.14 : patternIntensity === 'medium' ? 0.085 : 0.045;
    const goldAlpha = patternIntensity === 'vivid' ? 0.11 : patternIntensity === 'medium' ? 0.065 : 0.038;
    const glowAlpha = theme === 'light' ? 0.06 : patternIntensity === 'vivid' ? 0.18 : patternIntensity === 'medium' ? 0.12 : 0.085;

    if (bgStyle === 'rings') {
      const ringAlpha = patternIntensity === 'vivid' ? 0.15 : patternIntensity === 'medium' ? 0.095 : 0.05;
      return {
        backgroundImage: `radial-gradient(ellipse 75% 44% at 50% 0%, rgba(${tokens.accentRgb}, ${glowAlpha}), transparent 72%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96'%3E%3Cg fill='none' stroke='${primaryEnc}' stroke-opacity='${ringAlpha}' stroke-width='0.9'%3E%3Ccircle cx='48' cy='48' r='20'/%3E%3Ccircle cx='48' cy='48' r='36' stroke='${goldEnc}' stroke-opacity='${goldAlpha}'/%3E%3Ccircle cx='48' cy='48' r='4'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundSize: '100% 100%, 96px 96px',
      };
    }

    if (bgStyle === 'waves') {
      const waveAlpha = patternIntensity === 'vivid' ? 0.18 : patternIntensity === 'medium' ? 0.11 : 0.055;
      return {
        backgroundImage: `radial-gradient(ellipse 80% 42% at 50% 0%, rgba(${tokens.accentRgb}, ${glowAlpha}), transparent 72%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='144' height='72' viewBox='0 0 144 72'%3E%3Cg fill='none' stroke-width='1'%3E%3Cpath d='M0 20 Q 36 4, 72 20 T 144 20' stroke='${primaryEnc}' stroke-opacity='${waveAlpha}'/%3E%3Cpath d='M0 44 Q 36 60, 72 44 T 144 44' stroke='${goldEnc}' stroke-opacity='${goldAlpha}'/%3E%3Cpath d='M0 64 Q 36 54, 72 64 T 144 64' stroke='${primaryEnc}' stroke-opacity='${(waveAlpha * 0.6).toFixed(3)}'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundSize: '100% 100%, 144px 72px',
      };
    }

    if (bgStyle === 'constellation') {
      const starAlpha = patternIntensity === 'vivid' ? 0.34 : patternIntensity === 'medium' ? 0.22 : 0.12;
      const linkAlpha = patternIntensity === 'vivid' ? 0.12 : patternIntensity === 'medium' ? 0.075 : 0.04;
      return {
        backgroundImage: `radial-gradient(ellipse 75% 45% at 50% 0%, rgba(${tokens.accentRgb}, ${glowAlpha}), transparent 74%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E%3Cg fill='none'%3E%3Cpath d='M28 32 L78 52 L118 28 M78 52 L104 106 L142 126 M24 118 L66 134 L104 106' stroke='${primaryEnc}' stroke-opacity='${linkAlpha}' stroke-width='0.8'/%3E%3Ccircle cx='28' cy='32' r='1.7' fill='${primaryEnc}' fill-opacity='${starAlpha}'/%3E%3Ccircle cx='78' cy='52' r='2' fill='${goldEnc}' fill-opacity='${starAlpha}'/%3E%3Ccircle cx='118' cy='28' r='1.3' fill='${primaryEnc}' fill-opacity='${starAlpha}'/%3E%3Ccircle cx='104' cy='106' r='1.8' fill='${primaryEnc}' fill-opacity='${starAlpha}'/%3E%3Ccircle cx='142' cy='126' r='1.4' fill='${goldEnc}' fill-opacity='${starAlpha}'/%3E%3Ccircle cx='24' cy='118' r='1.2' fill='${goldEnc}' fill-opacity='${starAlpha}'/%3E%3Ccircle cx='66' cy='134' r='1.5' fill='${primaryEnc}' fill-opacity='${starAlpha}'/%3E%3Cpath d='M138 66 L140 72 L146 74 L140 76 L138 82 L136 76 L130 74 L136 72 Z' fill='${goldEnc}' fill-opacity='${(starAlpha * 0.85).toFixed(3)}'/%3E%3Cpath d='M48 84 L49.5 88.5 L54 90 L49.5 91.5 L48 96 L46.5 91.5 L42 90 L46.5 88.5 Z' fill='${primaryEnc}' fill-opacity='${(starAlpha * 0.85).toFixed(3)}'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundSize: '100% 100%, 160px 160px',
      };
    }

    if (bgStyle === 'lattice') {
      const latAlpha = patternIntensity === 'vivid' ? 0.14 : patternIntensity === 'medium' ? 0.085 : 0.045;
      return {
        backgroundImage: `radial-gradient(ellipse 75% 42% at 50% 0%, rgba(${tokens.accentRgb}, ${glowAlpha}), transparent 72%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke-width='0.85'%3E%3Cpath d='M0 32 L32 0 L64 32 L32 64 Z' stroke='${primaryEnc}' stroke-opacity='${latAlpha}'/%3E%3Cpath d='M16 16 L48 16 L48 48 L16 48 Z' stroke='${goldEnc}' stroke-opacity='${goldAlpha}'/%3E%3Cpath d='M0 0 L16 16 M64 0 L48 16 M0 64 L16 48 M64 64 L48 48' stroke='${primaryEnc}' stroke-opacity='${latAlpha}'/%3E%3C/g%3E%3C/svg%3E")`,
        backgroundSize: '100% 100%, 64px 64px',
      };
    }

    return {
      backgroundImage: `radial-gradient(ellipse 75% 42% at 32% 0%, rgba(${tokens.accentRgb}, ${glowAlpha}), transparent 70%), radial-gradient(ellipse 50% 35% at 85% 8%, rgba(${tokens.goldRgb}, ${goldAlpha}), transparent 65%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='${primaryEnc}' stroke-opacity='${strokeAlpha}' stroke-width='0.8'%3E%3Cpath d='M32 4 L38 26 L60 32 L38 38 L32 60 L26 38 L4 32 L26 26 Z'/%3E%3Crect x='20' y='20' width='24' height='24' stroke='${goldEnc}' stroke-opacity='${goldAlpha}'/%3E%3Ccircle cx='32' cy='32' r='3' stroke-opacity='${strokeAlpha}'/%3E%3C/g%3E%3C/svg%3E")`,
      backgroundSize: '100% 100%, 100% 100%, 64px 64px',
    };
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
          className={`relative z-10 wails-no-drag flex-1 min-w-0 min-h-0 overscroll-y-contain px-4 sm:px-6 lg:px-8 2xl:px-12 pt-2.5 lg:pt-3 ${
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
      <ShortcutsModal />
      <WindowsPopupPreview />
      {!isNativeHostAvailable() && data.preferences.desktopIslandEnabled && <InAppIslandOverlay />}
      <ToastStack />
      <ClickRippleEffect />
    </div>
  );
}

export default function App() {
  if (isDesktopIslandWindowMode()) {
    return (
      <ErrorBoundary>
        <DesktopIslandWindow />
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
