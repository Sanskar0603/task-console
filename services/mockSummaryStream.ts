/**
 * Simulated LLM-style streaming summary endpoint.
 *
 * Real implementation would be `fetch('/api/tasks/:id/summary', { signal })`
 * consuming `response.body` as a `ReadableStream<Uint8Array>`. This mock
 * returns the same interface (a `ReadableStream<Uint8Array>`) so
 * `useTaskSummaryStream` is written exactly as it would be against a real
 * endpoint, and honors `AbortSignal` exactly like `fetch` would.
 */

function buildMarkdownForTask(taskId: string): string {
  return [
    `## Summary for \`${taskId}\`\n`,
    'This task touches the **real-time ingestion path** and the **normalization layer**.\n\n',
    '### Key points\n',
    '- Backend payloads are inconsistent (mixed casing, string counts).\n',
    '- Normalization guarantees a safe, typed `Task` reaches the UI.\n',
    '- WebSocket events are merged idempotently using per-task version numbers.\n\n',
    '### Risk\n',
    'Out-of-order events could overwrite newer state with stale data if version\n',
    'checks are skipped — this is guarded against in `tasksSlice`.\n\n',
    '| Area | Status |\n',
    '| --- | --- |\n',
    '| Normalization | ✅ Covered |\n',
    '| Streaming | ✅ Covered |\n',
    '| Tests | ✅ Covered |\n',
  ].join('');
}

export function streamTaskSummary(taskId: string, signal: AbortSignal): ReadableStream<Uint8Array> {
  const fullText = buildMarkdownForTask(taskId);
  const encoder = new TextEncoder();
  // Split into small chunks to simulate token-by-token streaming.
  const chunks: string[] = [];
  const chunkSize = 6;
  for (let i = 0; i < fullText.length; i += chunkSize) {
    chunks.push(fullText.slice(i, i + chunkSize));
  }

  let index = 0;
  let cancelled = false;

  const onAbort = () => {
    cancelled = true;
  };
  signal.addEventListener('abort', onAbort, { once: true });

  return new ReadableStream<Uint8Array>({
    pull(controller) {
      if (cancelled || signal.aborted) {
        controller.error(new DOMException('Aborted', 'AbortError'));
        return;
      }
      if (index >= chunks.length) {
        signal.removeEventListener('abort', onAbort);
        controller.close();
        return;
      }
      return new Promise<void>((resolve) => {
        setTimeout(() => {
          if (cancelled || signal.aborted) {
            controller.error(new DOMException('Aborted', 'AbortError'));
            resolve();
            return;
          }
          const chunk = chunks[index];
          index += 1;
          if (chunk !== undefined) {
            controller.enqueue(encoder.encode(chunk));
          }
          resolve();
        }, 40);
      });
    },
    cancel() {
      cancelled = true;
      signal.removeEventListener('abort', onAbort);
    },
  });
}
