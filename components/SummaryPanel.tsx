import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeSanitize from 'rehype-sanitize';
import { useTaskSummaryStream } from '@/features/tasks/hooks/useTaskSummaryStream';
import { SummaryPanelSkeleton } from './Skeletons';
import { ErrorState } from './ErrorState';

/**
 * Markdown security model:
 *  - `remark-gfm` only extends the *markdown grammar* (tables, strikethrough,
 *    task lists) — it does not add any capability to execute code.
 *  - `react-markdown` never uses `dangerouslySetInnerHTML` for the parsed
 *    tree; every markdown node is rendered as a real, sandboxed React
 *    element, so raw HTML strings in the source are shown as inert text by
 *    default, never parsed as DOM.
 *  - `rehype-sanitize` runs as a rehype plugin over the resulting HAST and
 *    strips any node/attribute not on its allow-list — belt-and-suspenders
 *    even for the intentionally-limited raw-HTML passthrough some remark
 *    plugins can introduce. `<script>` tags, `on*` event handler attributes,
 *    and `javascript:` URLs are all removed before render.
 * Net effect: no script execution, no attribute-based XSS, ever — regardless
 * of what a streamed chunk contains, including a malicious or corrupted one.
 */
export function SummaryPanel({ taskId }: { taskId: string | null }): JSX.Element {
  const { text, status, error } = useTaskSummaryStream(taskId);

  if (!taskId) {
    return (
      <div className="flex h-full items-center justify-center p-6 text-sm text-zinc-500">
        Select a task to view its summary.
      </div>
    );
  }

  if (status === 'error' && error) {
    return <ErrorState message={error} />;
  }

  if (status === 'streaming' && text.length === 0) {
    return <SummaryPanelSkeleton />;
  }

  return (
    <div className="h-full overflow-y-auto p-4">
      <div className="mb-2 flex items-center gap-2 text-xs text-zinc-500">
        {status === 'streaming' && (
          <span className="inline-flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 animate-pulseSoft rounded-full bg-blue-400" aria-hidden="true" />
            Streaming…
          </span>
        )}
        {status === 'done' && <span>Summary complete</span>}
      </div>
      <article className="prose prose-invert prose-sm max-w-none prose-headings:text-zinc-100 prose-p:text-zinc-300 prose-table:text-zinc-300 prose-th:text-zinc-200">
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[rehypeSanitize]}>
          {text}
        </ReactMarkdown>
      </article>
    </div>
  );
}
