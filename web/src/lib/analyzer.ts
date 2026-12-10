// Static analyzer: reads a Gno token package's source and extracts the facts
// the score rules need. Rule-based and deterministic (same source ⇒ same
// result). It is a heuristic: it reads code, it does not execute it. Facts that
// cannot be read from source (pool, holders) are reported as unknown and earn
// no points, so an external token cannot reach ✓ from source alone — the
// registry attestation is the authority for ✓ (spec 9.6, 24.9.4).

import { evaluate, type ScoreInput, type ScoreResult } from './score'

export type SourceFile = { name: string; body: string }

export type ExportedFn = { name: string; params: string; body: string; file: string; line: number }

export type Analysis = {
  pkgPath: string
  isTapster: boolean
  exported: ExportedFn[]
  input: ScoreInput
  evidence: Record<string, string>
  unknown: string[]
  result: ScoreResult
}

export function stripComments(src: string): string {
  // Skips string literals so "https://..." is not mistaken for a comment.
  return src.replace(/("(?:\\.|[^"\\\n])*"|`[^`]*`|'(?:\\.|[^'\\])')|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m, str) =>
    str ? m : m.replace(/[^\n]/g, ' '),
  )
}

/** Extract top-level exported functions with their bodies (brace matching). */
export function exportedFunctions(files: SourceFile[]): ExportedFn[] {
  const out: ExportedFn[] = []
  for (const f of files) {
    if (f.name.endsWith('_test.gno') || f.name.endsWith('_filetest.gno') || !f.name.endsWith('.gno')) continue
    const src = stripComments(f.body)
    const re = /^func\s+(?:\([^)]*\)\s*)?([A-Z]\w*)\s*\(([^)]*)\)[^{\n]*\{/gm
    let m: RegExpExecArray | null
    while ((m = re.exec(src))) {
      let depth = 1
      let i = re.lastIndex
      while (i < src.length && depth > 0) {
        if (src[i] === '{') depth++
        else if (src[i] === '}') depth--
        i++
      }
      const line = src.slice(0, m.index).split('\n').length
      out.push({ name: m[1], params: m[2], body: src.slice(re.lastIndex, i - 1), file: f.name, line })
    }
  }
  return out
}

const ADMIN_RE = /\b(owner|admin|Ownable|AssertOwned|OwnedBy|onlyOwner|isAdmin|assertAdmin)\b/i

function where(fn: ExportedFn) {
  return `${fn.file}:${fn.line} ${fn.name}()`
}

export function analyze(pkgPath: string, files: SourceFile[], tapsterPrefixes: string[] = []): Analysis {
  const all = files.filter((f) => f.name.endsWith('.gno') && !/_test\.gno$|_filetest\.gno$/.test(f.name))
  const src = all.map((f) => stripComments(f.body)).join('\n')
  const fns = exportedFunctions(all)
  const ev: Record<string, string> = {}
  const flag = (code: string, fn: ExportedFn | string) => {
    if (!ev[code]) ev[code] = typeof fn === 'string' ? fn : where(fn)
  }

  const isTapster =
    tapsterPrefixes.some((p) => p && pkgPath.startsWith(p)) ||
    /gno\.land\/p\/[\w/]*tapster\/(curve|fees|taxpolicy)/.test(src)

  let blacklist = false
  let editBalances = false
  let unlimitedMint = false
  let unboundedTax = false
  let lpWithdraw = false
  let cannotSell = false
  let whitelistSell = false
  let transferTax = false
  let adminFns = 0
  let mintFns = 0
  let maxTaxBps = 0

  for (const fn of fns) {
    const n = fn.name
    const guarded = ADMIN_RE.test(fn.body)
    if (guarded && !/^(Get|Is|Has|Render|BalanceOf|Allowance|TotalSupply)/.test(n)) adminFns++

    if (/black|block(ed)?list|freeze|frozen|ban(ned)?\b/i.test(n)) {
      blacklist = true
      flag('BLACKLIST', fn)
    }
    if (/^Pause|^Unpause|^SetPaused|Halt/i.test(n)) {
      cannotSell = true
      flag('CANNOT_SELL', fn)
    }
    if (/SetBalance|Clawback|Seize|Confiscate|AdminBurn|BurnFrom|ForceTransfer/i.test(n)) {
      editBalances = true
      flag('EDIT_BALANCES', fn)
    } else if (guarded && /\.Burn\(\s*[a-z]\w*\s*,/.test(fn.body) && /\baddress\b/.test(fn.params)) {
      editBalances = true
      flag('EDIT_BALANCES', fn)
    }
    if (/\.Mint\(/.test(fn.body)) {
      const backed = /OriginSend|TransferFrom|BuyQuote|PlanGraduation/.test(fn.body)
      if (!backed) {
        mintFns++
        unlimitedMint = true
        flag('UNLIMITED_MINT', fn)
      }
    }
    if (/Set(Buy|Sell)?(Tax|Fee)|Update(Tax|Fee)/i.test(n)) {
      const bounded = /(<=|>=|<|>)\s*\w*(max|limit|cap|\d+)/i.test(fn.body)
      if (!bounded) {
        unboundedTax = true
        flag('UNBOUNDED_TAX', fn)
      }
    }
    if (/WithdrawLP|RemoveLiquidity|DecreaseLiquidity|WithdrawAll|EmergencyWithdraw|Rug/i.test(n)) {
      lpWithdraw = true
      flag('LP_WITHDRAW', fn)
    }
    if (/^(Transfer|TransferFrom)$/.test(n)) {
      if (/\b(fee|tax)\w*\b/i.test(fn.body)) {
        transferTax = true
        flag('SELL_OK', fn)
      }
      if (/whitelist|allowlist/i.test(fn.body)) {
        whitelistSell = true
        flag('CANNOT_SELL', fn)
      }
      if (/black|frozen|banned/i.test(fn.body)) {
        blacklist = true
        flag('BLACKLIST', fn)
      }
    }
  }

  // Literal tax constants: `sellTax = 99` (percent) or `sellTaxBps = 9900`.
  const taxRe = /\b(\w*(?:tax|fee)\w*)\s*(?:=|:=)\s*(\d+)/gi
  let tm: RegExpExecArray | null
  while ((tm = taxRe.exec(src))) {
    const name = tm[1].toLowerCase()
    const v = Number(tm[2])
    if (name.includes('platform') || name.includes('max') || name.includes('cap')) continue
    const bps = name.includes('bps') ? v : v <= 100 ? v * 100 : v
    if (bps > maxTaxBps && bps <= 10_000) {
      maxTaxBps = bps
      if (bps >= 5000) flag('TAX_GE_50', `${tm[1]} = ${tm[2]}`)
    }
  }

  const unknown: string[] = []
  const input: ScoreInput = {
    buyTaxBps: isTapster ? 0 : maxTaxBps,
    sellTaxBps: isTapster ? 0 : maxTaxBps,
    canSell: !cannotSell,
    sellWhitelistOnly: whitelistSell,
    ownerUnboundedTax: unboundedTax,
    hasBlacklistOrFreeze: blacklist,
    ownerCanEditBalances: editBalances,
    ownerUnlimitedMint: unlimitedMint,
    hasLPWithdraw: lpWithdraw,
    mintRenounced: mintFns === 0,
    noDangerousAdmin: adminFns === 0,
    creatorPublic: true,
    lpLocked: isTapster,
    hasLiquidity: isTapster,
    graduatedOrCurve: isTapster,
    taxLockedOrRuled: isTapster || !/Set\w*(Tax|Fee)/.test(src),
    noTransferTax: !transferTax,
    top10Bps: 10_000,
    creatorBps: 10_000,
    sourceMatchesBlock: isTapster,
    metadataOnChain: /https?:\/\/[^\s"]+/.test(src),
    noScamPattern: !(blacklist || editBalances || lpWithdraw),
  }
  if (!isTapster) unknown.push('liquidity', 'holders')
  else unknown.push('holders')
  if (isTapster) {
    // Holder share for Tapster tokens comes from the realm's on-chain Score();
    // here we only grant it when the on-chain score is not available.
    input.top10Bps = 0
    input.creatorBps = 0
  }
  if (adminFns > 0) {
    const fn = fns.find((f) => ADMIN_RE.test(f.body))
    if (fn) flag('NO_ADMIN', fn)
  }
  if (mintFns > 0) {
    const fn = fns.find((f) => /\.Mint\(/.test(f.body))
    if (fn) flag('MINT_RENOUNCED', fn)
  }

  const result = evaluate(input, ev)
  const unknownCodes = isTapster
    ? ['TOP10_LE_50', 'CREATOR_LE_10']
    : ['LP_LOCKED', 'HAS_LIQUIDITY', 'GRADUATED_OR_CURVE', 'TOP10_LE_50', 'CREATOR_LE_10']
  for (const f of result.findings) if (unknownCodes.includes(f.code)) f.unknown = true
  return { pkgPath, isTapster, exported: fns, input, evidence: ev, unknown, result }
}

/** Points that could not be checked from source alone. */
export function uncheckedPoints(a: Analysis): number {
  return a.result.findings.filter((f) => f.unknown).reduce((s, f) => s + f.max, 0)
}

/** Market facts that source code cannot show (pool, holders). Only used for clearly labelled samples. */
export type MarketData = { lpLocked: boolean; hasLiquidity: boolean; graduatedOrCurve: boolean; top10Bps: number; creatorBps: number }

/** Re-scores an analysis with sample market data; those rules are marked as sample data, not unknown. */
export function withMarket(a: Analysis, m: MarketData): Analysis {
  const input = { ...a.input, ...m }
  const result = evaluate(input, a.evidence)
  const codes = ['LP_LOCKED', 'HAS_LIQUIDITY', 'GRADUATED_OR_CURVE', 'TOP10_LE_50', 'CREATOR_LE_10']
  for (const f of result.findings) if (codes.includes(f.code)) f.evidence = 'sample data / dữ liệu mẫu'
  return { ...a, input, unknown: [], result }
}
