import { useAppSelector } from '@/store/hooks';
import { selectAnnotationsForTask, selectSelectedTask } from '@/features/tasks/selectors';
import { StatusBadge } from './StatusBadge';
import { TypeBadge } from './TypeBadge';
import { SummaryPanel } from './SummaryPanel';
import { EmptyState } from './EmptyState';
import { formatAbsolute } from '@/lib/dateUtils';
import { ErrorBoundary } from './ErrorBoundary';

export function TaskDetail(): JSX.Element {
  const task = useAppSelector(selectSelectedTask);
  const annotations = useAppSelector((state) => (task ? selectAnnotationsForTask(state, task.id) : []));

  if (!task) {
    return (
      <EmptyState
        title="No task selected"
        description="Pick a task from the list on the left to see its details and a live-streamed AI summary."
      />
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <header className="space-y-3 border-b border-surface-border p-4">
        <div className="flex items-start justify-between gap-4">
          <h2 className="text-base font-semibold text-zinc-100">{task.title}</h2>
          <div className="flex shrink-0 items-center gap-2">
            <TypeBadge type={task.type} />
            <StatusBadge status={task.status} />
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-zinc-500 sm:grid-cols-4">
          <div>
            <dt className="font-medium text-zinc-400">ID</dt>
            <dd>{task.id}</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-400">Assignee</dt>
            <dd>{task.assignee ?? 'Unassigned'}</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-400">Created</dt>
            <dd>{formatAbsolute(task.createdAt)}</dd>
          </div>
          <div>
            <dt className="font-medium text-zinc-400">Updated</dt>
            <dd>{formatAbsolute(task.updatedAt)}</dd>
          </div>
        </dl>
      </header>

      {annotations.length > 0 && (
        <div className="max-h-40 shrink-0 overflow-y-auto border-b border-surface-border p-4">
          <h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">
            Annotations ({annotations.length})
          </h3>
          <ul className="space-y-2">
            {annotations.map((annotation) => (
              <li key={annotation.id} className="rounded-md bg-surface-raised p-2 text-xs">
                <p className="font-medium text-zinc-300">{annotation.author}</p>
                <p className="mt-0.5 text-zinc-400">{annotation.body}</p>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="min-h-0 flex-1">
        <ErrorBoundary
          fallback={(error, reset) => (
            <div className="p-4 text-sm text-red-300">
              Summary panel crashed: {error.message}{' '}
              <button type="button" onClick={reset} className="underline">
                retry
              </button>
            </div>
          )}
        >
          <SummaryPanel taskId={task.id} />
        </ErrorBoundary>
      </div>
    </div>
  );
}
