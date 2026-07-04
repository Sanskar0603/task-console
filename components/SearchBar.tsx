import { useEffect, useState } from 'react';
import { useAppDispatch } from '@/store/hooks';
import { setSearch } from '@/features/tasks/slices/tasksSlice';
import { useDebounce } from '@/features/tasks/hooks/useDebounce';

export function SearchBar({ initialValue }: { initialValue: string }): JSX.Element {
  const dispatch = useAppDispatch();
  const [value, setValue] = useState(initialValue);
  const debounced = useDebounce(value, 250);

  useEffect(() => {
    dispatch(setSearch(debounced));
    // Only re-run when the debounced value actually changes.
  }, [debounced, dispatch]);

  return (
    <div className="relative">
      <label htmlFor="task-search" className="sr-only">
        Search tasks
      </label>
      <input
        id="task-search"
        type="search"
        value={value}
        onChange={(e) => setValue(e.target.value)}
        placeholder="Search by title, id, or assignee…"
        className="w-full rounded-md border border-surface-border bg-surface-raised px-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
      />
    </div>
  );
}
