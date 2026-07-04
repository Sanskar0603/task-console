import {
  normalizeAssignee,
  normalizeCount,
  normalizeDate,
  normalizeId,
  normalizeStatus,
  normalizeTask,
  normalizeTasks,
  normalizeTitle,
  normalizeType,
} from '@/features/tasks/utils/normalize';
import { TaskStatus } from '@/features/tasks/types';

describe('normalizeId', () => {
  it('accepts a non-empty string id', () => {
    expect(normalizeId('task-1')).toBe('task-1');
  });

  it('trims whitespace', () => {
    expect(normalizeId('  task-2  ')).toBe('task-2');
  });

  it('coerces a finite number id to a string', () => {
    expect(normalizeId(42)).toBe('42');
  });

  it('rejects NaN/Infinity', () => {
    expect(normalizeId(NaN)).toBeNull();
    expect(normalizeId(Infinity)).toBeNull();
  });

  it('rejects null, undefined, empty string, and objects', () => {
    expect(normalizeId(null)).toBeNull();
    expect(normalizeId(undefined)).toBeNull();
    expect(normalizeId('   ')).toBeNull();
    expect(normalizeId({})).toBeNull();
  });
});

describe('normalizeStatus', () => {
  it.each([
    ['todo', TaskStatus.Todo],
    ['open', TaskStatus.Todo],
    ['IN_PROGRESS', TaskStatus.InProgress],
    ['In Review', TaskStatus.InReview],
    ['done', TaskStatus.Done],
    ['Blocked', TaskStatus.Blocked],
  ])('maps "%s" to %s', (input, expected) => {
    expect(normalizeStatus(input)).toBe(expected);
  });

  it('falls back to Unknown for unrecognized strings', () => {
    expect(normalizeStatus('completely_made_up')).toBe(TaskStatus.Unknown);
  });

  it('falls back to Unknown for non-string values instead of guessing', () => {
    expect(normalizeStatus(null)).toBe(TaskStatus.Unknown);
    expect(normalizeStatus(undefined)).toBe(TaskStatus.Unknown);
    expect(normalizeStatus(42)).toBe(TaskStatus.Unknown);
  });
});

describe('normalizeType', () => {
  it('maps known synonyms to their canonical kind', () => {
    expect(normalizeType('bug')).toEqual({ kind: 'bug' });
    expect(normalizeType('Feature')).toEqual({ kind: 'feature' });
    expect(normalizeType('spike')).toEqual({ kind: 'research' });
  });

  it('preserves the original string for unrecognized types', () => {
    expect(normalizeType('unclassified-thing')).toEqual({ kind: 'unknown', raw: 'unclassified-thing' });
  });

  it('uses "unspecified" when the type is missing entirely', () => {
    expect(normalizeType(null)).toEqual({ kind: 'unknown', raw: 'unspecified' });
    expect(normalizeType(undefined)).toEqual({ kind: 'unknown', raw: 'unspecified' });
    expect(normalizeType('')).toEqual({ kind: 'unknown', raw: 'unspecified' });
  });
});

describe('normalizeDate', () => {
  it('passes through a valid ISO string unchanged (re-serialized)', () => {
    const iso = '2024-01-15T10:00:00.000Z';
    expect(normalizeDate(iso)).toBe(iso);
  });

  it('converts epoch milliseconds', () => {
    const ms = 1700000000000;
    expect(normalizeDate(ms)).toBe(new Date(ms).toISOString());
  });

  it('converts epoch seconds (10-digit heuristic)', () => {
    const seconds = 1700000000;
    expect(normalizeDate(seconds)).toBe(new Date(seconds * 1000).toISOString());
  });

  it('falls back to the Unix epoch for unparsable strings', () => {
    expect(normalizeDate('not-a-real-date')).toBe(new Date(0).toISOString());
  });

  it('falls back to the Unix epoch for missing/invalid values', () => {
    expect(normalizeDate(null)).toBe(new Date(0).toISOString());
    expect(normalizeDate(undefined)).toBe(new Date(0).toISOString());
    expect(normalizeDate(NaN)).toBe(new Date(0).toISOString());
  });
});

describe('normalizeCount', () => {
  it('accepts a non-negative finite number', () => {
    expect(normalizeCount(3)).toBe(3);
  });

  it('parses numeric strings', () => {
    expect(normalizeCount('7')).toBe(7);
  });

  it('floors non-integer values', () => {
    expect(normalizeCount(2.9)).toBe(2);
  });

  it('falls back to 0 for negative, NaN, or non-numeric input', () => {
    expect(normalizeCount(-1)).toBe(0);
    expect(normalizeCount('not-a-number')).toBe(0);
    expect(normalizeCount(null)).toBe(0);
    expect(normalizeCount(undefined)).toBe(0);
  });
});

describe('normalizeAssignee', () => {
  it('trims a valid string', () => {
    expect(normalizeAssignee('  Ada Lovelace  ')).toBe('Ada Lovelace');
  });

  it('treats empty string, null, and undefined as unassigned', () => {
    expect(normalizeAssignee('')).toBeNull();
    expect(normalizeAssignee(null)).toBeNull();
    expect(normalizeAssignee(undefined)).toBeNull();
  });
});

describe('normalizeTitle', () => {
  it('falls back to a placeholder for missing titles', () => {
    expect(normalizeTitle(null)).toBe('(untitled task)');
    expect(normalizeTitle('')).toBe('(untitled task)');
  });
});

describe('normalizeTask', () => {
  it('normalizes a fully messy raw task without crashing', () => {
    const raw = {
      id: 99,
      title: null,
      status: 'IN_PROGRESS',
      type: 'unclassified-thing',
      assignee: '',
      createdAt: 1700000000,
      updatedAt: 'garbage',
      annotationCount: '4',
      extraField: 'kept-for-debugging',
    };

    const result = normalizeTask(raw);
    expect(result).not.toBeNull();
    expect(result?.id).toBe('99');
    expect(result?.title).toBe('(untitled task)');
    expect(result?.status).toBe(TaskStatus.InProgress);
    expect(result?.type).toEqual({ kind: 'unknown', raw: 'unclassified-thing' });
    expect(result?.assignee).toBeNull();
    expect(result?.updatedAt).toBe(new Date(0).toISOString());
    expect(result?.annotationCount).toBe(4);
    expect(result?.meta.extra.extraField).toBe('kept-for-debugging');
  });

  it('returns null when there is no usable id, rather than fabricating one', () => {
    expect(normalizeTask({ title: 'orphan' })).toBeNull();
    expect(normalizeTask({ id: null, title: 'orphan' })).toBeNull();
  });

  it('returns null for non-object input', () => {
    expect(normalizeTask('not-an-object')).toBeNull();
    expect(normalizeTask(null)).toBeNull();
    expect(normalizeTask(undefined)).toBeNull();
  });
});

describe('normalizeTasks', () => {
  it('drops only the invalid records and keeps the rest', () => {
    const raw = [{ id: '1', title: 'A' }, { title: 'no id, dropped' }, { id: '2', title: 'B' }];
    const result = normalizeTasks(raw);
    expect(result).toHaveLength(2);
    expect(result.map((t) => t.id)).toEqual(['1', '2']);
  });

  it('returns an empty array for non-array input', () => {
    expect(normalizeTasks(null)).toEqual([]);
    expect(normalizeTasks({})).toEqual([]);
    expect(normalizeTasks('not-an-array')).toEqual([]);
  });
});
