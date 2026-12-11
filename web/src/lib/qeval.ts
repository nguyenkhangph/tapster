// Parsers for vm/qeval output. Pure (no env, no fetch), so the browser and the
// /api/board edge function share them.

/** Flat list of the scalar values in a qeval result, in field order (strings unquoted). */
export function qevalAtoms(out: string): string[] {
  const re = /\(("(?:[^"\\]|\\.)*"|-?\d+|true|false)\s+[\w./]+\)/g
  const atoms: string[] = []
  for (const m of out.matchAll(re)) {
    const v = m[1]
    atoms.push(v.startsWith('"') ? (JSON.parse(v) as string) : v)
  }
  return atoms
}

/** launchpad v1–v3 GetInfo, read by field order of views.gno Info. */
export type TokenInfo = {
  symbol: string; name: string; imageURI: string; x: string; telegram: string; website: string
  creator: string; curveVersion: string; isDemo: boolean; sold: bigint; soldOnCurve: bigint; reserve: bigint
  feePot: bigint; creatorTaxBps: number; taxLocked: boolean; status: string; fdv: bigint; progressBps: number
  trades: number; holders: number
}

const STATUSES = new Set(['bonding', 'full', 'graduated'])

export function parseInfo(out: string): TokenInfo | null {
  const a = qevalAtoms(out)
  if (a.length < 21) return null
  const status = a[16]
  if (!STATUSES.has(status)) return null
  return {
    symbol: a[0], name: a[1], imageURI: a[2], x: a[3], telegram: a[4], website: a[5], creator: a[6],
    curveVersion: a[7], isDemo: a[8] === 'true', sold: BigInt(a[9]), soldOnCurve: BigInt(a[10]), reserve: BigInt(a[11]),
    feePot: BigInt(a[12]), creatorTaxBps: Number(a[14]), taxLocked: a[15] === 'true', status, fdv: BigInt(a[17]),
    progressBps: Number(a[18]), trades: Number(a[19]), holders: Number(a[20]),
  }
}

/** Symbols() → ["MCAT", …] (newest first). */
export const parseSymbols = (out: string): string[] => qevalAtoms(out).filter((s) => /^[A-Z][A-Z0-9]{1,9}$/.test(s))

/** score.Result: Score is the first int, Label the first string after it. */
export function parseScore(out: string): { score: number; label: string } | null {
  const a = qevalAtoms(out)
  if (a.length < 2 || !/^-?\d+$/.test(a[0])) return null
  return { score: Number(a[0]), label: a[1] }
}

/** GraduationRecord (v2/v3), by field order. */
export type Graduation = {
  done: boolean; poolPath: string; positionId: string; height: number
  costTotal: string; fromFeePot: string; fromBondingFund: string; lpWugnot: string; lpTokensPaired: string; lpTokensBurned: string
}
export function parseGraduation(out: string): Graduation | null {
  const a = qevalAtoms(out)
  if (a.length < 11) return null
  return {
    done: a[0] === 'true', poolPath: a[1], positionId: a[2], height: Number(a[10]),
    costTotal: a[3], fromFeePot: a[4], fromBondingFund: a[5], lpWugnot: a[6], lpTokensPaired: a[7], lpTokensBurned: a[8],
  }
}

/** A tuple of ints, e.g. QuoteBuy → (tokensOut, grossCharged). */
export const parseInts = (out: string): bigint[] => qevalAtoms(out).filter((x) => /^-?\d+$/.test(x)).map((x) => BigInt(x))
