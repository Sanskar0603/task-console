import { configureStore } from '@reduxjs/toolkit';
import tasksReducer, { setPage, setSearch, setSort, setStatusFilter, setTypeFilter } from '@/features/tasks/slices/tasksSlice';
import {
  selectFilteredSortedTasks,
  selectPageCount,
  selectPaginatedTasks,
} from '@/features/tasks/selectors';
import { TaskStatus, type Task } from '@/features/tasks/types';
import type { RootState } from '@/store';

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

function makeTestStore(tasks: Task[]) {
  const store = configureStore({ reducer: { tasks: tasksReducer } });
  // Seed via the fetchTasks.fulfilled action shape indirectly by dispatching
  // the underlying reducer action creator is not exported, so we hydrate via
  // the public cacheHydrated path instead, which is part of the slice's API.
  store.dispatch({ type: 'tasks/fetchTasks/fulfilled', payload: tasks });
  return store;
}

describe('selectFilteredSortedTasks', () => {
  it('filters by search across title, id, and assignee', () => {
    const tasks = [
      buildTask({ id: '1', title: 'Fix login bug', assignee: 'Ada' }),
      buildTask({ id: '2', title: 'Write docs', assignee: 'Grace' }),
      buildTask({ id: '3', title: 'Refactor store', assignee: null }),
    ];
    const store = makeTestStore(tasks);
    store.dispatch(setSearch('ada'));
    const result = selectFilteredSortedTasks(store.getState() as RootState);
    expect(result.map((t) => t.id)).toEqual(['1']);
  });

  it('filters by status', () => {
    const tasks = [
      buildTask({ id: '1', status: TaskStatus.Done }),
      buildTask({ id: '2', status: TaskStatus.Blocked }),
    ];
    const store = makeTestStore(tasks);
    store.dispatch(setStatusFilter(TaskStatus.Blocked));
    const result = selectFilteredSortedTasks(store.getState() as RootState);
    expect(result.map((t) => t.id)).toEqual(['2']);
  });

  it('filters by type', () => {
    const tasks = [
      buildTask({ id: '1', type: { kind: 'bug' } }),
      buildTask({ id: '2', type: { kind: 'feature' } }),
    ];
    const store = makeTestStore(tasks);
    store.dispatch(setTypeFilter('feature'));
    const result = selectFilteredSortedTasks(store.getState() as RootState);
    expect(result.map((t) => t.id)).toEqual(['2']);
  });

  it('sorts by title ascending', () => {
    const tasks = [
      buildTask({ id: '1', title: 'Zebra' }),
      buildTask({ id: '2', title: 'Apple' }),
    ];
    const store = makeTestStore(tasks);
    store.dispatch(setSort({ field: 'title', direction: 'asc' }));
    const result = selectFilteredSortedTasks(store.getState() as RootState);
    expect(result.map((t) => t.id)).toEqual(['2', '1']);
  });

  it('combines search, filter, and sort together', () => {
    const tasks = [
      buildTask({ id: '1', title: 'Bug alpha', status: TaskStatus.Todo, type: { kind: 'bug' } }),
      buildTask({ id: '2', title: 'Bug beta', status: TaskStatus.Todo, type: { kind: 'bug' } }),
      buildTask({ id: '3', title: 'Feature gamma', status: TaskStatus.Todo, type: { kind: 'feature' } }),
    ];
    const store = makeTestStore(tasks);
    store.dispatch(setSearch('bug'));
    store.dispatch(setTypeFilter('bug'));
    store.dispatch(setSort({ field: 'title', direction: 'desc' }));
    const result = selectFilteredSortedTasks(store.getState() as RootState);
    expect(result.map((t) => t.id)).toEqual(['2', '1']);
  });
});

describe('pagination selectors', () => {
  it('computes page count based on filtered results and page size', () => {
    const tasks = Array.from({ length: 25 }, (_, i) => buildTask({ id: String(i) }));
    const store = makeTestStore(tasks);
    const pageCount = selectPageCount(store.getState() as RootState);
    // default pageSize is 10 -> 3 pages for 25 items
    expect(pageCount).toBe(3);
  });

  it('returns only the current page slice', () => {
    const tasks = Array.from({ length: 25 }, (_, i) => buildTask({ id: String(i).padStart(2, '0') }));
    const store = makeTestStore(tasks);
    store.dispatch(setSort({ field: 'title', direction: 'asc' }));
    store.dispatch(setPage(2));
    const page = selectPaginatedTasks(store.getState() as RootState);
    expect(page).toHaveLength(10);
  });

  it('clamps to at least one page when there are no results', () => {
    const store = makeTestStore([]);
    expect(selectPageCount(store.getState() as RootState)).toBe(1);
  });
});
