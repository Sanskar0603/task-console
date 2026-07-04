import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { readCachedTasks, writeCachedTasks } from '@/lib/taskCache';
import { fetchTasks } from '../api/tasksApi';
import { cacheHydrated } from '../slices/tasksSlice';
import { selectAllTasks } from '../selectors';

/**
 * On mount:
 *  1. Read IndexedDB cache and hydrate the store immediately (non-blocking).
 *  2. Dispatch the network fetch in parallel.
 * On successful network fetch, the resulting tasks are written back to the
 * cache so the next cold load is instant again.
 */
export function useTasksCache(): void {
  const dispatch = useAppDispatch();
  const tasks = useAppSelector(selectAllTasks);

  useEffect(() => {
    let cancelled = false;

    void readCachedTasks().then((cached) => {
      if (cancelled || !cached || cached.length === 0) return;
      dispatch(cacheHydrated(cached));
    });

    const promise = dispatch(fetchTasks());

    return () => {
      cancelled = true;
      promise.abort();
    };
  }, [dispatch]);

  useEffect(() => {
    if (tasks.length > 0) {
      void writeCachedTasks(tasks);
    }
  }, [tasks]);
}
