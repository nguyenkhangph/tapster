// #/u/<address>: one wallet's Tapster activity, built from /api/board rows and token details (pure).
import type { BoardToken, TokenDetail } from './board'

export type ActivityRow = {
  kind: 'Launch' | 'Buy' | 'Sell' | 'Graduate'
  token: BoardToken
  t: number | null
  height: number | null
  gross?: string
  tokens?: string
  hash?: string
}
export type FeeRow = { token: BoardToken; taxBps: number; total: bigint; trades: number }

export function launchesOf(tokens: BoardToken[], addr: string): BoardToken[] {
  return tokens.filter((t) => t.creator === addr)
}

/** Launch / Buy / Sell / Graduate events involving the address, newest first. */
export function activityOf(tokens: BoardToken[], details: Map<string, TokenDetail>, addr: string): ActivityRow[] {
  const rows: ActivityRow[] = []
  for (const tk of tokens) {
    if (tk.creator === addr) {
      rows.push({ kind: 'Launch', token: tk, t: tk.createdAt ?? null, height: tk.createdHeight ?? null, hash: tk.launchHash ?? undefined })
      if (tk.status === 'graduated' && tk.graduatedHeight) rows.push({ kind: 'Graduate', token: tk, t: null, height: tk.graduatedHeight })
    }
    for (const tr of details.get(tk.key)?.trades ?? []) {
      if (tr.who !== addr) continue
      rows.push({ kind: tr.side === 'buy' ? 'Buy' : 'Sell', token: tk, t: tr.t || null, height: tr.height, gross: tr.gross, tokens: tr.tokens, hash: tr.hash })
    }
  }
  // Newest first: by time when known, then by height.
  return rows.sort((a, b) => (b.t ?? 0) - (a.t ?? 0) || (b.height ?? 0) - (a.height ?? 0))
}

/** Creator fees the address received, per token it launched (paid on each trade, no claim step). */
export function creatorFees(tokens: BoardToken[], details: Map<string, TokenDetail>, addr: string): FeeRow[] {
  return launchesOf(tokens, addr).map((tk) => {
    const trades = details.get(tk.key)?.trades ?? []
    const total = trades.reduce((n, tr) => n + BigInt(tr.creatorFee ?? '0'), 0n)
    return { token: tk, taxBps: tk.creatorTaxBps, total, trades: trades.length }
  })
}
