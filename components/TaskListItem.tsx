import { memo } from 'react';
import type { Task } from '@/features/tasks/types';
import { StatusBadge } from './StatusBadge';
import { TypeBadge } from './TypeBadge';
import { formatRelativeTime } from '@/lib/dateUtils';

interface TaskListItemProps {
  task: Task;
  selected: boolean;
  onSelect: (id: string) => void;
}

function TaskListItemImpl({ task, selected, onSelect }: TaskListItemProps): JSX.Element {
  return (
    <li role="option" aria-selected={selected}>
      <button
        type="button"
        onClick={() => onSelect(task.id)}
        className={`flex w-full items-center justify-between gap-4 border-b border-surface-border px-4 py-3 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500 ${
          selected ? 'bg-blue-500/10' : 'hover:bg-surface-raised'
        }`}
      >
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium text-zinc-100">{task.title}</p>
          <p className="mt-0.5 truncate text-xs text-zinc-500">
            {task.id} · {task.assignee ?? 'Unassigned'} · updated {formatRelativeTime(task.updatedAt)}
            {task.annotationCount > 0 && ` · ${task.annotationCount} annotation${task.annotationCount === 1 ? '' : 's'}`}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <TypeBadge type={task.type} />
          <StatusBadge status={task.status} />
        </div>
      </button>
    </li>
  );
}

/**
 * Memoized because the list can re-render frequently (WebSocket updates,
 * search debounce, pagination) and each row does non-trivial formatting work
 * (`formatRelativeTime`); we only want a row to re-render when its own
 * task/selection actually changes.
 */
export const TaskListItem = memo(TaskListItemImpl);
