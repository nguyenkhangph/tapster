// Network helpers: every RPC and API call goes through a timeout, so no screen can
// hang forever when Onyx is slow or down (B04).

export class TimeoutError extends Error {
  ms: number
  constructor(ms: number) {
    super(`timeout after ${ms} ms`)
    this.name = 'TimeoutError'
    this.ms = ms
  }
}

const envMs = Number(import.meta.env?.VITE_RPC_TIMEOUT_MS)
/** RPC timeout: VITE_RPC_TIMEOUT_MS clamped to 10–15 s, default 12 s. */
export const RPC_TIMEOUT_MS = Number.isFinite(envMs) && envMs > 0 ? Math.min(15_000, Math.max(10_000, envMs)) : 12_000
export const AGENT_TIMEOUT_MS = 15_000
export const SCAN_TIMEOUT_MS = 15_000
export const UPLOAD_TIMEOUT_MS = 20_000

export type TimeoutInit = RequestInit & { timeoutMs?: number }

/** fetch with a hard timeout; also aborts when the caller's signal aborts. */
export async function fetchWithTimeout(input: RequestInfo | URL, init: TimeoutInit = {}): Promise<Response> {
  const { timeoutMs = RPC_TIMEOUT_MS, signal, ...rest } = init
  const ctl = new AbortController()
  const err = new TimeoutError(timeoutMs)
  const timer = setTimeout(() => ctl.abort(err), timeoutMs)
  const onAbort = () => ctl.abort(signal?.reason)
  if (signal) {
    if (signal.aborted) ctl.abort(signal.reason)
    else signal.addEventListener('abort', onAbort, { once: true })
  }
  try {
    return await fetch(input, { ...rest, signal: ctl.signal })
  } catch (e) {
    if (ctl.signal.reason instanceof TimeoutError) throw ctl.signal.reason
    throw e
  } finally {
    clearTimeout(timer)
    signal?.removeEventListener('abort', onAbort)
  }
}

/** Resolves or rejects with TimeoutError after ms, whatever the promise does. */
export function withDeadline<T>(p: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new TimeoutError(ms)), ms)
    p.then(
      (v) => {
        clearTimeout(timer)
        resolve(v)
      },
      (e) => {
        clearTimeout(timer)
        reject(e)
      },
    )
  })
}

export const isTimeout = (e: unknown) => e instanceof TimeoutError || (e as Error)?.name === 'TimeoutError'
