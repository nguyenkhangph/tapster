import { describe, expect, it, vi } from 'vitest'
import vectors from '../../../docs/validation-vectors.json'
import {
  normalizeTelegram,
  normalizeWebsite,
  normalizeX,
  parseCreateForm,
  parseGnotAmount,
  validateChainUrl,
  validateDescription,
  validateImage,
  validateName,
  validateSymbol,
  byteLen,
  cpLen,
} from './tokenmeta'
import { DEMO_V1, firstBuyPct, fmt, grossToFill } from './curve'
import { TimeoutError, fetchWithTimeout } from './net'
import { displayLabel } from './maturity'
import { parseInfo, qevalAtoms } from './gno'
import { liveTokens, gnowebToken } from './live'

type Case = { field: string; input: string; chain: boolean | null; web: boolean; why: string }
const cases = (vectors as { cases: Case[] }).cases

describe('shared vectors: web never accepts what the chain refuses', () => {
  for (const c of cases) {
    it(`${c.field} ${JSON.stringify(c.input).slice(0, 40)} → ${c.web} (${c.why})`, () => {
      let got: boolean
      switch (c.field) {
        case 'name':
          got = validateName(c.input).ok
          break
        case 'symbol':
          // the form upper-cases what you type; the vector checks the raw value against the chain rule
          got = validateSymbol(c.input).ok && c.input === c.input.toUpperCase()
          break
        case 'url':
          got = validateChainUrl(c.input).ok
          break
        default:
          got = validateDescription(c.input).ok
      }
      expect(got).toBe(c.web)
      if (c.chain === false) expect(got).toBe(false)
    })
  }
})

describe('lengths', () => {
  it('counts bytes and code points', () => {
    expect(byteLen('Café')).toBe(5)
    expect(cpLen('🍺🍺')).toBe(2)
    expect(byteLen('🍺')).toBe(4)
  })
  it('does not trim names silently', () => {
    const long = 'A'.repeat(60)
    const r = validateName(long)
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.en).toContain('60/32')
  })
  it('names the forbidden character', () => {
    const r = validateName('Cat (v2)')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.error.en).toContain('(')
  })
})

describe('social links', () => {
  it('normalizes X', () => {
    expect(normalizeX('@tapster')).toEqual({ ok: true, value: 'https://x.com/tapster' })
    expect(normalizeX('x.com/tapster')).toEqual({ ok: true, value: 'https://x.com/tapster' })
    expect(normalizeX('https://twitter.com/tapster/status/123?s=20')).toEqual({ ok: true, value: 'https://x.com/tapster/status/123' })
    expect(normalizeX('https://x.com/i/communities/1890')).toEqual({ ok: true, value: 'https://x.com/i/communities/1890' })
    expect(normalizeX('javascript:alert(1)').ok).toBe(false)
    expect(normalizeX('https://evil.com/tapster').ok).toBe(false)
  })
  it('normalizes Telegram', () => {
    expect(normalizeTelegram('tapster_bar')).toEqual({ ok: true, value: 'https://t.me/tapster_bar' })
    expect(normalizeTelegram('https://t.me/tapster_bar')).toEqual({ ok: true, value: 'https://t.me/tapster_bar' })
    expect(normalizeTelegram('abc').ok).toBe(false)
  })
  it('accepts https websites only', () => {
    expect(normalizeWebsite('tapster.app')).toEqual({ ok: true, value: 'https://tapster.app' })
    expect(normalizeWebsite('https://tapster.app/a#top')).toEqual({ ok: true, value: 'https://tapster.app/a' })
    for (const bad of ['http://tapster.app', 'javascript:alert(1)', 'data:text/html,x', 'ftp://x.com', 'https://user:pw@x.com', 'https://localhost', 'https://192.168.1.1', 'not a url', 'https://a.com/x(1)']) {
      expect(normalizeWebsite(bad).ok, bad).toBe(false)
    }
  })
})

describe('first buy amount (BigInt, capped)', () => {
  const cap = grossToFill(DEMO_V1, 0n)
  it('fills the demo curve at about 202.02 GNOT (0% tax) and 212.77 (5%)', () => {
    expect(fmt(cap, 2)).toBe('202.02')
    expect(fmt(grossToFill(DEMO_V1, 500n), 2)).toBe('212.77')
  })
  it('refuses bad input with its own message', () => {
    for (const bad of ['999999', '-5', 'abc', '1.2.3', '0.0000001', '']) {
      expect(parseGnotAmount(bad, cap).ok, bad).toBe(false)
    }
    expect(parseGnotAmount('0', cap)).toEqual({ ok: true, value: 0n })
    expect(parseGnotAmount('0,5', cap)).toEqual({ ok: true, value: 500_000n })
    expect(parseGnotAmount('1', cap)).toEqual({ ok: true, value: 1_000_000n })
  })
  it('accepts the cap and refuses one ugnot more', () => {
    const s = (u: bigint) => `${u / 1_000_000n}.${(u % 1_000_000n).toString().padStart(6, '0')}`
    expect(parseGnotAmount(s(cap), cap).ok).toBe(true)
    expect(parseGnotAmount(s(cap + 1n), cap).ok).toBe(false)
  })
  it('warns (does not block) above 10% of supply', () => {
    const base = { name: 'Cat', symbol: 'CAT', description: '', x: '', telegram: '', website: '', taxPct: 0 }
    const p = parseCreateForm({ ...base, firstBuy: '50' }, { maxFirstBuyUgnot: cap, firstBuyPct: (g, t) => firstBuyPct(DEMO_V1, g, t) })
    expect(p.ok).toBe(true)
    expect(p.warnings.firstBuy?.en).toContain('7 points')
  })
})

describe('parseCreateForm', () => {
  it('lists every problem and builds nothing invalid', () => {
    const p = parseCreateForm({ name: '', symbol: 'c', description: 'see www.x.com', x: 'javascript:1', telegram: '', website: 'http://a.com', taxPct: 9, firstBuy: '-1' })
    expect(p.ok).toBe(false)
    expect(Object.keys(p.errors).sort()).toEqual(['description', 'firstBuy', 'name', 'symbol', 'tax', 'website', 'x'].sort())
  })
  it('only accepts an uploaded image with its hash', () => {
    const h = 'ab'.repeat(32)
    const url = `https://st-1.public.blob.vercel-storage.com/tokens/${h}.webp`
    expect(validateImage(url, h).ok).toBe(true)
    expect(validateImage(url, 'cd'.repeat(32)).ok).toBe(false)
    expect(validateImage('https://evil.com/x.png', '').ok).toBe(false)
  })
})

describe('timeouts', () => {
  it('fetchWithTimeout throws TimeoutError when the server never answers', async () => {
    vi.useFakeTimers()
    const never = vi.fn((_: unknown, init?: RequestInit) =>
      new Promise<Response>((_r, reject) => init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))),
    )
    vi.stubGlobal('fetch', never)
    const p = fetchWithTimeout('https://rpc.example', { timeoutMs: 12_000 })
    const assertion = expect(p).rejects.toBeInstanceOf(TimeoutError)
    await vi.advanceTimersByTimeAsync(12_001)
    await assertion
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
})

describe('maturity layer (B03, no redeploy)', () => {
  it('a fresh token with one buyer is not ✓ yet; a graduated one is', () => {
    expect(displayLabel('VERIFIED', { progressBps: 48, holders: 1, trades: 1, graduated: false })).toBe('BASIC_NEW')
    expect(displayLabel('VERIFIED', { progressBps: 10_000, holders: 1, trades: 2, graduated: true })).toBe('VERIFIED')
    expect(displayLabel('VERIFIED', { progressBps: 1_500, holders: 6, trades: 12, graduated: false })).toBe('VERIFIED')
    expect(displayLabel('HONEYPOT', null)).toBe('HONEYPOT')
  })
})

describe('GetInfo parsing', () => {
  // Real qeval output for MCAT on launchpad/v3 (10/12/2026), trimmed type paths.
  const raw = '(struct{("MCAT" string),("Moon Cat" string),("" string),(struct{("" string),("" string),("https://tapster-three.vercel.app" string)} gno.land/r/x/tapster/launchpad/v3.Links),("g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj" .uverse.address),("demo-v1" string),(true bool),(14546361441218 int64),(793130114416843 int64),(970000 int64),(10000 int64),(0 int64),(200 int),(false bool),("bonding" string),(67599737 int64),(183 int64),(1 int64),(1 int),(false bool),("gno.land/r/x/tapster/launchpad/v3.MCAT" string)} gno.land/r/x/tapster/launchpad/v3.Info)'
  it('reads fields by order', () => {
    expect(qevalAtoms(raw).length).toBe(23)
    const i = parseInfo(raw)!
    expect(i.symbol).toBe('MCAT')
    expect(i.website).toBe('https://tapster-three.vercel.app')
    expect(i.creator).toBe('g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj')
    expect(i.reserve).toBe(970_000n)
    expect(i.status).toBe('bonding')
    expect(i.progressBps).toBe(183)
    expect(i.trades).toBe(1)
    expect(i.holders).toBe(1)
    expect(displayLabel('VERIFIED', { ...i, graduated: false })).toBe('BASIC_NEW')
  })
})

describe('live tokens (B20)', () => {
  it('links each token to its own launchpad version', () => {
    const l = liveTokens('gno.land/r/g1x/tapster/launchpad/v3')
    const tapx = l.find((t) => t.symbol === 'TAPX')!
    expect(gnowebToken(tapx)).toMatch(/launchpad\/v2:token\/TAPX$/)
    expect(l.find((t) => t.symbol === 'CAT')!.key).toBe('gno.land/r/g1x/tapster/launchpad/v1.CAT')
  })
})

import { imageSize, parsePngSize, parseWebpSize, sniff } from '../../api/_imagesize'
import { checkFile, isSafeImageUrl } from './image'
import { hit } from '../../api/_ratelimit'

describe('upload checks', () => {
  const png = (w: number, h: number) => {
    const b = new Uint8Array(33)
    b.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
    new DataView(b.buffer).setUint32(16, w)
    new DataView(b.buffer).setUint32(20, h)
    return b
  }
  const webpX = (w: number, h: number) => {
    const b = new Uint8Array(30)
    b.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0)
    b.set([...'WEBPVP8X'].map((c) => c.charCodeAt(0)), 8)
    const put24 = (o: number, v: number) => b.set([v & 255, (v >> 8) & 255, (v >> 16) & 255], o)
    put24(24, w - 1)
    put24(27, h - 1)
    return b
  }
  const webpL = (w: number, h: number) => {
    const b = new Uint8Array(30)
    b.set([...'RIFF'].map((c) => c.charCodeAt(0)), 0)
    b.set([...'WEBPVP8L'].map((c) => c.charCodeAt(0)), 8)
    b[20] = 0x2f
    const bits = (w - 1) | ((h - 1) << 14)
    b.set([bits & 255, (bits >> 8) & 255, (bits >> 16) & 255, (bits >>> 24) & 255], 21)
    return b
  }
  it('reads sizes from headers', () => {
    expect(parsePngSize(png(512, 512))).toEqual({ width: 512, height: 512 })
    expect(parseWebpSize(webpX(512, 300))).toEqual({ width: 512, height: 300 })
    expect(parseWebpSize(webpL(512, 512))).toEqual({ width: 512, height: 512 })
    expect(imageSize(webpX(512, 512))?.kind).toBe('webp')
  })
  it('refuses wrong magic bytes', () => {
    expect(sniff(new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBe(null)
    expect(imageSize(new Uint8Array(40))).toBe(null)
  })
  it('refuses SVG and > 5 MB in the browser', () => {
    expect(checkFile({ type: 'image/svg+xml', size: 10 })).not.toBe(null)
    expect(checkFile({ type: 'image/png', size: 6 * 1024 * 1024 })).not.toBe(null)
    expect(checkFile({ type: 'image/webp', size: 100_000 })).toBe(null)
  })
  it('embeds only upload URLs', () => {
    const h = 'ab'.repeat(32)
    expect(isSafeImageUrl(`https://abc.public.blob.vercel-storage.com/tokens/${h}.webp`)).toBe(true)
    for (const u of [`http://abc.public.blob.vercel-storage.com/tokens/${h}.webp`, `https://abc.public.blob.vercel-storage.com.evil.com/tokens/${h}.webp`, `https://evil.com/tokens/${h}.webp`, 'javascript:alert(1)', `https://abc.public.blob.vercel-storage.com/tokens/${h}.svg`]) {
      expect(isSafeImageUrl(u), u).toBe(false)
    }
  })
})

describe('rate limit (B02)', () => {
  const rules = [{ key: 'agent:m:1.2.3.4', limit: 6, windowSec: 60 }]
  it('shared KV: the 7th request in a minute is refused', async () => {
    let n = 0
    vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify([{ result: ++n }, { result: 1 }]))))
    const env = { KV_REST_API_URL: 'https://kv.example', KV_REST_API_TOKEN: 't' }
    const res = []
    for (let i = 0; i < 7; i++) res.push((await hit(rules, rules, env)).ok)
    expect(res).toEqual([true, true, true, true, true, true, false])
    vi.unstubAllGlobals()
  })
  it('fails closed when KV is down', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('down', { status: 500 })))
    expect((await hit(rules, rules, { KV_REST_API_URL: 'https://kv.example', KV_REST_API_TOKEN: 't' })).ok).toBe(false)
    vi.unstubAllGlobals()
  })
  it('without KV uses stricter memory limits', async () => {
    const strict = [{ key: 'agent:m:mem-test', limit: 2, windowSec: 60 }]
    const r = [await hit(rules, strict, {}), await hit(rules, strict, {}), await hit(rules, strict, {})]
    expect(r.map((x) => x.ok)).toEqual([true, true, false])
  })
})
