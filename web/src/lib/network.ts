// One place for the network the web app talks to. Every value comes from a VITE_* build
// variable and defaults to the Onyx testnet, so moving to Gno.land mainnet (gnoland-1)
// is a change of environment variables only. Package paths stay in VITE_TAPSTER_*.
//
// Server side (/api/board) reads ONYX_RPC, ONYX_RPC_FALLBACK and ONYX_INDEXER.

const env = (import.meta.env ?? {}) as Record<string, string | undefined>
const pick = (key: string, fallback: string) => (env[key] && env[key]!.trim()) || fallback

export const NETWORK = {
  /** Chain id Adena must be on, and the -chainid of gnokey commands. */
  chainId: pick('VITE_CHAIN_ID', 'onyx-1'),
  /** Human name for messages ("Switch Adena to …"). */
  name: pick('VITE_NETWORK_NAME', 'Onyx'),
  rpc: pick('VITE_RPC', 'https://rpc.onyx.testnets.gno.land:443'),
  /** Used when the main RPC answers 5xx or cannot be reached (it returned 502 on 11/12). */
  rpcFallback: pick('VITE_RPC_FALLBACK', 'https://gno-onyx-rpc.bonynode.online'),
  /** -remote for copied gnokey commands (the main Onyx RPC hung on queries from 11/12). */
  gnokeyRemote: pick('VITE_GNOKEY_REMOTE', 'https://gno-onyx-rpc.bonynode.online'),
  gnoweb: pick('VITE_GNOWEB', 'https://onyx.testnets.gno.land'),
  faucet: pick('VITE_FAUCET', 'https://faucet.gno.land'),
  /** gnoscope network name, for transaction links. */
  explorerNetwork: pick('VITE_EXPLORER_NETWORK', 'onyx'),
}

export const IS_MAINNET = NETWORK.chainId === 'gnoland-1'

/** gnoscope link for a transaction hash (hex, 64 chars). */
export function txLink(hashHex: string): string {
  return `https://gnoscope.com/tx/${hashHex}?network=${encodeURIComponent(NETWORK.explorerNetwork)}`
}

/** Indexer hashes are base64; gnoscope wants hex. */
export function b64ToHex(b64: string): string {
  try {
    return Array.from(atob(b64), (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
  } catch {
    return ''
  }
}
