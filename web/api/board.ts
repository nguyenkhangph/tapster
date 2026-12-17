// GET /api/board — every Tapster token on this deployment's chain (Onyx or gnoland-1), for the #/board page (D29).
//
// Chain (vm/qeval, read-only): Symbols(), GetInfo, Score on launchpad v1, v2, v3, and
// GetGraduation on v2/v3 for graduated tokens. Nothing is deployed for this.
// Indexer (GraphQL): Launch/Buy/Sell events → creation time, 24h volume, last trade,
// sparkline. If the indexer fails, the board still answers with indexer:false and the
// time-based tabs are hidden on the page.
// Cached at the edge for 45 s (stale-while-revalidate 5 min); 10 s when partial or stale.

import { foldEvents, foldHolders, toRow, type BoardData, type Holder, type RawEvent, type Stats, type TokenDetail, type TransferEv } from '../src/lib/board'
import { waitUntil } from '@vercel/functions'
import { parseGraduation, parseInfo, parseScore, parseSymbols, type Graduation } from '../src/lib/qeval'

// Which chain this deployment reads: the same VITE_CHAIN_ID the page is built with
// (CHAIN_ID overrides it for the function only). gnoland-1 = Gno.land mainnet.
const MAINNET = (process.env.CHAIN_ID || process.env.VITE_CHAIN_ID || 'onyx-1') === 'gnoland-1'

/** Everything that differs between Gno.land mainnet and the Onyx testnet. */
type Net = {
  name: 'mainnet' | 'onyx'
  rpcs: string[]
  indexer: string
  versions: string[]
  fromHeight: number
  rpcIdx: number // the RPC that answered last goes first
  lastGood: { at: number; body: BoardData } | null
}

function makeNet(mainnet: boolean): Net {
  // The deployment's own chain may be tuned with env vars; the other one uses public endpoints.
  const own = mainnet === MAINNET
  const e = (k: string) => (own ? process.env[k] : undefined)
  // Env RPCs first, then the chain's public RPCs, without duplicates: production had ONYX_RPC set to
  // the bonynode RPC, so the old "env or default" pair was bonynode twice (502 on 15/12).
  const rpcs = [...new Set([
    e('BOARD_RPC'), e('BOARD_RPC_FALLBACK'),
    ...(mainnet
      ? ['https://rpc.gno.land:443']
      : [e('ONYX_RPC'), e('ONYX_RPC_FALLBACK'), 'https://rpc.onyx.testnets.gno.land:443', 'https://gno-onyx-rpc.bonynode.online']),
  ].filter((x): x is string => !!x && x.startsWith('https://')))]
  const indexer = e('BOARD_INDEXER')
    || (mainnet ? 'https://indexer.gno.land/graphql/query' : e('ONYX_INDEXER') || 'https://indexer.onyx.testnets.gno.land/graphql/query')
  // Launchpad versions to list. Mainnet has only v3 (v1/v2 were never deployed there).
  const versions = (e('TAPSTER_VERSIONS') || (mainnet ? 'v3' : 'v1,v2,v3')).split(',').map((v) => v.trim()).filter((v) => /^v[123]$/.test(v))
  // First Tapster package: Onyx block 1,739,000; gnoland-1 was at 2,320,646 on 16/12, before the deploy.
  const fromHeight = Number(e('BOARD_FROM_HEIGHT')) || (mainnet ? 2_320_000 : 1_739_000)
  return { name: mainnet ? 'mainnet' : 'onyx', rpcs, indexer, versions, fromHeight, rpcIdx: 0, lastGood: null }
}

const NETS: Record<'mainnet' | 'onyx', Net> = { mainnet: makeNet(true), onyx: makeNet(false) }

/** ?net=onyx / ?net=mainnet picks the chain per request; otherwise the deployment's own chain. */
export function netFor(param: string | null): 'mainnet' | 'onyx' {
  if (param === 'onyx' || param === 'mainnet') return param
  return MAINNET ? 'mainnet' : 'onyx'
}
// Vercel stops a function that has not answered within 25 s (504). Every network call
// below shares one 10 s deadline, inside that and inside the page's own 12 s wait, so the board always answers: with partial
// data, or with the last good board this instance served.
const BUDGET_MS = Number(process.env.BOARD_BUDGET_MS) || 10_000 // the page gives up after 12 s (RPC_TIMEOUT_MS in src/lib/net.ts)
const RPC_TIMEOUT_MS = 7_000
const INDEXER_TIMEOUT_MS = 8_000
const HEDGE_MS = 1_200 // ask the second RPC if the first has not answered by then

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

/** Each request carries its own deadline (several requests can share one instance). */
type Deadline = { at: number; net: Net }
const leftOf = (d: Deadline) => d.at - Date.now()

async function withTimeout(url: string, init: RequestInit, ms: number, d: Deadline, outer?: AbortSignal): Promise<Response> {
  const budget = Math.min(ms, leftOf(d))
  if (budget <= 50) throw new Error('time budget spent')
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), budget)
  const onOuter = () => ac.abort()
  outer?.addEventListener('abort', onOuter)
  try {
    return await fetch(url, { ...init, signal: ac.signal })
  } catch (e) {
    if (ac.signal.aborted) throw new Error(`timeout after ${budget} ms`)
    throw e
  } finally {
    clearTimeout(timer)
    outer?.removeEventListener('abort', onOuter)
  }
}

const hex = (s: string) => Array.from(new TextEncoder().encode(s), (b) => b.toString(16).padStart(2, '0')).join('')
const b64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0)))

// One query to one RPC. A query error means the realm answered: no other RPC will change it.
async function qevalOn(rpc: string, data: string, d: Deadline, signal: AbortSignal): Promise<string> {
  const res = await withTimeout(`${rpc}/abci_query?path=${encodeURIComponent('"vm/qeval"')}&data=0x${hex(data)}`, {}, RPC_TIMEOUT_MS, d, signal)
  if (res.status >= 500) throw new Error(`RPC HTTP ${res.status}`)
  const j = await res.json() as { result?: { response?: { ResponseBase?: { Error?: unknown; Log?: string; Data?: string } } } }
  const r = j?.result?.response?.ResponseBase
  if (r?.Error) throw Object.assign(new Error(r.Log || 'query error'), { query: true })
  if (r?.Data == null) throw new Error('empty response')
  return b64(r.Data)
}

// Hedged read: the RPC that answered last goes first; if it has not answered within
// HEDGE_MS (or fails), the other one is asked too, and the first good answer wins.
function qeval(d: Deadline, realm: string, expr: string): Promise<string> {
  const data = `${realm}.${expr}`
  const RPCS = d.net.rpcs
  const order = RPCS.map((_, n) => (d.net.rpcIdx + n) % RPCS.length)
  const ac = new AbortController()
  return new Promise<string>((resolve, reject) => {
    let pending = 0
    let started = 0
    let settled = false
    let lastErr: unknown = new Error('no RPC')
    let hedge: ReturnType<typeof setTimeout> | undefined
    const start = () => {
      if (settled || started >= order.length) return
      const i = order[started++]
      pending++
      qevalOn(RPCS[i], data, d, ac.signal).then((v) => {
        if (settled) return
        settled = true
        d.net.rpcIdx = i
        clearTimeout(hedge)
        ac.abort()
        resolve(v)
      }, (e) => {
        pending--
        if (settled) return
        lastErr = e
        if ((e as { query?: boolean }).query) {
          settled = true
          clearTimeout(hedge)
          ac.abort()
          reject(e)
          return
        }
        if (started < order.length) start()
        else if (pending === 0) { settled = true; clearTimeout(hedge); reject(lastErr) }
      })
    }
    start()
    hedge = setTimeout(start, HEDGE_MS)
  })
}

async function gql<T>(d: Deadline, query: string, ms = INDEXER_TIMEOUT_MS): Promise<T> {
  const res = await withTimeout(d.net.indexer, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ query }),
  }, ms, d)
  if (!res.ok) throw new Error(`indexer HTTP ${res.status}`)
  const j = await res.json() as { data?: T; errors?: { message: string }[] }
  if (!j.data) throw new Error(j.errors?.[0]?.message || 'indexer: no data')
  return j.data
}

type TxRow = { hash?: string; block_height: number; response: { events: ({ type?: string; pkg_path?: string; attrs?: { key: string; value: string }[] } | null)[] | null } }

type IndexerData = { events: RawEvent[]; times: Map<number, number> }
const GRC20 = 'gno.land/p/nt/grc20/v0'
const b64hex = (s: string) => {
  try {
    return Array.from(atob(s), (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
  } catch {
    return ''
  }
}

/** Every grc20 Transfer of one token (by its exact grc20 key), including wallet-to-wallet ones. */
async function tokenTransfers(d: Deadline, tokenKey: string): Promise<TransferEv[]> {
  const q = `{ getTransactions(
      where: { success: { eq: true }, block_height: { gt: ${d.net.fromHeight} },
               response: { events: { GnoEvent: { pkg_path: { eq: ${JSON.stringify(GRC20)} },
                 attrs: { key: { eq: "token" }, value: { eq: ${JSON.stringify(tokenKey)} } } } } } },
      order: { heightAndIndex: ASC }, limit: 10000
    ) { response { events { ... on GnoEvent { type pkg_path attrs { key value } } } } } }`
  const res = await gql<{ getTransactions: TxRow[] | null }>(d, q)
  const out: TransferEv[] = []
  for (const tx of res.getTransactions ?? []) {
    for (const e of tx.response?.events ?? []) {
      if (e?.type !== 'Transfer' || e.pkg_path !== GRC20) continue
      const a = Object.fromEntries((e.attrs ?? []).map((x) => [x.key, x.value]))
      if (a.token === tokenKey) out.push({ from: a.from ?? '', to: a.to ?? '', value: a.value ?? '0' })
    }
  }
  return out
}

// Launch/Buy/Sell events of one realm (one smaller query per realm, run in parallel).
async function realmEvents(d: Deadline, realm: string): Promise<{ rows: TxRow[]; realm: string }> {
  const q = `{ getTransactions(
      where: { success: { eq: true }, block_height: { gt: ${d.net.fromHeight} },
               response: { events: { GnoEvent: { pkg_path: { eq: ${JSON.stringify(realm)} } } } } },
      order: { heightAndIndex: ASC }, limit: 10000
    ) { hash block_height response { events { ... on GnoEvent { type pkg_path attrs { key value } } } } } }`
  const txs = await gql<{ getTransactions: TxRow[] | null }>(d, q, d.at - Date.now())
  return { rows: txs.getTransactions ?? [], realm }
}

async function indexerData(d: Deadline, realms: string[]): Promise<IndexerData> {
  const parts = await Promise.all(realms.map((r) => realmEvents(d, r)))
  const set = new Set(realms)
  const events: RawEvent[] = []
  for (const { rows, realm } of parts) {
    for (const tx of rows) {
      const hash = tx.hash ? b64hex(tx.hash) : undefined
      for (const e of tx.response?.events ?? []) {
        if (!e?.type || !e.pkg_path) continue
        const attrs = Object.fromEntries((e.attrs ?? []).map((a) => [a.key, a.value]))
        // grc20 Transfer of one of this realm's tokens: tells us the token's grc20 key.
        if (e.type === 'Transfer' && e.pkg_path === GRC20 && attrs.token?.startsWith(`${realm}.`)) {
          events.push({ type: 'Transfer', pkg: realm, height: tx.block_height, attrs, hash })
          continue
        }
        if (!set.has(e.pkg_path)) continue
        if (e.type !== 'Launch' && e.type !== 'Buy' && e.type !== 'Sell') continue
        events.push({ type: e.type, pkg: e.pkg_path, height: tx.block_height, attrs, hash })
      }
    }
  }
  events.sort((x, y) => x.height - y.height)
  // Block times for the heights we saw, in parallel chunks.
  const heights = [...new Set(events.map((e) => e.height))]
  const times = new Map<number, number>()
  const chunks: number[][] = []
  for (let i = 0; i < heights.length; i += 200) chunks.push(heights.slice(i, i + 200))
  await Promise.all(chunks.map(async (chunk) => {
    const part = chunk.map((h) => `{ height: { eq: ${h} } }`).join(', ')
    const b = await gql<{ getBlocks: { height: number; time: string }[] | null }>(d, `{ getBlocks(where: { _or: [ ${part} ] }) { height time } }`, d.at - Date.now())
    for (const x of b.getBlocks ?? []) times.set(x.height, Date.parse(x.time))
  }))
  return { events, times }
}

// Indexer answers kept per instance: the board folds them again with the current time when
// the indexer is slower than the request budget (it is from Vercel's hkg1 region).
const indexerCache = new Map<string, { at: number; data: IndexerData }>()
const INDEXER_CACHE_MAX_AGE_MS = 15 * 60_000
const INDEXER_BACKGROUND_MS = 22_000 // a slow indexer answer still lands in the cache

// The last good full board this instance served (per network, in Net.lastGood), returned when the chain is too slow.
const LAST_GOOD_MAX_AGE_MS = 30 * 60_000

const EMPTY: Stats = { createdAt: null, lastTradeAt: null, volume24h: '0', volumeAll: '0', trades24h: 0, tradesList: [] }

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET') return json({ error: 'GET only' }, 405, false)
  const lp = process.env.TAPSTER_LAUNCHPAD || process.env.VITE_TAPSTER_LAUNCHPAD || ''
  if (!lp) return json({ error: 'launchpad not configured' }, 503, false)
  const base = lp.replace(/\/v\d+$/, '')
  // ?token=v3.MCAT → one token, with its trades and graduation record.
  const params = new URL(req.url).searchParams
  const net = NETS[netFor(params.get('net'))]
  const VERSIONS = net.versions
  const RPCS = net.rpcs
  const one = params.get('token')
  const m = one ? one.match(/^(v[123])\.([A-Z][A-Z0-9]{1,9})$/) : null
  if (one && !m) return json({ error: 'token must look like v3.MCAT' }, 400, false)
  if (m && !VERSIONS.includes(m[1])) return json({ error: `launchpad ${m[1]} is not on this network` }, 404, false)
  const realms = m ? [`${base}/${m[1]}`] : VERSIONS.map((v) => `${base}/${v}`)
  const now = Date.now()
  const dl: Deadline = { at: now + BUDGET_MS, net }
  const errors: string[] = []

  const key = `${net.name}:${realms.join(',')}`
  const freshP = indexerData({ at: now + INDEXER_BACKGROUND_MS, net }, realms).then((data) => {
    indexerCache.set(key, { at: Date.now(), data })
    console.log(`indexer: ${data.events.length} events in ${Date.now() - now} ms (${realms.length} realms)`)
    return data
  }, (e) => {
    console.log(`indexer failed after ${Date.now() - now} ms: ${(e as Error).message}`)
    throw e
  })
  waitUntil(freshP.catch(() => undefined)) // let it finish after the response, for the next one
  const statsP: Promise<Map<string, Stats> | null> = freshP.then((data) => foldEvents(data.events, data.times, now), (e) => {
    errors.push(`indexer: ${(e as Error).message}`)
    return null
  })

  // Symbols for every realm at once; each read is hedged across both RPCs.
  const lists: [string, string[]][] = (await Promise.all(realms.map(async (realm): Promise<[string, string[]] | null> => {
    try {
      return [realm, m ? [m[2]] : parseSymbols(await qeval(dl, realm, 'Symbols()'))]
    } catch (e) {
      errors.push(`${realm}: ${(e as Error).message}`)
      return null
    }
  }))).filter((x): x is [string, string[]] => x != null)
  const perRealm = await Promise.all(lists.map(async ([realm, symbols]) => {
    return Promise.all(symbols.map(async (sym) => {
      try {
        const [infoRaw, scoreRaw] = await Promise.all([
          qeval(dl, realm, `GetInfo("${sym}")`),
          qeval(dl, realm, `Score("${sym}")`).catch(() => ''),
        ])
        const info = parseInfo(infoRaw)
        if (!info) return null
        let poolPath = ''
        let graduatedHeight = 0
        let grad: Graduation | null = null
        if (info.status === 'graduated' && !realm.endsWith('/v1')) {
          grad = parseGraduation(await qeval(dl, realm, `GetGraduation("${sym}")`).catch(() => ''))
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

  // The board is useful without the indexer: wait for it at most 2.5 s more, inside the
  // budget, then use this instance's last indexer answer (≤ 15 min old) if there is one,
  // else wait for the rest of the budget.
  const TOO_SLOW = Symbol('slow')
  let stats = await Promise.race([
    statsP,
    new Promise<typeof TOO_SLOW>((r) => setTimeout(() => r(TOO_SLOW), Math.max(0, Math.min(2_500, leftOf(dl) - 300)))),
  ])
  if (stats === TOO_SLOW) {
    const cached = indexerCache.get(key)
    if (cached && now - cached.at < INDEXER_CACHE_MAX_AGE_MS) {
      stats = foldEvents(cached.data.events, cached.data.times, now)
      errors.push(`indexer: slow, used its answer from ${Math.max(0, Math.round((now - cached.at) / 1000))} s ago`)
    } else {
      // No cached answer on this instance (cold start): give the indexer the rest of the
      // budget rather than drop Volume / New / Active from the board.
      const late = await Promise.race([
        statsP,
        new Promise<typeof TOO_SLOW>((r) => setTimeout(() => r(TOO_SLOW), Math.max(0, leftOf(dl) - 300))),
      ])
      if (late === TOO_SLOW) {
        stats = null
        errors.push('indexer: too slow, skipped')
      } else {
        stats = late
        errors.push('indexer: slow, waited for it (no cached answer)')
      }
    }
  }
  const tokens = perRealm.flat().filter((x) => x != null).map((x) => toRow(x.realm, x.info, {
    score: x.score, poolPath: x.poolPath, graduatedHeight: x.graduatedHeight,
    stats: stats ? (stats.get(`${x.realm}.${x.info.symbol}`) ?? EMPTY) : null,
    now,
  }))

  if (m) {
    const x = perRealm.flat().find((y) => y != null)
    if (!x || tokens.length === 0) return json({ error: errors.length ? 'chain unreachable' : 'token not found', errors }, errors.length ? 502 : 404, false)
    const st = stats?.get(`${x.realm}.${x.info.symbol}`)
    // Top holders: find the token's grc20 key in its own trades, then read every Transfer of it.
    let holders: Holder[] | null = null
    const data = indexerCache.get(key)?.data
    const keyEv = data?.events.find((e) => e.type === 'Transfer' && e.attrs.token?.startsWith(`${x.realm}.${x.info.symbol}.`))
    if (keyEv && leftOf(dl) > 1_500) {
      holders = await tokenTransfers({ at: Math.min(dl.at, Date.now() + 4_000), net }, keyEv.attrs.token)
        .then((tr) => foldHolders(tr, 1_000_000_000_000_000n))
        .catch((e) => { errors.push(`holders: ${(e as Error).message}`); return null })
    }
    const detail: TokenDetail = { updatedAt: now, indexer: stats != null, token: tokens[0], trades: stats ? (st?.tradesList ?? []) : null, graduation: x.grad, holders }
    return json(detail, 200, true, 5) // token page: fresh after a buy/sell
  }
  const expected = lists.reduce((n, [, syms]) => n + syms.length, 0)
  const complete = lists.length === realms.length && tokens.length === expected
  const lastGood = net.lastGood
  if (!complete && lastGood && now - lastGood.at < LAST_GOOD_MAX_AGE_MS && lastGood.body.tokens.length > tokens.length) {
    // Serve the last good board rather than a gap; short cache so it heals quickly.
    return json({ ...lastGood.body, stale: true, errors: [...errors, 'served the last good board'] }, 200, true, 10)
  }
  if (tokens.length === 0 && errors.length > 0) {
    console.log(`board: chain unreachable after ${Date.now() - now} ms via ${RPCS.join(' , ')}: ${errors.slice(0, 3).join(' | ')}`)
    return json({ error: 'chain unreachable', errors }, 502, false)
  }
  const body: BoardData = { updatedAt: now, indexer: stats != null, rpc: RPCS[net.rpcIdx], tokens, errors }
  if (complete) net.lastGood = { at: now, body }
  console.log(`board: ${tokens.length}/${expected} tokens, indexer=${stats != null}, ${Date.now() - now} ms, rpc=${RPCS[net.rpcIdx]}${errors.length ? `, errors=${errors.slice(0, 3).join(' | ')}` : ''}`)
  return json(body, 200, true, complete && stats != null ? 45 : 10)
}

export const config = { runtime: 'edge' }
