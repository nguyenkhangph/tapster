// Adena wallet (https://docs.adena.app). The user always signs; Tapster never
// holds keys. Several MsgCalls are bundled in one DoContract signature.

type AdenaResponse<T = unknown> = { status: string; type: string; message?: string; data?: T }

type Adena = {
  AddEstablish: (name: string) => Promise<AdenaResponse>
  GetAccount: () => Promise<AdenaResponse<{ address: string; chainId: string }>>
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
  if (!window.adena) throw new Error('ADENA_MISSING')
  await window.adena.AddEstablish('Tapster')
  const acc = await window.adena.GetAccount()
  if (!acc.data) throw new Error(acc.message || 'Adena: no account')
  return { address: acc.data.address, chainId: acc.data.chainId }
}

export type Call = { pkg: string; func: string; args: string[]; send?: string }

export const msgCall = (caller: string, c: Call) => ({
  type: '/vm.m_call',
  value: { caller, send: c.send ?? '', pkg_path: c.pkg, func: c.func, args: c.args },
})

export async function signAndSend(caller: string, calls: Call[], gasWanted = 50_000_000) {
  if (!window.adena) throw new Error('ADENA_MISSING')
  const res = await window.adena.DoContract({
    messages: calls.map((c) => msgCall(caller, c)),
    gasFee: 1_000_000,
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
export function gnokeyCommands(calls: Call[], key = 'mykey', chainId = 'onyx-1', remote = 'https://rpc.onyx.testnets.gno.land:443') {
  return calls
    .map((c) =>
      [
        `gnokey maketx call -pkgpath "${c.pkg}" -func "${c.func}"`,
        ...c.args.map((a) => `-args "${a.replace(/"/g, '\\"')}"`),
        c.send ? `-send "${c.send}"` : '',
        `-gas-fee 1000000ugnot -gas-wanted 50000000 -broadcast -chainid ${chainId} -remote ${remote} ${key}`,
      ]
        .filter(Boolean)
        .join(' \\\n  '),
    )
    .join('\n\n')
}
