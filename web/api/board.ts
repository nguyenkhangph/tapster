// GET /api/board — every Tapster token on Onyx, for the #/board page (D29).
//
// Chain (vm/qeval, read-only): Symbols(), GetInfo, Score on launchpad v1, v2, v3, and
// GetGraduation on v2/v3 for graduated tokens. Nothing is deployed for this.
// Indexer (GraphQL): Launch/Buy/Sell events → creation time, 24h volume, last trade,
// sparkline. If the indexer fails, the board still answers with indexer:false and the
// time-based tabs are hidden on the page.
// Cached at the edge for 45 s (stale-while-revalidate 5 min).

import { foldEvents, toRow, type BoardData, type RawEvent, type Stats, type TokenDetail } from '../src/lib/board'
import { parseGraduation, parseInfo, parseScore, parseSymbols, type Graduation } from '../src/lib/qeval'

const RPCS = [
  process.env.ONYX_RPC || 'https://rpc.onyx.testnets.gno.land:443',
  process.env.ONYX_RPC_FALLBACK || 'https://gno-onyx-rpc.bonynode.online',
]
const INDEXER = process.env.ONYX_INDEXER || 'https://indexer.onyx.testnets.gno.land/graphql/query'
const RPC_TIMEOUT_MS = 12_000
const INDEXER_TIMEOUT_MS = 12_000
const FROM_HEIGHT = Number(process.env.BOARD_FROM_HEIGHT) || 1_739_000 // first Tapster package on Onyx

function json(obj: unknown, status = 200, cache = true, sMaxAge = 45): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'content-type': 'application/json',
      'cache-control': cache ? `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=${sMaxAge * 6}` : 'no-store',
      'access-control-allow-origin': '*',
    },
  })
}

async function withTimeout(url: string, init: RequestInit, ms: number): Promise<Response> {
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), ms)
  try {
    return await fetch(url, { ...init, signal: ac.signal })
  } finally {
    clearTimeout(timer)
  }
}

const hex = (s: string) => Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, '0')).join('')
const b64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)))

// The RPC that answered last is tried first; each try gets half of the 12 s budget.
let rpcIdx = 0
async function qeval(realm: string, expr: string): Promise<string> {
  const data = `${realm}.${expr}`
  let lastErr: unknown
  for (let n = 0; n < RPCS.length; n++) {
    const rpc = RPCS[(rpcIdx + n) % RPCS.length]
    try {
      const res = await withTimeout(`${rpc}/abci_query?path=${encodeURIComponent('"vm/qeval"')}&data=0x${hex(data)}`, {}, RPC_TIMEOUT_MS / RPCS.length)
      if (res.status >= 500) throw new Error(`RPC HTTP ${res.status}`)
      const j = await res.json() as { result?: { response?: { ResponseBase?: { Error?: unknown; Log?: string; Data?: string } } } }
      const r = j?.result?.response?.ResponseBase
      if (r?.Error) throw Object.assign(new Error(r.Log || 'query error'), { query: true })
      if (r?.Data == null) throw new Error('empty response')
      rpcIdx = (rpcIdx + n) % RPCS.length
      return b64(r.Data)
    } catch (e) {
      lastErr = e
      if ((e as { query?: boolean }).query) throw e // the realm answered; another RPC won't change it
    }
  }
  throw lastErr
}

async function gql<T>(query: string): Promise<T> {
  const res = await withTimeout(INDEXER, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  }, INDEXER_TIMEOUT_MS)
  if (!res.ok) throw new Error(`indexer HTTP ${res.status}`)
  const j = await res.json() as { data?: T; errors?: { message: string }[] }
  if (!j.data) throw new Error(j.errors?.[0]?.message || 'indexer: no data')
  return j.data
}

type TxRow = { block_height: number; response: { events: ({ type?: string; pkg_path?: string; attrs?: { key: string; value: string }[] } | null)[] | null } }

async function indexerStats(realms: string[], now: number): Promise<Map<string, Stats>> {
  const or = realms.map((r) => `{ pkg_path: { eq: ${JSON.stringify(r)} } }`).join(', ')
  const q = `{ getTransactions(
      where: { success: { eq: true }, block_height: { gt: ${FROM_HEIGHT} },
               response: { events: { GnoEvent: { _or: [ ${or} ] } } } },
      order: { heightAndIndex: ASC }, limit: 10000
    ) { block_height response { events { ... on GnoEvent { type pkg_path attrs { key value } } } } } }`
  const d = await gql<{ getTransactions: TxRow[] | null }>(q)
  const set = new Set(realms)
  const events: RawEvent[] = []
  for (const tx of d.getTransactions ?? []) {
    for (const e of tx.response?.events ?? []) {
      if (!e?.type || !e.pkg_path || !set.has(e.pkg_path)) continue
      if (e.type !== 'Launch' && e.type !== 'Buy' && e.type !== 'Sell') continue
      events.push({ type: e.type, pkg: e.pkg_path, height: tx.block_height, attrs: Object.fromEntries((e.attrs ?? []).map((a) => [a.key, a.value])) })
    }
  }
  // Block times for the heights we saw.
  const heights = [...new Set(events.map((e) => e.height))]
  const times = new Map<number, number>()
  for (let i = 0; i < heights.length; i += 200) {
    const part = heights.slice(i, i + 200).map((h) => `{ height: { eq: ${h} } }`).join(', ')
    const b = await gql<{ getBlocks: { height: number; time: string }[] | null }>(`{ getBlocks(where: { _or: [ ${part} ] }) { height time } }`)
    for (const x of b.getBlocks ?? []) times.set(x.height, Date.parse(x.time))
  }
  return foldEvents(events, times, now)
}

const EMPTY: Stats = { createdAt: null, lastTradeAt: null, volume24h: '0', volumeAll: '0', trades24h: 0, spark: [], tradesList: [] }

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') return json({ error: 'GET only' }, 405, false)
  const lp = process.env.TAPSTER_LAUNCHPAD || process.env.VITE_TAPSTER_LAUNCHPAD || ''
  if (!lp) return json({ error: 'launchpad not configured' }, 503, false)
  const base = lp.replace(/\/v\d+$/, '')
  // ?token=v3.MCAT → one token, with its trades and graduation record.
  const one = new URL(req.url).searchParams.get('token')
  const m = one ? one.match(/^(v[123])\.([A-Z][A-Z0-9]{1,9})$/) : null
  if (one && !m) return json({ error: 'token must look like v3.MCAT' }, 400, false)
  const realms = m ? [`${base}/${m[1]}`] : ['v1', 'v2', 'v3'].map((v) => `${base}/${v}`)
  const now = Date.now()
  const errors: string[] = []

  const statsP = indexerStats(realms, now).catch((e) => {
    errors.push(`indexer: ${(e as Error).message}`)
    return null
  })

  // Symbols first, one realm after another: the first call finds a working RPC,
  // so the fan-out below doesn't wait on a hung one for every token.
  const lists: [string, string[]][] = []
  for (const realm of realms) {
    try {
      lists.push([realm, m ? [m[2]] : parseSymbols(await qeval(realm, 'Symbols()'))])
    } catch (e) {
      errors.push(`${realm}: ${(e as Error).message}`)
    }
  }
  const perRealm = await Promise.all(lists.map(async ([realm, symbols]) => {
    return Promise.all(symbols.map(async (sym) => {
      try {
        const [infoRaw, scoreRaw] = await Promise.all([
          qeval(realm, `GetInfo("${sym}")`),
          qeval(realm, `Score("${sym}")`).catch(() => ''),
        ])
        const info = parseInfo(infoRaw)
        if (!info) return null
        let poolPath = ''
        let graduatedHeight = 0
        let grad: Graduation | null = null
        if (info.status === 'graduated' && !realm.endsWith('/v1')) {
          grad = parseGraduation(await qeval(realm, `GetGraduation("${sym}")`).catch(() => ''))
          if (grad?.done) {
            poolPath = grad.poolPath
            graduatedHeight = grad.height
          }
        }
        return { realm, info, score: scoreRaw ? parseScore(scoreRaw) : null, poolPath, graduatedHeight, grad }
      } catch (e) {
        errors.push(`${realm}.${sym}: ${(e as Error).message}`)
        return null
      }
    }))
  }))

  const stats = await statsP
  const tokens = perRealm.flat().filter((x) => x != null).map((x) => toRow(x.realm, x.info, {
    score: x.score, poolPath: x.poolPath, graduatedHeight: x.graduatedHeight,
    stats: stats ? (stats.get(`${x.realm}.${x.info.symbol}`) ?? EMPTY) : null,
  }))

  if (m) {
    const x = perRealm.flat().find((y) => y != null)
    if (!x || tokens.length === 0) return json({ error: errors.length ? 'chain unreachable' : 'token not found', errors }, errors.length ? 502 : 404, false)
    const st = stats?.get(`${x.realm}.${x.info.symbol}`)
    const detail: TokenDetail = { updatedAt: now, indexer: stats != null, token: tokens[0], trades: stats ? (st?.tradesList ?? []) : null, graduation: x.grad }
    return json(detail, 200, true, 5) // token page: fresh after a buy/sell
  }
  if (tokens.length === 0 && errors.length > 0) return json({ error: 'chain unreachable', errors }, 502, false)
  const body: BoardData = { updatedAt: now, indexer: stats != null, rpc: RPCS[rpcIdx], tokens, errors }
  return json(body)
}

export const config = { runtime: 'edge' }
