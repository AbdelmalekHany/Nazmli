import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '@/App';
import { useSettingsStore } from '@/application/stores/useSettingsStore';
import { InMemorySettingsRepository } from '@/infrastructure/db/inMemorySettingsRepository';
import { BrowserStorageDurabilityService } from '@/infrastructure/db/storageDurability';

describe('Open-Canvas App Shell, Floating Dock, Ctrl+K, RTL & Settings Persistence', () => {
  let repo: InMemorySettingsRepository;

  beforeEach(() => {
    repo = new InMemorySettingsRepository();
    const durability = new BrowserStorageDurabilityService(() => ({
      persisted: async () => false,
      persist: async () => false,
    }));
    useSettingsStore.getState().configureAdapters(repo, durability);
  });

  it('renders the 5-hub floating bottom dock and switches contextual sub-tabs', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(useSettingsStore.getState().hydrated).toBe(true);
    });

    const dock = screen.getByRole('navigation', { name: 'Primary navigation' });
    expect(within(dock).getByRole('button', { name: 'Today' })).toBeInTheDocument();
    expect(within(dock).getByRole('button', { name: 'Schedule' })).toBeInTheDocument();
    expect(within(dock).getByRole('button', { name: 'Work' })).toBeInTheDocument();
    expect(within(dock).getByRole('button', { name: 'Focus & Habits' })).toBeInTheDocument();
    expect(within(dock).getByRole('button', { name: 'Progress' })).toBeInTheDocument();

    // Navigate to Schedule hub -> defaults to Planner, shows Planner | Calendar sub-tabs
    await user.click(within(dock).getByRole('button', { name: 'Schedule' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Intelligent Planner' }),
    ).toBeInTheDocument();

    const scheduleTabs = screen.getByRole('tablist', { name: 'Schedule' });
    expect(within(scheduleTabs).getByRole('tab', { name: 'Planner' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(within(scheduleTabs).getByRole('tab', { name: 'Calendar' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Calendar & Timetable' }),
    ).toBeInTheDocument();

    // Navigate to Work hub -> Tasks | Goals | Notes sub-tabs
    await user.click(within(dock).getByRole('button', { name: 'Work' }));
    const workTabs = screen.getByRole('tablist', { name: 'Work' });
    expect(within(workTabs).getByRole('tab', { name: 'Tasks' })).toBeInTheDocument();
    expect(within(workTabs).getByRole('tab', { name: 'Goals' })).toBeInTheDocument();
    expect(within(workTabs).getByRole('tab', { name: 'Notes' })).toBeInTheDocument();

    await user.click(within(workTabs).getByRole('tab', { name: 'Goals' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Goals & Milestones' }),
    ).toBeInTheDocument();

    // Switching back to Schedule remembers Calendar sub-tab
    await user.click(within(dock).getByRole('button', { name: 'Schedule' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'Calendar & Timetable' }),
    ).toBeInTheDocument();
  });

  it('opens Ctrl+K quick-jump launcher, filters sections, and navigates cleanly', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(useSettingsStore.getState().hydrated).toBe(true);
    });

    await user.keyboard('{Control>}k{/Control}');
    const dialog = screen.getByRole('dialog', { name: 'Quick jump navigation' });
    expect(dialog).toBeInTheDocument();

    const searchInput = within(dialog).getByRole('searchbox');
    await user.type(searchInput, 'Analytics');

    const analyticsOption = within(dialog).getByRole('option', { name: /Analytics/i });
    await user.click(analyticsOption);

    expect(screen.queryByRole('dialog', { name: 'Quick jump navigation' })).not.toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Analytics' }),
    ).toBeInTheDocument();

    // Verify Progress hub contextual sub-tabs show Analytics selected
    const progressTabs = screen.getByRole('tablist', { name: 'Progress' });
    expect(within(progressTabs).getByRole('tab', { name: 'Analytics' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('opens Quick Actions (+ Add) and Notification Center overlays from top header', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(useSettingsStore.getState().hydrated).toBe(true);
    });

    await user.click(screen.getByRole('button', { name: 'Quick actions (+ Add)' }));
    const quickAddDialog = screen.getByRole('dialog', { name: 'Quick Actions' });
    await user.click(within(quickAddDialog).getByRole('button', { name: /New Task/i }));
    expect(screen.getByRole('heading', { level: 1, name: 'Tasks' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open notification center' }));
    expect(screen.getByRole('dialog', { name: 'Notification Center' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Notification Center' })).not.toBeInTheDocument();
  });

  it('switches English LTR <-> Arabic RTL instantaneously across dock and Settings', async () => {
    const user = userEvent.setup();
    render(<App />);

    await waitFor(() => {
      expect(useSettingsStore.getState().hydrated).toBe(true);
    });

    expect(document.documentElement.dir).toBe('ltr');

    await user.click(screen.getByRole('button', { name: 'العربية' }));

    await waitFor(() => {
      expect(document.documentElement.dir).toBe('rtl');
      expect(document.documentElement.lang).toBe('ar');
    });

    const arabicDock = screen.getByRole('navigation', { name: 'التنقل الرئيسي' });
    expect(within(arabicDock).getByRole('button', { name: 'التركيز والعادات' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'فتح الإعدادات' }));
    expect(
      screen.getByRole('heading', { level: 1, name: 'الإعدادات' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('تنبيه مهم حول بيانات المتصفح'),
    ).toBeInTheDocument();
  });

  it('persists theme, text size, reduced motion, and storage requests across reloads', async () => {
    const user = userEvent.setup();
    let allowGrant = false;
    const durability = new BrowserStorageDurabilityService(() => ({
      persisted: async () => false,
      persist: async () => allowGrant,
    }));
    useSettingsStore.getState().configureAdapters(repo, durability);

    const { unmount } = render(<App />);

    await waitFor(() => {
      expect(useSettingsStore.getState().hydrated).toBe(true);
    });

    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    await user.click(screen.getByRole('radio', { name: /Dark/i }));
    await user.click(screen.getByRole('radio', { name: 'Large' }));
    await user.click(screen.getByRole('switch', { name: 'Reduced motion' }));

    allowGrant = true;
    await user.click(screen.getByRole('button', { name: 'Request persistent storage' }));

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
      expect(document.documentElement.getAttribute('data-text-size')).toBe('lg');
      expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('true');
      expect(useSettingsStore.getState().storageDurability.state).toBe('persisted');
    });

    unmount();

    // Simulate page reload with persisted repository
    useSettingsStore.getState().configureAdapters(repo, durability);
    render(<App />);

    await waitFor(() => {
      expect(useSettingsStore.getState().hydrated).toBe(true);
    });
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-text-size')).toBe('lg');
    expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('true');

    // Reset back to defaults
    await user.click(screen.getByRole('button', { name: 'Open settings' }));
    await user.click(screen.getByRole('button', { name: 'Reset to defaults' }));

    await waitFor(() => {
      expect(document.documentElement.getAttribute('data-theme')).toBe('light');
      expect(document.documentElement.getAttribute('data-text-size')).toBe('md');
      expect(document.documentElement.getAttribute('data-reduced-motion')).toBe('false');
    });
  });
});
