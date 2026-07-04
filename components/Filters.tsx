import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { setSort, setStatusFilter, setTypeFilter } from '@/features/tasks/slices/tasksSlice';
import { selectTaskQuery } from '@/features/tasks/selectors';
import { TaskStatus } from '@/features/tasks/types';
import type { SortDirection, SortField, StatusFilter, TypeFilter } from '@/features/tasks/types';

const STATUS_OPTIONS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All statuses' },
  { value: TaskStatus.Todo, label: 'To do' },
  { value: TaskStatus.InProgress, label: 'In progress' },
  { value: TaskStatus.InReview, label: 'In review' },
  { value: TaskStatus.Done, label: 'Done' },
  { value: TaskStatus.Blocked, label: 'Blocked' },
  { value: TaskStatus.Unknown, label: 'Unknown' },
];

const TYPE_OPTIONS: { value: TypeFilter; label: string }[] = [
  { value: 'all', label: 'All types' },
  { value: 'bug', label: 'Bug' },
  { value: 'feature', label: 'Feature' },
  { value: 'chore', label: 'Chore' },
  { value: 'research', label: 'Research' },
  { value: 'unknown', label: 'Unknown' },
];

const SORT_OPTIONS: { value: SortField; label: string }[] = [
  { value: 'updatedAt', label: 'Last updated' },
  { value: 'createdAt', label: 'Created date' },
  { value: 'title', label: 'Title' },
  { value: 'status', label: 'Status' },
];

export function Filters(): JSX.Element {
  const dispatch = useAppDispatch();
  const query = useAppSelector(selectTaskQuery);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor="status-filter">
        Filter by status
      </label>
      <select
        id="status-filter"
        value={query.status}
        onChange={(e) => dispatch(setStatusFilter(e.target.value as StatusFilter))}
        className="rounded-md border border-surface-border bg-surface-raised px-2.5 py-2 text-sm text-zinc-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        {STATUS_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <label className="sr-only" htmlFor="type-filter">
        Filter by type
      </label>
      <select
        id="type-filter"
        value={query.type}
        onChange={(e) => dispatch(setTypeFilter(e.target.value as TypeFilter))}
        className="rounded-md border border-surface-border bg-surface-raised px-2.5 py-2 text-sm text-zinc-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        {TYPE_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>

      <label className="sr-only" htmlFor="sort-field">
        Sort by
      </label>
      <select
        id="sort-field"
        value={query.sortField}
        onChange={(e) => dispatch(setSort({ field: e.target.value as SortField, direction: query.sortDirection }))}
        className="rounded-md border border-surface-border bg-surface-raised px-2.5 py-2 text-sm text-zinc-100 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      >
        {SORT_OPTIONS.map((opt) => (
          <option key={opt.value} value={opt.value}>
            Sort: {opt.label}
          </option>
        ))}
      </select>

      <button
        type="button"
        aria-label={`Toggle sort direction, currently ${query.sortDirection === 'asc' ? 'ascending' : 'descending'}`}
        onClick={() =>
          dispatch(
            setSort({
              field: query.sortField,
              direction: (query.sortDirection === 'asc' ? 'desc' : 'asc') as SortDirection,
            }),
          )
        }
        className="rounded-md border border-surface-border bg-surface-raised px-2.5 py-2 text-sm text-zinc-300 hover:bg-surface-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      >
        {query.sortDirection === 'asc' ? '↑ Asc' : '↓ Desc'}
      </button>
    </div>
  );
}
