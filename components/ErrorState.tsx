export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }): JSX.Element {
  return (
    <div role="alert" className="flex flex-col items-center justify-center gap-3 px-6 py-16 text-center">
      <p className="text-sm font-medium text-red-300">Something went wrong</p>
      <p className="max-w-sm text-sm text-zinc-500">{message}</p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-md bg-surface-raised px-3 py-1.5 text-sm font-medium text-zinc-100 ring-1 ring-inset ring-surface-border transition hover:bg-surface-border focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
        >
          Try again
        </button>
      )}
    </div>
  );
}
