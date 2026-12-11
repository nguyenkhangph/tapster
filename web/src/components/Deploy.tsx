import { useState } from 'react'
import type { Lang } from '../i18n'
import { connect } from '../lib/adena'
import { ONYX, listFiles } from '../lib/gno'
import { deployPackages, type DeployPkg } from '../lib/packages'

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
  const res = await (window.adena as unknown as { DoContract: (tx: unknown) => Promise<{ status: string; message?: string; type?: string; data?: { hash?: string } }> }).DoContract({
    messages: [
      {
        type: '/vm.m_addpkg',
        value: { creator: addr, deposit: '', package: { name: p.name, path: p.path, files: p.files } },
      },
    ],
    gasFee: 10_000_000,
    gasWanted: 200_000_000,
  })
  if (res.status !== 'success') throw new Error(res.message || res.type || 'rejected')
  return res.data?.hash ?? ''
}

export function Deploy({ lang }: { lang: Lang }) {
  const [addr, setAddr] = useState('')
  const [chain, setChain] = useState('')
  const [rows, setRows] = useState<Record<string, Row>>({})
  const [err, setErr] = useState('')
  const pkgs = addr ? deployPackages(addr) : []
  const vi = lang === 'vi'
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
      <h2 id="deploy-h">{vi ? 'Deploy Tapster lên Onyx' : 'Deploy Tapster to Onyx'}</h2>
      <p className="hint">
        {vi
          ? 'Mỗi gói là một lần ký Adena (/vm.m_addpkg), deploy dưới namespace địa chỉ của bạn, theo thứ tự /p trước /r. Onyx đỗ gói chờ duyệt ("inert"), nên chờ gói trước "live" rồi mới deploy gói sau.'
          : 'One Adena signature per package (/vm.m_addpkg), under your address namespace, /p before /r. Onyx parks packages until enabled ("inert"), so wait for each to be live before the next.'}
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
          {vi ? 'Kết nối Adena' : 'Connect Adena'}
        </button>
      ) : (
        <p>
          <code>{addr}</code> · {chain}
          {chain && chain !== ONYX.chainId && (
            <strong className="status error"> {vi ? ' Đổi mạng Adena sang onyx-1.' : ' Switch Adena to onyx-1.'}</strong>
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
                    {DEPS[p.rel] && <div className="ev">{vi ? 'Cần live trước: ' : 'Needs live first: '}{DEPS[p.rel]}</div>}
                    <div className="ev">{p.files.map((f) => f.name).join(', ')}</div>
                    {r.info && <div className="ev">{r.state}: <code>{r.info}</code></div>}
                  </td>
                  <td className="pts">
                    <button className="btn small" disabled={r.state === 'sending' || r.state === 'live'} onClick={() => deploy(p)}>
                      {r.state === 'error' ? (vi ? 'Thử lại' : 'Retry') : 'Deploy'}
                    </button>{' '}
                    <button className="btn small ghost" onClick={() => check(p)}>{vi ? 'Kiểm tra' : 'Check'}</button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      )}
      {launchpad && (
        <>
          <h3>{vi ? 'Sau khi deploy xong' : 'After deploying'}</h3>
          <p className="hint">{vi ? 'Đặt hai biến này trong Vercel rồi redeploy để bật nút ký:' : 'Set these in Vercel and redeploy to enable signing:'}</p>
          <pre>{`VITE_TAPSTER_LAUNCHPAD=${launchpad}\nVITE_TAPSTER_REGISTRY=${registry}\nVITE_TAPSTER_TOKENMETA=${tokenmeta}`}</pre>
        </>
      )}
      <p className="hint"><a href={ONYX.faucet} target="_blank" rel="noreferrer">{vi ? 'Xin GNOT test' : 'Get test GNOT'}</a> · <a href="https://gpas.onyx.testnets.gno.land/" target="_blank" rel="noreferrer">{vi ? 'Trạng thái duyệt gói' : 'Package approval status'}</a></p>
    </section>
  )
}
