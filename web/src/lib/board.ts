// Token board (D29): pure data rules shared by /api/board and the #/board page.
//
// Bonding progress is the bonding fund over the fund when full:
//   progress = Info.Reserve / RealReserve(params, SoldOnCurve)
// (200 GNOT on demo-v1, ≈ 219,124 GNOT on mainnet-v1). Info.ProgressBps is the share of
// tokens sold, a different number (CAT/TAPX2/MCAT: 1.8% sold but ≈ 0.48% of the fund).
import { DEMO_V1, MAINNET_V1, fdv, realReserve, type CurveParams } from './curve'
import type { TokenInfo } from './qeval'

export const CURVES: Record<string, CurveParams> = { 'demo-v1': DEMO_V1, 'mainnet-v1': MAINNET_V1 }
export const fullFund = (curveVersion: string) => realReserve(CURVES[curveVersion] ?? DEMO_V1, (CURVES[curveVersion] ?? DEMO_V1).soldOnCurve)

/** Bonding progress in basis points of the full fund (0–10000). */
export function fundProgressBps(reserve: bigint, curveVersion: string, status: string): number {
  if (status === 'graduated' || status === 'full') return 10_000
  const full = fullFund(curveVersion)
  if (full <= 0n) return 0
  const bps = Number((reserve * 10_000n) / full)
  return Math.max(0, Math.min(10_000, bps))
}

export type Trade = { t: number; side: 'buy' | 'sell'; gross: string; tokens: string; height: number; who?: string; hash?: string; creatorFee?: string }
/** One holder of a token, from the indexer's grc20 Transfer events (P1-12). */
export type Holder = { address: string; balance: string; pctBps: number }

/** One row of the board, as /api/board returns it (bigints as decimal strings). */
export type BoardToken = {
  key: string // realm.SYMBOL
  realm: string
  version: string // v1 | v2 | v3
  symbol: string
  name: string
  imageURI: string
  creator: string
  curveVersion: string
  status: string // bonding | full | graduated
  fdv: string // ugnot
  reserve: string // ugnot
  fullFund: string // ugnot
  progressBps: number // fund-based
  holders: number
  trades: number
  feePot: string
  creatorTaxBps: number
  score: number | null
  label: string | null // on-chain score.Result.Label
  poolPath: string
  graduatedHeight: number
  // from the indexer (null when it is down)
  createdAt: number | null // unix ms
  createdHeight?: number | null // Launch block (indexer)
  launchHash?: string | null // Launch tx hash (indexer)
  lastTradeAt: number | null
  volume24h: string | null // ugnot gross
  volumeAll: string | null
  trades24h: number | null
  spark: number[] | null // market cap (FDV, GNOT) after each trade, from launch, oldest → newest
  change24h: number | null // market cap change over 24 h, in % (Pons-style "Market cap -37%")
}

/** /api/board?token=v3.MCAT: one row plus its trades and graduation record. */
export type TokenDetail = {
  updatedAt: number
  indexer: boolean
  token: BoardToken
  trades: Trade[] | null // oldest → newest
  graduation: import('./qeval').Graduation | null
  /** Top 10 holders from grc20 Transfer events; null when the indexer could not answer. */
  holders?: Holder[] | null
}

export type BoardData = {
  updatedAt: number
  indexer: boolean
  rpc: string
  tokens: BoardToken[]
  errors: string[]
  /** true when the API served its last good board because the chain was too slow */
  stale?: boolean
}

export type TabId = 'mcap' | 'volume' | 'new' | 'active' | 'near' | 'live'
export const TABS: TabId[] = ['mcap', 'volume', 'new', 'active', 'near', 'live']
/** Tabs that need block times from the indexer: hidden when it is down. */
export const TIME_TABS: TabId[] = ['volume', 'new', 'active']

export const DAY_MS = 86_400_000
const big = (s: string | null | undefined) => BigInt(s || '0')
const cmpBig = (a: bigint, b: bigint) => (a > b ? -1 : a < b ? 1 : 0)
export const onCurve = (t: BoardToken) => t.status !== 'graduated'

/** Pro filters (P1-13): all optional, applied on top of the tab and "Verified only". */
export type Filters = { minProgressBps?: number; minHolders?: number; minVolume24h?: bigint }
export type View = { tab: TabId; window24h: boolean; verifiedOnly: boolean; query: string; now: number; maturity?: boolean; filters?: Filters }

/** True when a token passes the Pro filters (progress on the bonding fund, holders, 24h volume). */
export function passesFilters(t: Pick<BoardToken, 'progressBps' | 'holders' | 'volume24h'>, f?: Filters): boolean {
  if (!f) return true
  if (f.minProgressBps != null && t.progressBps < f.minProgressBps) return false
  if (f.minHolders != null && t.holders < f.minHolders) return false
  if (f.minVolume24h != null && f.minVolume24h > 0n && (t.volume24h == null || BigInt(t.volume24h) < f.minVolume24h)) return false
  return true
}

/** Label shown on the board. With the B03 maturity layer on, a VERIFIED token without
 * market evidence (fund ≥ 10%, ≥ 5 holders, ≥ 10 trades, or graduated) shows BASIC_NEW.
 * The on-chain score and label are never changed. */
export function shownLabel(t: Pick<BoardToken, 'label' | 'progressBps' | 'holders' | 'trades' | 'status'>, maturity = false): string | null {
  if (t.label == null || !maturity || t.label !== 'VERIFIED') return t.label
  const mature = t.status === 'graduated' || (t.progressBps >= 1000 && t.holders >= 5 && t.trades >= 10)
  return mature ? 'VERIFIED' : 'BASIC_NEW'
}

/** Rows for a tab, filtered and sorted exactly as the tab table says. */
export function tabRows(tokens: BoardToken[], v: View): BoardToken[] {
  const q = v.query.trim().toLowerCase()
  let rows = tokens.filter((t) => (!v.verifiedOnly || shownLabel(t, v.maturity) === 'VERIFIED')
    && (!q || t.symbol.toLowerCase().includes(q) || t.name.toLowerCase().includes(q))
    && passesFilters(t, v.filters))
  switch (v.tab) {
    case 'mcap':
      return rows.sort((a, b) => cmpBig(big(a.fdv), big(b.fdv)))
    case 'volume':
      return rows.sort((a, b) => cmpBig(big(v.window24h ? a.volume24h : a.volumeAll), big(v.window24h ? b.volume24h : b.volumeAll)))
    case 'new':
      rows = rows.filter((t) => onCurve(t) && t.createdAt != null && v.now - t.createdAt < DAY_MS)
      return rows.sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0))
    case 'active':
      rows = rows.filter((t) => onCurve(t) && (t.lastTradeAt != null ? v.now - t.lastTradeAt < DAY_MS : t.trades >= 1))
      return rows.sort((a, b) => (b.lastTradeAt ?? 0) - (a.lastTradeAt ?? 0))
    case 'near':
      rows = rows.filter((t) => onCurve(t) && t.progressBps >= 5_000)
      return rows.sort((a, b) => b.progressBps - a.progressBps)
    case 'live':
      rows = rows.filter((t) => t.status === 'graduated')
      return rows.sort((a, b) => b.graduatedHeight - a.graduatedHeight)
  }
}

/** Trending strip: by 24h volume, only tokens that traded; hidden under 2 tokens. */
export function trending(tokens: BoardToken[], max = 6): BoardToken[] {
  const r = tokens.filter((t) => big(t.volume24h) > 0n).sort((a, b) => cmpBig(big(a.volume24h), big(b.volume24h))).slice(0, max)
  return r.length >= 2 ? r : []
}

/** Symbols that exist on more than one launchpad version get "(v2)" next to them. */
export function duplicateSymbols(tokens: BoardToken[]): Set<string> {
  const seen = new Map<string, number>()
  for (const t of tokens) seen.set(t.symbol, (seen.get(t.symbol) ?? 0) + 1)
  return new Set([...seen].filter(([, n]) => n > 1).map(([s]) => s))
}

// ---- indexer events → per-token stats -------------------------------------------

export type RawEvent = { type: string; pkg: string; attrs: Record<string, string>; height: number; hash?: string }

export type Stats = Pick<BoardToken, 'createdAt' | 'lastTradeAt' | 'volume24h' | 'volumeAll' | 'trades24h'> & { tradesList: Trade[]; createdHeight?: number | null; launchHash?: string | null }


/** Folds Launch/Buy/Sell events (any order) into stats per realm.SYMBOL. */
export function foldEvents(events: RawEvent[], heightTime: Map<number, number>, now: number): Map<string, Stats> {
  const out = new Map<string, Stats>()
  const get = (k: string) => {
    let s = out.get(k)
    if (!s) {
      s = { createdAt: null, lastTradeAt: null, volume24h: '0', volumeAll: '0', trades24h: 0, tradesList: [] }
      out.set(k, s)
    }
    return s
  }
  const sorted = [...events].sort((a, b) => a.height - b.height)
  for (const e of sorted) {
    const sym = e.attrs.symbol
    if (!sym) continue
    const k = `${e.pkg}.${sym}`
    const s = get(k)
    const t = heightTime.get(e.height) ?? null
    if (e.type === 'Launch') {
      if (t != null) s.createdAt = t
      s.createdHeight = e.height
      if (e.hash) s.launchHash = e.hash
      continue
    }
    if (e.type !== 'Buy' && e.type !== 'Sell') continue
    const gross = BigInt(e.attrs.gross || '0')
    const tokens = BigInt(e.attrs.tokens || '0')
    s.volumeAll = (BigInt(s.volumeAll!) + gross).toString()
    if (t != null) {
      s.lastTradeAt = Math.max(s.lastTradeAt ?? 0, t)
      if (now - t < DAY_MS) {
        s.volume24h = (BigInt(s.volume24h!) + gross).toString()
        s.trades24h = (s.trades24h ?? 0) + 1
      }
    }
    const who = e.type === 'Buy' ? e.attrs.buyer : e.attrs.seller
    const fee = creatorFeeOf(e.type, e.attrs)
    s.tradesList.push({ t: t ?? 0, side: e.type === 'Buy' ? 'buy' : 'sell', gross: gross.toString(), tokens: tokens.toString(), height: e.height, ...(who ? { who } : {}), ...(e.hash ? { hash: e.hash } : {}), ...(fee != null ? { creatorFee: fee.toString() } : {}) })
  }
  return out
}

/** Market cap after each trade: the curve's FDV at the running amount sold (buys add, sells remove).
 * Starts at the launch price (nothing sold). Exact, not an average of trade prices. */
export function capSeries(curveVersion: string, trades: Trade[], createdAt: number | null): { t: number; cap: number }[] {
  const p = CURVES[curveVersion] ?? DEMO_V1
  let sold = 0n
  const start = trades.length ? trades[0].t : 0
  const out = [{ t: createdAt ?? start, cap: Number(fdv(p, 0n)) / 1e6 }]
  for (const tr of trades) {
    sold += tr.side === 'buy' ? BigInt(tr.tokens) : -BigInt(tr.tokens)
    if (sold < 0n) sold = 0n
    if (sold >= p.soldOnCurve) sold = p.soldOnCurve
    out.push({ t: tr.t, cap: Number(fdv(p, sold)) / 1e6 })
  }
  return out
}

/** % change of the market cap over the last 24 h: now against the last value at or before
 * now − 24 h (or the launch value for a younger token). 0 when nothing traded in 24 h. */
export function change24h(series: { t: number; cap: number }[], now: number): number | null {
  if (series.length === 0) return null
  const last = series[series.length - 1].cap
  let ref = series[0].cap
  for (const pt of series) if (pt.t && pt.t <= now - DAY_MS) ref = pt.cap
  if (ref <= 0) return null
  return Math.round(((last - ref) / ref) * 10_000) / 100
}

/** Builds a board row from chain data (+ indexer stats when available). */
export function toRow(realm: string, info: TokenInfo, extra: {
  score: { score: number; label: string } | null
  poolPath?: string
  graduatedHeight?: number
  stats?: Stats | null
  now?: number
}): BoardToken {
  const version = realm.match(/\/(v\d+)$/)?.[1] ?? ''
  const st = extra.stats
  const series = st ? capSeries(info.curveVersion, st.tradesList, st.createdAt) : null
  return {
    key: `${realm}.${info.symbol}`,
    realm, version,
    symbol: info.symbol, name: info.name, imageURI: info.imageURI, creator: info.creator,
    curveVersion: info.curveVersion, status: info.status,
    fdv: info.fdv.toString(), reserve: info.reserve.toString(), fullFund: fullFund(info.curveVersion).toString(),
    progressBps: fundProgressBps(info.reserve, info.curveVersion, info.status),
    holders: info.holders, trades: info.trades, feePot: info.feePot.toString(), creatorTaxBps: info.creatorTaxBps,
    score: extra.score?.score ?? null, label: extra.score?.label ?? null,
    poolPath: extra.poolPath ?? '', graduatedHeight: extra.graduatedHeight ?? 0,
    createdAt: st ? st.createdAt : null,
    createdHeight: st?.createdHeight ?? null,
    launchHash: st?.launchHash ?? null,
    lastTradeAt: st ? st.lastTradeAt : null,
    volume24h: st ? st.volume24h : null,
    volumeAll: st ? st.volumeAll : null,
    trades24h: st ? st.trades24h : null,
    spark: series ? series.slice(-40).map((p) => p.cap) : null,
    change24h: series && extra.now != null ? change24h(series, extra.now) : null,
  }
}

// ---- holders from grc20 Transfer events (P1-12) -----------------------------------

export type TransferEv = { from: string; to: string; value: string }

/** Balances from Transfer events (mint: from = "", burn: to = ""), top `max` by balance,
 *  with each holder's share of `supply` in basis points. Zero balances are dropped. */
export function foldHolders(transfers: TransferEv[], supply: bigint, max = 10): Holder[] {
  const bal = new Map<string, bigint>()
  for (const t of transfers) {
    let v: bigint
    try {
      v = BigInt(t.value)
    } catch {
      continue
    }
    if (v <= 0n) continue
    if (t.from) bal.set(t.from, (bal.get(t.from) ?? 0n) - v)
    if (t.to) bal.set(t.to, (bal.get(t.to) ?? 0n) + v)
  }
  return [...bal]
    .filter(([, b]) => b > 0n)
    .sort((a, b) => (a[1] === b[1] ? a[0].localeCompare(b[0]) : a[1] > b[1] ? -1 : 1))
    .slice(0, max)
    .map(([address, b]) => ({ address, balance: b.toString(), pctBps: supply > 0n ? Number((b * 10_000n) / supply) : 0 }))
}

/**
 * Creator fee paid to the token's creator by one trade (ugnot). Buy events carry it as `creator`;
 * Sell events carry gross and net, so creator = gross − net − floor(gross × 1%) platform fee.
 */
export function creatorFeeOf(type: string, attrs: Record<string, string>): bigint | null {
  if (type === 'Buy') return attrs.creator != null && attrs.creator !== '' ? BigInt(attrs.creator) : null
  if (type === 'Sell' && attrs.gross && attrs.net) {
    const gross = BigInt(attrs.gross)
    const fee = gross - BigInt(attrs.net) - gross / 100n
    return fee > 0n ? fee : 0n
  }
  return null
}
