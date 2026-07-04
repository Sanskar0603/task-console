export function TaskRowSkeleton(): JSX.Element {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-surface-border px-4 py-3" aria-hidden="true">
      <div className="flex-1 space-y-2">
        <div className="h-3.5 w-2/3 animate-pulseSoft rounded bg-surface-border" />
        <div className="h-2.5 w-1/3 animate-pulseSoft rounded bg-surface-border" />
      </div>
      <div className="h-5 w-16 animate-pulseSoft rounded-full bg-surface-border" />
      <div className="h-5 w-14 animate-pulseSoft rounded-full bg-surface-border" />
    </div>
  );
}

export function TaskListSkeleton({ rows = 8 }: { rows?: number }): JSX.Element {
  return (
    <div role="status" aria-label="Loading tasks">
      {Array.from({ length: rows }).map((_, i) => (
        <TaskRowSkeleton key={i} />
      ))}
    </div>
  );
}

export function SummaryPanelSkeleton(): JSX.Element {
  return (
    <div className="space-y-3 p-4" aria-hidden="true">
      <div className="h-4 w-1/2 animate-pulseSoft rounded bg-surface-border" />
      <div className="h-3 w-full animate-pulseSoft rounded bg-surface-border" />
      <div className="h-3 w-5/6 animate-pulseSoft rounded bg-surface-border" />
      <div className="h-3 w-2/3 animate-pulseSoft rounded bg-surface-border" />
    </div>
  );
}
