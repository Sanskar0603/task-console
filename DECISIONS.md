# Architecture Decisions

## Async Thunks vs. RTK Query

**Chose: Async Thunks + a hand-written slice.**

RTK Query is the better default for standard CRUD-over-REST data fetching —
its cache tags and auto-refetch would have been less code for the plain
`GET /tasks` list. It was rejected here because this app's data flow is not
"fetch, cache, invalidate": it's **three independent sources writing into
the same normalized entities** —

1. REST fetch (`fetchTasks`)
2. IndexedDB cache hydration (`cacheHydrated`)
3. WebSocket events (`applyWebSocketEvent`), each requiring custom
   version-based conflict resolution

RTK Query's cache is designed around query keys owning their data; forcing a
WebSocket merge and a cache-hydration merge through that model would mean
either bypassing RTQ's cache entirely (defeating the point of using it) or
fighting `upsertQueryData`/manual cache updates for logic that's simpler to
express directly in a slice reducer, where `createEntityAdapter` already
gives us `setAll`/`upsertOne`/`updateOne` and the version-check logic in
`applyWebSocketEvent` can be unit-tested in isolation.

## Normalization

Every field the backend can send is untrustworthy by the spec, so
`normalize.ts` treats the entire raw shape as `unknown` and only lets a value
through the normalization function that owns that field. Fallback table:

| Field | Bad input | Fallback | Why |
| --- | --- | --- | --- |
| `id` | missing/non-string/non-number | task dropped entirely | An entity without a stable id can't be safely keyed in the `EntityAdapter` without risking collisions with other malformed records. This is the one case where we drop data rather than degrade it. |
| `status` | unrecognized/missing | `TaskStatus.Unknown` | Guessing a status (e.g. defaulting to `todo`) would misrepresent real state. `Unknown` is visible and honest. |
| `type` | unrecognized string | `{ kind: 'unknown', raw: <original> }` | Preserves the original string for display instead of discarding it. |
| `type` | missing entirely | `{ kind: 'unknown', raw: 'unspecified' }` | Distinguishes "backend sent something we don't recognize" from "backend sent nothing". |
| `createdAt`/`updatedAt` | unparsable | Unix epoch ISO string | Using `Date.now()` would fabricate false recency and corrupt sort-by-date; the epoch is an identifiable, stable sentinel. |
| `annotationCount` | numeric string, negative, NaN | `0` | Counts must never be negative or non-numeric downstream. |
| `assignee` | empty string/missing | `null` (Unassigned) | Single rendering path for "no assignee". |
| `title` | missing/empty | `"(untitled task)"` | Prevents blank/broken list rows. |
| unknown extra fields | anything | preserved in `task.meta.extra` | Nothing the backend sends is silently discarded — even fields we don't model get a home. |

## Entity Adapter & Selectors

`createEntityAdapter` gives normalized `{ ids, entities }` state plus
generated selectors (`selectAll`, `selectById`, `selectTotal`) for free, and
its `sortComparer` keeps a stable default order. All *derived* reads
(search/filter/sort/pagination) live in `features/tasks/selectors/index.ts`
as `reselect`-memoized selectors layered on top of the adapter's own
selectors, so:

- Components never construct filter/sort logic themselves (no duplication).
- A selector only recomputes when its actual inputs change — e.g.
  `selectFilteredSortedTasks` is memoized on `(allTasks, query)`, so a socket
  connect/disconnect flag flipping elsewhere in state does not invalidate it.

## WebSocket Merge Strategy

Every event carries a monotonically increasing per-entity `version`. The
reducer tracks `eventVersions: Record<entityKey, number>` and applies an
event only if `version > lastSeenVersion`, otherwise no-ops. This single
choke point (`isNewerVersion`) is what guarantees, without any additional
bookkeeping elsewhere:

- **Duplicate events** (same version resent) → rejected, applied exactly
  once.
- **Out-of-order events** (an older version arriving after a newer one has
  already been applied) → rejected, so stale data never overwrites fresher
  data.
- **Events for tasks that haven't been loaded yet** → the reducer checks for
  an existing entity before mutating; if absent, the event is dropped rather
  than inserting a fabricated partial record. The task will simply reflect
  the correct full state once a real fetch loads it. Inserting a synthetic
  record here was considered and rejected: it would show incomplete data
  (e.g. a `task.assigned` event alone has no title/status/type) that looks
  indistinguishable from a real task in the list.
- Malformed WebSocket frames (unparsable JSON, wrong shape) are filtered out
  in `useTaskFeed` via `isWebSocketEvent` **before** dispatch, so the reducer
  can assume well-formed input and stay focused on merge semantics rather
  than validation.

## Markdown Streaming Security

`react-markdown` never uses `dangerouslySetInnerHTML` for parsed markdown —
every node becomes a real React element, so a raw `<script>` in the source
text is rendered as inert text, not executed, by default. `remark-gfm` only
extends the markdown *grammar* (tables, task lists, strikethrough); it adds
no HTML-rendering capability. `rehype-sanitize` runs as a defense-in-depth
layer on the resulting HAST tree, stripping any element/attribute not on its
allow-list — this covers the narrower cases where a remark plugin does
produce raw HTML nodes, removing `<script>` tags, `on*` handlers, and
`javascript:` URLs before anything reaches the DOM. Net result: no script
execution and no attribute-based XSS regardless of what a streamed chunk
contains, including a corrupted or adversarial one.

## IndexedDB Strategy

Stale-while-revalidate via `localForage`:

1. `useTasksCache` reads the cache on mount and hydrates the store
   immediately if there's no live data yet (`cacheHydrated` is a no-op once
   real data exists, so cache reads that resolve late can never clobber a
   network response that already arrived).
2. The REST fetch is dispatched in parallel, never blocked by the cache read.
3. Once tasks are in the store (from any source), they're written back to
   the cache so the next cold load is instant.

The `cacheState` badge (`cached` → `refreshing` → `live`) is derived
entirely from `requestStatus` + whether any data is already present, so the
badge can't drift out of sync with the actual fetch lifecycle.

## Trade-offs

- **Client-only rendering for the console** (`app/page.tsx` and
  `app/tasks/[id]/page.tsx` use `next/dynamic` with `{ ssr: false }`).
  `TaskConsole` depends entirely on browser-only APIs — IndexedDB via
  `localForage`, a WebSocket-like real-time feed, `AbortController`/
  `ReadableStream` streaming — none of which produce meaningful
  server-rendered markup. Letting Next.js server-render it anyway produces a
  static "empty" tree that the client then immediately replaces once its
  effects run, which is a guaranteed hydration mismatch rather than an
  occasional one. Disabling SSR for this branch (with a small static
  `ConsoleLoadingFallback` as the SSR/loading placeholder) removes the
  mismatch at its root instead of chasing individual symptom warnings. The
  trade-off is the usual one for `ssr: false`: no server-rendered content
  for this route, no SEO value from it, and a brief flash of the loading
  fallback before the client bundle mounts — all fully acceptable for an
  authenticated, real-time internal console.
- **No real backend**: `services/mockBackend.ts` and friends simulate the
  server. This was a deliberate choice to keep the submission
  self-contained and runnable with `npm install && npm run dev` with zero
  configuration, while keeping the simulated interfaces (`fetch`,
  `WebSocket`-shaped class, `ReadableStream`) identical to what a real
  integration would use, so swapping them out is a small, isolated change.
- **Single Redux slice for tasks**: annotations live inside the tasks slice
  (`annotationsByTaskId`) rather than their own slice, since they have no
  independent lifecycle outside of a task and splitting them out would add
  cross-slice selector complexity for no real benefit at this scale.
- **Master-detail single page instead of separate list/detail routes**: the
  UX calls for both panes visible simultaneously; `/tasks/[id]` exists for
  deep-linking but renders the same layout with a pre-selected task rather
  than a separate page, avoiding a jarring full navigation for what is
  conceptually a selection change.

## Edge Cases Explicitly Handled

- Unknown status/type values (normalized to `Unknown`, never crash).
- Invalid/unparsable timestamps (fallback to epoch, never `NaN` dates).
- String-typed counts (`"3"` parsed to `3`).
- Null/empty assignee (`Unassigned`).
- Duplicate and out-of-order WebSocket events (version-gated).
- WebSocket events for tasks not yet loaded (dropped, not fabricated).
- Selecting a different task while a summary stream is in flight (previous
  stream aborted via `AbortController`; only the latest selection's chunks
  update state).
- Refreshing while a cache already exists (cache paints first, network
  fetch still runs and wins once it resolves).
- Empty result pages (dedicated empty state, distinct from the error state).
- Search + pagination interaction (search resets `page` to 1 so the user is
  never stranded on an out-of-range page).
- Filters + sorting combined (`selectFilteredSortedTasks` applies both in one
  memoized pass, verified in `tests/selectors.test.ts`).

## AI Usage Verification

This project was generated with AI assistance (Claude) acting as the sole
author of every file in this repository, based on the take-home
specification provided. Architecture choices (thunks vs. RTK Query,
normalization boundary design, WebSocket versioning scheme, cache strategy)
were made by reasoning through the spec's constraints as documented above,
not copied from a template. All code was written fresh for this task; no
external boilerplate generator was used. A human reviewer should still treat
this as a first draft: run `npm test`, `npm run typecheck`, and `npm run
lint` locally, and read through `applyWebSocketEvent` and `normalize.ts` in
particular, since correctness of the merge/normalization logic is the part
of this codebase most worth double-checking by hand.
