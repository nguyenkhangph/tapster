// B03 layer 1 (no redeploy): the on-chain score stays exactly as the realm computes it,
// but the ✓ label is only shown once a token has real market evidence. A token that
// just launched with one buyer shows "Basic pass — new token, not enough data yet".
// The scanner wallet records VERIFIED in the registry only under the same condition.

import { fundProgressBps } from './board'

/** B03 decided 13/12/2026: on in production via VITE_MATURITY=1 (Vercel env). */
export const MATURITY_ON = import.meta.env?.VITE_MATURITY === '1'

export const MATURITY = { minReserveBps: 1000, minHolders: 5, minTrades: 10 } as const
export const MATURITY_RULE = 'maturity-v1'

export type MaturityInput = { progressBps: number; holders: number; trades: number; graduated: boolean }
export type DisplayLabel = 'HONEYPOT' | 'VERIFIED' | 'BASIC' | 'BASIC_NEW' | 'UNRATED'

export function isMature(i: MaturityInput) {
  return i.graduated || (i.progressBps >= MATURITY.minReserveBps && i.holders >= MATURITY.minHolders && i.trades >= MATURITY.minTrades)
}

export function displayLabel(label: string, i: MaturityInput | null): DisplayLabel {
  if (label !== 'VERIFIED') return label as DisplayLabel
  if (!i) return 'VERIFIED'
  return isMature(i) ? 'VERIFIED' : 'BASIC_NEW'
}

/** Maturity facts from launchpad GetInfo. "Fund ≥ 10%" means the bonding fund
 * (Info.Reserve) against the fund when full, not Info.ProgressBps (share of tokens sold:
 * MCAT is 1.8% sold but only ≈ 0.48% of the 200 GNOT fund). */
export function maturityFromInfo(i: { reserve: bigint; curveVersion: string; holders: number; trades: number; status: string }): MaturityInput {
  return {
    progressBps: fundProgressBps(i.reserve, i.curveVersion, i.status),
    holders: i.holders, trades: i.trades, graduated: i.status === 'graduated',
  }
}

/** Same facts from a board row (/api/board already sends fund-based progress). */
export function maturityFromRow(r: { progressBps: number; holders: number; trades: number; status: string }): MaturityInput {
  return { progressBps: r.progressBps, holders: r.holders, trades: r.trades, graduated: r.status === 'graduated' }
}
