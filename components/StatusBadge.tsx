import { TaskStatus } from '@/features/tasks/types';

const STYLES: Record<TaskStatus, string> = {
  [TaskStatus.Todo]: 'bg-slate-700/40 text-slate-200 ring-slate-500/30',
  [TaskStatus.InProgress]: 'bg-blue-500/15 text-blue-300 ring-blue-500/30',
  [TaskStatus.InReview]: 'bg-amber-500/15 text-amber-300 ring-amber-500/30',
  [TaskStatus.Done]: 'bg-emerald-500/15 text-emerald-300 ring-emerald-500/30',
  [TaskStatus.Blocked]: 'bg-red-500/15 text-red-300 ring-red-500/30',
  [TaskStatus.Unknown]: 'bg-fuchsia-500/15 text-fuchsia-300 ring-fuchsia-500/30',
};

const LABELS: Record<TaskStatus, string> = {
  [TaskStatus.Todo]: 'To do',
  [TaskStatus.InProgress]: 'In progress',
  [TaskStatus.InReview]: 'In review',
  [TaskStatus.Done]: 'Done',
  [TaskStatus.Blocked]: 'Blocked',
  [TaskStatus.Unknown]: 'Unknown',
};

export function StatusBadge({ status }: { status: TaskStatus }): JSX.Element {
  return (
    <span
      role="status"
      aria-label={`Status: ${LABELS[status]}`}
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  );
}
