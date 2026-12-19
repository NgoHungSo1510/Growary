/**
 * Error thrown when an async operation exceeds its JS-level hard deadline.
 */
export class HardTimeoutError extends Error {
    public readonly code = 'HARD_TIMEOUT' as const;

    constructor(timeoutMs: number) {
        super(`Request exceeded hard timeout of ${timeoutMs}ms`);
        this.name = 'HardTimeoutError';
        Object.setPrototypeOf(this, HardTimeoutError.prototype);
    }
}

/**
 * Returns true if the error originated from a JS hard timeout or AbortController cancellation.
 * @param error - Unknown thrown error
 */
export function isHardTimeoutOrAbortError(error: unknown): boolean {
    if (error instanceof HardTimeoutError) {
        return true;
    }
    if (!error || typeof error !== 'object') {
        return false;
    }
    const err = error as { code?: string; name?: string };
    return (
        err.code === 'HARD_TIMEOUT' ||
        err.code === 'ERR_CANCELED' ||
        err.name === 'AbortError' ||
        err.name === 'CanceledError' ||
        err.name === 'HardTimeoutError'
    );
}

/**
 * Executes an async operation under a strict JS-level wall-clock deadline with AbortController.
 * Guarantees settlement strictly at `timeoutMs` even if Android OkHttp ignores AbortSignal
 * on stalled DNS/TCP/TLS sockets, and always clears its timer in `finally`.
 *
 * @param fn - Operation receiving an AbortSignal tied to the deadline
 * @param timeoutMs - Maximum wall-clock duration in milliseconds
 * @returns Resolved result of `fn` before the deadline
 */
export async function runWithHardTimeout<T>(
    fn: (signal: AbortSignal) => Promise<T>,
    timeoutMs: number
): Promise<T> {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;

    const timeoutPromise = new Promise<never>((_resolve, reject) => {
        timer = setTimeout(() => {
            controller.abort();
            reject(new HardTimeoutError(timeoutMs));
        }, timeoutMs);
    });

    const taskPromise = Promise.resolve().then(() => fn(controller.signal));
    // Absorb late rejection after timeoutPromise settles the race
    taskPromise.catch(() => undefined);

    try {
        return await Promise.race([taskPromise, timeoutPromise]);
    } finally {
        if (timer !== undefined) {
            clearTimeout(timer);
        }
    }
}
