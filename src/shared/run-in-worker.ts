/**
 * Runs one job at a time in a dedicated Worker and gives up after `timeout` ms.
 * A timed-out or superseded job terminates the worker, so a runaway job (such as a
 * catastrophically backtracking regex) never blocks the page; the next job starts a fresh worker.
 * The worker answers each message with `{ id, result }` or `{ id, error }`.
 */
export class WorkerTimeoutError extends Error {
  constructor() { super('timeout'); this.name = 'WorkerTimeoutError'; }
}

export class WorkerSupersededError extends Error {
  constructor() { super('superseded'); this.name = 'WorkerSupersededError'; }
}

export type WorkerReply<R> = { id: number; result: R; error?: undefined } | { id: number; result?: undefined; error: string };

export function createWorkerRunner<P, R>(create: () => Worker, timeout: number) {
  let worker: Worker | undefined;
  let pending: { id: number; reject: (error: Error) => void; timer: ReturnType<typeof setTimeout> } | undefined;
  let nextId = 0;

  function stop() {
    worker?.terminate();
    worker = undefined;
  }

  function cancel() {
    if (!pending) return;
    clearTimeout(pending.timer);
    pending.reject(new WorkerSupersededError());
    pending = undefined;
    stop();
  }

  function run(payload: P): Promise<R> {
    cancel();
    worker ??= create();
    const current = worker;
    const id = ++nextId;
    return new Promise<R>((resolve, reject) => {
      const timer = setTimeout(() => {
        if (pending?.id !== id) return;
        pending = undefined;
        stop();
        reject(new WorkerTimeoutError());
      }, timeout);
      pending = { id, reject, timer };
      current.onmessage = ({ data }: MessageEvent<WorkerReply<R>>) => {
        if (pending?.id !== data.id) return;
        clearTimeout(timer);
        pending = undefined;
        if (data.error !== undefined) reject(new Error(data.error));
        else resolve(data.result as R);
      };
      current.onerror = (event) => {
        event.preventDefault();
        if (pending?.id !== id) return;
        clearTimeout(timer);
        pending = undefined;
        stop();
        reject(new Error(event.message || 'worker failed'));
      };
      current.postMessage({ id, payload });
    });
  }

  return { run, cancel, dispose() { cancel(); stop(); } };
}

/** Worker side: answer each `{ id, payload }` with the handler's result or its error message. */
export function serveWorker<P, R>(handler: (payload: P) => R) {
  self.onmessage = (event: MessageEvent<{ id: number; payload: P }>) => {
    const { id, payload } = event.data;
    try {
      self.postMessage({ id, result: handler(payload) } satisfies WorkerReply<R>);
    } catch (error) {
      self.postMessage({ id, error: error instanceof Error ? error.message : String(error) } satisfies WorkerReply<R>);
    }
  };
}
