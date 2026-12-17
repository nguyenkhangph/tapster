// Adena wallet (https://docs.adena.app). The user always signs; Tapster never
// holds keys. Several MsgCalls are bundled in one DoContract signature.
import { IS_MAINNET, NETWORK, READ_ONLY } from './network'

type AdenaResponse<T = unknown> = { status: string; type: string; message?: string; data?: T }

type Adena = {
  AddEstablish: (name: string) => Promise<AdenaResponse>
  GetAccount: () => Promise<AdenaResponse<{ address: string; chainId?: string }>>
  GetNetwork?: () => Promise<AdenaResponse<{ chainId?: string }>>
  DoContract: (tx: {
    messages: { type: string; value: Record<string, unknown> }[]
    gasFee: number
    gasWanted: number
    memo?: string
  }) => Promise<AdenaResponse<{ hash: string }>>
}

declare global {
  interface Window {
    adena?: Adena
  }
}

export const hasAdena = () => typeof window !== 'undefined' && !!window.adena

export async function connect(): Promise<{ address: string; chainId: string }> {
  if (READ_ONLY) throw new Error('READ_ONLY')
  if (!window.adena) throw new Error('ADENA_MISSING')
  await window.adena.AddEstablish('Tapster')
  const acc = await window.adena.GetAccount()
  if (!acc.data) throw new Error(acc.message || 'Adena: no account')
  // Newer Adena builds leave chainId out of GetAccount: ask GetNetwork instead.
  let chainId = acc.data.chainId ?? ''
  if (!chainId && window.adena.GetNetwork) chainId = (await window.adena.GetNetwork()).data?.chainId ?? ''
  return { address: acc.data.address, chainId }
}

/** B09: Tapster only signs on Onyx. */
export const EXPECTED_CHAIN = NETWORK.chainId
export async function connectOnyx(): Promise<{ address: string; chainId: string }> {
  const a = await connect()
  if (a.chainId !== EXPECTED_CHAIN) throw new Error(`WRONG_CHAIN:${a.chainId}`)
  return a
}

/** Human message for errors from connect/connectOnyx/signAndSend. */
export function walletError(e: unknown, _lang: 'en' = 'en'): string {
  const m = (e as Error)?.message ?? String(e)
  if (m === 'READ_ONLY') return `Viewing ${NETWORK.name} read-only. Switch to mainnet to trade.`
  if (m === 'ADENA_MISSING') return 'Adena wallet not found. Install the Adena extension and reload.'
  if (m.startsWith('WRONG_CHAIN:')) {
    const c = m.slice(12) || '?'
    return `Your wallet is on ${c}. Switch Adena to ${NETWORK.name} (${EXPECTED_CHAIN}), then press Retry.`
  }
  return m
}

export type Call = { pkg: string; func: string; args: string[]; send?: string }

export const msgCall = (caller: string, c: Call) => ({
  type: '/vm.m_call',
  value: { caller, send: c.send ?? '', pkg_path: c.pkg, func: c.func, args: c.args },
})

/**
 * Fee for a call. Onyx: 0.02 ugnot per gas unit (1 GNOT for 50 M gas).
 * Mainnet: the minimum is 1 ugnot per 1000 gas; pay twice that (0.1 GNOT for 50 M gas).
 */
export function gasFeeFor(gasWanted: number, mainnet = IS_MAINNET): number {
  return mainnet ? Math.max(100_000, Math.ceil(gasWanted / 500)) : Math.max(1_000_000, Math.ceil(gasWanted / 50))
}

export async function signAndSend(caller: string, calls: Call[], gasWanted = 50_000_000) {
  if (READ_ONLY) throw new Error('READ_ONLY')
  if (!window.adena) throw new Error('ADENA_MISSING')
  const res = await window.adena.DoContract({
    messages: calls.map((c) => msgCall(caller, c)),
    gasFee: gasFeeFor(gasWanted),
    gasWanted,
  })
  if (res.status !== 'success') throw new Error(res.message || res.type)
  return res.data?.hash ?? ''
}

export const WUGNOT = 'gno.land/r/gnoland/wugnot'

/** wrap → approve → launch (+ dev buy), one signature (plan A, spec 8.1). */
export function launchCalls(launchpad: string, launchpadAddr: string, o: {
  name: string; symbol: string; image: string; x: string; telegram: string; website: string
  taxBps: number; devBuyUgnot: bigint; demo: boolean
}): Call[] {
  const calls: Call[] = []
  if (o.devBuyUgnot > 0n) {
    calls.push({ pkg: WUGNOT, func: 'Deposit', args: [], send: `${o.devBuyUgnot}ugnot` })
    calls.push({ pkg: WUGNOT, func: 'Approve', args: [launchpadAddr, o.devBuyUgnot.toString()] })
  }
  calls.push({
    pkg: launchpad,
    func: 'LaunchToken',
    args: [o.name, o.symbol, o.image, o.x, o.telegram, o.website, String(o.taxBps), o.devBuyUgnot.toString(), String(o.demo)],
  })
  return calls
}

/** The same bundle as a gnokey command list for Pro users. */
export function gnokeyCommands(calls: Call[], key = 'mykey', chainId = NETWORK.chainId, remote = NETWORK.gnokeyRemote, gasWanted = 50_000_000) {
  return calls
    .map((c) =>
      [
        `gnokey maketx call -pkgpath "${c.pkg}" -func "${c.func}"`,
        ...c.args.map((a) => `-args "${a.replace(/"/g, '\\"')}"`),
        c.send ? `-send "${c.send}"` : '',
        `-gas-fee ${gasFeeFor(gasWanted, chainId === 'gnoland-1')}ugnot -gas-wanted ${gasWanted} -broadcast -chainid ${chainId} -remote ${remote} ${key}`,
      ]
        .filter(Boolean)
        .join(' \\\n  '),
    )
    .join('\n\n')
}

/** Buy on the curve, one signature: wrap GNOT → approve the launchpad → Buy with a slippage floor. */
export function buyCalls(realm: string, realmAddr: string, symbol: string, grossUgnot: bigint, minTokensOut: bigint): Call[] {
  return [
    { pkg: WUGNOT, func: 'Deposit', args: [], send: `${grossUgnot}ugnot` },
    { pkg: WUGNOT, func: 'Approve', args: [realmAddr, grossUgnot.toString()] },
    { pkg: realm, func: 'Buy', args: [symbol, grossUgnot.toString(), minTokensOut.toString()] },
  ]
}

/** Sell back to the curve (tokens live in the launchpad ledger: no approve), then unwrap the WUGNOT received. */
export function sellCalls(realm: string, symbol: string, tokenUnits: bigint, minWugnotOut: bigint): Call[] {
  const calls: Call[] = [{ pkg: realm, func: 'Sell', args: [symbol, tokenUnits.toString(), minWugnotOut.toString()] }]
  if (minWugnotOut > 0n) calls.push({ pkg: WUGNOT, func: 'Withdraw', args: [minWugnotOut.toString()] })
  return calls
}

/** Graduation used 292,969,552 gas for $TAPX (swap 100 GNS + CreatePool + position.Mint): 400 M leaves room. */
export const GRADUATE_GAS = 400_000_000

/** Anyone can graduate a full curve; 0 = let the realm cap the GNS swap at the live quote + 5%. */
export function graduateCalls(realm: string, symbol: string): Call[] {
  return [{ pkg: realm, func: 'Graduate', args: [symbol, '0'] }]
}

/** 1% slippage floor. */
export const withSlippage = (x: bigint, bps = 100n) => (x * (10_000n - bps)) / 10_000n
