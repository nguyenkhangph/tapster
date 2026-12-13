import { describe, expect, it } from 'vitest'
import { DAY_MS, foldEvents, fundProgressBps, tabRows, trending, duplicateSymbols, type BoardToken, type View } from './board'
import { parseGraduation, parseScore, parseSymbols } from './qeval'

const row = (o: Partial<BoardToken>): BoardToken => ({
  key: 'r/v3.X', realm: 'r/v3', version: 'v3', symbol: 'X', name: 'X', imageURI: '', creator: 'g1', curveVersion: 'demo-v1',
  status: 'bonding', fdv: '0', reserve: '0', fullFund: '200000000', progressBps: 0, holders: 1, trades: 0, feePot: '0',
  creatorTaxBps: 0, score: 90, label: 'VERIFIED', poolPath: '', graduatedHeight: 0, createdAt: null, lastTradeAt: null,
  volume24h: '0', volumeAll: '0', trades24h: 0, spark: [], change24h: null, ...o,
})
const NOW = 1_800_000_000_000
const view = (tab: View['tab'], o: Partial<View> = {}): View => ({ tab, window24h: true, verifiedOnly: false, query: '', now: NOW, ...o })

describe('fund-based progress (not ProgressBps)', () => {
  it('MCAT/CAT/TAPX2: 0.97 GNOT of 200 ≈ 0.48%', () => {
    expect(fundProgressBps(970_000n, 'demo-v1', 'bonding')).toBe(48)
  })
  it('graduated or full = 100%', () => {
    expect(fundProgressBps(0n, 'demo-v1', 'graduated')).toBe(10_000)
    expect(fundProgressBps(200_000_000n, 'demo-v1', 'full')).toBe(10_000)
  })
  it('mainnet-v1 fund is ≈ 219,124 GNOT', () => {
    expect(fundProgressBps(109_562_000_000n, 'mainnet-v1', 'bonding')).toBeGreaterThanOrEqual(4_999)
  })
})

describe('tabs', () => {
  const toks = [
    row({ symbol: 'A', fdv: '300', createdAt: NOW - DAY_MS + 1, lastTradeAt: NOW - 1000, volume24h: '5', volumeAll: '5', progressBps: 5_000, trades: 1 }),
    row({ symbol: 'B', fdv: '900', createdAt: NOW - DAY_MS, lastTradeAt: NOW - DAY_MS, volume24h: '0', volumeAll: '50', progressBps: 4_999, trades: 3, label: 'BASIC' }),
    row({ symbol: 'C', fdv: '500', status: 'graduated', progressBps: 10_000, graduatedHeight: 10, volumeAll: '9' }),
  ]
  it('market cap: all, FDV desc', () => expect(tabRows(toks, view('mcap')).map((t) => t.symbol)).toEqual(['B', 'C', 'A']))
  it('volume: 24h vs all', () => {
    expect(tabRows(toks, view('volume')).map((t) => t.symbol)[0]).toBe('A')
    expect(tabRows(toks, view('volume', { window24h: false })).map((t) => t.symbol)[0]).toBe('B')
  })
  it('new: < 24 h exactly, not graduated', () => expect(tabRows(toks, view('new')).map((t) => t.symbol)).toEqual(['A']))
  it('active: trade in the last 24 h, on curve', () => expect(tabRows(toks, view('active')).map((t) => t.symbol)).toEqual(['A']))
  it('active without timestamps: ≥ 1 trade', () => {
    const noTime = toks.map((t) => ({ ...t, lastTradeAt: null }))
    expect(tabRows(noTime, view('active')).map((t) => t.symbol).sort()).toEqual(['A', 'B'])
  })
  it('near graduation: ≥ 50% of the fund', () => expect(tabRows(toks, view('near')).map((t) => t.symbol)).toEqual(['A']))
  it('live: graduated only', () => expect(tabRows(toks, view('live')).map((t) => t.symbol)).toEqual(['C']))
  it('verified filter and search', () => {
    expect(tabRows(toks, view('mcap', { verifiedOnly: true })).map((t) => t.symbol)).toEqual(['C', 'A'])
    expect(tabRows(toks, view('mcap', { query: 'b' })).map((t) => t.symbol)).toEqual(['B'])
  })
  it('trending hidden under 2 tokens', () => expect(trending(toks)).toEqual([]))
  it('duplicate symbols across versions', () => {
    expect([...duplicateSymbols([row({ symbol: 'CAT', version: 'v1' }), row({ symbol: 'CAT', version: 'v3' }), row({ symbol: 'X' })])]).toEqual(['CAT'])
  })
})

describe('indexer events', () => {
  it('folds Launch/Buy into created, volume, last trade, sparkline', () => {
    const times = new Map([[1, NOW - 2 * DAY_MS], [2, NOW - 1000]])
    const m = foldEvents([
      { type: 'Buy', pkg: 'r/v3', height: 2, attrs: { symbol: 'MCAT', gross: '1000000', tokens: '14546361441218' } },
      { type: 'Launch', pkg: 'r/v3', height: 1, attrs: { symbol: 'MCAT' } },
      { type: 'Buy', pkg: 'r/v3', height: 1, attrs: { symbol: 'MCAT', gross: '2000000', tokens: '20000000000000' } },
    ], times, NOW)
    const s = m.get('r/v3.MCAT')!
    expect(s.createdAt).toBe(NOW - 2 * DAY_MS)
    expect(s.volumeAll).toBe('3000000')
    expect(s.volume24h).toBe('1000000')
    expect(s.trades24h).toBe(1)
    expect(s.lastTradeAt).toBe(NOW - 1000)
    expect(s.tradesList.length).toBe(2)
  })
})

describe('qeval parsers (real Onyx output, 12/12/2026)', () => {
  it('Symbols, Score, GetGraduation', () => {
    expect(parseSymbols('(slice[("TAPX2" string),("TAPX" string)] []string)')).toEqual(['TAPX2', 'TAPX'])
    expect(parseScore('(struct{(85 int),("VERIFIED" string),(slice[(struct{("MINT_RENOUNCED" string),(false bool),(10 int),(10 int),("x" string)} p.Finding)] []p.Finding),("v1" string)} p.Result)'))
      .toEqual({ score: 85, label: 'VERIFIED' })
    const g = parseGraduation('(struct{(true bool),("gno.land/r/g1x/tapster/launchpad/v2.TAPX:gno.land/r/gnoland/wugnot:10000" string),(19 uint64),(25037105 int64),(2020203 int64),(23016902 int64),(176983098 int64),(183083999396210 int64),(23785886186947 int64),(true bool),(1747176 int64)} r.GraduationRecord)')!
    expect(g.done).toBe(true)
    expect(g.positionId).toBe('19')
    expect(g.height).toBe(1747176)
  })
})

describe('B03 maturity uses the bonding fund', () => {
  it('MCAT today (0.97 GNOT, 1 holder, 1 trade) is not mature', async () => {
    const { maturityFromInfo, isMature, displayLabel } = await import('./maturity')
    const m = maturityFromInfo({ reserve: 970_000n, curveVersion: 'demo-v1', holders: 1, trades: 1, status: 'bonding' })
    expect(m.progressBps).toBe(48)
    expect(isMature(m)).toBe(false)
    expect(displayLabel('VERIFIED', m)).toBe('BASIC_NEW')
  })
  it('20 GNOT fund, 5 holders, 10 trades is mature; graduated always is', async () => {
    const { maturityFromInfo, isMature } = await import('./maturity')
    expect(isMature(maturityFromInfo({ reserve: 20_000_000n, curveVersion: 'demo-v1', holders: 5, trades: 10, status: 'bonding' }))).toBe(true)
    expect(isMature(maturityFromInfo({ reserve: 0n, curveVersion: 'demo-v1', holders: 1, trades: 1, status: 'graduated' }))).toBe(true)
  })
})

describe('B03 maturity on the board (flag)', () => {
  it('off: the on-chain label as is; on: new tokens show BASIC_NEW, graduated keep ✓', async () => {
    const { shownLabel } = await import('./board')
    const pint = { label: 'VERIFIED', progressBps: 72, holders: 1, trades: 3, status: 'bonding' }
    expect(shownLabel(pint, false)).toBe('VERIFIED')
    expect(shownLabel(pint, true)).toBe('BASIC_NEW')
    expect(shownLabel({ ...pint, status: 'graduated' }, true)).toBe('VERIFIED')
    expect(shownLabel({ label: 'VERIFIED', progressBps: 1000, holders: 5, trades: 10, status: 'bonding' }, true)).toBe('VERIFIED')
    expect(shownLabel({ ...pint, label: 'HONEYPOT' }, true)).toBe('HONEYPOT')
  })
})

describe('market cap series and 24h change (Pons "Market cap -37%")', () => {
  it('MCAT: launch + 1 GNOT first buy → 67.599737 GNOT, matching GetInfo.FDV', async () => {
    const { capSeries } = await import('./board')
    const sr = capSeries('demo-v1', [{ t: 1, side: 'buy', gross: '1000000', tokens: '14546361441218', height: 1 }], 1)
    expect(sr.length).toBe(2)
    expect(sr[1].cap).toBe(67.599737)
    expect(sr[0].cap).toBeLessThan(sr[1].cap)
  })
  it('PINT today: buy, buy, sell → cap after the sell equals GetInfo.FDV 68.51…; change vs launch > 0', async () => {
    const { capSeries, change24h } = await import('./board')
    const t0 = NOW - 3_600_000
    const sr = capSeries('demo-v1', [
      { t: t0, side: 'buy', gross: '1000000', tokens: '14546361441218', height: 1 },
      { t: t0 + 1, side: 'buy', gross: '1000000', tokens: '14157249682408', height: 2 },
      { t: t0 + 2, side: 'sell', gross: '0', tokens: '7078625000000', height: 3 },
    ], t0)
    expect(sr[3].cap).toBeGreaterThan(sr[1].cap)
    expect(sr[3].cap).toBeLessThan(sr[2].cap)
    expect(change24h(sr, NOW)!).toBeGreaterThan(0)
  })
  it('no trade in the last 24 h → 0%; a drop shows as negative', async () => {
    const { change24h } = await import('./board')
    expect(change24h([{ t: NOW - 3 * DAY_MS, cap: 60 }, { t: NOW - 2 * DAY_MS, cap: 67.6 }], NOW)).toBe(0)
    expect(change24h([{ t: NOW - 2 * DAY_MS, cap: 100 }, { t: NOW - 1000, cap: 63 }], NOW)).toBe(-37)
  })
})
