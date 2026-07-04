import { useEffect, useRef, useState } from 'react';
import { streamTaskSummary } from '@/services/mockSummaryStream';

export interface TaskSummaryStreamState {
  text: string;
  status: 'idle' | 'streaming' | 'done' | 'error';
  error: string | null;
}

/**
 * Streams a task summary incrementally, re-rendering as chunks arrive.
 *
 * Switching `taskId` (or unmounting) aborts the in-flight stream via
 * `AbortController` so a slow previous stream can never "win the race" and
 * overwrite the panel with the wrong task's content after the user has
 * already moved on.
 */
export function useTaskSummaryStream(taskId: string | null): TaskSummaryStreamState {
  const [state, setState] = useState<TaskSummaryStreamState>({ text: '', status: 'idle', error: null });
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    controllerRef.current?.abort();

    if (!taskId) {
      setState({ text: '', status: 'idle', error: null });
      return;
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setState({ text: '', status: 'streaming', error: null });

    async function consume(): Promise<void> {
      try {
        const stream = streamTaskSummary(taskId as string, controller.signal);
        const reader = stream.getReader();
        const decoder = new TextDecoder();

        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          if (controller.signal.aborted) return;
          const chunk = decoder.decode(value, { stream: true });
          setState((prev) => ({ ...prev, text: prev.text + chunk }));
        }

        if (!controller.signal.aborted) {
          setState((prev) => ({ ...prev, status: 'done' }));
        }
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          // Expected when switching tasks — not a user-facing error.
          return;
        }
        const message = error instanceof Error ? error.message : 'Failed to stream summary.';
        setState((prev) => ({ ...prev, status: 'error', error: message }));
      }
    }

    void consume();

    return () => {
      controller.abort();
    };
  }, [taskId]);

  return state;
}
