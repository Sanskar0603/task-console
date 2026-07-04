import type { CacheState } from '@/features/tasks/types';

const LABELS: Record<CacheState, string> = {
  cached: 'Cached',
  refreshing: 'Refreshing…',
  live: 'Live',
};

const DOT_STYLES: Record<CacheState, string> = {
  cached: 'bg-amber-400',
  refreshing: 'bg-blue-400 animate-pulseSoft',
  live: 'bg-emerald-400',
};

export function CacheStatusBadge({
  cacheState,
  socketConnected,
}: {
  cacheState: CacheState;
  socketConnected: boolean;
}): JSX.Element {
  return (
    <div className="flex items-center gap-3 text-xs text-zinc-400">
      <span className="inline-flex items-center gap-1.5" aria-live="polite">
        <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[cacheState]}`} aria-hidden="true" />
        {LABELS[cacheState]}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span
          className={`h-1.5 w-1.5 rounded-full ${socketConnected ? 'bg-emerald-400' : 'bg-red-500'}`}
          aria-hidden="true"
        />
        {socketConnected ? 'Real-time connected' : 'Reconnecting…'}
      </span>
    </div>
  );
}
