import { useCallback } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  selectCacheState,
  selectPageCount,
  selectPaginatedTasks,
  selectRequestError,
  selectRequestStatus,
  selectSelectedTaskId,
  selectSocketConnected,
  selectTaskQuery,
} from '@/features/tasks/selectors';
import { fetchTasks } from '@/features/tasks/api/tasksApi';
import { selectTask, setPage } from '@/features/tasks/slices/tasksSlice';
import { SearchBar } from './SearchBar';
import { Filters } from './Filters';
import { Pagination } from './Pagination';
import { TaskListSkeleton } from './Skeletons';
import { EmptyState } from './EmptyState';
import { ErrorState } from './ErrorState';
import { CacheStatusBadge } from './CacheStatusBadge';
import { TaskListItem } from './TaskListItem';

export function TaskList(): JSX.Element {
  const dispatch = useAppDispatch();
  const tasks = useAppSelector(selectPaginatedTasks);
  const pageCount = useAppSelector(selectPageCount);
  const query = useAppSelector(selectTaskQuery);
  const requestStatus = useAppSelector(selectRequestStatus);
  const error = useAppSelector(selectRequestError);
  const cacheState = useAppSelector(selectCacheState);
  const socketConnected = useAppSelector(selectSocketConnected);
  const selectedTaskId = useAppSelector(selectSelectedTaskId);

  const handleSelect = useCallback(
    (id: string) => {
      dispatch(selectTask(id));
    },
    [dispatch],
  );

  const handlePageChange = useCallback(
    (page: number) => {
      dispatch(setPage(page));
    },
    [dispatch],
  );

  const handleRetry = useCallback(() => {
    void dispatch(fetchTasks());
  }, [dispatch]);

  const isInitialLoading = requestStatus === 'loading' && tasks.length === 0 && cacheState !== 'cached';
  const showErrorState = requestStatus === 'failed' && tasks.length === 0;

  return (
    <section className="flex h-full flex-col" aria-label="Task list">
      <div className="space-y-3 border-b border-surface-border p-4">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-base font-semibold text-zinc-100">Tasks</h1>
          <CacheStatusBadge cacheState={cacheState} socketConnected={socketConnected} />
        </div>
        <SearchBar initialValue={query.search} />
        <Filters />
      </div>

      <div className="flex-1 overflow-y-auto">
        {isInitialLoading && <TaskListSkeleton />}

        {showErrorState && error && <ErrorState message={error} onRetry={handleRetry} />}

        {!isInitialLoading && !showErrorState && tasks.length === 0 && (
          <EmptyState
            title="No tasks match your filters"
            description="Try clearing the search box or resetting the status/type filters."
          />
        )}

        {!isInitialLoading && !showErrorState && tasks.length > 0 && (
          <ul role="listbox" aria-label="Tasks" className="divide-y divide-surface-border">
            {tasks.map((task) => (
              <TaskListItem key={task.id} task={task} selected={task.id === selectedTaskId} onSelect={handleSelect} />
            ))}
          </ul>
        )}
      </div>

      {!isInitialLoading && !showErrorState && tasks.length > 0 && (
        <Pagination page={query.page} pageCount={pageCount} onPageChange={handlePageChange} />
      )}
    </section>
  );
}
