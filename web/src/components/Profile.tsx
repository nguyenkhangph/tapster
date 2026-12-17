// #/u/<address>: one wallet's Tapster holdings, activity, launches and creator fees.
// Data: /api/board (+ ?token= for each token's trades) and live BalanceOf / QuoteSell reads.
import { useEffect, useState } from 'react'
import type { Lang } from '../i18n'
import type { BoardToken, TokenDetail } from '../lib/board'
import { fmt } from '../lib/curve'
import { fundPct } from '../lib/display'
import { quoteSell, tokenBalance } from '../lib/gno'
import { fetchWithTimeout, RPC_TIMEOUT_MS } from '../lib/net'
import { apiBoard, NETWORK, txLink } from '../lib/network'
import { activityOf, creatorFees, launchesOf } from '../lib/profile'
import { isAddress } from '../lib/route'
import { ScoreChip } from './Board'

type Tab = 'holdings' | 'activity' | 'launches' | 'fees'
type Holding = { token: BoardToken; balance: bigint; value: bigint | null }

const short = (a: string) => `${a.slice(0, 8)}…${a.slice(-4)}`
const tokenHref = (t: BoardToken) => `#/token/${t.version}/${t.symbol}`
const when = (t: number | null) => (t ? new Date(t).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }) : '–')

export function Profile({ address, pro }: { lang: Lang; pro: boolean; address: string }) {
  const ok = isAddress(address)
  const [tab, setTab] = useState<Tab>('activity')
  const [tokens, setTokens] = useState<BoardToken[] | null>(null)
  const [details, setDetails] = useState<Map<string, TokenDetail>>(new Map())
  const [holdings, setHoldings] = useState<Holding[] | null>(null)
  const [err, setErr] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    if (!ok) return
    let gone = false
    ;(async () => {
      try {
        const r = await fetchWithTimeout(apiBoard(), { timeoutMs: RPC_TIMEOUT_MS })
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        const list = ((await r.json()) as { tokens: BoardToken[] }).tokens
        if (gone) return
        setTokens(list)
        // Trades of every token (a handful): who traded, and the creator fee of each trade.
        const ds = await Promise.all(list.map(async (t) => {
          try {
            const x = await fetchWithTimeout(apiBoard(`token=${t.version}.${t.symbol}`), { timeoutMs: RPC_TIMEOUT_MS })
            return x.ok ? [t.key, (await x.json()) as TokenDetail] as const : null
          } catch {
            return null
          }
        }))
        if (gone) return
        setDetails(new Map(ds.filter((x): x is readonly [string, TokenDetail] => x != null)))
        // Balances straight from the chain; value while the token is still on the curve.
        const hs = await Promise.all(list.map(async (t): Promise<Holding | null> => {
          try {
            const balance = await tokenBalance(t.realm, t.symbol, address)
            if (balance <= 0n) return null
            const value = t.status === 'bonding' ? await quoteSell(t.realm, t.symbol, balance).catch(() => null) : null
            return { token: t, balance, value }
          } catch {
            return null
          }
        }))
        if (!gone) setHoldings(hs.filter((h): h is Holding => h != null))
      } catch {
        if (!gone) setErr(`Could not load data from the ${NETWORK.name} network. Try again in a moment.`)
      }
    })()
    return () => { gone = true }
  }, [address, ok])

  if (!ok) {
    return (
      <section className="token-page profile">
        <div className="state-card">
          <h3>Not a Gno address</h3>
          <p>A profile address starts with g1 and has 40 characters.</p>
          <div className="state-actions"><a className="btn primary" href="#/board">Back to the board</a></div>
        </div>
      </section>
    )
  }

  const launches = tokens ? launchesOf(tokens, address) : []
  const activity = tokens ? activityOf(tokens, details, address) : []
  const fees = tokens ? creatorFees(tokens, details, address) : []
  const loading = tokens == null && !err

  return (
    <section className="token-page profile" aria-labelledby="profile-h">
      <a href="#/board" className="back">← Board</a>
      <div className="tp-head">
        <div>
          <h1 id="profile-h" title={address}>{short(address)}</h1>
          <p className="muted">
            <button className="btn small" onClick={() => { navigator.clipboard?.writeText(address).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }, () => undefined) }}>
              {copied ? 'Copied' : 'Copy address'}
            </button>
            {' '}<span className="tag-testnet">{NETWORK.name}</span>
          </p>
        </div>
      </div>
      {err && <p className="status error" role="alert">{err}</p>}

      <div className="board-tabs" role="tablist" aria-label="Profile sections">
        {([['holdings', 'Holdings'], ['activity', 'Activity'], ['launches', 'Launches'], ['fees', 'Creator fees']] as [Tab, string][]).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? 'on' : ''} onClick={() => setTab(id)}>{label}</button>
        ))}
      </div>

      {loading && <p className="note" aria-busy="true">Loading…</p>}

      {!loading && tab === 'holdings' && (
        holdings == null ? <p className="note" aria-busy="true">Reading balances from the chain…</p>
          : holdings.length === 0 ? <p className="note">This wallet holds no Tapster tokens.</p>
            : (
              <div className="table-scroll">
                <table className="tp-trades">
                  <thead><tr><th>Token</th><th>Balance</th><th>Value if sold now</th></tr></thead>
                  <tbody>
                    {holdings.map((h) => (
                      <tr key={h.token.key}>
                        <td><a href={tokenHref(h.token)}>${h.token.symbol}</a></td>
                        <td>{fmt(h.balance, 6)}</td>
                        <td>{h.value != null ? `≈ ${fmt(h.value, 4)} GNOT (QuoteSell)` : h.token.status === 'graduated' ? 'on GnoSwap' : '–'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
      )}

      {!loading && tab === 'activity' && (
        activity.length === 0 ? <p className="note">No Tapster activity for this wallet yet.</p> : (
          <div className="table-scroll">
            <table className="tp-trades">
              <thead><tr><th>Time</th><th>Event</th><th>Token</th><th>GNOT</th><th>Tokens</th><th>Block</th><th>Tx</th></tr></thead>
              <tbody>
                {activity.map((a, i) => (
                  <tr key={i}>
                    <td>{when(a.t)}</td>
                    <td className={a.kind === 'Buy' ? 'buy' : a.kind === 'Sell' ? 'sell' : ''}>{a.kind}</td>
                    <td><a href={tokenHref(a.token)}>${a.token.symbol}</a></td>
                    <td>{a.gross ? fmt(BigInt(a.gross), 2) : '–'}</td>
                    <td>{a.tokens ? fmt(BigInt(a.tokens), 0) : '–'}</td>
                    <td>{a.height ?? '–'}</td>
                    <td>{a.hash ? <a href={txLink(a.hash)} target="_blank" rel="noreferrer">gnoscope</a> : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {!loading && tab === 'launches' && (
        launches.length === 0 ? <p className="note">This wallet has not launched a token on Tapster.</p> : (
          <div className="table-scroll">
            <table className="tp-trades">
              <thead><tr><th>Token</th><th>Score</th><th>Bonding fund</th><th>Status</th></tr></thead>
              <tbody>
                {launches.map((t) => (
                  <tr key={t.key}>
                    <td><a href={tokenHref(t)}>{t.name} (${t.symbol})</a></td>
                    <td><ScoreChip tk={t} lang="en" /></td>
                    <td>{t.status === 'graduated' ? '100%' : fundPct(t.progressBps, t.reserve)}</td>
                    <td>{t.status === 'graduated' ? 'Live on GnoSwap' : t.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      )}

      {!loading && tab === 'fees' && (
        fees.length === 0 ? <p className="note">No launched tokens, so no creator fees.</p> : (
          <>
            <div className="table-scroll">
              <table className="tp-trades">
                <thead><tr><th>Token</th><th>Creator tax</th><th>Trades</th><th>Creator fees received</th></tr></thead>
                <tbody>
                  {fees.map((f) => (
                    <tr key={f.token.key}>
                      <td><a href={tokenHref(f.token)}>${f.token.symbol}</a></td>
                      <td>{(f.taxBps / 100).toFixed(2)}%</td>
                      <td>{f.trades}</td>
                      <td>{fmt(f.total, 6)} GNOT</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="fine">There is no Claim button: the creator fee is paid straight to the creator wallet on every buy and sell. Buy fees come from each Buy event; sell fees are gross − net − the 1% platform fee.</p>
          </>
        )
      )}
      {pro && tokens && <p className="fine">{`Read from ${NETWORK.name}: /api/board (chain + indexer) and live BalanceOf / QuoteSell.`}</p>}
    </section>
  )
}
