import { describe, expect, it } from 'vitest'
import { creatorFeeOf, type BoardToken, type TokenDetail } from './board'
import { activityOf, creatorFees, launchesOf } from './profile'

const ME = 'g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj'
const OTHER = 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5'
const tk = (sym: string, creator: string, extra: Partial<BoardToken> = {}) => ({
  key: `r/v3.${sym}`, realm: 'r/v3', version: 'v3', symbol: sym, name: sym, imageURI: '', creator, curveVersion: 'mainnet-v1',
  status: 'bonding', fdv: '0', reserve: '0', fullFund: '0', progressBps: 0, holders: 1, trades: 1, feePot: '0', creatorTaxBps: 200,
  score: 100, label: 'VERIFIED', poolPath: '', graduatedHeight: 0, createdAt: 1000, lastTradeAt: null, volume24h: null, volumeAll: null,
  trades24h: null, spark: null, change24h: null, ...extra,
}) as BoardToken

describe('creatorFeeOf', () => {
  it('reads a Buy event\'s creator fee', () => expect(creatorFeeOf('Buy', { creator: '20000' })).toBe(20000n))
  it('derives a Sell event\'s fee: gross − net − 1% platform', () => {
    // 1,000,000 gross, 2% creator + 1% platform → net 970,000
    expect(creatorFeeOf('Sell', { gross: '1000000', net: '970000' })).toBe(20000n)
  })
  it('is unknown for other events', () => expect(creatorFeeOf('Launch', {})).toBeNull())
})

describe('profile', () => {
  const TAPX = tk('TAPX', ME)
  const CAT = tk('CAT', OTHER, { status: 'graduated', graduatedHeight: 50 })
  const details = new Map<string, TokenDetail>([
    [TAPX.key, { trades: [{ t: 2000, side: 'buy', gross: '1000000', tokens: '13459099266', height: 10, who: ME, hash: 'aa', creatorFee: '20000' }] } as unknown as TokenDetail],
    [CAT.key, { trades: [{ t: 3000, side: 'buy', gross: '5', tokens: '5', height: 20, who: OTHER, creatorFee: '1' }] } as unknown as TokenDetail],
  ])
  it('lists only the tokens the address launched', () => expect(launchesOf([TAPX, CAT], ME).map((t) => t.symbol)).toEqual(['TAPX']))
  it('shows the launch and the buy, newest first, and not other wallets\' trades', () => {
    expect(activityOf([TAPX, CAT], details, ME).map((r) => r.kind)).toEqual(['Buy', 'Launch'])
  })
  it('adds a graduation for a launched token that graduated', () => {
    expect(activityOf([CAT], details, OTHER).map((r) => r.kind)).toContain('Graduate')
  })
  it('sums creator fees per launched token', () => {
    expect(creatorFees([TAPX, CAT], details, ME)).toEqual([{ token: TAPX, taxBps: 200, total: 20000n, trades: 1 }])
  })
  it('carries the Launch tx hash and block into the Launch row', () => {
    const T = tk('TAPX', ME, { createdHeight: 2338101, launchHash: '3b5bf4e8' })
    const row = activityOf([T], new Map(), ME).find((r) => r.kind === 'Launch')!
    expect(row.height).toBe(2338101)
    expect(row.hash).toBe('3b5bf4e8')
  })
})
