import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { TasksView } from '@/ui/features/tasks/TasksView';
import { nazmliDb } from '@/infrastructure/db/nazmliDb';

describe('TasksView Milestone 1B', () => {
  beforeEach(async () => { await nazmliDb.open(); await Promise.all([nazmliDb.tasks.clear(), nazmliDb.categories.clear(), nazmliDb.tags.clear()]); });

  it('creates a task, completes it, and deletes it', async () => {
    const user = userEvent.setup();
    render(<TasksView />);
    await user.click(screen.getByRole('button', { name: 'Add task' }));
    const dialog = screen.getByRole('dialog', { name: 'New task' });
    await user.type(within(dialog).getByRole('textbox', { name: 'Task name' }), 'Study Arabic');
    await user.click(within(dialog).getByRole('button', { name: 'Save task' }));
    expect(await screen.findByText('Study Arabic')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Mark complete' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mark active' })).toBeInTheDocument());
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await user.click(screen.getByRole('button', { name: 'Delete' }));
  });

  it('creates category and tag and uses filtering controls', async () => {
    const user = userEvent.setup();
    render(<TasksView />);
    await user.type(screen.getByPlaceholderText('Category name'), 'Study');
    await user.click(screen.getByRole('button', { name: 'Add category' }));
    expect((await screen.findAllByText('Study')).length).toBeGreaterThan(0);
    await user.type(screen.getByPlaceholderText('Tag name'), 'exam');
    await user.click(screen.getByRole('button', { name: 'Add tag' }));
    expect(await screen.findByText('#exam')).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Category' })).toBeInTheDocument();
    expect(screen.getByRole('combobox', { name: 'Tag' })).toBeInTheDocument();
  });
});
