// One place for the network the web app talks to. Every value comes from a VITE_* build
// variable and defaults to the Onyx testnet, so moving to Gno.land mainnet (gnoland-1)
// is a change of environment variables only. Package paths stay in VITE_TAPSTER_*.
//
// Server side (/api/board) reads ONYX_RPC, ONYX_RPC_FALLBACK and ONYX_INDEXER.

const env = (import.meta.env ?? {}) as Record<string, string | undefined>
const pick = (key: string, fallback: string) => (env[key] && env[key]!.trim()) || fallback

const CHAIN_ID = pick('VITE_CHAIN_ID', 'onyx-1')

/** Defaults per chain; any VITE_* variable still overrides one value. */
const DEFAULTS = CHAIN_ID === 'gnoland-1'
  ? {
      name: 'Gno.land',
      rpc: 'https://rpc.gno.land:443',
      rpcFallback: 'https://rpc.gno.land:443',
      gnokeyRemote: 'https://rpc.gno.land:443',
      gnoweb: 'https://gno.land',
      faucet: '', // mainnet has no faucet
      explorerNetwork: '', // gnoscope's default network is mainnet
    }
  : {
      name: 'Onyx',
      rpc: 'https://rpc.onyx.testnets.gno.land:443',
      // Used when the main RPC answers 5xx or cannot be reached (it returned 502 on 11/12).
      rpcFallback: 'https://gno-onyx-rpc.bonynode.online',
      // -remote for copied gnokey commands (the main Onyx RPC hung on queries from 11/12).
      gnokeyRemote: 'https://gno-onyx-rpc.bonynode.online',
      gnoweb: 'https://onyx.testnets.gno.land',
      faucet: 'https://faucet.gno.land',
      explorerNetwork: 'onyx',
    }

export const NETWORK = {
  /** Chain id Adena must be on, and the -chainid of gnokey commands. */
  chainId: CHAIN_ID,
  /** Human name for messages ("Switch Adena to …"). */
  name: pick('VITE_NETWORK_NAME', DEFAULTS.name),
  rpc: pick('VITE_RPC', DEFAULTS.rpc),
  rpcFallback: pick('VITE_RPC_FALLBACK', DEFAULTS.rpcFallback),
  gnokeyRemote: pick('VITE_GNOKEY_REMOTE', DEFAULTS.gnokeyRemote),
  gnoweb: pick('VITE_GNOWEB', DEFAULTS.gnoweb),
  /** Empty on mainnet: the faucet link is hidden. */
  faucet: pick('VITE_FAUCET', DEFAULTS.faucet),
  /** gnoscope network name, for transaction links; empty = gnoscope's default (mainnet). */
  explorerNetwork: pick('VITE_EXPLORER_NETWORK', DEFAULTS.explorerNetwork),
}

export const IS_MAINNET = NETWORK.chainId === 'gnoland-1'

/** gnoscope link for a transaction hash (hex, 64 chars). */
export function txLink(hashHex: string): string {
  const q = NETWORK.explorerNetwork ? `?network=${encodeURIComponent(NETWORK.explorerNetwork)}` : ''
  return `https://gnoscope.com/tx/${hashHex}${q}`
}

/** Indexer hashes are base64; gnoscope wants hex. */
export function b64ToHex(b64: string): string {
  try {
    return Array.from(atob(b64), (c) => c.charCodeAt(0).toString(16).padStart(2, '0')).join('')
  } catch {
    return ''
  }
}
