import { describe, expect, it } from 'vitest'
import { DEMO_V1, MAINNET_V1, realReserve } from './curve'
import { curveFor } from './launchCurve'

describe('launch curve per chain', () => {
  it('mainnet launches use mainnet-v1 (launchpad/v3 refuses demo-v1 on gnoland-1)', () => {
    expect(curveFor(true)).toBe(MAINNET_V1)
    expect(curveFor(true).isDemo).toBe(false)
  })
  it('Onyx keeps the demo-v1 curve that fills at 200 GNOT', () => {
    expect(curveFor(false)).toBe(DEMO_V1)
    expect(realReserve(DEMO_V1, DEMO_V1.soldOnCurve) / 1_000_000n).toBe(200n)
  })
  it('mainnet-v1 fills at about 219,124 GNOT', () => {
    const full = Number(realReserve(MAINNET_V1, MAINNET_V1.soldOnCurve)) / 1e6
    expect(Math.round(full)).toBeGreaterThan(219_000)
    expect(Math.round(full)).toBeLessThan(219_250)
  })
})
