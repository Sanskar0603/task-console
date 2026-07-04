import { useEffect, useRef } from 'react';
import { useAppDispatch } from '@/store/hooks';
import { MockTaskSocket } from '@/services/mockWebSocket';
import { applyWebSocketEvent, socketConnected, socketDisconnected } from '../slices/tasksSlice';
import type { WebSocketEvent } from '../types';

const MAX_BACKOFF_MS = 15_000;
const BASE_BACKOFF_MS = 1_000;

function isWebSocketEvent(value: unknown): value is WebSocketEvent {
  if (typeof value !== 'object' || value === null) return false;
  const record = value as Record<string, unknown>;
  return (
    (record.type === 'task.updated' || record.type === 'task.assigned' || record.type === 'annotation.created') &&
    typeof record.version === 'number' &&
    'payload' in record
  );
}

/**
 * Owns the real-time connection lifecycle:
 *  - connects on mount, disconnects on unmount
 *  - reconnects automatically with exponential backoff (capped) on drop
 *  - parses inbound frames defensively — malformed JSON is dropped, not
 *    thrown, so one bad frame can never kill the whole feed
 *  - dispatches well-formed events into the slice, which owns dedup/ordering
 */
export function useTaskFeed(): void {
  const dispatch = useAppDispatch();
  const attemptRef = useRef(0);
  const socketRef = useRef<MockTaskSocket | null>(null);
  const unmountedRef = useRef(false);

  useEffect(() => {
    unmountedRef.current = false;

    function connect(): void {
      const socket = new MockTaskSocket({ simulateInstability: true });
      socketRef.current = socket;

      socket.onopen = () => {
        attemptRef.current = 0;
        dispatch(socketConnected());
      };

      socket.onmessage = (event) => {
        let parsed: unknown;
        try {
          parsed = JSON.parse(event.data);
        } catch {
          // Malformed payload — drop silently, the feed continues.
          return;
        }
        if (isWebSocketEvent(parsed)) {
          dispatch(applyWebSocketEvent(parsed));
        }
      };

      socket.onclose = () => {
        dispatch(socketDisconnected());
        if (unmountedRef.current) return;
        const attempt = attemptRef.current + 1;
        attemptRef.current = attempt;
        const backoff = Math.min(BASE_BACKOFF_MS * 2 ** (attempt - 1), MAX_BACKOFF_MS);
        setTimeout(() => {
          if (!unmountedRef.current) connect();
        }, backoff);
      };

      socket.onerror = () => {
        // A real WebSocket also fires onclose after onerror; nothing extra
        // to do here beyond letting the close handler drive reconnection.
      };

      socket.connect();
    }

    connect();

    return () => {
      unmountedRef.current = true;
      socketRef.current?.close();
      dispatch(socketDisconnected());
    };
    // `dispatch` from RTK's Provider is referentially stable across renders,
    // so it is safe (and correctly exhaustive) to list as the only dependency.
  }, [dispatch]);
}
