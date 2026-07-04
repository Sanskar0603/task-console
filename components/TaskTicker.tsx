import { memo, useEffect, useMemo, useRef, useState } from 'react';

interface Task {
  id: string;
  title: string;
  updatedAt: string;
}

interface TaskTickerProps {
  tasks: Task[];
  onSelect?: (id: string) => void;
}

/**
 * Fixed version of buggy/TaskTicker.tsx. Each fix is called out inline next
 * to the original bug it corrects; see DECISIONS.md for the full write-up.
 */
export function TaskTickerImpl({ tasks, onSelect }: TaskTickerProps): JSX.Element {
  // FIX (state mutation + sorting mutation): derive the sorted list with
  // useMemo instead of copying `tasks` into local state and mutating it.
  // `.slice()` creates a new array before `.sort()`, so neither the prop
  // array nor any previous render's array is ever mutated in place.
  const sorted = useMemo(
    () => [...tasks].sort((a, b) => a.updatedAt.localeCompare(b.updatedAt)),
    [tasks],
  );

  // FIX (fetching null id): selectedId can legitimately be undefined when
  // `tasks` is empty; initialize from the first sorted task once data exists
  // rather than from unsorted `tasks[0]` captured before sorting even runs.
  const [selectedId, setSelectedId] = useState<string | undefined>(sorted[0]?.id);

  useEffect(() => {
    // Keep the selection valid if the underlying task list changes and the
    // previously selected task disappears (e.g. filtered out or deleted).
    if (selectedId === undefined && sorted.length > 0) {
      setSelectedId(sorted[0]?.id);
    }
  }, [sorted, selectedId]);

  // FIX (stale closure): use the functional updater form so each tick reads
  // the latest state instead of a value captured when the effect first ran.
  const [count, setCount] = useState(0);
  useEffect(() => {
    const interval = setInterval(() => {
      setCount((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []); // Correctly empty: the interval itself doesn't depend on any prop/state.

  // FIX (fetching null id + dependency issues): guard against undefined
  // before fetching, and use an AbortController tied to this effect run so a
  // fast re-selection cannot let a stale response overwrite newer state.
  const [taskDetail, setTaskDetail] = useState<unknown>(null);
  const requestSeq = useRef(0);
  useEffect(() => {
    if (!selectedId) {
      setTaskDetail(null);
      return;
    }
    const controller = new AbortController();
    const seq = ++requestSeq.current;

    fetch(`/api/tasks/${selectedId}`, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Request failed: ${response.status}`);
        return response.json();
      })
      .then((data: unknown) => {
        // Discard the response if a newer request has since started.
        if (seq === requestSeq.current) setTaskDetail(data);
      })
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        console.error('[TaskTicker] failed to fetch task detail:', error);
      });

    return () => controller.abort();
  }, [selectedId]);

  const handleSelect = (id: string): void => {
    setSelectedId(id);
    onSelect?.(id);
  };

  return (
    <ul aria-label="Task ticker">
      {sorted.map((task) => (
        // FIX (wrong key usage): key by the stable task.id instead of array
        // index, so React correctly reuses/reorders DOM nodes when the list
        // is re-sorted rather than misattributing state to the wrong row.
        <li key={task.id}>
          <button
            type="button"
            onClick={() => handleSelect(task.id)}
            aria-current={task.id === selectedId}
            className="text-left"
          >
            {task.title} (tick: {count})
          </button>
        </li>
      ))}
      {taskDetail !== null && (
        <li aria-live="polite" className="sr-only">
          Loaded detail for {selectedId}
        </li>
      )}
    </ul>
  );
}

/** Memoized: the parent may re-render frequently while `tasks` stays referentially stable. */
export const TaskTicker = memo(TaskTickerImpl);
