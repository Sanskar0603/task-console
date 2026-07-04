import { createAsyncThunk } from '@reduxjs/toolkit';
import { fetchTaskByIdFromServer, fetchTasksFromServer } from '@/services/mockBackend';
import { normalizeTask, normalizeTasks } from '../utils/normalize';
import type { Task } from '../types';

/**
 * Async Thunks vs RTK Query — see DECISIONS.md for the full rationale.
 * Short version: this app needs custom merge semantics for real-time
 * WebSocket events layered on top of REST + IndexedDB cache reads, which is
 * easier to reason about with explicit thunks + a hand-written slice than
 * fighting RTK Query's cache-invalidation model for a non-standard data flow.
 */

export const fetchTasks = createAsyncThunk<Task[], void, { rejectValue: string }>(
  'tasks/fetchTasks',
  async (_, { signal, rejectWithValue }) => {
    try {
      const raw = await fetchTasksFromServer({ signal });
      return normalizeTasks(raw);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error; // let RTK's abort handling take over (no rejected action noise)
      }
      const message = error instanceof Error ? error.message : 'Failed to load tasks.';
      return rejectWithValue(message);
    }
  },
);

export const fetchTaskById = createAsyncThunk<Task | null, string, { rejectValue: string }>(
  'tasks/fetchTaskById',
  async (id, { signal, rejectWithValue }) => {
    try {
      const raw = await fetchTaskByIdFromServer(id, { signal });
      if (raw === null) return null;
      return normalizeTask(raw);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        throw error;
      }
      const message = error instanceof Error ? error.message : 'Failed to load task.';
      return rejectWithValue(message);
    }
  },
);
