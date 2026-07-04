import localforage from 'localforage';
import type { Task } from '@/features/tasks/types';

/**
 * IndexedDB-backed cache (via localForage) for the tasks list.
 *
 * Strategy: "stale-while-revalidate".
 *  1. On mount, read the cache and render it immediately (if present) so the
 *     user sees data with zero network wait — badge shows "Cached".
 *  2. Simultaneously kick off a network refetch in the background — badge
 *     shows "Refreshing...".
 *  3. When the network responds, overwrite both the Redux store and the
 *     cache, and flip the badge to "Live".
 *
 * This never blocks the UI on the network and never blocks the network call
 * on the cache.
 */

const store = localforage.createInstance({
  name: 'task-console',
  storeName: 'tasks_cache',
});

const TASKS_KEY = 'tasks:v1';
const TASKS_TIMESTAMP_KEY = 'tasks:v1:cachedAt';

export async function readCachedTasks(): Promise<Task[] | null> {
  try {
    const value = await store.getItem<Task[]>(TASKS_KEY);
    return value ?? null;
  } catch {
    // Corrupt or unavailable IndexedDB (private browsing, quota, etc.) should
    // degrade to "no cache" rather than crash the app.
    return null;
  }
}

export async function writeCachedTasks(tasks: Task[]): Promise<void> {
  try {
    await store.setItem(TASKS_KEY, tasks);
    await store.setItem(TASKS_TIMESTAMP_KEY, Date.now());
  } catch {
    // Best-effort cache; failures here must never surface to the user.
  }
}

export async function readCacheTimestamp(): Promise<number | null> {
  try {
    const value = await store.getItem<number>(TASKS_TIMESTAMP_KEY);
    return value ?? null;
  } catch {
    return null;
  }
}

export async function clearTaskCache(): Promise<void> {
  try {
    await store.removeItem(TASKS_KEY);
    await store.removeItem(TASKS_TIMESTAMP_KEY);
  } catch {
    // no-op — clearing is best-effort
  }
}
