// Minimal read-only client for a Gno.land node (Tendermint JSON-RPC abci_query).
// Used from the browser; nothing here signs or sends transactions.

export const ONYX = {
  chainId: 'onyx-1',
  rpc: 'https://rpc.onyx.testnets.gno.land:443',
  gnoweb: 'https://onyx.testnets.gno.land',
  faucet: 'https://faucet.gno.land',
}

/** Realm paths after deployment (set at build time; empty until deployed). */
export const TAPSTER = {
  launchpad: import.meta.env.VITE_TAPSTER_LAUNCHPAD ?? '',
  registry: import.meta.env.VITE_TAPSTER_REGISTRY ?? '',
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

export async function abciQuery(path: string, data: string, rpc = ONYX.rpc): Promise<string> {
  const url = `${rpc}/abci_query?path=${encodeURIComponent(`"${path}"`)}&data=0x${enc(data)}`
  const res = await fetch(url)
  if (!res.ok) throw new Error(`RPC HTTP ${res.status}`)
  const json = await res.json()
  const r = json?.result?.response?.ResponseBase ?? json?.result?.response
  if (r?.Error) throw new Error(r.Log || 'query error')
  const value = r?.Data ?? r?.value
  if (value == null) throw new Error('empty response')
  return b64decode(value)
}

/** List files of a package (vm/qfile on the package path). */
export async function listFiles(pkgPath: string): Promise<string[]> {
  const out = await abciQuery('vm/qfile', pkgPath)
  return out.split('\n').map((s) => s.trim()).filter(Boolean)
}

export async function readFile(pkgPath: string, name: string): Promise<string> {
  return abciQuery('vm/qfile', `${pkgPath}/${name}`)
}

export async function readPackage(pkgPath: string) {
  const names = (await listFiles(pkgPath)).filter((n) => n.endsWith('.gno'))
  if (names.length === 0) throw new Error('package not found or has no .gno files')
  const files = await Promise.all(names.map(async (name) => ({ name, body: await readFile(pkgPath, name) })))
  return files
}

export const qrender = (pkgPath: string, path: string) => abciQuery('vm/qrender', `${pkgPath}:${path}`)
export const qeval = (pkgPath: string, expr: string) => abciQuery('vm/qeval', `${pkgPath}.${expr}`)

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

export async function latestHeight(rpc = ONYX.rpc): Promise<number> {
  const j = await fetch(`${rpc}/status`).then((r) => r.json())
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
