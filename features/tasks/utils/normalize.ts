import type { RawTask, Task, TaskStatus as TaskStatusType, TaskType } from '../types';
import { TaskStatus } from '../types';

/**
 * ---------------------------------------------------------------------------
 * Normalization layer
 * ---------------------------------------------------------------------------
 * This is the ONLY module allowed to interpret untrusted backend data. Every
 * function below documents its fallback behavior explicitly so a reviewer can
 * audit exactly what happens when the backend sends garbage.
 *
 * Design principle: never throw, never crash the render tree, never silently
 * drop a task. Bad values are coerced to well-defined "unknown" sentinels so
 * they remain visible (and debuggable) in the UI instead of disappearing.
 */

// ---------------------------------------------------------------------------
// Type guards
// ---------------------------------------------------------------------------

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isRawTask(value: unknown): value is RawTask {
  return isRecord(value);
}

// ---------------------------------------------------------------------------
// Field-level normalizers
// ---------------------------------------------------------------------------

/**
 * Normalizes an id of unknown shape into a stable string.
 * Fallback: if the id is missing or not string/number, we generate a
 * deterministic placeholder ("unknown-id") is NOT used for real entities —
 * instead the caller (normalizeTask) rejects the record entirely, because an
 * entity without a stable id cannot be safely placed in the EntityAdapter
 * (it would collide with other malformed records).
 */
export function normalizeId(id: unknown): string | null {
  if (typeof id === 'string' && id.trim().length > 0) return id.trim();
  if (typeof id === 'number' && Number.isFinite(id)) return String(id);
  return null;
}

/**
 * Normalizes free-text status strings into the TaskStatus enum.
 * Fallback: unrecognized, missing, or non-string status becomes
 * TaskStatus.Unknown. We intentionally do NOT default to "todo", because
 * silently guessing a status would misrepresent real backend state.
 */
export function normalizeStatus(status: unknown): TaskStatusType {
  if (typeof status !== 'string') return TaskStatus.Unknown;
  const key = status.trim().toLowerCase().replace(/[\s-]+/g, '_');
  switch (key) {
    case 'todo':
    case 'open':
    case 'backlog':
      return TaskStatus.Todo;
    case 'in_progress':
    case 'inprogress':
    case 'active':
    case 'doing':
      return TaskStatus.InProgress;
    case 'in_review':
    case 'inreview':
    case 'review':
      return TaskStatus.InReview;
    case 'done':
    case 'completed':
    case 'closed':
      return TaskStatus.Done;
    case 'blocked':
    case 'stuck':
      return TaskStatus.Blocked;
    default:
      return TaskStatus.Unknown;
  }
}

/**
 * Normalizes free-text type strings into a discriminated union.
 * Fallback: unrecognized type becomes `{ kind: 'unknown', raw: <original> }`
 * so the original string is preserved for display/debugging rather than
 * discarded. A completely missing/non-string type becomes raw: "unspecified".
 */
export function normalizeType(type: unknown): TaskType {
  if (typeof type !== 'string' || type.trim().length === 0) {
    return { kind: 'unknown', raw: 'unspecified' };
  }
  const key = type.trim().toLowerCase();
  switch (key) {
    case 'bug':
    case 'defect':
      return { kind: 'bug' };
    case 'feature':
    case 'feat':
      return { kind: 'feature' };
    case 'chore':
    case 'maintenance':
      return { kind: 'chore' };
    case 'research':
    case 'spike':
      return { kind: 'research' };
    default:
      return { kind: 'unknown', raw: type.trim() };
  }
}

/**
 * Normalizes a date of unknown shape (ISO string, epoch ms/seconds number, or
 * garbage) into a valid ISO-8601 string.
 * Fallback: unparsable input returns the Unix epoch ("1970-01-01T00:00:00.000Z")
 * rather than `Date.now()`. Using "now" would fabricate false recency and
 * corrupt sort-by-date; the epoch sentinel is clearly identifiable in the UI
 * and sorts to the very back/front predictably.
 */
export function normalizeDate(value: unknown): string {
  const EPOCH_FALLBACK = new Date(0).toISOString();

  if (typeof value === 'string') {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    return EPOCH_FALLBACK;
  }

  if (typeof value === 'number' && Number.isFinite(value)) {
    // Heuristic: treat 10-digit-ish numbers as seconds, 13-digit as ms.
    const ms = value < 1e12 ? value * 1000 : value;
    const parsed = new Date(ms);
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
  }

  return EPOCH_FALLBACK;
}

/**
 * Normalizes annotationCount which the backend sometimes sends as a numeric
 * string (e.g. "3") instead of a number.
 * Fallback: anything that isn't a finite non-negative number becomes 0.
 */
export function normalizeCount(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) {
    return Math.floor(value);
  }
  if (typeof value === 'string') {
    const parsed = Number(value.trim());
    if (Number.isFinite(parsed) && parsed >= 0) return Math.floor(parsed);
  }
  return 0;
}

/**
 * Normalizes assignee: any non-string value (including empty string) becomes
 * null, meaning "unassigned". We treat "" the same as null/missing since the
 * UI has a single "Unassigned" rendering path.
 */
export function normalizeAssignee(value: unknown): string | null {
  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  return null;
}

/**
 * Normalizes title. Fallback: missing/non-string title becomes
 * "(untitled task)" so list rows never render blank/broken layout.
 */
export function normalizeTitle(value: unknown): string {
  if (typeof value === 'string' && value.trim().length > 0) return value.trim();
  return '(untitled task)';
}

/**
 * Captures any additional backend fields we don't model explicitly, so no
 * data is silently discarded even though it isn't first-class in the UI.
 */
export function normalizeMeta(raw: RawTask): Task['meta'] {
  const known = new Set([
    'id',
    'title',
    'status',
    'type',
    'assignee',
    'createdAt',
    'updatedAt',
    'annotationCount',
    'meta',
  ]);
  const extra: Record<string, unknown> = {};
  for (const key of Object.keys(raw)) {
    if (!known.has(key)) extra[key] = raw[key];
  }
  if (isRecord(raw.meta)) {
    Object.assign(extra, raw.meta);
  }
  return { extra };
}

// ---------------------------------------------------------------------------
// Aggregate normalizers
// ---------------------------------------------------------------------------

/**
 * Normalizes a single raw task.
 * Fallback: returns `null` ONLY when the record has no usable id — an entity
 * without a stable id cannot be safely stored (see normalizeId doc). Every
 * other field degrades gracefully instead of causing rejection, per the
 * "never silently discard invalid values" requirement — we discard the
 * record only when doing otherwise would be actively unsafe.
 */
export function normalizeTask(raw: unknown): Task | null {
  if (!isRawTask(raw)) return null;
  const id = normalizeId(raw.id);
  if (id === null) return null;

  return {
    id,
    title: normalizeTitle(raw.title),
    status: normalizeStatus(raw.status),
    type: normalizeType(raw.type),
    assignee: normalizeAssignee(raw.assignee),
    createdAt: normalizeDate(raw.createdAt),
    updatedAt: normalizeDate(raw.updatedAt),
    annotationCount: normalizeCount(raw.annotationCount),
    meta: normalizeMeta(raw),
  };
}

/**
 * Normalizes an array of raw tasks, dropping only records without a usable
 * id (see normalizeTask). Non-array input returns an empty array rather than
 * throwing, since a malformed list response should degrade to "no data"
 * instead of crashing the page.
 */
export function normalizeTasks(raw: unknown): Task[] {
  if (!Array.isArray(raw)) return [];
  const result: Task[] = [];
  for (const item of raw) {
    const normalized = normalizeTask(item);
    if (normalized !== null) result.push(normalized);
  }
  return result;
}
