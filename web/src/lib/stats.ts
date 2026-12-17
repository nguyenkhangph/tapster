// Live stats strip on the board: totals of /api/board rows only (pure).
import type { BoardToken } from './board'

export const DEPLOYER = 'g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj'

export type BoardStats = {
  launched: number
  trades: number
  volume: bigint | null // ugnot gross, null when the indexer is down
  holders: number // summed per token (one wallet holding two tokens counts twice)
  graduated: number
  onlyOwnWallet: boolean // every token by the project wallet, at most one holder each
}

export function boardStats(tokens: BoardToken[], indexerUp: boolean): BoardStats {
  return {
    launched: tokens.length,
    trades: tokens.reduce((n, t) => n + t.trades, 0),
    volume: indexerUp ? tokens.reduce((n, t) => n + BigInt(t.volumeAll ?? '0'), 0n) : null,
    holders: tokens.reduce((n, t) => n + t.holders, 0),
    graduated: tokens.filter((t) => t.status === 'graduated').length,
    onlyOwnWallet: tokens.length > 0 && tokens.every((t) => t.creator === DEPLOYER && t.holders <= 1),
  }
}
