// The board API must answer before Vercel's 25 s limit even when an RPC or the
// indexer hangs (504 FUNCTION_INVOCATION_TIMEOUT on 15/12/2026).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const INFO = (sym: string) =>
  `(struct{("${sym}" string),("Moon Cat" string),("" string),(struct{("" string),("" string),("https://tapster-three.vercel.app" string)} gno.land/r/x/tapster/launchpad/v3.Links),("g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj" .uverse.address),("demo-v1" string),(true bool),(14546361441218 int64),(793130114416843 int64),(970000 int64),(10000 int64),(0 int64),(200 int),(false bool),("bonding" string),(67599737 int64),(183 int64),(1 int64),(1 int),(false bool),("gno.land/r/x/tapster/launchpad/v3.${sym}" string)} gno.land/r/x/tapster/launchpad/v3.Info)`
const SYMS = '(slice[("MCAT" string),("PINT" string)] []string)'

const enc = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s)))
const rpcOk = (data: string) => new Response(JSON.stringify({ result: { response: { ResponseBase: { Data: enc(data) } } } }))

function answer(url: string): Response {
  const hexData = decodeURIComponent(url).split('data=0x')[1] ?? ''
  const q = new TextDecoder().decode(Uint8Array.from(hexData.match(/../g)!.map((h) => parseInt(h, 16))))
  if (q.endsWith('Symbols()')) return rpcOk(q.includes('/v3.') ? SYMS : '(slice[] []string)')
  const sym = q.match(/"([A-Z0-9]+)"/)?.[1] ?? 'X'
  if (q.includes('.GetInfo(')) return rpcOk(INFO(sym))
  return rpcOk('')
}

/** A fetch that never answers until aborted, like a hung RPC. */
const hang = (init?: RequestInit) => new Promise<Response>((_, reject) => {
  init?.signal?.addEventListener('abort', () => reject(new DOMException('aborted', 'AbortError')))
})

describe('GET /api/board under a slow chain', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.VITE_TAPSTER_LAUNCHPAD = 'gno.land/r/x/tapster/launchpad/v3'
    process.env.ONYX_RPC = 'https://hung.example'
    process.env.ONYX_RPC_FALLBACK = 'https://good.example'
    process.env.BOARD_BUDGET_MS = '1500'
  })
  afterEach(() => vi.unstubAllGlobals())

  it('answers from the second RPC when the first one hangs, and skips a hung indexer', async () => {
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      if (url.startsWith('https://hung.example')) return hang(init)
      if (url.includes('graphql')) return hang(init)
      return Promise.resolve(answer(url))
    }))
    const { default: handler } = await import('./board')
    const t0 = Date.now()
    const res = await handler(new Request('https://x/api/board'))
    const ms = Date.now() - t0
    expect(ms).toBeLessThan(1500 + 500)
    expect(res.status).toBe(200)
    const body = await res.json() as { tokens: { symbol: string }[]; indexer: boolean; errors: string[] }
    expect(body.tokens.map((t) => t.symbol).sort()).toEqual(['MCAT', 'PINT'])
    expect(body.indexer).toBe(false)
  })

  it('always tries both public RPCs, even when ONYX_RPC is set to one of them', async () => {
    process.env.ONYX_RPC = 'https://gno-onyx-rpc.bonynode.online'
    delete process.env.ONYX_RPC_FALLBACK
    const seen = new Set<string>()
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('graphql')) return hang(init)
      seen.add(new URL(url).host)
      if (url.startsWith('https://gno-onyx-rpc.bonynode.online')) return hang(init)
      return Promise.resolve(answer(url))
    }))
    const { default: handler } = await import('./board')
    const res = await handler(new Request('https://x/api/board'))
    expect(res.status).toBe(200)
    expect([...seen].sort()).toEqual(['gno-onyx-rpc.bonynode.online', 'rpc.onyx.testnets.gno.land'])
  })

  it('answers before the budget runs out when every RPC hangs', async () => {
    vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) => hang(init)))
    const { default: handler } = await import('./board')
    const t0 = Date.now()
    const res = await handler(new Request('https://x/api/board'))
    expect(Date.now() - t0).toBeLessThan(1500 + 500)
    expect(res.status).toBe(502)
  })

  it('serves the last good board when the chain goes slow', async () => {
    let slow = false
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      if (url.includes('graphql')) return hang(init)
      if (slow) return hang(init)
      return Promise.resolve(answer(url))
    }))
    const { default: handler } = await import('./board')
    expect((await handler(new Request('https://x/api/board'))).status).toBe(200)
    slow = true
    const res = await handler(new Request('https://x/api/board'))
    expect(res.status).toBe(200)
    const body = await res.json() as { tokens: unknown[]; stale?: boolean }
    expect(body.stale).toBe(true)
    expect(body.tokens.length).toBe(2)
  })
  it('reuses a slow indexer answer on the next request', async () => {
    const slowIndexer = () => new Promise<Response>((r) => setTimeout(() => r(new Response(JSON.stringify({ data: { getTransactions: [], getBlocks: [] } }))), 1_700))
    vi.stubGlobal('fetch', vi.fn((url: string) => (url.includes('graphql') ? slowIndexer() : Promise.resolve(answer(url)))))
    const { default: handler } = await import('./board')
    const first = await (await handler(new Request('https://x/api/board'))).json() as { indexer: boolean }
    expect(first.indexer).toBe(false)
    await new Promise((r) => setTimeout(r, 800)) // the indexer answer lands after the response
    const second = await (await handler(new Request('https://x/api/board'))).json() as { indexer: boolean; errors: string[] }
    expect(second.indexer).toBe(true)
    expect(second.errors.join(' ')).toMatch(/used its answer from/)
  })
})

describe('GET /api/board on Gno.land mainnet', () => {
  beforeEach(() => {
    vi.resetModules()
    process.env.VITE_CHAIN_ID = 'gnoland-1'
    process.env.VITE_TAPSTER_LAUNCHPAD = 'gno.land/r/x/tapster/launchpad/v3'
    process.env.ONYX_RPC = 'https://gno-onyx-rpc.bonynode.online' // must be ignored on mainnet
    process.env.BOARD_BUDGET_MS = '1500'
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    delete process.env.VITE_CHAIN_ID
  })

  it('reads only the mainnet RPC and only launchpad v3', async () => {
    const hosts = new Set<string>()
    const realms = new Set<string>()
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      hosts.add(new URL(url).host)
      if (url.includes('graphql')) return hang(init)
      const hexData = decodeURIComponent(url).split('data=0x')[1] ?? ''
      const q = new TextDecoder().decode(Uint8Array.from(hexData.match(/../g)!.map((h) => parseInt(h, 16))))
      realms.add(q.replace(/\.[A-Za-z]+\(.*$/, ''))
      return Promise.resolve(answer(url))
    }))
    const { default: handler } = await import('./board')
    const res = await handler(new Request('https://x/api/board'))
    expect(res.status).toBe(200)
    expect(hosts.has('rpc.gno.land')).toBe(true)
    expect([...hosts].every((h) => h === 'rpc.gno.land' || h === 'indexer.gno.land')).toBe(true)
    expect([...realms]).toEqual(['gno.land/r/x/tapster/launchpad/v3'])
  })

  it('refuses a v1 token: v1 is not on mainnet', async () => {
    vi.stubGlobal('fetch', vi.fn((_u: string, init?: RequestInit) => hang(init)))
    const { default: handler } = await import('./board')
    const res = await handler(new Request('https://x/api/board?token=v1.CAT'))
    expect(res.status).toBe(404)
  })
  it('?net=onyx reads the public Onyx RPC and all three launchpads, ignoring mainnet env', async () => {
    process.env.BOARD_RPC = 'https://mainnet-only.example'
    const hosts = new Set<string>()
    const realms = new Set<string>()
    vi.stubGlobal('fetch', vi.fn((url: string, init?: RequestInit) => {
      hosts.add(new URL(url).host)
      if (url.includes('graphql')) return hang(init)
      const hexData = decodeURIComponent(url).split('data=0x')[1] ?? ''
      const q = new TextDecoder().decode(Uint8Array.from(hexData.match(/../g)!.map((h) => parseInt(h, 16))))
      realms.add(q.replace(/\.[A-Za-z]+\(.*$/, ''))
      return Promise.resolve(answer(url))
    }))
    const { default: handler } = await import('./board')
    const res = await handler(new Request('https://x/api/board?net=onyx'))
    delete process.env.BOARD_RPC
    expect(res.status).toBe(200)
    expect(hosts.has('mainnet-only.example')).toBe(false)
    expect(hosts.has('rpc.gno.land')).toBe(false)
    expect([...hosts].some((h) => h.includes('onyx') || h.includes('bonynode'))).toBe(true)
    expect([...realms].sort()).toEqual(['gno.land/r/x/tapster/launchpad/v1', 'gno.land/r/x/tapster/launchpad/v2', 'gno.land/r/x/tapster/launchpad/v3'])
  })

  it('netFor picks the network from ?net=', async () => {
    const { netFor } = await import('./board')
    expect(netFor('onyx')).toBe('onyx')
    expect(netFor('mainnet')).toBe('mainnet')
    expect(netFor(null)).toBe('mainnet')
    expect(netFor('evil')).toBe('mainnet')
  })
})
