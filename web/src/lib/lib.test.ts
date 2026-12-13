import { describe, expect, it } from 'vitest'
import {
  DEMO_V1, GNOT, MAINNET_V1, MEASURED_GNS_COST, buyQuote, fdv, feePotWhenFull, feeSplit,
  lpAllocation, planGraduation, realReserve, sellQuote,
} from './curve'
import { evaluate, labelFor } from './score'
import { analyze } from './analyzer'
import { SAMPLES } from './fixtures'

const near = (a: bigint, b: bigint, tol: bigint) => (a > b ? a - b : b - a) <= tol

describe('curve (matches scripts/curve.py and curve.gno)', () => {
  it('mainnet endpoints', () => {
    expect(realReserve(MAINNET_V1, 0n)).toBe(0n)
    expect(realReserve(MAINNET_V1, MAINNET_V1.soldOnCurve)).toBe(219_124_317_792n)
    expect(near(fdv(MAINNET_V1, 0n), 72_069n * GNOT, GNOT)).toBe(true)
    expect(near(fdv(MAINNET_V1, MAINNET_V1.soldOnCurve), 1_059_112n * GNOT, GNOT)).toBe(true)
  })
  it('demo is full at 200 GNOT', () => {
    expect(realReserve(DEMO_V1, DEMO_V1.soldOnCurve)).toBe(200_000_000n)
  })
  it('supply split', () => {
    expect(MAINNET_V1.soldOnCurve + lpAllocation(MAINNET_V1)).toBe(MAINNET_V1.supply)
  })
  it('buy then sell never profits', () => {
    let sold = 0n
    for (const g of [999n, 1n * GNOT, 7n * GNOT + 3n, 33n * GNOT]) {
      const { tokensOut, used } = buyQuote(DEMO_V1, sold, g)
      expect(used <= g).toBe(true)
      expect(sellQuote(DEMO_V1, sold + tokensOut, tokensOut) <= used).toBe(true)
      sold += tokensOut
    }
  })
  it('1 GNOT gross buys ≈14.84M demo tokens', () => {
    const net = feeSplit(GNOT, 0n).net
    expect(buyQuote(DEMO_V1, 0n, net).tokensOut / GNOT).toBe(14_842_137n)
  })
  it('D27 mainnet: whole fund into LP, nothing burned', () => {
    const R = realReserve(MAINNET_V1, MAINNET_V1.soldOnCurve)
    const f = planGraduation(MAINNET_V1, R, feePotWhenFull(MAINNET_V1), MEASURED_GNS_COST)
    expect(f.fromBondingFund).toBe(0n)
    expect(f.lpWugnot).toBe(R)
    expect(f.lpTokensBurned).toBe(0n)
  })
  it('D27 demo: pot ≈2.02, fund pays ≈22.64, LP ≈177.36, option (a) burn', () => {
    const R = realReserve(DEMO_V1, DEMO_V1.soldOnCurve)
    const f = planGraduation(DEMO_V1, R, feePotWhenFull(DEMO_V1), MEASURED_GNS_COST)
    expect(f.fromFeePot).toBe(2_020_202n)
    expect(f.fromBondingFund).toBe(22_638_615n)
    expect(f.lpWugnot).toBe(177_361_385n)
    expect(f.lpTokensPaired / GNOT).toBe(183_475_326n)
    expect(f.lpTokensPaired + f.lpTokensBurned).toBe(lpAllocation(DEMO_V1))
  })
  it('fees: 1% + creator, snipe 99% never to creator', () => {
    const s = feeSplit(GNOT, 300n)
    expect([s.platform, s.creator, s.net]).toEqual([10_000n, 30_000n, 960_000n])
    const sn = feeSplit(GNOT, 500n, true)
    expect(sn.creator).toBe(0n)
    expect(sn.net).toBe(10_000n)
  })
})

describe('score rules (same as score.gno)', () => {
  it('labels', () => {
    expect([labelFor(80, false), labelFor(79, false), labelFor(70, false), labelFor(69, false), labelFor(100, true)])
      .toEqual(['VERIFIED', 'BASIC', 'BASIC', 'UNRATED', 'HONEYPOT'])
  })
  it('critical ⇒ honeypot 0', () => {
    const base = analyze('x', SAMPLES[0].files).input
    expect(evaluate({ ...base, sellTaxBps: 5000 }).label).toBe('HONEYPOT')
    expect(evaluate({ ...base, canSell: false }).score).toBe(0)
  })
})

describe('analyzer on samples', () => {
  it('honeypot sample is HONEYPOT with evidence', () => {
    const a = analyze(SAMPLES[1].pkgPath, SAMPLES[1].files)
    expect(a.result.label).toBe('HONEYPOT')
    const codes = a.result.findings.map((f) => f.code)
    expect(codes).toEqual(expect.arrayContaining(['TAX_GE_50', 'BLACKLIST', 'UNBOUNDED_TAX', 'UNLIMITED_MINT']))
    expect(a.evidence.BLACKLIST).toContain('BlacklistWallet')
  })
  it('clean sample is not honeypot, but lacks pool/holder data', () => {
    const a = analyze(SAMPLES[0].pkgPath, SAMPLES[0].files)
    expect(a.result.label).not.toBe('HONEYPOT')
    expect(a.unknown).toContain('liquidity')
    expect(a.input.mintRenounced).toBe(true)
  })
  it('bounded owner tax is not critical', () => {
    const a = analyze(SAMPLES[2].pkgPath, SAMPLES[2].files)
    expect(a.result.label).not.toBe('HONEYPOT')
    expect(a.input.noDangerousAdmin).toBe(false)
  })
  it('wugnot-style backed mint is not unlimited mint', () => {
    const files = [{ name: 'w.gno', body: 'package w\nfunc Deposit(cur realm) {\n amount := unsafe.OriginSend()\n adm.Mint(caller, amount)\n}\n' }]
    expect(analyze('w', files).input.ownerUnlimitedMint).toBe(false)
  })
})

import { realmAddress } from './address'
describe('realm address', () => {
  it('matches wugnot on-chain address', async () => {
    expect(await realmAddress('gno.land/r/gnoland/wugnot')).toBe('g15vj5q08amlvyd0nx6zjgcvwq2d0gt9fcchrvum')
  })
})

import { parseRequest } from './intent'
describe('request parser (agent rules)', () => {
  it('fills a valid request', () => {
    const r = parseRequest('a cat token called Cat Coin, symbol CAT, tax 2%')
    expect(r).toEqual({ ok: true, spec: { name: 'Cat Coin', symbol: 'CAT', taxBps: 200 } })
  })
  it('decimal tax', () => {
    const r = parseRequest('token called Moon, tax 0.5%')
    expect(r.ok && r.spec.taxBps).toBe(50)
  })
  it('refuses tax 100%', () => {
    const r = parseRequest('make a token, tax 100%')
    expect(r.ok).toBe(false)
  })
  it('refuses blacklist / sell block', () => {
    expect(parseRequest('token with a blacklist').ok).toBe(false)
    expect(parseRequest('make a token that blocks selling, no sell').ok).toBe(false)
  })
})

import { stripComments } from './analyzer'
describe('stripComments', () => {
  it('keeps URLs inside strings, drops comments', () => {
    expect(stripComments('x := "https://a.b" // note')).toContain('"https://a.b"')
    expect(stripComments('x := "https://a.b" // note')).not.toContain('note')
    expect(stripComments('/* Mint( */ y')).not.toContain('Mint')
  })
})

import { deployPackages, bundledFileCount } from './packages'
describe('deploy packages', () => {
  it('bundles sources, rewrites namespace, skips tests', () => {
    expect(bundledFileCount()).toBeGreaterThan(10)
    const pk = deployPackages('g1abc')
    expect(pk.map((p) => p.path)[0]).toBe('gno.land/p/g1abc/tapster/curve/v0')
    const lp = pk.find((p) => p.rel === 'r/tapster/launchpad/v1')!
    expect(lp.name).toBe('launchpad')
    expect(lp.files.some((f) => f.name.endsWith('_test.gno'))).toBe(false)
    expect(lp.files.find((f) => f.name === 'gnomod.toml')!.body).toContain('gno.land/r/g1abc/tapster/launchpad/v1')
    expect(lp.files.find((f) => f.name === 'launchpad.gno')!.body).toContain('"gno.land/p/g1abc/tapster/curve/v0"')
    const reg = pk.find((p) => p.rel === 'r/tapster/registry/v1')!
    expect(reg.files.find((f) => f.name === 'registry.gno')!.body).toContain('address("g1abc")')
  })
})

import { parseTapsterKey, qevalValue } from './gno'
describe('gno helpers', () => {
  it('parses qeval scalars', () => {
    expect(qevalValue('(85 int)')).toBe('85')
    expect(qevalValue('("VERIFIED" string)')).toBe('VERIFIED')
  })
  it('parses Tapster token keys', () => {
    expect(parseTapsterKey('gno.land/r/g1abc/tapster/launchpad/v2.TAPX')).toEqual(['gno.land/r/g1abc/tapster/launchpad/v2', 'TAPX'])
    expect(parseTapsterKey('gno.land/r/gnoland/wugnot')).toBeNull()
  })
})

import { validateLlmSpec } from './agent'
describe('agent: fixed rules have the final word over the LLM', () => {
  it('accepts a sane LLM proposal', () => {
    const r = validateLlmSpec('a cat token, 2% tax', { action: 'create', name: 'Cat Coin', symbol: 'cat', taxPercent: 2 })
    expect(r).toEqual({ ok: true, spec: { name: 'Cat Coin', symbol: 'CAT', taxBps: 200 } })
  })
  it('refuses when the user text is unsafe even if the LLM says create', () => {
    expect(validateLlmSpec('token with a blacklist', { action: 'create', name: 'X', symbol: 'XX' }).ok).toBe(false)
  })
  it('refuses an out-of-range tax the LLM passed through', () => {
    expect(validateLlmSpec('make it pricey', { action: 'create', name: 'X', symbol: 'XX', taxPercent: 50 }).ok).toBe(false)
  })
  it('honours an LLM refusal', () => {
    expect(validateLlmSpec('something odd', { action: 'refuse', reason: 'no' }).ok).toBe(false)
  })
  it('drops bad symbols and non-URLs', () => {
    const r = validateLlmSpec('a token', { action: 'create', name: 'Y', symbol: '1bad', website: 'javascript:alert(1)' })
    expect(r).toEqual({ ok: true, spec: { name: 'Y' } })
  })
})

import { withMarket as _withMarket, analyze as _analyze } from './analyzer'
import { SAMPLES as _SAMPLES } from './fixtures'
describe('basic-pass sample', () => {
  it('lands in 70–79 with labelled sample market data', () => {
    const s = _SAMPLES.find((x) => x.id === 'hop')!
    const a = _withMarket(_analyze(s.pkgPath, s.files), s.market!)
    expect(a.result.score).toBeGreaterThanOrEqual(70)
    expect(a.result.score).toBeLessThan(80)
    expect(a.result.label).toBe('BASIC')
    expect(a.result.findings.some((f) => f.evidence?.includes('sample data'))).toBe(true)
  })
})

import { FIXES as _FIXES } from './fixes'
describe('pro fix hints', () => {
  it('cover every critical rule', () => {
    for (const c of ['TAX_GE_50', 'UNBOUNDED_TAX', 'CANNOT_SELL', 'BLACKLIST', 'EDIT_BALANCES', 'UNLIMITED_MINT', 'LP_WITHDRAW']) {
      expect(_FIXES[c]?.en).toBeTruthy()
    }
  })
})
