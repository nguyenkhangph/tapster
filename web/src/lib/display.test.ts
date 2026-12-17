import { describe, expect, it } from 'vitest'
import { change24hLabel, chartState, fundPct, holderPct, yRange } from './display'

describe('chartState', () => {
  it('0 trades (launch point only) is empty', () => {
    expect(chartState([72069.3])).toBe('empty')
    expect(chartState([])).toBe('empty')
    expect(chartState(null)).toBe('empty')
  })
  it('1 trade (launch + buy) draws', () => expect(chartState([72069.297815, 72071.105771])).toBe('chart'))
  it('2 trades draws', () => expect(chartState([1, 2, 1.5])).toBe('chart'))
  it('indexer down is unknown, not empty', () => expect(chartState([1, 2], false)).toBe('unknown'))
})

describe('yRange', () => {
  it('keeps a real range', () => expect(yRange([1, 3])).toEqual({ min: 1, max: 3 }))
  it('pads a flat series so it sits in the middle', () => {
    const r = yRange([100, 100])
    expect(r.min).toBeLessThan(100)
    expect(r.max).toBeGreaterThan(100)
    expect((r.min + r.max) / 2).toBe(100)
  })
})

describe('change24hLabel', () => {
  it('hides 0, null and no-trade days', () => {
    expect(change24hLabel(0)).toBeNull()
    expect(change24hLabel(null)).toBeNull()
    expect(change24hLabel(2.5, 0)).toBeNull()
  })
  it('formats up and down', () => {
    expect(change24hLabel(3.14)).toBe('24h +3.1%')
    expect(change24hLabel(-2)).toBe('24h −2.0%')
    expect(change24hLabel(37.4)).toBe('24h +37%')
  })
})

describe('fundPct', () => {
  it('shows <0.01% when GNOT is raised but bps round to 0', () => expect(fundPct(0, '970000')).toBe('<0.01%'))
  it('shows 0% with nothing raised', () => expect(fundPct(0, '0')).toBe('0%'))
  it('keeps the usual format', () => {
    expect(fundPct(48, '1')).toBe('0.48%')
    expect(fundPct(10000, '1')).toBe('100%')
  })
})

describe('holderPct', () => {
  it('shows <0.01% for a small holder', () => expect(holderPct(0, '13459099266')).toBe('<0.01%'))
  it('keeps two decimals otherwise', () => {
    expect(holderPct(1250, '1')).toBe('12.50%')
    expect(holderPct(0, '0')).toBe('0.00%')
  })
})
