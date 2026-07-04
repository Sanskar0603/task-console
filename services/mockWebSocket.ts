import { getDatasetSnapshot } from './mockBackend';

/**
 * Simulated real-time server.
 *
 * Exposes a WebSocket-*like* API (`onmessage`, `onopen`, `onclose`, `onerror`,
 * `close()`) so `useTaskFeed` can be written exactly as it would be against a
 * real `WebSocket`, and swapped for one by changing only this module.
 *
 * To make the "handle it gracefully" requirements testable, this mock
 * deliberately injects:
 *  - duplicate events (same version emitted twice)
 *  - out-of-order events (older version arriving after a newer one)
 *  - events for task ids that don't exist client-side
 *  - occasional unparsable JSON payloads
 */

export type MockSocketListener = (event: { data: string }) => void;

export class MockTaskSocket {
  public onopen: (() => void) | null = null;
  public onmessage: MockSocketListener | null = null;
  public onclose: (() => void) | null = null;
  public onerror: ((err: Event) => void) | null = null;

  private intervalId: ReturnType<typeof setInterval> | null = null;
  private closed = false;
  private tick = 0;
  private readonly versionByTask = new Map<string, number>();

  constructor(private readonly options?: { intervalMs?: number; simulateInstability?: boolean }) {}

  connect(): void {
    // Simulate connection handshake latency.
    setTimeout(() => {
      if (this.closed) return;
      this.onopen?.();
      this.intervalId = setInterval(() => this.emitRandomEvent(), this.options?.intervalMs ?? 2500);
    }, 300);

    if (this.options?.simulateInstability) {
      // Randomly drop the connection once, to exercise reconnect logic.
      const dropAt = 6000 + Math.random() * 4000;
      setTimeout(() => {
        if (this.closed) return;
        this.simulateDrop();
      }, dropAt);
    }
  }

  private simulateDrop(): void {
    if (this.intervalId) clearInterval(this.intervalId);
    this.onclose?.();
  }

  close(): void {
    this.closed = true;
    if (this.intervalId) clearInterval(this.intervalId);
    this.intervalId = null;
  }

  private nextVersion(taskId: string): number {
    const current = this.versionByTask.get(taskId) ?? 0;
    const next = current + 1;
    this.versionByTask.set(taskId, next);
    return next;
  }

  private send(dataObj: unknown): void {
    if (this.closed || !this.onmessage) return;
    this.onmessage({ data: JSON.stringify(dataObj) });
  }

  private emitRandomEvent(): void {
    this.tick += 1;
    const dataset = getDatasetSnapshot();
    if (dataset.length === 0) return;
    const sample = dataset[Math.floor(Math.random() * dataset.length)];
    if (!sample) return;
    const taskId = String(sample.id);

    // Occasionally emit a completely malformed payload to test resilience.
    if (this.tick % 11 === 0) {
      if (this.onmessage) this.onmessage({ data: '{not valid json::' });
      return;
    }

    // Occasionally emit an event referencing a task id that was never loaded.
    const targetId = this.tick % 13 === 0 ? `ghost-task-${this.tick}` : taskId;

    const roll = this.tick % 3;
    if (roll === 0) {
      const version = this.nextVersion(targetId);
      this.send({
        type: 'task.updated',
        version,
        payload: { ...sample, id: targetId, status: 'in_progress', updatedAt: new Date().toISOString() },
      });
      // Immediately re-emit a duplicate + an out-of-order (stale) version to
      // exercise idempotency and ordering guards downstream.
      if (this.tick % 6 === 0) {
        this.send({
          type: 'task.updated',
          version,
          payload: { ...sample, id: targetId, status: 'in_progress', updatedAt: new Date().toISOString() },
        });
      }
      if (version > 1 && this.tick % 9 === 0) {
        this.send({
          type: 'task.updated',
          version: version - 1,
          payload: { ...sample, id: targetId, status: 'todo' },
        });
      }
    } else if (roll === 1) {
      const version = this.nextVersion(targetId);
      this.send({
        type: 'task.assigned',
        version,
        payload: { id: targetId, assignee: 'Katherine Johnson' },
      });
    } else {
      const version = this.nextVersion(targetId);
      this.send({
        type: 'annotation.created',
        version,
        payload: {
          id: `ann-${targetId}-${version}`,
          taskId: targetId,
          author: 'Margaret Hamilton',
          body: 'Reviewed — looks good, one nit on naming.',
          createdAt: new Date().toISOString(),
        },
      });
    }
  }
}
