interface PaginationProps {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
}

export function Pagination({ page, pageCount, onPageChange }: PaginationProps): JSX.Element {
  const canGoPrev = page > 1;
  const canGoNext = page < pageCount;

  return (
    <nav
      className="flex items-center justify-between border-t border-surface-border px-4 py-3"
      aria-label="Task list pagination"
    >
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={!canGoPrev}
        className="rounded-md px-3 py-1.5 text-sm font-medium text-zinc-300 ring-1 ring-inset ring-surface-border transition hover:bg-surface-raised disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      >
        Previous
      </button>
      <span className="text-sm text-zinc-500" aria-live="polite">
        Page {page} of {pageCount}
      </span>
      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={!canGoNext}
        className="rounded-md px-3 py-1.5 text-sm font-medium text-zinc-300 ring-1 ring-inset ring-surface-border transition hover:bg-surface-raised disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-500"
      >
        Next
      </button>
    </nav>
  );
}
