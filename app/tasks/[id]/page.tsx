'use client';

import dynamic from 'next/dynamic';
import { useParams } from 'next/navigation';
import { ConsoleLoadingFallback } from '@/components/ConsoleLoadingFallback';

const TaskConsole = dynamic(
  () => import('@/components/TaskConsole').then((mod) => mod.TaskConsole),
  { ssr: false, loading: () => <ConsoleLoadingFallback /> },
);

/**
 * Client-only route, so the task id is read via `useParams` instead of the
 * async `params` prop — no server render happens here, so there's nothing
 * to await.
 */
export default function TaskPage(): JSX.Element {
  const params = useParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : undefined;
  return <TaskConsole initialSelectedTaskId={id} />;
}
