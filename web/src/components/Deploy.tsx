import { NETWORK } from '../lib/network'
import { useState } from 'react'
import type { Lang } from '../i18n'
import { connect } from '../lib/adena'
import { ONYX, listFiles } from '../lib/gno'
import { deployPackages, maxDepositFor, type DeployPkg } from '../lib/packages'
import { IS_MAINNET } from '../lib/network'

const DEPS: Record<string, string> = {
  'p/tapster/taxpolicy/v0': 'fees',
  'r/tapster/registry/v1': 'score',
  'r/tapster/launchpad/v1': 'curve, fees, taxpolicy, antisnipe, score',
  'r/tapster/consumer': 'registry',
  'r/tapster/launchpad/v2': 'curve, fees, taxpolicy, antisnipe, score (+ GnoSwap on-chain)',
  'r/tapster/launchpad/v3': 'same as v2, plus strict symbol / name / link checks',
  'r/tapster/tokenmeta/v1': 'launchpad/v3 (token description + image hash, display only)',
  'r/tapster/samples/mooncat': 'none — deliberately dangerous SAMPLE for the scanner demo',
}

type Row = { state: 'todo' | 'sending' | 'sent' | 'live' | 'error'; info?: string }

async function addpkg(addr: string, p: DeployPkg): Promise<string> {
  if (!window.adena) throw new Error('Adena not found')
  // Adena signs on whatever network it is set to: refuse anything but this build's chain.
  const net = await (window.adena as unknown as { GetNetwork: () => Promise<{ data?: { chainId?: string } }> }).GetNetwork()
  const chainId = net?.data?.chainId ?? ''
  if (chainId !== NETWORK.chainId) throw new Error(`Adena is on ${chainId || 'an unknown network'}: switch it to ${NETWORK.chainId} first`)
  const res = await (window.adena as unknown as { DoContract: (tx: unknown) => Promise<{ status: string; message?: string; type?: string; data?: { hash?: string } }> }).DoContract({
    messages: [
      {
        type: '/vm.m_addpkg',
        // Mainnet: max_deposit makes the chain refuse the transaction rather than lock more
        // than the cap. Onyx keeps the message that deployed the testnet packages.
        value: IS_MAINNET
          ? { creator: addr, package: { name: p.name, path: p.path, files: p.files }, send: '', max_deposit: `${maxDepositFor(p.rel)}ugnot` }
          : { creator: addr, deposit: '', package: { name: p.name, path: p.path, files: p.files } },
      },
    ],
    // Mainnet gas price is 1 ugnot per 1000 gas: 0.4 GNOT is twice the minimum for 200M gas.
    gasFee: IS_MAINNET ? 400_000 : 10_000_000,
    gasWanted: 200_000_000,
  })
  if (res.status !== 'success') throw new Error(res.message || res.type || 'rejected')
  return res.data?.hash ?? ''
}

export function Deploy(_props: { lang: Lang }) {
  const [addr, setAddr] = useState('')
  const [chain, setChain] = useState('')
  const [rows, setRows] = useState<Record<string, Row>>({})
  const [err, setErr] = useState('')
  const pkgs = addr ? deployPackages(addr) : []
  const set = (rel: string, r: Row) => setRows((s) => ({ ...s, [rel]: r }))

  async function check(p: DeployPkg) {
    try {
      const files = await listFiles(p.path)
      if (files.length) set(p.rel, { state: 'live', info: `${files.length} files on-chain` })
    } catch {
      /* not live yet */
    }
  }

  async function deploy(p: DeployPkg) {
    set(p.rel, { state: 'sending' })
    try {
      const hash = await addpkg(addr, p)
      set(p.rel, { state: 'sent', info: hash })
    } catch (e) {
      set(p.rel, { state: 'error', info: (e as Error).message })
    }
  }

  const launchpad = pkgs.find((p) => p.rel.includes('launchpad/v3'))?.path
  const registry = pkgs.find((p) => p.rel.includes('registry'))?.path
  const tokenmeta = pkgs.find((p) => p.rel.includes('tokenmeta'))?.path

  return (
    <section className="create" aria-labelledby="deploy-h">
      <h2 id="deploy-h">{`Deploy Tapster to ${NETWORK.name}`}</h2>
      {IS_MAINNET && (
        <p className="badge-demo" role="note">
          {'Gno.land mainnet: real GNOT. Measured cost for all 8 packages: 15.05 GNOT storage deposit + 0.4 GNOT gas fee each (3.2 GNOT). Each deposit is capped; deploy in order, one at a time.'}
        </p>
      )}
      <p className="hint">
        {'One Adena signature per package (/vm.m_addpkg), under your address namespace, /p before /r. Wait for each package to be live before the next.'}{IS_MAINNET
          ? ' Mainnet GPAS reviews new packages and enables them about an hour after they pass.'
          : ' (Onyx parks new packages until they are enabled.)'}
      </p>
      {!addr ? (
        <button
          className="btn primary"
          onClick={async () => {
            setErr('')
            try {
              const a = await connect()
              setAddr(a.address)
              setChain(a.chainId)
            } catch (e) {
              setErr((e as Error).message)
            }
          }}
        >
          {'Connect Adena'}
        </button>
      ) : (
        <p>
          <code>{addr}</code> · {chain}
          {chain && chain !== ONYX.chainId && (
            <strong className="status error"> {` Switch Adena to ${ONYX.chainId}.`}</strong>
          )}
        </p>
      )}
      {err && <p className="status error">{err}</p>}
      {pkgs.length > 0 && (
        <table className="findings">
          <tbody>
            {pkgs.map((p, i) => {
              const r = rows[p.rel] ?? { state: 'todo' }
              return (
                <tr key={p.rel}>
                  <td>{i + 1}</td>
                  <td>
                    <code>{p.path}</code>
                    {DEPS[p.rel] && <div className="ev">{'Needs live first: '}{DEPS[p.rel]}</div>}
                    <div className="ev">{p.files.map((f) => f.name).join(', ')}</div>
                    {maxDepositFor(p.rel) > 0 && <div className="ev">{`Max deposit ${(maxDepositFor(p.rel) / 1e6).toFixed(2)} GNOT`}</div>}
                    {r.info && <div className="ev">{r.state}: <code>{r.info}</code></div>}
                  </td>
                  <td className="pts">
                    <button className="btn small" disabled={r.state === 'sending' || r.state === 'live'} onClick={() => deploy(p)}>
                      {r.state === 'error' ? 'Retry' : 'Deploy'}
                    </button>{' '}
                    <button className="btn small ghost" onClick={() => check(p)}>{'Check'}</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {launchpad && (
        <>
          <h3>{'After deploying'}</h3>
          <p className="hint">{'Set these in Vercel and redeploy to enable signing:'}</p>
          <pre>{`VITE_TAPSTER_LAUNCHPAD=${launchpad}\nVITE_TAPSTER_REGISTRY=${registry}\nVITE_TAPSTER_TOKENMETA=${tokenmeta}`}</pre>
        </>
      )}
      {IS_MAINNET
        ? <p className="hint"><a href="https://gpas.gno.land/" target="_blank" rel="noreferrer">{'Package approval status (GPAS)'}</a></p>
        : ONYX.faucet && <p className="hint"><a href={ONYX.faucet} target="_blank" rel="noreferrer">{'Get test GNOT'}</a> · <a href="https://gpas.onyx.testnets.gno.land/" target="_blank" rel="noreferrer">{'Package approval status'}</a></p>}
    </section>
  )
}
