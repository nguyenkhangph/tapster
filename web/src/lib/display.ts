// Small display rules shared by the board and the token page (pure, unit-tested).

/**
 * Market cap series from /api/board: point 0 is the launch FDV, then one point per trade.
 * 'chart' as soon as one trade exists (2 points), 'empty' with no trade, 'unknown' when the
 * indexer is down (we cannot tell whether there were trades).
 */
export function chartState(series: number[] | null | undefined, known = true): 'unknown' | 'empty' | 'chart' {
  if (!known) return 'unknown'
  return series && series.length >= 2 ? 'chart' : 'empty'
}

/** y range that never divides by zero: a flat series sits in the middle. */
export function yRange(series: number[]): { min: number; max: number } {
  const min = Math.min(...series)
  const max = Math.max(...series)
  if (max > min) return { min, max }
  const pad = Math.abs(min) * 0.05 || 1
  return { min: min - pad, max: max + pad }
}

/** "24h +3.1%" / "24h −2.0%"; null when there is nothing meaningful to show. */
export function change24hLabel(v: number | null | undefined, trades24h?: number | null): string | null {
  if (v == null || !Number.isFinite(v) || v === 0) return null
  if (trades24h === 0) return null
  const abs = Math.abs(v)
  const n = abs >= 10 ? String(Math.round(abs)) : abs.toFixed(1)
  return `24h ${v > 0 ? '+' : '−'}${n}%`
}

/** Bonding-fund share: "<0.01%" when GNOT is raised but the basis points round to 0. */
export function fundPct(progressBps: number, reserveUgnot: string | bigint | number): string {
  const reserve = BigInt(reserveUgnot || 0)
  if (progressBps === 0 && reserve > 0n) return '<0.01%'
  return (progressBps / 100).toFixed(progressBps > 0 && progressBps < 100 ? 2 : progressBps % 100 ? 1 : 0) + '%'
}

/** Holder share: "<0.01%" when the wallet holds something but the basis points round to 0. */
export function holderPct(pctBps: number, balance: string | bigint): string {
  if (pctBps === 0 && BigInt(balance || 0) > 0n) return '<0.01%'
  return `${(pctBps / 100).toFixed(2)}%`
}
