// The live tokens on Onyx, with the launchpad version each one lives on (B20).
// A mainnet build lists none: those tokens exist only on the testnet.
// One table for About, Scan and docs, so a link can never point at the wrong version.
import { TAPSTER, gnowebLink } from './gno'
import { IS_MAINNET } from './network'

export type LiveToken = { symbol: string; version: 'v1' | 'v2' | 'v3'; note: 'graduated' | '' }

const TOKENS: LiveToken[] = IS_MAINNET ? [] : [
  { symbol: 'TAPX', version: 'v2', note: 'graduated' },
  { symbol: 'MCAT', version: 'v3', note: '' },
  { symbol: 'TAPX2', version: 'v2', note: '' },
  { symbol: 'CAT', version: 'v1', note: '' },
]

export const launchpadBase = (lp = TAPSTER.launchpad) => lp.replace(/\/v\d+$/, '')

export function liveTokens(lp = TAPSTER.launchpad) {
  if (!lp) return []
  const base = launchpadBase(lp)
  return TOKENS.map((t) => ({ ...t, realm: `${base}/${t.version}`, key: `${base}/${t.version}.${t.symbol}` }))
}

export const gnowebToken = (t: { realm: string; symbol: string }) => gnowebLink(t.realm, `token/${t.symbol}`)
