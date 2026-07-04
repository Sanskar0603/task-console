import { createEntityAdapter, createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { RootState } from '@/store';
import { fetchTaskById, fetchTasks } from '../api/tasksApi';
import { normalizeAssignee, normalizeDate, normalizeTask } from '../utils/normalize';
import type {
  Annotation,
  CacheState,
  RequestStatus,
  Task,
  TaskQuery,
  WebSocketEvent,
} from '../types';

const tasksAdapter = createEntityAdapter<Task>({
  sortComparer: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
});

export interface TasksState {
  entities: ReturnType<typeof tasksAdapter.getInitialState>['entities'];
  ids: ReturnType<typeof tasksAdapter.getInitialState>['ids'];
  annotationsByTaskId: Record<string, Annotation[]>;
  /** Per-task version numbers from the WebSocket feed, used to reject stale/out-of-order events. */
  eventVersions: Record<string, number>;
  requestStatus: RequestStatus;
  error: string | null;
  cacheState: CacheState;
  socketConnected: boolean;
  query: TaskQuery;
  selectedTaskId: string | null;
}

const initialState: TasksState = {
  ...tasksAdapter.getInitialState(),
  annotationsByTaskId: {},
  eventVersions: {},
  requestStatus: 'idle',
  error: null,
  cacheState: 'live',
  socketConnected: false,
  selectedTaskId: null,
  query: {
    search: '',
    status: 'all',
    type: 'all',
    sortField: 'updatedAt',
    sortDirection: 'desc',
    page: 1,
    pageSize: 10,
  },
};

/**
 * Applies a WebSocket `task.updated`/`task.assigned` mutation only if the
 * incoming version is newer than the last one we've seen for that task.
 * This is the single choke point that guarantees:
 *   - duplicate events are no-ops (version === last -> rejected)
 *   - out-of-order/stale events are no-ops (version < last -> rejected)
 *   - events for tasks we haven't loaded yet are stored as a "pending patch"
 *     is intentionally NOT done — instead we simply drop them, since we have
 *     no base record to patch and fabricating one would show incomplete/
 *     misleading data. This is the documented fallback for "unloaded tasks".
 */
function isNewerVersion(state: TasksState, taskId: string, version: number): boolean {
  const lastSeen = state.eventVersions[taskId] ?? 0;
  if (version <= lastSeen) return false;
  state.eventVersions[taskId] = version;
  return true;
}

const tasksSlice = createSlice({
  name: 'tasks',
  initialState,
  reducers: {
    socketConnected(state) {
      state.socketConnected = true;
    },
    socketDisconnected(state) {
      state.socketConnected = false;
    },
    cacheHydrated(state, action: PayloadAction<Task[]>) {
      // Only hydrate from cache if we don't already have live data — the
      // network response always wins if it arrived first.
      if (tasksAdapter.getSelectors().selectTotal(state) === 0) {
        tasksAdapter.setAll(state, action.payload);
        state.cacheState = 'cached';
      }
    },
    setSearch(state, action: PayloadAction<string>) {
      state.query.search = action.payload;
      state.query.page = 1;
    },
    setStatusFilter(state, action: PayloadAction<TaskQuery['status']>) {
      state.query.status = action.payload;
      state.query.page = 1;
    },
    setTypeFilter(state, action: PayloadAction<TaskQuery['type']>) {
      state.query.type = action.payload;
      state.query.page = 1;
    },
    setSort(state, action: PayloadAction<{ field: TaskQuery['sortField']; direction: TaskQuery['sortDirection'] }>) {
      state.query.sortField = action.payload.field;
      state.query.sortDirection = action.payload.direction;
    },
    setPage(state, action: PayloadAction<number>) {
      state.query.page = Math.max(1, action.payload);
    },
    selectTask(state, action: PayloadAction<string | null>) {
      state.selectedTaskId = action.payload;
    },
    /**
     * Applies a single parsed WebSocket event. Malformed events (failed JSON
     * parse) never reach this reducer — see useTaskFeed, which filters those
     * out before dispatch, so the reducer can assume well-formed shape.
     */
    applyWebSocketEvent(state, action: PayloadAction<WebSocketEvent>) {
      const event = action.payload;

      if (event.type === 'task.updated') {
        const normalized = normalizeTask(event.payload);
        if (normalized === null) return; // no usable id — drop safely
        if (!isNewerVersion(state, normalized.id, event.version)) return;

        const existing = state.entities[normalized.id];
        if (existing) {
          tasksAdapter.updateOne(state, { id: normalized.id, changes: normalized });
        } else {
          // Event for a task not yet loaded into the store: rather than
          // inserting a partial/fabricated record, we drop it. The task will
          // appear correctly once a full fetch loads it.
          return;
        }
      }

      if (event.type === 'task.assigned') {
        const taskId = String(event.payload.id);
        if (!isNewerVersion(state, taskId, event.version)) return;
        const existing = state.entities[taskId];
        if (!existing) return; // unloaded task — drop gracefully
        tasksAdapter.updateOne(state, {
          id: taskId,
          changes: { assignee: normalizeAssignee(event.payload.assignee) },
        });
      }

      if (event.type === 'annotation.created') {
        const taskId = String(event.payload.taskId);
        const annotationKey = `annotation:${String(event.payload.id)}`;
        if (!isNewerVersion(state, annotationKey, event.version)) return;
        const existing = state.entities[taskId];
        if (!existing) return; // annotation for an unloaded task — drop gracefully

        const annotation: Annotation = {
          id: String(event.payload.id),
          taskId,
          author: normalizeAssignee(event.payload.author) ?? 'Unknown',
          body: typeof event.payload.body === 'string' && event.payload.body.trim().length > 0
            ? event.payload.body
            : '(empty annotation)',
          createdAt: normalizeDate(event.payload.createdAt),
        };

        const list = state.annotationsByTaskId[taskId] ?? [];
        const alreadyExists = list.some((a) => a.id === annotation.id);
        if (!alreadyExists) {
          state.annotationsByTaskId[taskId] = [...list, annotation];
        }
        tasksAdapter.updateOne(state, {
          id: taskId,
          changes: { annotationCount: existing.annotationCount + (alreadyExists ? 0 : 1) },
        });
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchTasks.pending, (state) => {
        // If we already have cached data showing, this is a background
        // revalidation — surface that distinctly from a cold "loading" state.
        state.requestStatus = 'loading';
        state.cacheState = tasksAdapter.getSelectors().selectTotal(state) > 0 ? 'refreshing' : 'live';
        state.error = null;
      })
      .addCase(fetchTasks.fulfilled, (state, action) => {
        tasksAdapter.setAll(state, action.payload);
        state.requestStatus = 'succeeded';
        state.cacheState = 'live';
      })
      .addCase(fetchTasks.rejected, (state, action) => {
        if (action.meta.aborted) return;
        state.requestStatus = 'failed';
        state.error = action.payload ?? 'Failed to load tasks.';
        // Keep whatever cached/live data we already have on screen.
      })
      .addCase(fetchTaskById.fulfilled, (state, action) => {
        if (action.payload) {
          tasksAdapter.upsertOne(state, action.payload);
        }
      });
  },
});

export const {
  socketConnected,
  socketDisconnected,
  cacheHydrated,
  setSearch,
  setStatusFilter,
  setTypeFilter,
  setSort,
  setPage,
  selectTask,
  applyWebSocketEvent,
} = tasksSlice.actions;

export default tasksSlice.reducer;

export const tasksSelectors = tasksAdapter.getSelectors<RootState>((state) => state.tasks);
