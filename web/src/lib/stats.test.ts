import { describe, expect, it } from 'vitest'
import type { BoardToken } from './board'
import { boardStats, DEPLOYER } from './stats'

const t = (x: Partial<BoardToken>) => ({ trades: 1, holders: 1, status: 'bonding', creator: DEPLOYER, volumeAll: '1000000', ...x }) as BoardToken

describe('boardStats', () => {
  it('sums the board rows', () => {
    const s = boardStats([t({}), t({ trades: 3, holders: 2, status: 'graduated', volumeAll: '5' })], true)
    expect(s).toMatchObject({ launched: 2, trades: 4, volume: 1000005n, holders: 3, graduated: 1 })
  })
  it('shows no volume when the indexer is down (not 0)', () => expect(boardStats([t({})], false).volume).toBeNull())
  it('says when all activity is from the project wallet', () => {
    expect(boardStats([t({})], true).onlyOwnWallet).toBe(true)
    expect(boardStats([t({ holders: 2 })], true).onlyOwnWallet).toBe(false)
    expect(boardStats([t({ creator: 'g1other' })], true).onlyOwnWallet).toBe(false)
    expect(boardStats([], true).onlyOwnWallet).toBe(false)
  })
})
