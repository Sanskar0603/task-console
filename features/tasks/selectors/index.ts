import { createSelector } from '@reduxjs/toolkit';
import type { RootState } from '@/store';
import { tasksSelectors } from '../slices/tasksSlice';
import type { Task, TaskQuery } from '../types';

/**
 * All UI reads go through these selectors — components never touch
 * `state.tasks.entities` directly. This keeps filter/sort/pagination logic
 * in one memoized place instead of duplicated across components.
 */

export const selectAllTasks = tasksSelectors.selectAll;
export const selectTaskById = (state: RootState, id: string): Task | undefined =>
  tasksSelectors.selectById(state, id);

export const selectTaskQuery = (state: RootState): TaskQuery => state.tasks.query;
export const selectRequestStatus = (state: RootState) => state.tasks.requestStatus;
export const selectRequestError = (state: RootState) => state.tasks.error;
export const selectCacheState = (state: RootState) => state.tasks.cacheState;
export const selectSocketConnected = (state: RootState) => state.tasks.socketConnected;
export const selectSelectedTaskId = (state: RootState) => state.tasks.selectedTaskId;
export const selectAnnotationsForTask = (state: RootState, taskId: string) =>
  state.tasks.annotationsByTaskId[taskId] ?? [];

function matchesSearch(task: Task, search: string): boolean {
  if (search.trim().length === 0) return true;
  const needle = search.trim().toLowerCase();
  return (
    task.title.toLowerCase().includes(needle) ||
    task.id.toLowerCase().includes(needle) ||
    (task.assignee?.toLowerCase().includes(needle) ?? false)
  );
}

function matchesStatus(task: Task, status: TaskQuery['status']): boolean {
  if (status === 'all') return true;
  return task.status === status;
}

function matchesType(task: Task, type: TaskQuery['type']): boolean {
  if (type === 'all') return true;
  return task.type.kind === type;
}

function compareTasks(a: Task, b: Task, query: TaskQuery): number {
  const direction = query.sortDirection === 'asc' ? 1 : -1;
  switch (query.sortField) {
    case 'title':
      return a.title.localeCompare(b.title) * direction;
    case 'status':
      return a.status.localeCompare(b.status) * direction;
    case 'createdAt':
      return a.createdAt.localeCompare(b.createdAt) * direction;
    case 'updatedAt':
    default:
      return a.updatedAt.localeCompare(b.updatedAt) * direction;
  }
}

/**
 * Filters + sorts, memoized on (allTasks, query) so re-renders only happen
 * when the underlying entities or the query itself actually change —
 * unrelated state slices (e.g. socket connection flapping) won't invalidate
 * this selector's cache.
 */
export const selectFilteredSortedTasks = createSelector(
  [selectAllTasks, selectTaskQuery],
  (tasks, query): Task[] => {
    const filtered = tasks.filter(
      (task) => matchesSearch(task, query.search) && matchesStatus(task, query.status) && matchesType(task, query.type),
    );
    return [...filtered].sort((a, b) => compareTasks(a, b, query));
  },
);

export const selectFilteredCount = createSelector(
  [selectFilteredSortedTasks],
  (tasks) => tasks.length,
);

export const selectPageCount = createSelector(
  [selectFilteredCount, selectTaskQuery],
  (count, query) => Math.max(1, Math.ceil(count / query.pageSize)),
);

export const selectPaginatedTasks = createSelector(
  [selectFilteredSortedTasks, selectTaskQuery],
  (tasks, query): Task[] => {
    const start = (query.page - 1) * query.pageSize;
    return tasks.slice(start, start + query.pageSize);
  },
);

export const selectSelectedTask = createSelector(
  [selectAllTasks, selectSelectedTaskId],
  (tasks, selectedId): Task | undefined => tasks.find((t) => t.id === selectedId),
);
