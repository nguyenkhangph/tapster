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
  message: { vi: string; en: string }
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

const m = (vi: string, en: string) => ({ vi, en })

export function evaluate(i: ScoreInput, evidence: Record<string, string> = {}): ScoreResult {
  const crits: Finding[] = []
  const crit = (code: string, msg: { vi: string; en: string }) =>
    crits.push({ code, critical: true, points: 0, max: 0, message: msg, evidence: evidence[code] })
  if (i.buyTaxBps >= 5000 || i.sellTaxBps >= 5000) crit('TAX_GE_50', m('Thuế mua hoặc bán từ 50% trở lên', 'Buy or sell tax is 50% or more'))
  if (!i.canSell || i.sellWhitelistOnly) crit('CANNOT_SELL', m('Không bán được, hoặc chỉ whitelist mới bán được', 'Selling is impossible or whitelist-only'))
  if (i.ownerUnboundedTax) crit('UNBOUNDED_TAX', m('Owner tăng thuế tuỳ ý, không giới hạn', 'Owner can raise the tax without a limit'))
  if (i.hasBlacklistOrFreeze) crit('BLACKLIST', m('Có blacklist hoặc đóng băng ví', 'Owner can blacklist or freeze wallets'))
  if (i.ownerCanEditBalances) crit('EDIT_BALANCES', m('Owner đổi số dư hoặc rút/đốt token từ ví người khác', 'Owner can change balances or take/burn tokens from other wallets'))
  if (i.ownerUnlimitedMint) crit('UNLIMITED_MINT', m('Owner mint vô hạn', 'Owner can mint without limit'))
  if (i.hasLPWithdraw) crit('LP_WITHDRAW', m('Có hàm rút thanh khoản', 'Liquidity can be withdrawn'))
  if (crits.length) return { score: 0, label: 'HONEYPOT', findings: crits, ruleVersion: RULE_VERSION }

  const fs: Finding[] = []
  const add = (code: string, ok: boolean, pts: number, msg: { vi: string; en: string }) =>
    fs.push({ code, critical: false, points: ok ? pts : 0, max: pts, message: msg, evidence: evidence[code] })
  add('MINT_RENOUNCED', i.mintRenounced, 10, m('Đã bỏ quyền mint hoặc chỉ đường cong được mint', 'Mint renounced or curve-only'))
  add('NO_ADMIN', i.noDangerousAdmin, 10, m('Không có quyền quản trị nguy hiểm', 'No dangerous admin powers'))
  add('CREATOR_PUBLIC', i.creatorPublic, 5, m('Người tạo công khai, lịch sử thuế đọc được', 'Creator public, tax history readable'))
  add('LP_LOCKED', i.lpLocked, 15, m('Thanh khoản bị khoá (không có hàm rút)', 'LP locked (no withdraw function)'))
  add('HAS_LIQUIDITY', i.hasLiquidity, 5, m('Có thanh khoản thật on-chain', 'Real liquidity on-chain'))
  add('GRADUATED_OR_CURVE', i.graduatedOrCurve, 5, m('Ở GnoSwap hoặc đường cong Tapster giữ', 'On GnoSwap or held by the Tapster curve'))
  add('TAX_LE_5', i.buyTaxBps <= 500 && i.sellTaxBps <= 500, 10, m('Thuế mua/bán ≤ 5%', 'Buy/sell tax ≤ 5%'))
  add('TAX_RULED', i.taxLockedOrRuled, 5, m('Thuế đã khoá hoặc chỉ đổi theo luật', 'Tax locked or changes only under fixed rules'))
  add('SELL_OK', i.canSell && i.noTransferTax, 5, m('Bán được, không có thuế chuyển khoản', 'Sell works, no transfer tax'))
  add('TOP10_LE_50', i.top10Bps <= 5000, 8, m('Top 10 holder ≤ 50% nguồn cung', 'Top 10 holders ≤ 50%'))
  add('CREATOR_LE_10', i.creatorBps <= 1000, 7, m('Người tạo giữ ≤ 10%', 'Creator holds ≤ 10%'))
  add('SOURCE_MATCH', i.sourceMatchesBlock, 8, m('Source on-chain khớp mẫu đã xác minh', 'On-chain source matches a verified template'))
  add('METADATA', i.metadataOnChain, 4, m('Có metadata/link xã hội on-chain', 'Metadata/social links on-chain'))
  add('NO_SCAM_PATTERN', i.noScamPattern, 3, m('Không có mẫu code lừa đã biết', 'No known scam pattern'))
  const score = fs.reduce((s, f) => s + f.points, 0)
  return { score, label: labelFor(score, false), findings: fs, ruleVersion: RULE_VERSION }
}
