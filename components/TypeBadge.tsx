import type { TaskType } from '@/features/tasks/types';

const STYLES: Record<TaskType['kind'], string> = {
  bug: 'bg-red-500/10 text-red-300 ring-red-500/20',
  feature: 'bg-violet-500/10 text-violet-300 ring-violet-500/20',
  chore: 'bg-zinc-500/10 text-zinc-300 ring-zinc-500/20',
  research: 'bg-cyan-500/10 text-cyan-300 ring-cyan-500/20',
  unknown: 'bg-fuchsia-500/10 text-fuchsia-300 ring-fuchsia-500/20',
};

function labelFor(type: TaskType): string {
  switch (type.kind) {
    case 'bug':
      return 'Bug';
    case 'feature':
      return 'Feature';
    case 'chore':
      return 'Chore';
    case 'research':
      return 'Research';
    case 'unknown':
      return type.raw === 'unspecified' ? 'Unspecified' : `Unknown (${type.raw})`;
  }
}

export function TypeBadge({ type }: { type: TaskType }): JSX.Element {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STYLES[type.kind]}`}
    >
      {labelFor(type)}
    </span>
  );
}
