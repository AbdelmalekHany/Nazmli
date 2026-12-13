import { useEffect, useState } from 'react';
import { PRIMARY_NAV_ITEMS, type NavSectionId } from '@/domain/models/navigation';
import { useSettingsStore } from '@/application/stores/useSettingsStore';
import { AppShell } from '@/ui/layouts/AppShell';
import { SettingsView } from '@/ui/features/settings/SettingsView';
import { TasksView } from '@/ui/features/tasks/TasksView';
import { CalendarView } from '@/ui/features/schedule/CalendarView';
import { FocusView } from '@/ui/features/focus/FocusView';
import { HabitsView } from '@/ui/features/habits/HabitsView';
import { DashboardView } from '@/ui/features/dashboard/DashboardView';
import { NotesView } from '@/ui/features/notes/NotesView';
import { GoalsView } from '@/ui/features/goals/GoalsView';
import { AnalyticsView } from '@/ui/features/analytics/AnalyticsView';
import { PlannerView } from '@/ui/features/schedule/PlannerView';
import { SectionPlaceholderView } from '@/ui/features/shell/SectionPlaceholderView';

export function App() {
  const [activeSection, setActiveSection] = useState<NavSectionId>('dashboard');
  const hydrated = useSettingsStore((s) => s.hydrated);
  const hydrate = useSettingsStore((s) => s.hydrate);

  useEffect(() => {
    if (!hydrated) {
      void hydrate();
    }
  }, [hydrated, hydrate]);

  const activeDefinition = PRIMARY_NAV_ITEMS.find(
    (item) => item.id === activeSection,
  );

  return (
    <AppShell
      activeSection={activeSection}
      onSelectSection={setActiveSection}
    >
      {activeSection === 'settings' ? (
        <SettingsView />
      ) : activeSection === 'dashboard' ? (
        <DashboardView onNavigate={setActiveSection} />
      ) : activeSection === 'tasks' ? (
        <TasksView />
      ) : activeSection === 'planner' ? (
        <PlannerView />
      ) : activeSection === 'calendar' ? (
        <CalendarView />
      ) : activeSection === 'focus' ? (
        <FocusView />
      ) : activeSection === 'habits' ? (
        <HabitsView />
      ) : activeSection === 'notes' ? (
        <NotesView />
      ) : activeSection === 'goals' ? (
        <GoalsView />
      ) : activeSection === 'analytics' ? (
        <AnalyticsView />
      ) : (
        <SectionPlaceholderView
          sectionId={activeSection}
          plannedMilestone={activeDefinition?.plannedMilestone ?? '1B'}
          onOpenSettings={() => setActiveSection('settings')}
        />
      )}
    </AppShell>
  );
}

export default App;
