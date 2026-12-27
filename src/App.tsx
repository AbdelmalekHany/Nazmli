import { useEffect, useMemo, useRef } from 'react';
import { CommandPalette } from './components/CommandPalette';
import { DesktopPopupWindow } from './components/DesktopPopupWindow';
import { Sidebar } from './components/Sidebar';
import { Titlebar } from './components/Titlebar';
import { ToastStack } from './components/ToastStack';
import { AnalyticsView } from './components/views/AnalyticsView';
import { HabitsView } from './components/views/HabitsView';
import { HomeView } from './components/views/HomeView';
import { PlannerView } from './components/views/PlannerView';
import { PomodoroView } from './components/views/PomodoroView';
import { PreferencesView } from './components/views/PreferencesView';
import { TasksView } from './components/views/TasksView';
import { TodayView } from './components/views/TodayView';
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
import { isPopupWindowMode } from './utils/desktopBridge';
import { resolveThemeTokens } from './utils/theme';

function NazmliShell() {
  const { data, activeView } = useNazmli();
  const { bgStyle, patternIntensity, theme, bgColor, accentColor, secondaryColorMode, secondaryColor } =
    data.preferences;
  const mainScrollRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mainScrollRef.current) {
      mainScrollRef.current.scrollTop = 0;
    }
  }, [activeView]);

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
    <div className="h-screen overflow-hidden flex flex-col bg-nz-bg text-nz-on-surface font-body selection:bg-nz-primary-container selection:text-nz-on-primary-container">
      <Titlebar />
      <div className="relative flex-1 min-h-0 flex min-w-0 overflow-hidden">
        <div aria-hidden="true" className={`pointer-events-none absolute inset-0 ${canvasClass}`} style={canvasInlineStyle} />
        <div className="relative z-10 flex flex-1 min-h-0 min-w-0">
          <Sidebar />
          <main
            ref={mainScrollRef}
            id="nz-main-scroll"
            className="wails-no-drag flex-1 min-w-0 min-h-0 overflow-y-auto overscroll-y-contain px-4 sm:px-6 lg:px-8 2xl:px-12 py-5 lg:py-7"
          >
            <div key={activeView} className="nz-view-enter w-full min-h-full flex flex-col">
              {activeView === 'home' && <HomeView />}
              {activeView === 'today' && <TodayView />}
              {activeView === 'planner' && <PlannerView />}
              {activeView === 'tasks' && <TasksView />}
              {activeView === 'pomodoro' && <PomodoroView />}
              {activeView === 'habits' && <HabitsView />}
              {activeView === 'analytics' && <AnalyticsView />}
              {activeView === 'preferences' && <PreferencesView />}
            </div>
          </main>
        </div>
      </div>
      <CommandPalette />
      <AddTaskModal />
      <TaskDetailsModal />
      <DailyReviewModal />
      <HabitCalendarModal />
      <FirstRunSetupModal />
      <ShortcutsModal />
      <WindowsPopupPreview />
      <ToastStack />
    </div>
  );
}

export default function App() {
  if (isPopupWindowMode()) {
    return <DesktopPopupWindow />;
  }
  return (
    <NazmliProvider>
      <NazmliShell />
    </NazmliProvider>
  );
}
