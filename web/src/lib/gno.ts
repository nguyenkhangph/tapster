// Minimal read-only client for a Gno.land node (Tendermint JSON-RPC abci_query).
// Used from the browser; nothing here signs or sends transactions.
// Every request has a timeout (B04): see lib/net.ts.
import { RPC_TIMEOUT_MS, fetchWithTimeout, isTimeout } from './net'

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

/** Should this error move us to the other RPC? 5xx, network errors and timeouts yes; query errors no
 * (on 11–12/12 the main RPC answered /status but hung on abci_query). */
export function shouldFailover(e: unknown): boolean {
  if (e instanceof RpcHttpError) return e.status >= 500
  const n = (e as Error)?.name
  return e instanceof TypeError || n === 'TypeError' || isTimeout(e)
}

/** One query, at most RPC_TIMEOUT_MS (12 s) in total: half for the RPC in use, the rest for the other. */
export async function abciQuery(path: string, data: string, o: QueryOpts = {}): Promise<string> {
  const total = o.timeoutMs ?? RPC_TIMEOUT_MS
  if (o.rpc) return abciOnce(o.rpc, path, data, { ...o, timeoutMs: total })
  const first = activeRpc
  const other = first === ONYX.rpc ? ONYX.rpcFallback : ONYX.rpc
  const started = Date.now()
  try {
    return await abciOnce(first, path, data, { ...o, timeoutMs: other && other !== first ? Math.round(total / 2) : total })
  } catch (e) {
    if (!other || other === first || !shouldFailover(e) || o.signal?.aborted) throw e
    const left = Math.max(1_000, total - (Date.now() - started))
    const out = await abciOnce(other, path, data, { ...o, timeoutMs: left })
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

export { parseInfo, qevalAtoms, type TokenInfo } from './qeval'
import { parseInfo, parseInts, type TokenInfo } from './qeval'

export async function getInfo(realm: string, symbol: string, o: QueryOpts = {}): Promise<TokenInfo | null> {
  try {
    return parseInfo(await qeval(realm, `GetInfo("${symbol.replace(/[^A-Za-z0-9]/g, '')}")`, o))
  } catch {
    return null
  }
}

// ---- trading reads (token page) ------------------------------------------------

const sym = (s: string) => s.replace(/[^A-Za-z0-9]/g, '')
const addrOk = (a: string) => (/^g1[0-9a-z]{38}$/.test(a) ? a : '')

/** QuoteBuy → tokens out and the gross actually charged (less than asked when the buy fills the curve). */
export async function quoteBuy(realm: string, symbol: string, buyer: string, grossUgnot: bigint) {
  const [tokens = 0n, gross = 0n] = parseInts(await qeval(realm, `QuoteBuy("${sym(symbol)}", address("${addrOk(buyer) || 'g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5'}"), ${grossUgnot})`))
  return { tokens, gross }
}
/** QuoteSell → net WUGNOT to the seller. */
export async function quoteSell(realm: string, symbol: string, tokenUnits: bigint) {
  return parseInts(await qeval(realm, `QuoteSell("${sym(symbol)}", ${tokenUnits})`))[0] ?? 0n
}
export async function tokenBalance(realm: string, symbol: string, owner: string) {
  if (!addrOk(owner)) return 0n
  return parseInts(await qeval(realm, `BalanceOf("${sym(symbol)}", address("${owner}"))`))[0] ?? 0n
}
/** Spendable ugnot of an account (auth/accounts). */
export async function gnotBalance(owner: string): Promise<bigint> {
  if (!addrOk(owner)) return 0n
  const out = await abciQuery(`auth/accounts/${owner}`, '')
  const m = out.match(/"coins"\s*:\s*"([^"]*)"/)
  const c = m?.[1].match(/(\d+)ugnot/)
  return c ? BigInt(c[1]) : 0n
}
