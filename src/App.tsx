import { useMemo } from 'react';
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

function NazmliShell() {
  const { data, activeView } = useNazmli();
  const { bgStyle, patternIntensity, theme } = data.preferences;

  const canvasClass = useMemo(() => {
    if (bgStyle === 'moving-glow') return 'canvas-surface canvas-style-moving-glow';
    if (bgStyle === 'soft-glow') return 'canvas-surface canvas-style-soft-glow';
    if (bgStyle === 'dots') return 'canvas-surface canvas-style-dots';
    if (bgStyle === 'plain') return 'canvas-surface canvas-style-plain';
    return 'canvas-surface';
  }, [bgStyle]);

  const geometricStyle = useMemo<React.CSSProperties | undefined>(() => {
    if (bgStyle !== 'geometric') return undefined;
    const strokeAlpha = patternIntensity === 'vivid' ? 0.14 : patternIntensity === 'medium' ? 0.085 : 0.045;
    const goldAlpha = patternIntensity === 'vivid' ? 0.1 : patternIntensity === 'medium' ? 0.06 : 0.035;
    const glowAlpha = theme === 'light' ? 0.06 : patternIntensity === 'vivid' ? 0.18 : patternIntensity === 'medium' ? 0.12 : 0.085;
    const strokeColor = theme === 'light' ? '%23006C47' : '%2304E199';
    return {
      backgroundImage: `radial-gradient(ellipse 75% 42% at 32% 0%, rgba(var(--nz-accent-rgb), ${glowAlpha}), transparent 70%), radial-gradient(ellipse 50% 35% at 85% 8%, rgba(229, 184, 92, ${goldAlpha}), transparent 65%), url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64'%3E%3Cg fill='none' stroke='${strokeColor}' stroke-opacity='${strokeAlpha}' stroke-width='0.8'%3E%3Cpath d='M32 4 L38 26 L60 32 L38 38 L32 60 L26 38 L4 32 L26 26 Z'/%3E%3Crect x='20' y='20' width='24' height='24' stroke='%23E5B85C' stroke-opacity='${goldAlpha}'/%3E%3Ccircle cx='32' cy='32' r='3' stroke-opacity='${strokeAlpha}'/%3E%3C/g%3E%3C/svg%3E")`,
      backgroundSize: '100% 100%, 100% 100%, 64px 64px',
    };
  }, [bgStyle, patternIntensity, theme]);

  return (
    <div className="min-h-screen flex flex-col bg-nz-bg text-nz-on-surface font-body selection:bg-nz-primary-container selection:text-nz-on-primary-container">
      <Titlebar />
      <div className="flex-1 flex min-w-0">
        <Sidebar />
        <main className={`flex-1 min-w-0 px-4 sm:px-6 lg:px-8 2xl:px-12 py-5 lg:py-7 ${canvasClass}`} style={geometricStyle}>
          {activeView === 'home' && <HomeView />}
          {activeView === 'today' && <TodayView />}
          {activeView === 'planner' && <PlannerView />}
          {activeView === 'tasks' && <TasksView />}
          {activeView === 'pomodoro' && <PomodoroView />}
          {activeView === 'habits' && <HabitsView />}
          {activeView === 'analytics' && <AnalyticsView />}
          {activeView === 'preferences' && <PreferencesView />}
        </main>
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
