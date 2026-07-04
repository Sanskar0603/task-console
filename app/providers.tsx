'use client';

import { useRef, type ReactNode } from 'react';
import { Provider } from 'react-redux';
import { makeStore, type AppStore } from '@/store';

/**
 * Store is created once per browser tab via `useRef`, not at module scope —
 * module-scope singletons are unsafe under React Server Components / Next.js
 * because a single server module instance could otherwise leak state across
 * requests. Here it's simple client-side app state, but the pattern is kept
 * correct regardless.
 */
export function Providers({ children }: { children: ReactNode }): JSX.Element {
  const storeRef = useRef<AppStore | null>(null);
  if (!storeRef.current) {
    storeRef.current = makeStore();
  }

  return <Provider store={storeRef.current}>{children}</Provider>;
}
