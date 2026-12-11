// Shared rate limiter for the API routes (B02). The leading underscore keeps this file
// from becoming a route.
//
// With Vercel KV / Upstash (KV_REST_API_URL + KV_REST_API_TOKEN) the counters are shared
// by every function instance: INCR + EXPIRE NX over the REST pipeline, no SDK.
// Without KV it falls back to per-instance memory with *stricter* limits and a warning;
// that is a brake only. The hard cap is always a spending limit at the LLM provider.

export type Rule = { key: string; limit: number; windowSec: number }
export type Hit = { ok: boolean; key?: string; count?: number; shared: boolean }

const mem = new Map<string, { n: number; until: number }>()

function memoryHit(key: string, limit: number, windowSec: number): boolean {
  const now = Date.now()
  const cur = mem.get(key)
  if (!cur || cur.until <= now) {
    mem.set(key, { n: 1, until: now + windowSec * 1000 })
    if (mem.size > 10_000) mem.clear()
    return 1 <= limit
  }
  cur.n++
  return cur.n <= limit
}

let warned = false

/**
 * Counts one request against every rule; refuses if any rule is over its limit.
 * fallback: the stricter rules used when KV is not configured.
 */
export async function hit(rules: Rule[], fallback: Rule[], env: Record<string, string | undefined> = process.env): Promise<Hit> {
  const url = env.KV_REST_API_URL
  const token = env.KV_REST_API_TOKEN
  if (!url || !token) {
    if (!warned) {
      console.warn('rate limit: KV_REST_API_URL / KV_REST_API_TOKEN not set; using stricter per-instance memory limits')
      warned = true
    }
    for (const r of fallback) if (!memoryHit(r.key, r.limit, r.windowSec)) return { ok: false, key: r.key, shared: false }
    return { ok: true, shared: false }
  }
  const cmds = rules.flatMap((r) => [
    ['INCR', `rl:${r.key}`],
    ['EXPIRE', `rl:${r.key}`, String(r.windowSec), 'NX'],
  ])
  try {
    const res = await fetch(`${url.replace(/\/+$/, '')}/pipeline`, {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify(cmds),
    })
    // KV down: fail closed, it protects a paid API key.
    if (!res.ok) return { ok: false, key: 'kv', shared: true }
    const out = (await res.json()) as { result?: number; error?: string }[]
    for (let i = 0; i < rules.length; i++) {
      const count = Number(out[i * 2]?.result)
      if (!Number.isFinite(count) || count > rules[i].limit) return { ok: false, key: rules[i].key, count, shared: true }
    }
    return { ok: true, shared: true }
  } catch {
    return { ok: false, key: 'kv', shared: true }
  }
}

export function clientIp(req: Request): string {
  return (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown'
}

const intEnv = (v: string | undefined, d: number) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : d
}
export { intEnv }
