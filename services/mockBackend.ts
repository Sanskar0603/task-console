import type { RawTask } from '@/features/tasks/types';

/**
 * Simulated backend.
 *
 * There is no real server for this exercise, so this module stands in for
 * one. It intentionally returns "messy" data (mixed casing, string counts,
 * numeric timestamps, unknown statuses/types, missing fields) so the
 * normalization layer has real work to do, matching the spec's description
 * of an intentionally messy backend.
 *
 * Network latency and occasional failures are simulated so loading/error
 * states are exercised honestly rather than resolving instantly.
 */

const STATUSES = ['todo', 'IN_PROGRESS', 'In Review', 'done', 'Blocked', 'weird_status'];
const TYPES = ['bug', 'Feature', 'chore', 'research', 'unclassified-thing', null];
const ASSIGNEES = ['Ada Lovelace', 'Grace Hopper', 'Alan Turing', null, ''];
const TITLES = [
  'Fix pagination off-by-one on last page',
  'Investigate flaky websocket reconnect',
  'Add rehype-sanitize to markdown pipeline',
  'Design normalized entity schema',
  'Spike: streaming summaries via ReadableStream',
  'Chore: bump dependencies',
  'Unassigned ghost task',
  'Cache invalidation for stale tasks',
];

function pick<T>(arr: readonly T[], seed: number): T {
  const item = arr[seed % arr.length];
  if (item === undefined) {
    throw new Error('mockBackend: pick() received an empty array');
  }
  return item;
}

function buildRawTask(seed: number): RawTask {
  const id = `task-${seed}`;
  const createdAtMs = Date.now() - seed * 3_600_000;
  // Alternate representations to stress-test normalizeDate/normalizeCount.
  const useEpochSeconds = seed % 5 === 0;
  const useStringCount = seed % 3 === 0;

  return {
    id,
    title: pick(TITLES, seed),
    status: pick(STATUSES, seed),
    type: pick(TYPES, seed + 1),
    assignee: pick(ASSIGNEES, seed + 2),
    createdAt: useEpochSeconds ? Math.floor(createdAtMs / 1000) : new Date(createdAtMs).toISOString(),
    updatedAt: seed % 7 === 0 ? 'not-a-real-date' : new Date(createdAtMs + seed * 60_000).toISOString(),
    annotationCount: useStringCount ? String(seed % 6) : seed % 6,
    meta: { priority: seed % 3 === 0 ? 'high' : 'normal', source: 'mock-backend' },
  };
}

const DATASET_SIZE = 87;
const DATASET: RawTask[] = Array.from({ length: DATASET_SIZE }, (_, i) => buildRawTask(i + 1));

function simulateNetwork<T>(value: T, opts?: { failRate?: number; minMs?: number; maxMs?: number }): Promise<T> {
  const { failRate = 0.04, minMs = 250, maxMs = 700 } = opts ?? {};
  const delay = minMs + Math.random() * (maxMs - minMs);
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (Math.random() < failRate) {
        reject(new Error('Simulated network failure: the server took too long to respond.'));
        return;
      }
      resolve(value);
    }, delay);
  });
}

export interface FetchTasksParams {
  signal?: AbortSignal;
}

/** Simulates `GET /api/tasks`. Returns the full messy dataset. */
export async function fetchTasksFromServer(params?: FetchTasksParams): Promise<RawTask[]> {
  const result = simulateNetwork(DATASET, { failRate: 0.05 });
  if (params?.signal) {
    return raceWithAbort(result, params.signal);
  }
  return result;
}

/** Simulates `GET /api/tasks/:id`. Returns null for a 404. */
export async function fetchTaskByIdFromServer(id: string, params?: FetchTasksParams): Promise<RawTask | null> {
  const found = DATASET.find((t) => String(t.id) === id) ?? null;
  const result = simulateNetwork(found, { failRate: 0.03 });
  if (params?.signal) {
    return raceWithAbort(result, params.signal);
  }
  return result;
}

function raceWithAbort<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  if (signal.aborted) return Promise.reject(new DOMException('Aborted', 'AbortError'));
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new DOMException('Aborted', 'AbortError'));
    signal.addEventListener('abort', onAbort, { once: true });
    promise
      .then((value) => {
        signal.removeEventListener('abort', onAbort);
        resolve(value);
      })
      .catch((err) => {
        signal.removeEventListener('abort', onAbort);
        reject(err);
      });
  });
}

export function getDatasetSnapshot(): readonly RawTask[] {
  return DATASET;
}
