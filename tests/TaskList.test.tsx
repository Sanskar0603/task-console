import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import tasksReducer from '@/features/tasks/slices/tasksSlice';
import { TaskList } from '@/components/TaskList';
import { TaskStatus, type Task } from '@/features/tasks/types';

jest.mock('@/lib/taskCache', () => ({
  readCachedTasks: jest.fn().mockResolvedValue(null),
  writeCachedTasks: jest.fn().mockResolvedValue(undefined),
  readCacheTimestamp: jest.fn().mockResolvedValue(null),
  clearTaskCache: jest.fn().mockResolvedValue(undefined),
}));

function buildTask(overrides: Partial<Task>): Task {
  return {
    id: 'id',
    title: 'Untitled',
    status: TaskStatus.Todo,
    type: { kind: 'bug' },
    assignee: null,
    createdAt: new Date(2024, 0, 1).toISOString(),
    updatedAt: new Date(2024, 0, 1).toISOString(),
    annotationCount: 0,
    meta: { extra: {} },
    ...overrides,
  };
}

function renderWithStore(tasks: Task[]) {
  const store = configureStore({ reducer: { tasks: tasksReducer } });
  if (tasks.length > 0) {
    store.dispatch({ type: 'tasks/fetchTasks/fulfilled', payload: tasks });
  }
  render(
    <Provider store={store}>
      <TaskList />
    </Provider>,
  );
  return store;
}

describe('<TaskList />', () => {
  it('renders a row for each task', () => {
    renderWithStore([
      buildTask({ id: '1', title: 'Fix login bug' }),
      buildTask({ id: '2', title: 'Write docs' }),
    ]);

    expect(screen.getByText('Fix login bug')).toBeInTheDocument();
    expect(screen.getByText('Write docs')).toBeInTheDocument();
  });

  it('shows an empty state when there are no tasks', () => {
    renderWithStore([]);
    expect(screen.getByText(/no tasks match your filters/i)).toBeInTheDocument();
  });

  it('filters the visible list as the user types in the search box', async () => {
    const user = userEvent.setup();
    renderWithStore([
      buildTask({ id: '1', title: 'Fix login bug' }),
      buildTask({ id: '2', title: 'Write release notes' }),
    ]);

    const search = screen.getByPlaceholderText(/search by title/i);
    await user.type(search, 'login');

    await waitFor(() => {
      expect(screen.getByText('Fix login bug')).toBeInTheDocument();
      expect(screen.queryByText('Write release notes')).not.toBeInTheDocument();
    });
  });

  it('filters by status via the status select', async () => {
    const user = userEvent.setup();
    renderWithStore([
      buildTask({ id: '1', title: 'Done task', status: TaskStatus.Done }),
      buildTask({ id: '2', title: 'Blocked task', status: TaskStatus.Blocked }),
    ]);

    const statusSelect = screen.getByLabelText(/filter by status/i);
    await user.selectOptions(statusSelect, TaskStatus.Blocked);

    await waitFor(() => {
      expect(screen.getByText('Blocked task')).toBeInTheDocument();
      expect(screen.queryByText('Done task')).not.toBeInTheDocument();
    });
  });

  it('paginates results beyond one page', () => {
    const tasks = Array.from({ length: 15 }, (_, i) => buildTask({ id: String(i), title: `Task ${i}` }));
    renderWithStore(tasks);

    expect(screen.getByText(/page 1 of 2/i)).toBeInTheDocument();
  });
});
