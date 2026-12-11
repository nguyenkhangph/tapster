// TypeScript port of gno/p/tapster/curve/v0 (same integers, BigInt).
// Units: token base units (6 decimals), WUGNOT in ugnot.

export type CurveParams = {
  version: 'mainnet-v1' | 'demo-v1'
  isDemo: boolean
  supply: bigint
  soldOnCurve: bigint
  virtualToken0: bigint
  virtualWugnot0: bigint
}

export const MAINNET_V1: CurveParams = {
  version: 'mainnet-v1',
  isDemo: false,
  supply: 1_000_000_000_000_000n,
  soldOnCurve: 793_130_114_416_843n,
  virtualToken0: 1_073_041_594_396_836n,
  virtualWugnot0: 77_333_354_235n,
}

export const DEMO_V1: CurveParams = {
  ...MAINNET_V1,
  version: 'demo-v1',
  isDemo: true,
  virtualWugnot0: 70_584_000n,
}

export const GNOT = 1_000_000n
export const EST_GRADUATION_COST = 25_891_758n // 100 GNS + 5% buffer, measured 2026-12-09
export const MEASURED_GNS_COST = 24_658_817n

const ceilDiv = (a: bigint, b: bigint) => (a + b - 1n) / b
const k = (p: CurveParams) => p.virtualToken0 * p.virtualWugnot0

export const lpAllocation = (p: CurveParams) => p.supply - p.soldOnCurve

export function realReserve(p: CurveParams, sold: bigint): bigint {
  const xv = p.virtualToken0 - sold
  return ceilDiv(k(p), xv) - p.virtualWugnot0
}

export function buyQuote(p: CurveParams, sold: bigint, netIn: bigint) {
  if (netIn <= 0n) throw new Error('amount must be positive')
  const rem = p.soldOnCurve - sold
  if (rem <= 0n) throw new Error('curve is full')
  const R = realReserve(p, sold)
  const xv = p.virtualToken0 - sold
  const xvNew = ceilDiv(k(p), p.virtualWugnot0 + R + netIn)
  const out = xv - xvNew
  if (out <= 0n) throw new Error('input too small')
  if (out >= rem) return { tokensOut: rem, used: realReserve(p, p.soldOnCurve) - R }
  return { tokensOut: out, used: realReserve(p, sold + out) - R }
}

export function sellQuote(p: CurveParams, sold: bigint, tokensIn: bigint): bigint {
  if (tokensIn <= 0n) throw new Error('amount must be positive')
  if (tokensIn > sold) throw new Error('cannot sell more than sold')
  return realReserve(p, sold) - realReserve(p, sold - tokensIn)
}

export function fdv(p: CurveParams, sold: bigint): bigint {
  const xv = p.virtualToken0 - sold
  const yv = ceilDiv(k(p), xv)
  return (yv * p.supply) / xv
}

export const PLATFORM_BPS = 100n
export function feeSplit(gross: bigint, creatorBps: bigint, snipe = false) {
  const platform = (gross * PLATFORM_BPS) / 10_000n
  let creator = (gross * creatorBps) / 10_000n
  let snipeTax = 0n
  if (snipe) {
    snipeTax = (gross * 9_900n) / 10_000n - platform
    creator = 0n
  }
  return { gross, platform, creator, snipe: snipeTax, net: gross - platform - creator - snipeTax }
}

export type Funding = {
  costTotal: bigint
  fromFeePot: bigint
  fromBondingFund: bigint
  lpWugnot: bigint
  lpTokensPaired: bigint
  lpTokensBurned: bigint
  feePotLeft: bigint
}

/** D27: costs paid from the 1% fee pot first, shortfall from the bonding fund; option (a) pairing. */
export function planGraduation(p: CurveParams, reserve: bigint, feePot: bigint, cost: bigint): Funding {
  const fromFeePot = feePot < cost ? feePot : cost
  const fromBondingFund = cost - fromFeePot
  if (fromBondingFund > reserve) throw new Error('bonding fund cannot cover graduation cost')
  const lpWugnot = reserve - fromBondingFund
  const xvEnd = p.virtualToken0 - p.soldOnCurve
  const yvEnd = ceilDiv(k(p), xvEnd)
  const need = (lpWugnot * xvEnd) / yvEnd
  const alloc = lpAllocation(p)
  const paired = need > alloc ? alloc : need
  return {
    costTotal: cost,
    fromFeePot,
    fromBondingFund,
    lpWugnot,
    lpTokensPaired: paired,
    lpTokensBurned: alloc - paired,
    feePotLeft: feePot - fromFeePot,
  }
}

/** Fee pot after one buyer fills the curve: 1% of gross = R/0.99*0.01. */
export const feePotWhenFull = (p: CurveParams) => realReserve(p, p.soldOnCurve) / 99n

export function fmt(units: bigint, digits = 2): string {
  const neg = units < 0n
  const v = neg ? -units : units
  const whole = v / 1_000_000n
  const frac = Number(v % 1_000_000n) / 1e6
  const s =
    Number(whole).toLocaleString('en-US') +
    (digits > 0 && frac > 0 ? frac.toFixed(digits).slice(1).replace(/\.?0+$/, '') : '')
  return (neg ? '-' : '') + s
}

/** Gross GNOT (incl. 1% platform fee + creator tax) a single buy needs to fill the whole curve. */
export function grossToFill(p: CurveParams, taxBps: bigint): bigint {
  const net = realReserve(p, p.soldOnCurve)
  const bps = 10_000n - PLATFORM_BPS - taxBps
  return (net * 10_000n + bps - 1n) / bps
}

/** % of supply a first buy of `gross` ugnot would get (null if it overfills or is 0). */
export function firstBuyPct(p: CurveParams, gross: bigint, taxBps: number): number | null {
  if (gross <= 0n) return null
  try {
    const { tokensOut } = buyQuote(p, 0n, feeSplit(gross, BigInt(taxBps)).net)
    return Number((tokensOut * 1_000_000n) / p.supply) / 10_000
  } catch {
    return null
  }
}
