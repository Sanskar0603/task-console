/**
 * Domain model for the Tasks feature.
 *
 * The backend ("messy" by design) returns loosely-typed JSON. `RawTask` models
 * that untrusted shape as closely as possible using `unknown` for anything we
 * cannot trust, and the normalization layer (see utils/normalize.ts) is the
 * ONLY place allowed to convert `RawTask` -> `Task`. Nothing else in the app
 * should ever see raw backend data.
 */

// ---------------------------------------------------------------------------
// Raw (untrusted) shapes — exactly what the backend may send us
// ---------------------------------------------------------------------------

/** The backend's task status is a free-text field: casing/spelling vary. */
export type RawStatus = string | null | undefined;

/** The backend's task type is also free text and may be missing entirely. */
export type RawType = string | null | undefined;

/**
 * A task exactly as it may arrive from the REST API or a WebSocket payload.
 * Every field is intentionally loose because we cannot trust the wire shape.
 */
export interface RawTask {
  id?: string | number | null;
  title?: string | null;
  status?: RawStatus;
  type?: RawType;
  assignee?: string | null;
  createdAt?: string | number | null;
  updatedAt?: string | number | null;
  annotationCount?: string | number | null;
  meta?: Record<string, unknown> | null;
  [key: string]: unknown;
}

// ---------------------------------------------------------------------------
// Normalized (trusted) domain model — everything downstream uses this
// ---------------------------------------------------------------------------

/**
 * Canonical status values. Anything the backend sends that doesn't map to one
 * of these becomes `TaskStatus.Unknown` — we never crash and never invent a
 * status that wasn't actually observed.
 */
export enum TaskStatus {
  Todo = 'todo',
  InProgress = 'in_progress',
  InReview = 'in_review',
  Done = 'done',
  Blocked = 'blocked',
  Unknown = 'unknown',
}

/**
 * Known task types. `{ kind: 'unknown'; raw: string }` preserves the original
 * string so the UI can still display something meaningful instead of a bare
 * "unknown" label, satisfying "never silently discard invalid values".
 */
export type TaskType =
  | { kind: 'bug' }
  | { kind: 'feature' }
  | { kind: 'chore' }
  | { kind: 'research' }
  | { kind: 'unknown'; raw: string };

export interface TaskMeta {
  /** Free-form key/value bag the backend attaches; always present, never null. */
  readonly extra: Readonly<Record<string, unknown>>;
}

export interface Annotation {
  id: string;
  taskId: string;
  author: string;
  body: string;
  createdAt: string; // ISO-8601, always valid after normalization
}

/**
 * The trusted, normalized Task used everywhere in the UI and Redux store.
 */
export interface Task {
  id: string;
  title: string;
  status: TaskStatus;
  type: TaskType;
  assignee: string | null;
  createdAt: string; // ISO-8601
  updatedAt: string; // ISO-8601
  annotationCount: number;
  meta: TaskMeta;
}

/** Lightweight projection used in list views to avoid over-fetching props. */
export interface TaskSummary {
  id: string;
  title: string;
  status: TaskStatus;
  type: TaskType;
  updatedAt: string;
}

// ---------------------------------------------------------------------------
// WebSocket events
// ---------------------------------------------------------------------------

export interface TaskUpdatedEvent {
  type: 'task.updated';
  payload: RawTask;
  /** Monotonically increasing per-task version used to discard out-of-order events. */
  version: number;
}

export interface TaskAssignedEvent {
  type: 'task.assigned';
  payload: { id: string | number; assignee: string | null };
  version: number;
}

export interface AnnotationCreatedEvent {
  type: 'annotation.created';
  payload: {
    id: string | number;
    taskId: string | number;
    author?: string | null;
    body?: string | null;
    createdAt?: string | number | null;
  };
  version: number;
}

export type WebSocketEvent =
  | TaskUpdatedEvent
  | TaskAssignedEvent
  | AnnotationCreatedEvent;

// ---------------------------------------------------------------------------
// Query / filter model
// ---------------------------------------------------------------------------

export type StatusFilter = TaskStatus | 'all';
export type TypeFilter = TaskType['kind'] | 'all';
export type SortField = 'updatedAt' | 'createdAt' | 'title' | 'status';
export type SortDirection = 'asc' | 'desc';

export interface TaskQuery {
  search: string;
  status: StatusFilter;
  type: TypeFilter;
  sortField: SortField;
  sortDirection: SortDirection;
  page: number;
  pageSize: number;
}

export type CacheState = 'cached' | 'refreshing' | 'live';

export type RequestStatus = 'idle' | 'loading' | 'succeeded' | 'failed';
