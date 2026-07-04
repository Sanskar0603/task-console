# Task Console

A production-quality, real-time task console: normalized Redux state, a
WebSocket live-update feed, offline-first IndexedDB caching, and a streaming
markdown AI-summary panel — built as a senior-level take-home submission.

There is no external backend dependency. `services/mockBackend.ts`,
`services/mockWebSocket.ts`, and `services/mockSummaryStream.ts` simulate a
REST API, a real-time event feed, and a token-streaming summary endpoint
respectively, each shaped exactly like its real-world counterpart (`fetch`,
`WebSocket`, `ReadableStream`) so swapping in a real backend later means
changing only those three files.

## Installation

```bash
npm install
```

## Running

```bash
npm run dev
```

Then open http://localhost:3000. The task list, real-time feed, and
IndexedDB cache all work immediately — no environment variables or server
setup required.

## Testing

```bash
npm test              # run once
npm run test:watch    # watch mode
npm run test:coverage # with coverage report
npm run typecheck     # tsc --noEmit, strict mode
npm run lint          # eslint
```

## Architecture

- **Next.js 15 App Router** for routing and layout. `app/page.tsx` is the
  master-detail console; `app/tasks/[id]/page.tsx` deep-links to a specific
  task (useful for sharing a link directly to one task).
- **Redux Toolkit + `createEntityAdapter`** owns all task state in normalized
  form (`{ ids, entities }`). Components never read `state.tasks.entities`
  directly — they go through the selector layer in
  `features/tasks/selectors`.
- **Feature-based folder structure** — everything task-related lives under
  `features/tasks/{api,hooks,selectors,slices,types,utils}` so the feature
  could be extracted into its own package with minimal friction.
- **Normalization boundary** — `features/tasks/utils/normalize.ts` is the
  only code allowed to interpret untrusted backend/WebSocket payloads. Every
  fallback is documented inline (see DECISIONS.md for the summary table).
- **Real-time feed** — `useTaskFeed` owns the WebSocket lifecycle
  (connect/reconnect/backoff); the reducer (`applyWebSocketEvent`) owns
  merge semantics (idempotency + ordering) so that logic isn't duplicated or
  split across the hook and the store.
- **Offline-first cache** — `useTasksCache` reads localForage on mount for an
  instant paint, and fires the network fetch in parallel; whichever
  resolves informs the `cacheState` badge (`cached` → `refreshing` → `live`).
- **Streaming summaries** — `useTaskSummaryStream` consumes a
  `ReadableStream`, decodes it incrementally, and re-renders as chunks
  arrive; switching tasks aborts the in-flight stream via `AbortController`.

## Folder structure

```
app/                      Next.js App Router pages, layout, providers
  page.tsx                Root master-detail view
  tasks/[id]/page.tsx      Deep-link route for a single task
components/               Presentational + container UI components
features/tasks/
  api/                    Async thunks (REST calls)
  hooks/                  useTaskFeed, useTaskSummaryStream, useTasksCache, useDebounce
  selectors/              Memoized, reselect-powered read layer
  slices/                 Redux Toolkit slice + entity adapter
  types/                  RawTask, Task, TaskStatus, TaskType, WebSocketEvent, ...
  utils/                  normalize.ts
lib/                      Cross-cutting utilities (date formatting, IndexedDB cache)
services/                 Mock backend, mock WebSocket, mock streaming endpoint
store/                    Redux store + typed hooks
tests/                    Jest + RTL test suites
buggy/TaskTicker.tsx      Original buggy component (reference only)
components/TaskTicker.tsx Corrected version
README.md
DECISIONS.md
```

## Features

- Search (debounced), status filter, type filter, sort field + direction,
  pagination — all driven by memoized selectors, composed together correctly
  (search + filter + sort + pagination all combine, not just individually).
- Status and type badges with accessible labeling.
- Skeleton loading states, empty states, and error states with retry, for
  both the list and the summary panel independently.
- `Cached` / `Refreshing…` / `Live` badge reflecting the offline-first cache
  lifecycle, plus a real-time connection indicator.
- Streaming, sanitized markdown summary panel (`react-markdown` +
  `remark-gfm` + `rehype-sanitize`) with a live "Streaming…" indicator.
- Keyboard-accessible, semantic markup throughout (`role="listbox"`,
  `role="option"`, `<dl>` for metadata, focus-visible rings, `aria-live`
  regions for async state changes).
- Error boundaries isolating the list and detail panes so a crash in one
  never takes down the other.

## Deploying to Netlify

This repo includes a `netlify.toml` that sets the build command to
`npm run build` and enables `@netlify/plugin-nextjs`, which handles the App
Router (including the `/tasks/[id]` dynamic route and the client-only
console) automatically — no manual publish-directory configuration needed.

**Via Git (recommended):** push this repo to GitHub, then in Netlify choose
"Add new site" → "Import an existing project" → select the repo → Deploy.
Netlify reads `netlify.toml` and configures the build itself.

**Via CLI:**

```bash
npm install -g netlify-cli
netlify login
netlify init
netlify deploy --prod
```

No environment variables are required — the app's backend, WebSocket feed,
and streaming endpoint are all simulated client-side.

## Deployment (Netlify)

This repo includes `netlify.toml` pre-configured with `@netlify/plugin-nextjs`,
so it deploys with no manual build-settings overrides:

```bash
git init && git add . && git commit -m "Initial commit"
git remote add origin <your-repo-url>
git push -u origin main
```

Then on netlify.com: **Add new site → Import an existing project →** select
the repo → **Deploy**. Netlify auto-detects the Next.js build command from
`netlify.toml`. No environment variables are required — the app is fully
self-contained (mock backend/WebSocket/streaming all run client-side).

## Known trade-offs

See DECISIONS.md for the full rationale behind each architectural choice,
including places where a real backend would change the implementation.
