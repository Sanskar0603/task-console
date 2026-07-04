'use client';

import { Suspense, useEffect } from 'react';
import { useAppDispatch } from '@/store/hooks';
import { useTasksCache } from '@/features/tasks/hooks/useTasksCache';
import { useTaskFeed } from '@/features/tasks/hooks/useTaskFeed';
import { selectTask } from '@/features/tasks/slices/tasksSlice';
import { TaskList } from './TaskList';
import { TaskDetail } from './TaskDetail';
import { ErrorBoundary } from './ErrorBoundary';
import { TaskListSkeleton } from './Skeletons';

export function TaskConsole({ initialSelectedTaskId }: { initialSelectedTaskId?: string }): JSX.Element {
  const dispatch = useAppDispatch();

  useTasksCache();
  useTaskFeed();

  useEffect(() => {
    if (initialSelectedTaskId) {
      dispatch(selectTask(initialSelectedTaskId));
    }
    // `dispatch` is stable and `initialSelectedTaskId` seeds selection from
    // the URL — both are safe to depend on without re-triggering unexpectedly.
  }, [dispatch, initialSelectedTaskId]);

  return (
    <main className="grid h-screen grid-cols-1 md:grid-cols-[420px_1fr]">
      <div className="min-h-0 border-r border-surface-border">
        <ErrorBoundary>
          <Suspense fallback={<TaskListSkeleton />}>
            <TaskList />
          </Suspense>
        </ErrorBoundary>
      </div>
      <div className="min-h-0">
        <ErrorBoundary>
          <TaskDetail />
        </ErrorBoundary>
      </div>
    </main>
  );
}
