'use client';

import dynamic from 'next/dynamic';
import { ConsoleLoadingFallback } from '@/components/ConsoleLoadingFallback';

/**
 * TaskConsole depends entirely on browser-only APIs (IndexedDB via
 * localForage, a WebSocket-like real-time feed, AbortController/
 * ReadableStream streaming). None of that has meaningful server-rendered
 * content, and letting Next.js SSR it once produces a static "empty" tree
 * that immediately diverges from the client's first render once effects
 * kick in — a guaranteed hydration mismatch. Disabling SSR for this branch
 * removes the mismatch at the root instead of chasing individual symptoms.
 */
const TaskConsole = dynamic(
  () => import('@/components/TaskConsole').then((mod) => mod.TaskConsole),
  { ssr: false, loading: () => <ConsoleLoadingFallback /> },
);

export default function HomePage(): JSX.Element {
  return <TaskConsole />;
}
