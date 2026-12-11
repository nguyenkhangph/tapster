// Minimal read-only client for a Gno.land node (Tendermint JSON-RPC abci_query).
// Used from the browser; nothing here signs or sends transactions.
// Every request has a timeout (B04): see lib/net.ts.
import { RPC_TIMEOUT_MS, fetchWithTimeout } from './net'

export const ONYX = {
  chainId: 'onyx-1',
  rpc: 'https://rpc.onyx.testnets.gno.land:443',
  /** Used when the main RPC answers 5xx or cannot be reached (it returned 502 on 11/12). */
  rpcFallback: (import.meta.env?.VITE_RPC_FALLBACK as string | undefined) || 'https://gno-onyx-rpc.bonynode.online',
  gnoweb: 'https://onyx.testnets.gno.land',
  faucet: 'https://faucet.gno.land',
}

/** Realm paths after deployment (set at build time; empty until deployed). */
export const TAPSTER = {
  launchpad: import.meta.env.VITE_TAPSTER_LAUNCHPAD ?? '',
  registry: import.meta.env.VITE_TAPSTER_REGISTRY ?? '',
  tokenmeta: import.meta.env.VITE_TAPSTER_TOKENMETA ?? '',
}

const enc = (s: string) =>
  Array.from(new TextEncoder().encode(s))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')

function b64decode(s: string): string {
  const bin = atob(s)
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0))
  return new TextDecoder().decode(bytes)
}

export type QueryOpts = { signal?: AbortSignal; timeoutMs?: number; rpc?: string }

class RpcHttpError extends Error {
  status: number
  constructor(status: number) {
    super(`RPC HTTP ${status}`)
    this.status = status
  }
}

async function abciOnce(rpc: string, path: string, data: string, o: QueryOpts): Promise<string> {
  const url = `${rpc}/abci_query?path=${encodeURIComponent(`"${path}"`)}&data=0x${enc(data)}`
  const res = await fetchWithTimeout(url, { signal: o.signal, timeoutMs: o.timeoutMs ?? RPC_TIMEOUT_MS })
  if (!res.ok) throw new RpcHttpError(res.status)
  const json = await res.json()
  const r = json?.result?.response?.ResponseBase ?? json?.result?.response
  if (r?.Error) throw new Error(r.Log || 'query error')
  const value = r?.Data ?? r?.value
  if (value == null) throw new Error('empty response')
  return b64decode(value)
}

/** RPC that answered last; after the main RPC fails we stay on the fallback for this page load. */
let activeRpc = ONYX.rpc

/** Should this error move us to the other RPC? 5xx and network errors yes; timeouts and query errors no. */
export function shouldFailover(e: unknown): boolean {
  if (e instanceof RpcHttpError) return e.status >= 500
  const n = (e as Error)?.name
  return e instanceof TypeError || n === 'TypeError'
}

export async function abciQuery(path: string, data: string, o: QueryOpts = {}): Promise<string> {
  if (o.rpc) return abciOnce(o.rpc, path, data, o)
  const first = activeRpc
  try {
    return await abciOnce(first, path, data, o)
  } catch (e) {
    const other = first === ONYX.rpc ? ONYX.rpcFallback : ONYX.rpc
    if (!other || other === first || !shouldFailover(e) || o.signal?.aborted) throw e
    const out = await abciOnce(other, path, data, o)
    activeRpc = other
    return out
  }
}

/** List files of a package (vm/qfile on the package path). */
export async function listFiles(pkgPath: string, o: QueryOpts = {}): Promise<string[]> {
  const out = await abciQuery('vm/qfile', pkgPath, o)
  return out.split('\n').map((s) => s.trim()).filter(Boolean)
}

export async function readFile(pkgPath: string, name: string, o: QueryOpts = {}): Promise<string> {
  return abciQuery('vm/qfile', `${pkgPath}/${name}`, o)
}

export async function readPackage(pkgPath: string, o: QueryOpts = {}) {
  const names = (await listFiles(pkgPath, o)).filter((n) => n.endsWith('.gno'))
  if (names.length === 0) throw new Error('package not found or has no .gno files')
  const files = await Promise.all(names.map(async (name) => ({ name, body: await readFile(pkgPath, name, o) })))
  return files
}

export const qrender = (pkgPath: string, path: string, o: QueryOpts = {}) => abciQuery('vm/qrender', `${pkgPath}:${path}`, o)
export const qeval = (pkgPath: string, expr: string, o: QueryOpts = {}) => abciQuery('vm/qeval', `${pkgPath}.${expr}`, o)

/** SHA-256 of the concatenated sorted source files (the code hash pinned by the registry). */
export async function codeHash(files: { name: string; body: string }[]): Promise<string> {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name))
  const data = new TextEncoder().encode(sorted.map((f) => `${f.name}\n${f.body}`).join('\n'))
  const h = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('')
}

export function gnowebLink(pkgPath: string, path = '') {
  const p = pkgPath.replace(/^gno\.land/, '')
  return `${ONYX.gnoweb}${p}${path ? ':' + path : ''}`
}

/** Parse a qeval scalar like `(85 int)` or `("VERIFIED" string)`. */
export function qevalValue(out: string): string {
  const m = out.match(/^\((?:"((?:[^"\\]|\\.)*)"|(\S+))\s/)
  return m ? (m[1] ?? m[2]) : out
}

export async function latestHeight(rpc = activeRpc): Promise<number> {
  const j = await fetchWithTimeout(`${rpc}/status`).then((r) => r.json())
  return Number(j?.result?.sync_info?.latest_block_height ?? 0)
}

/** `gno.land/r/.../tapster/launchpad/vN.SYMBOL` → [realm, symbol] */
export function parseTapsterKey(key: string): [string, string] | null {
  const m = key.match(/^(gno\.land\/r\/[^\s]+\/tapster\/launchpad\/v\d+)\.([A-Za-z][A-Za-z0-9]{1,9})$/)
  return m ? [m[1], m[2]] : null
}

/** Is this symbol already launched on the Tapster launchpad? null when the chain can't be read. */
export async function symbolTaken(symbol: string, launchpad = TAPSTER.launchpad): Promise<boolean | null> {
  if (!launchpad) return null
  try {
    return qevalValue(await qeval(launchpad, `Exists("${symbol.replace(/[^A-Za-z0-9]/g, '')}")`)) === 'true'
  } catch {
    return null
  }
}

/** First free variant of a taken symbol: CAT -> CAT2 … CAT9 (stays within 10 characters). */
export async function freeSymbol(symbol: string): Promise<string | null> {
  const base = symbol.slice(0, 9)
  for (let i = 2; i <= 9; i++) {
    const cand = `${base}${i}`
    if ((await symbolTaken(cand)) === false) return cand
  }
  return null
}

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
  feePot: bigint; creatorTaxBps: number; taxLocked: boolean; status: string; progressBps: number
  trades: number; holders: number
}

export function parseInfo(out: string): TokenInfo | null {
  const a = qevalAtoms(out)
  if (a.length < 21) return null
  const status = a[16]
  if (status !== 'bonding' && status !== 'graduated') return null
  return {
    symbol: a[0], name: a[1], imageURI: a[2], x: a[3], telegram: a[4], website: a[5], creator: a[6],
    curveVersion: a[7], isDemo: a[8] === 'true', sold: BigInt(a[9]), soldOnCurve: BigInt(a[10]), reserve: BigInt(a[11]),
    feePot: BigInt(a[12]), creatorTaxBps: Number(a[14]), taxLocked: a[15] === 'true', status,
    progressBps: Number(a[18]), trades: Number(a[19]), holders: Number(a[20]),
  }
}

export async function getInfo(realm: string, symbol: string, o: QueryOpts = {}): Promise<TokenInfo | null> {
  try {
    return parseInfo(await qeval(realm, `GetInfo("${symbol.replace(/[^A-Za-z0-9]/g, '')}")`, o))
  } catch {
    return null
  }
}
