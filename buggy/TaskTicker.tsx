// ORIGINAL BUGGY VERSION — kept verbatim for reference.
// See components/TaskTicker.tsx for the corrected version and DECISIONS.md
// for a bug-by-bug explanation.

import { useEffect, useState } from 'react';

interface Task {
  id: string;
  title: string;
  updatedAt: string;
}

export function TaskTicker({ tasks }: { tasks: Task[] }) {
  const [sorted, setSorted] = useState(tasks);
  const [selectedId, setSelectedId] = useState(tasks[0]?.id);
  const [count, setCount] = useState(0);

  useEffect(() => {
    // BUG: mutates the array in place with .sort(), and also mutates the
    // prop array itself since `tasks` and `sorted` can reference the same
    // array reference on first render.
    tasks.sort((a, b) => a.updatedAt.localeCompare(b.updatedAt));
    setSorted(tasks);
  }, []); // BUG: missing `tasks` dependency — list never re-sorts on update.

  useEffect(() => {
    const interval = setInterval(() => {
      // BUG: stale closure — `count` here is always the value from the
      // render when the effect first ran, so this never increments past 1.
      setCount(count + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    // BUG: fetches with a possibly-null/undefined id with no guard, firing a
    // request like `/api/tasks/undefined` on first render when tasks is empty.
    fetch(`/api/tasks/${selectedId}`).then((r) => r.json());
  }, [selectedId]);

  return (
    <ul>
      {sorted.map((task, index) => (
        // BUG: uses array index as key instead of the stable task.id, which
        // causes incorrect DOM reuse when the list is resorted/filtered.
        <li key={index} onClick={() => setSelectedId(task.id)}>
          {task.title} (tick: {count})
        </li>
      ))}
    </ul>
  );
}
