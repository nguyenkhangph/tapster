// TypeScript port of gno/p/tapster/score/v0 (same rules, same points).

export const RULE_VERSION = 'score-v0.1'
export type Label = 'HONEYPOT' | 'VERIFIED' | 'BASIC' | 'UNRATED'

export type ScoreInput = {
  buyTaxBps: number
  sellTaxBps: number
  canSell: boolean
  sellWhitelistOnly: boolean
  ownerUnboundedTax: boolean
  hasBlacklistOrFreeze: boolean
  ownerCanEditBalances: boolean
  ownerUnlimitedMint: boolean
  hasLPWithdraw: boolean
  mintRenounced: boolean
  noDangerousAdmin: boolean
  creatorPublic: boolean
  lpLocked: boolean
  hasLiquidity: boolean
  graduatedOrCurve: boolean
  taxLockedOrRuled: boolean
  noTransferTax: boolean
  top10Bps: number
  creatorBps: number
  sourceMatchesBlock: boolean
  metadataOnChain: boolean
  noScamPattern: boolean
}

export type Finding = {
  code: string
  critical: boolean
  points: number
  max: number
  message: { en: string }
  evidence?: string
  /** true when the data for this rule was not available (counts 0, shown as "not checked") */
  unknown?: boolean
}

export type ScoreResult = { score: number; label: Label; findings: Finding[]; ruleVersion: string }

export function labelFor(score: number, critical: boolean): Label {
  if (critical) return 'HONEYPOT'
  if (score >= 80) return 'VERIFIED'
  if (score >= 70) return 'BASIC'
  return 'UNRATED'
}

const m = (en: string) => ({ en })

export function evaluate(i: ScoreInput, evidence: Record<string, string> = {}): ScoreResult {
  const crits: Finding[] = []
  const crit = (code: string, msg: { en: string }) =>
    crits.push({ code, critical: true, points: 0, max: 0, message: msg, evidence: evidence[code] })
  if (i.buyTaxBps >= 5000 || i.sellTaxBps >= 5000) crit('TAX_GE_50', m('Buy or sell tax is 50% or more'))
  if (!i.canSell || i.sellWhitelistOnly) crit('CANNOT_SELL', m('Selling is impossible or whitelist-only'))
  if (i.ownerUnboundedTax) crit('UNBOUNDED_TAX', m('Owner can raise the tax without a limit'))
  if (i.hasBlacklistOrFreeze) crit('BLACKLIST', m('Owner can blacklist or freeze wallets'))
  if (i.ownerCanEditBalances) crit('EDIT_BALANCES', m('Owner can change balances or take/burn tokens from other wallets'))
  if (i.ownerUnlimitedMint) crit('UNLIMITED_MINT', m('Owner can mint without limit'))
  if (i.hasLPWithdraw) crit('LP_WITHDRAW', m('Liquidity can be withdrawn'))
  if (crits.length) return { score: 0, label: 'HONEYPOT', findings: crits, ruleVersion: RULE_VERSION }

  const fs: Finding[] = []
  const add = (code: string, ok: boolean, pts: number, msg: { en: string }) =>
    fs.push({ code, critical: false, points: ok ? pts : 0, max: pts, message: msg, evidence: evidence[code] })
  add('MINT_RENOUNCED', i.mintRenounced, 10, m('Mint renounced or curve-only'))
  add('NO_ADMIN', i.noDangerousAdmin, 10, m('No dangerous admin powers'))
  add('CREATOR_PUBLIC', i.creatorPublic, 5, m('Creator public, tax history readable'))
  add('LP_LOCKED', i.lpLocked, 15, m('LP locked (no withdraw function)'))
  add('HAS_LIQUIDITY', i.hasLiquidity, 5, m('Real liquidity on-chain'))
  add('GRADUATED_OR_CURVE', i.graduatedOrCurve, 5, m('On GnoSwap or held by the Tapster curve'))
  add('TAX_LE_5', i.buyTaxBps <= 500 && i.sellTaxBps <= 500, 10, m('Buy/sell tax ≤ 5%'))
  add('TAX_RULED', i.taxLockedOrRuled, 5, m('Tax locked or changes only under fixed rules'))
  add('SELL_OK', i.canSell && i.noTransferTax, 5, m('Sell works, no transfer tax'))
  add('TOP10_LE_50', i.top10Bps <= 5000, 8, m('Top 10 holders ≤ 50%'))
  add('CREATOR_LE_10', i.creatorBps <= 1000, 7, m('Creator holds ≤ 10%'))
  add('SOURCE_MATCH', i.sourceMatchesBlock, 8, m('On-chain source matches a verified template'))
  add('METADATA', i.metadataOnChain, 4, m('Metadata/social links on-chain'))
  add('NO_SCAM_PATTERN', i.noScamPattern, 3, m('No known scam pattern'))
  const score = fs.reduce((s, f) => s + f.points, 0)
  return { score, label: labelFor(score, false), findings: fs, ruleVersion: RULE_VERSION }
}
