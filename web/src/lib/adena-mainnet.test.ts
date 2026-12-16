import { afterEach, describe, expect, it, vi } from 'vitest'
import { connect, gasFeeFor } from './adena'

describe('gasFeeFor', () => {
  it('pays twice the mainnet minimum (1 ugnot per 1000 gas)', () => {
    expect(gasFeeFor(50_000_000, true)).toBe(100_000)
    expect(gasFeeFor(200_000_000, true)).toBe(400_000)
    expect(gasFeeFor(1_000_000, true)).toBe(100_000)
  })
  it('keeps the Onyx fee', () => {
    expect(gasFeeFor(50_000_000, false)).toBe(1_000_000)
  })
})

describe('connect', () => {
  afterEach(() => { delete (globalThis as { window?: unknown }).window })
  it('reads the chain from GetNetwork when GetAccount leaves it out', async () => {
    ;(globalThis as { window?: unknown }).window = {
      adena: {
        AddEstablish: vi.fn(async () => ({ status: 'success', type: '' })),
        GetAccount: vi.fn(async () => ({ status: 'success', type: '', data: { address: 'g1abc' } })),
        GetNetwork: vi.fn(async () => ({ status: 'success', type: '', data: { chainId: 'gnoland-1' } })),
      },
    }
    expect(await connect()).toEqual({ address: 'g1abc', chainId: 'gnoland-1' })
  })
})
