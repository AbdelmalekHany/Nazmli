export type NavSectionId =
  | 'dashboard'
  | 'planner'
  | 'tasks'
  | 'calendar'
  | 'habits'
  | 'focus'
  | 'goals'
  | 'rewards'
  | 'analytics'
  | 'notes'
  | 'settings';

export type NavGroup = 'core' | 'growth' | 'system';

export interface NavItemDefinition {
  id: NavSectionId;
  group: NavGroup;
  plannedMilestone: string;
}

export const PRIMARY_NAV_ITEMS: readonly NavItemDefinition[] = [
  { id: 'dashboard', group: 'core', plannedMilestone: '1E' },
  { id: 'planner', group: 'core', plannedMilestone: '1C' },
  { id: 'calendar', group: 'core', plannedMilestone: '1C' },
  { id: 'tasks', group: 'core', plannedMilestone: '1B' },
  { id: 'goals', group: 'growth', plannedMilestone: '4' },
  { id: 'notes', group: 'core', plannedMilestone: '4' },
  { id: 'focus', group: 'growth', plannedMilestone: '1D' },
  { id: 'habits', group: 'growth', plannedMilestone: '1D' },
  { id: 'rewards', group: 'growth', plannedMilestone: '2' },
  { id: 'analytics', group: 'growth', plannedMilestone: '5' },
  { id: 'settings', group: 'system', plannedMilestone: '1A' },
] as const;

export type NavHubId =
  | 'dashboard'
  | 'schedule'
  | 'work'
  | 'focusHabits'
  | 'progress';

export interface NavHubDefinition {
  id: NavHubId;
  sections: readonly NavSectionId[];
}

export const PRIMARY_NAV_HUBS: readonly NavHubDefinition[] = [
  { id: 'dashboard', sections: ['dashboard'] },
  { id: 'schedule', sections: ['planner', 'calendar'] },
  { id: 'work', sections: ['tasks', 'goals', 'notes'] },
  { id: 'focusHabits', sections: ['focus', 'habits'] },
  { id: 'progress', sections: ['rewards', 'analytics'] },
] as const;

export function getHubForSection(sectionId: NavSectionId): NavHubId | null {
  const match = PRIMARY_NAV_HUBS.find((hub) => hub.sections.includes(sectionId));
  return match ? match.id : null;
}
