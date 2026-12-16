// The mainnet build deploys deploy/mainnet (English, 8 packages) with deposit caps.
import { afterEach, describe, expect, it, vi } from 'vitest'

afterEach(() => vi.unstubAllEnvs())

describe('Deploy page packages', () => {
  it('mainnet: 8 packages from deploy/mainnet, English only, capped deposits', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_CHAIN_ID', 'gnoland-1')
    const m = await import('./packages')
    const addr = 'g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj'
    const pkgs = m.deployPackages(addr)
    expect(pkgs.map((p) => p.rel)).toEqual([
      'p/tapster/curve/v0', 'p/tapster/fees/v0', 'p/tapster/taxpolicy/v0', 'p/tapster/antisnipe/v0',
      'p/tapster/score/v0', 'r/tapster/registry/v1', 'r/tapster/launchpad/v3', 'r/tapster/tokenmeta/v1',
    ])
    for (const p of pkgs) {
      expect(p.files.length).toBeGreaterThan(1)
      expect(p.path).toBe(`gno.land/${p.rel.split('/')[0]}/${addr}/${p.rel.split('/').slice(1).join('/')}`)
      for (const f of p.files) {
        expect(f.name.endsWith('_test.gno')).toBe(false)
        expect(f.body).not.toMatch(/[ạảãàáâậầấẩẫăặằắẳẵđẹẻẽèéêệềếểễịỉĩìíọỏõòóôộồốổỗơợờớởỡụủũùúưựừứửữỵỷỹỳý]/i)
        expect(f.body).not.toContain('gno.land/r/tapster/')
      }
      expect(m.maxDepositFor(p.rel)).toBeGreaterThan(0)
    }
    expect(pkgs.reduce((s, p) => s + m.maxDepositFor(p.rel), 0)).toBe(25_000_000)
    // Another wallet gets the same English code under its own namespace.
    const other = m.deployPackages('g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5')
    expect(other[6].files.find((f) => f.name === 'gnomod.toml')!.body).toContain('g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5/tapster/launchpad/v3')
  })

  it('testnet: the 13 packages from gno/, no deposit caps', async () => {
    vi.resetModules()
    vi.stubEnv('VITE_CHAIN_ID', 'onyx-1')
    const m = await import('./packages')
    const pkgs = m.deployPackages('g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj')
    expect(pkgs).toHaveLength(13)
    expect(m.maxDepositFor('r/tapster/launchpad/v3')).toBe(0)
  })
})
