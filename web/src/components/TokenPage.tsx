// #/token/<version>/<SYMBOL> — one token: curve progress, stats, trades, graduation (D27),
// and a Buy/Sell box signed with Adena. Data: /api/board?token=…, live quotes from the chain.
import { toast } from './Toast'
import { GraduationProof, RegistryLine } from './Proof'

/** RecordAttestation for mainnet $TAPX (registry/v1), block 2,349,969. */
const MAINNET_TAPX_ATTEST_TX = 'c3b35109d40b9f83cfb046360c035dab0cb4adf67aa2b1d0bc17491b0df70334'
import { apiBoard, IS_MAINNET, NETWORK, txLink } from '../lib/network'
import { chartState, fundPct, holderPct, yRange } from '../lib/display'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { type Lang } from '../i18n'
import { GRADUATE_GAS, buyCalls, connectOnyx, gnokeyCommands, graduateCalls, sellCalls, signAndSend, walletError, withSlippage, type Call } from '../lib/adena'
import { realmAddress } from '../lib/address'
import { type TokenDetail } from '../lib/board'
import { CURVES, fullFund, shownLabel } from '../lib/board'
import { DEMO_V1, EST_GRADUATION_COST, feePotWhenFull, fmt, planGraduation, realReserve } from '../lib/curve'
import { gnotBalance, gnowebLink, quoteBuy, quoteSell, tokenBalance } from '../lib/gno'
import { isSafeImageUrl } from '../lib/image'
import { RPC_TIMEOUT_MS, fetchWithTimeout, isTimeout } from '../lib/net'
import { MATURITY_ON } from '../lib/maturity'
import { Journey, SafetyCard } from './Newbie'
import { parseGnotAmount } from '../lib/tokenmeta'
import { TokenAvatar } from './create/parts'
import { ScoreChip } from './Board'

const GAS_RESERVE = 2_000_000n // keep 2 GNOT for gas

/** Market cap (FDV, GNOT) after each trade, from /api/board's series: SVG, no chart library. */
function CapChart({ series }: { series: number[] }) {
  if (chartState(series) !== 'chart') {
    return (
      <div className="tp-chart-empty">
        <p><strong>No trades yet.</strong></p>
        <p className="hint">The chart starts with the first buy or sell on the curve.</p>
      </div>
    )
  }
  const W = 640
  const H = 220
  const PAD = { l: 56, r: 10, t: 12, b: 22 }
  const { min, max } = yRange(series)
  const span = max - min
  const x = (i: number) => PAD.l + (i / (series.length - 1)) * (W - PAD.l - PAD.r)
  const y = (v: number) => PAD.t + (1 - (v - min) / span) * (H - PAD.t - PAD.b)
  const d = series.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
  const up = series[series.length - 1] >= series[0]
  const ticks = [max, (max + min) / 2, min]
  return (
    <svg className={`tp-chart ${up ? 'up' : 'down'}`} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Market cap from ${series[0].toFixed(2)} to ${series[series.length - 1].toFixed(2)} GNOT over ${series.length - 1} trades`}>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} className="grid" />
          <text x={PAD.l - 6} y={y(t) + 4} textAnchor="end" className="tick">{t.toFixed(t >= 100 ? 0 : 2)}</text>
        </g>
      ))}
      <text x={PAD.l} y={H - 4} className="tick">launch</text>
      <text x={W - PAD.r} y={H - 4} textAnchor="end" className="tick">latest trade</text>
      <path d={`${d} L${x(series.length - 1)} ${H - PAD.b} L${PAD.l} ${H - PAD.b} Z`} className="fill" />
      <path d={d} className="line" fill="none" />
      {series.map((v, i) => <circle key={i} cx={x(i)} cy={y(v)} r="3" className="pt"><title>{`${v.toFixed(2)} GNOT`}</title></circle>)}
    </svg>
  )
}

const short = (a: string) => (a.length > 12 ? `${a.slice(0, 6)}…${a.slice(-4)}` : a)

export function TokenPage({ lang, pro, arg }: { lang: Lang; pro: boolean; arg?: string }) {
  const [ver, symbol] = (arg ?? '').split('/')
  const [d, setD] = useState<TokenDetail | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error' | 'missing'>('loading')
  const [err, setErr] = useState('')
  const [tab, setTab] = useState<'trades' | 'grad'>('trades')

  const load = useCallback(async () => {
    try {
      // #/token/TAPX (no version): open the one launchpad that has it, if exactly one does.
      if (!symbol) {
        const want = (ver ?? '').toUpperCase()
        if (!/^[A-Z][A-Z0-9]{1,9}$/.test(want)) { setState('missing'); return }
        const b = await fetchWithTimeout(apiBoard(), { timeoutMs: RPC_TIMEOUT_MS })
        const rows = b.ok ? ((await b.json()) as { tokens: { symbol: string; version: string }[] }).tokens.filter((x) => x.symbol === want) : []
        if (rows.length === 1) { window.location.replace(`#/token/${rows[0].version}/${want}`); return }
        setState('missing')
        return
      }
      const r = await fetchWithTimeout(apiBoard(`token=${encodeURIComponent(`${ver}.${symbol}`)}`), { timeoutMs: RPC_TIMEOUT_MS })
      if (r.status === 404 || r.status === 400) {
        setState('missing')
        return
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      setD((await r.json()) as TokenDetail)
      setState('ok')
    } catch (e) {
      setErr(isTimeout(e) ? 'The network is slow: over 12 seconds.' : 'Could not load the token.')
      setState('error')
    }
  }, [ver, symbol])
  useEffect(() => {
    const id = setTimeout(load, 0)
    return () => clearTimeout(id)
  }, [load])

  if (state === 'missing') {
    return (
      <section className="token-page" data-mode={pro ? 'pro' : 'newbie'}>
        <a href="#/board" className="back">← Board</a>
        <div className="state-card">
          <h3>No such token</h3>
          <p>{symbol ? `There is no $${symbol} on launchpad ${ver}.` : `No single token $${(ver || '?').toUpperCase()} on this network.`}</p>
          <div className="state-actions"><a className="btn primary" href="#/board">Back to the board</a></div>
        </div>
      </section>
    )
  }
  if (!d) {
    return (
      <section className="token-page" data-mode={pro ? 'pro' : 'newbie'}>
        <a href="#/board" className="back">← Board</a>
        {state === 'error' ? (
          <div className="state-card error" role="alert">
            <h3>Couldn't load this token</h3>
            <p>{err === 'The network is slow: over 12 seconds.' ? err : `The ${NETWORK.name} network is slow right now.`}</p>
            <div className="state-actions">
              <button className="btn primary" onClick={() => { setState('loading'); load() }}>Retry</button>
              <a className="btn" href="#/board">Back to the board</a>
            </div>
          </div>
        ) : (
          <div className="tp-skeleton" aria-busy="true" aria-label="Loading token">
            <div className="tp-head"><span className="skel" style={{ width: 64, height: 64, borderRadius: 14 }} /><span style={{ display: 'grid', gap: 8, flex: 1 }}><span className="skel" style={{ height: 26, width: '40%' }} /><span className="skel" style={{ height: 14, width: '25%' }} /></span></div>
            <span className="skel" style={{ height: 14, borderRadius: 999 }} />
            <div className="tp-stats">{Array.from({ length: 8 }, (_, i) => <span key={i} className="skel" style={{ height: 58 }} />)}</div>
            <span className="skel" style={{ height: 180 }} />
          </div>
        )}
      </section>
    )
  }

  const tk = d.token
  const params = CURVES[tk.curveVersion] ?? DEMO_V1
  const full = fullFund(tk.curveVersion)
  const onCurve = tk.status !== 'graduated'
  const pctText = fundPct(tk.progressBps, tk.reserve)
  const fundText = fmt(full, 0)
  const g = (u: string | bigint, digits = 2) => `${fmt(BigInt(u), digits)} GNOT`
  // D27 preview for a token still on the curve: pot projected as if the rest were bought at once.
  const R = realReserve(params, params.soldOnCurve)
  const potProjected = BigInt(tk.feePot) + (R - BigInt(tk.reserve)) / 99n
  const plan = onCurve ? planGraduation(params, R, potProjected, EST_GRADUATION_COST) : null
  const gr = d.graduation

  const stats: [string, string][] = [
    ['Market cap (FDV)', g(tk.fdv)],
    ['Holders', String(tk.holders)],
    ['Trades', String(tk.trades)],
    ['Supply', '1,000,000,000'],
    ['Bonding fund', g(tk.reserve)],
    ['1% fee pot', g(tk.feePot)],
    ['Creator tax', `${(tk.creatorTaxBps / 100).toFixed(2)}%`],
    ['Volume 24h', tk.volume24h != null ? g(tk.volume24h) : '–'],
  ]

  return (
    <section className="token-page" data-mode={pro ? 'pro' : 'newbie'} aria-labelledby="tp-h">
      <a href="#/board" className="back">← Board</a>
      <div className="tp-head">
        {isSafeImageUrl(tk.imageURI) ? <img className="avatar" src={tk.imageURI} width={64} height={64} alt="" /> : <TokenAvatar symbol={tk.symbol} name={tk.name} size={64} />}
        <div className="tp-title">
          <h2 id="tp-h">{tk.name} <span className="br-sym">${tk.symbol}</span></h2>
          <p className="tp-tags">
            <ScoreChip tk={tk} lang={lang} long />
            {!IS_MAINNET && <span className="tag-testnet">TESTNET</span>}
            <span className="tag-testnet">launchpad {tk.version}</span>
            <span className="muted" title={tk.creator}>by <a href={`#/u/${tk.creator}`}>{short(tk.creator)}</a></span>
            <a href={gnowebLink(tk.realm, `token/${tk.symbol}`)} target="_blank" rel="noreferrer">gnoweb</a>
            <a href={`#/scan/${tk.realm}.${tk.symbol}`}>{'See the score'}</a>
          </p>
          <RegistryLine pkgPath={`${tk.realm}.${tk.symbol}`} tx={IS_MAINNET && tk.symbol === 'TAPX' && tk.version === 'v3' ? MAINNET_TAPX_ATTEST_TX : undefined} />
        </div>
      </div>

      {!pro && <SafetyCard shown={shownLabel(tk, MATURITY_ON)} detailsHref={`#/scan/${tk.realm}.${tk.symbol}`} />}
      {!pro && <Journey status={tk.status} toGraduate={onCurve && BigInt(tk.reserve) < full ? fmt(full - BigInt(tk.reserve), 2) : null} />}

      <div className="tp-curve">
        {onCurve ? (
          <>
            <div className="bar tall" role="progressbar" aria-label="bonding fund" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tk.progressBps / 100}>
              <span style={{ width: tk.progressBps > 0 ? `max(4px, ${tk.progressBps / 100}%)` : 0 }} />
            </div>
            <p><strong>{pctText}</strong>{` of the bonding fund (${fundText} GNOT`}{tk.curveVersion === 'demo-v1' && ', demo, symbolic'}{')'} · {g(tk.reserve)} raised</p>
          </>
        ) : (
          <>
            <div className="bar tall done"><span style={{ width: '100%' }} /></div>
            <p><strong>Graduated · Live on GnoSwap</strong></p>
          </>
        )}
      </div>

      <div className="tp-grid">
        <div className="tp-main">
          <dl className="tp-stats">
            {stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>

          <div className="board-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'trades'} className={tab === 'trades' ? 'on' : ''} onClick={() => setTab('trades')}>{'Trades'}</button>
            <button role="tab" aria-selected={tab === 'grad'} className={tab === 'grad' ? 'on' : ''} onClick={() => setTab('grad')}>{'Graduation (D27)'}</button>
          </div>

          {tab === 'trades' && (
            d.trades == null
              ? <p className="note">{`The ${NETWORK.name} indexer is slow: trade history will show on the next refresh.`}</p>
              : (
                <>
                  <CapChart series={tk.spark ?? []} />
                  {d.trades.length === 0 ? <p className="note">{'No trades yet.'}</p> : (
                    <div className="table-scroll">
                      <table className="tp-trades">
                        <thead><tr><th>{'Time'}</th><th>{'Side'}</th><th>GNOT</th><th>Token</th>{pro && <th>{'Wallet'}</th>}<th>{'Block'}</th>{pro && <th>Tx</th>}</tr></thead>
                        <tbody>
                          {[...d.trades].reverse().slice(0, 50).map((x, i) => (
                            <tr key={i}>
                              <td>{x.t ? new Date(x.t).toLocaleString('en-US', { dateStyle: 'short', timeStyle: 'short' }) : '–'}</td>
                              <td className={x.side}>{x.side === 'buy' ? 'Buy' : 'Sell'}</td>
                              <td>{fmt(BigInt(x.gross), 2)}</td>
                              <td>{fmt(BigInt(x.tokens), 0)}</td>
                              {pro && <td title={x.who}>{x.who ? <a href={`#/u/${x.who}`}>{short(x.who)}</a> : '–'}</td>}
                              <td>{x.height}</td>
                              {pro && <td>{x.hash ? <a href={txLink(x.hash)} target="_blank" rel="noreferrer">gnoscope</a> : '–'}</td>}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  <p className="fine">{tk.curveVersion === 'demo-v1'
                    ? `Chart: market cap (FDV in GNOT) after each trade, from the demo-v1 curve. Demo curve: symbolic numbers.`
                    : `Chart: market cap (FDV in GNOT) after each trade, from the ${tk.curveVersion} curve. ${IS_MAINNET ? 'Real GNOT on Gno.land mainnet.' : 'Testnet GNOT.'}`}</p>
                  {pro && <Holders holders={d.holders} />}
                </>
              )
          )}

          {tab === 'grad' && IS_MAINNET && tk.curveVersion === 'mainnet-v1' && <GraduationProof />}
          {tab === 'grad' && (
            <div className="tp-grad">
              {gr?.done ? (
                <>
                  <p><strong>{'Graduated to GnoSwap'}</strong> · {'block'} {gr.height} · position #{gr.positionId}</p>
                  <p className="kv-line">Pool: <code>{gr.poolPath}</code> · <a href={gnowebLink('gno.land/r/gnoswap/pool')} target="_blank" rel="noreferrer">GnoSwap pool realm</a></p>
                  <table className="funding"><tbody>
                    <tr><td>{'100 GNS cost'}</td><td>{g(gr.costTotal)}</td></tr>
                    <tr><td>{'Paid from fee pot'}</td><td>{g(gr.fromFeePot)}</td></tr>
                    <tr><td>{'Taken from bonding fund'}</td><td>{g(gr.fromBondingFund)}</td></tr>
                    <tr className="em"><td>{'WUGNOT into LP'}</td><td>{g(gr.lpWugnot)}</td></tr>
                    <tr><td>{'LP tokens paired / burned'}</td><td>{fmt(BigInt(gr.lpTokensPaired), 0)} / {fmt(BigInt(gr.lpTokensBurned), 0)}</td></tr>
                  </tbody></table>
                </>
              ) : plan ? (
                <>
                  <p>{'Estimate when the curve is full (100 GNS cost measured 2026-12-09 + 5%):'}</p>
                  <table className="funding"><tbody>
                    <tr><td>{'100 GNS cost'}</td><td>{g(plan.costTotal)}</td></tr>
                    <tr><td>{'Paid from fee pot'}</td><td>{g(plan.fromFeePot)}</td></tr>
                    <tr><td>{'Taken from bonding fund'}</td><td>{g(plan.fromBondingFund)}</td></tr>
                    <tr className="em"><td>{'WUGNOT into LP'}</td><td>{g(plan.lpWugnot)}</td></tr>
                  </tbody></table>
                  <p className="fine">{`Fee pot when full ≈ ${g(feePotWhenFull(params))}.`}</p>
                </>
              ) : <p className="note">{'Launchpad v1 has no graduation.'}</p>}
            </div>
          )}
        </div>

        <TradeBox lang={lang} tk={tk} onDone={load} pro={pro} />
      </div>
    </section>
  )
}

function TradeBox({ lang, tk, onDone, pro = false }: { lang: Lang; tk: TokenDetail['token']; onDone: () => void; pro?: boolean }) {
  const [side, setSide] = useState<'buy' | 'sell'>('buy')
  const [amount, setAmount] = useState('')
  const [addr, setAddr] = useState('')
  const [bal, setBal] = useState<{ gnot: bigint; tok: bigint } | null>(null)
  const [quote, setQuote] = useState<{ out: bigint; charged?: bigint } | null>(null)
  const [qErr, setQErr] = useState('')
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const onCurve = tk.status !== 'graduated'

  const parsed = useMemo(() => (amount.trim() ? parseGnotAmount(amount) : null), [amount]) // 6 decimals for both GNOT and tokens
  const units = parsed?.ok ? parsed.value : 0n

  async function connect() {
    setMsg(null)
    try {
      const a = (await connectOnyx()).address
      setAddr(a)
      const [gnot, tok] = await Promise.all([gnotBalance(a), tokenBalance(tk.realm, tk.symbol, a)])
      setBal({ gnot, tok })
    } catch (e) {
      setMsg({ ok: false, text: walletError(e, lang) })
    }
  }

  // Live quote, debounced.
  useEffect(() => {
    if (units <= 0n || !onCurve) return
    let stale = false
    const id = setTimeout(async () => {
      try {
        if (side === 'buy') {
          const q = await quoteBuy(tk.realm, tk.symbol, addr, units)
          if (!stale) { setQuote({ out: q.tokens, charged: q.gross }); setQErr('') }
        } else {
          const out = await quoteSell(tk.realm, tk.symbol, units)
          if (!stale) { setQuote({ out }); setQErr('') }
        }
      } catch {
        if (!stale) { setQuote(null); setQErr('Could not get a quote (RPC).') }
      }
    }, 350)
    return () => { stale = true; clearTimeout(id) }
  }, [units, side, tk.realm, tk.symbol, addr, onCurve])

  function preset(p: number) {
    if (!bal) return
    const base = side === 'buy' ? (bal.gnot > GAS_RESERVE ? bal.gnot - GAS_RESERVE : 0n) : bal.tok
    const v = p === 100 ? base : (base * BigInt(p)) / 100n
    setAmount((Number(v) / 1e6).toFixed(6).replace(/\.?0+$/, '') || '0')
  }

  async function submit() {
    if (!addr || units <= 0n || !quote || quote.out <= 0n) return
    setBusy(true)
    setMsg(null)
    try {
      const calls = side === 'buy'
        ? buyCalls(tk.realm, await realmAddress(tk.realm), tk.symbol, quote.charged ?? units, withSlippage(quote.out))
        : sellCalls(tk.realm, tk.symbol, units, withSlippage(quote.out))
      const hash = await signAndSend(addr, calls)
      setMsg({ ok: true, text: `${'Transaction sent'}: ${hash}` })
      toast('Transaction sent')
      setAmount('')
      setQuote(null)
      // The tx is in the mempool when Adena answers: read balances and trades again once
      // the next blocks are in (Onyx ≈ 2–5 s per block), not right away.
      const before = bal
      for (const wait of [4000, 4000, 6000]) {
        await new Promise((r) => setTimeout(r, wait))
        const [gnot, tok] = await Promise.all([gnotBalance(addr), tokenBalance(tk.realm, tk.symbol, addr)])
        setBal({ gnot, tok })
        if (!before || tok !== before.tok) break
      }
      onDone()
    } catch (e) {
      setMsg({ ok: false, text: walletError(e, lang) })
    } finally {
      setBusy(false)
    }
  }

  if (!onCurve) {
    return (
      <aside className="tradebox">
        <p>{'This token graduated: trade it on GnoSwap.'}</p>
      </aside>
    )
  }
  if (tk.status === 'full') return <GraduateBox lang={lang} tk={tk} onDone={onDone} pro={pro} />

  const overBal = bal && units > 0n && (side === 'buy' ? units > bal.gnot : units > bal.tok)
  return (
    <aside className="tradebox" aria-label={'Buy / Sell'}>
      <div className="seg" role="radiogroup">
        <button role="radio" aria-checked={side === 'buy'} className={side === 'buy' ? 'on' : ''} onClick={() => { setSide('buy'); setAmount(''); setQuote(null) }}>{'Buy'}</button>
        <button role="radio" aria-checked={side === 'sell'} className={side === 'sell' ? 'on' : ''} onClick={() => { setSide('sell'); setAmount(''); setQuote(null) }}>{'Sell'}</button>
      </div>
      <label className="field">
        <span>{side === 'buy' ? 'GNOT to spend' : `$${tk.symbol} to sell`}</span>
        <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={parsed != null && !parsed.ok} />
      </label>
      {parsed && !parsed.ok && <p className="field-err">{parsed.error[lang]}</p>}
      <div className="presets">
        {[25, 50, 75, 100].map((p) => <button key={p} className="btn small" disabled={!bal} onClick={() => preset(p)}>{p === 100 ? 'Max' : `${p}%`}</button>)}
      </div>
      {bal && <p className="hint">{'Balance'}: {fmt(bal.gnot, 2)} GNOT · {fmt(bal.tok, 0)} ${tk.symbol}{side === 'buy' && ' (2 GNOT kept for gas)'}</p>}
      {units > 0n && quote && (
        <p className="you-get">
          {'You get'} ≈ <strong>{side === 'buy' ? `${fmt(quote.out, 0)} $${tk.symbol}` : `${fmt(quote.out, 4)} WUGNOT`}</strong>
          {side === 'buy' && quote.charged != null && quote.charged < units && <> · {'charged only'} {fmt(quote.charged, 2)} GNOT ({'fills the curve'})</>}
          <span className="hint"> · {'max slippage 1%'}</span>
        </p>
      )}
      {side === 'sell' && <p className="hint">{'Selling pays WUGNOT, unwrapped back to GNOT in the same transaction.'}</p>}
      {qErr && <p className="field-err">{qErr}</p>}
      {overBal && <p className="field-err">{'More than your balance.'}</p>}
      {!addr
        ? <button className="btn primary" onClick={connect}>{'Connect Adena'}</button>
        : <button className="btn primary" disabled={busy || units <= 0n || !quote || quote.out <= 0n || !!overBal} onClick={submit}>
            {busy ? '…' : side === 'buy' ? 'Buy' : 'Sell'}
          </button>}
      {msg && <p className={msg.ok ? 'status' : 'status error'} role="status">{msg.text}</p>}
      {pro && (
        <GnokeyCopy disabled={units <= 0n || !quote || quote.out <= 0n} calls={async () => side === 'buy'
          ? buyCalls(tk.realm, await realmAddress(tk.realm), tk.symbol, quote?.charged ?? units, withSlippage(quote?.out ?? 0n))
          : sellCalls(tk.realm, tk.symbol, units, withSlippage(quote?.out ?? 0n))} />
      )}
      <p className="fine">{`${NETWORK.name} ${IS_MAINNET ? 'mainnet' : 'testnet'}. One Adena signature.`}</p>
    </aside>
  )
}

/** Curve full: anyone can move it to GnoSwap with one signature (D27 pays the 100 GNS pool fee). */
function GraduateBox({ lang, tk, onDone, pro = false }: { lang: Lang; tk: TokenDetail['token']; onDone: () => void; pro?: boolean }) {
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  if (tk.version === 'v1') {
    return <aside className="tradebox"><p>{'The curve is full. Launchpad v1 has no graduation.'}</p></aside>
  }
  async function graduate() {
    setBusy(true)
    setMsg(null)
    try {
      const a = (await connectOnyx()).address
      const hash = await signAndSend(a, graduateCalls(tk.realm, tk.symbol), GRADUATE_GAS)
      setMsg({ ok: true, text: `${'Graduation sent'}: ${hash}` })
      toast('Graduation sent')
      setTimeout(onDone, 8000)
    } catch (e) {
      setMsg({ ok: false, text: walletError(e, lang) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <aside className="tradebox" aria-label={'Graduate'}>
      <p><strong>{'The curve is full.'}</strong> {'Anyone can move it to GnoSwap: the realm swaps for the 100 GNS pool fee (fee pot first, then the bonding fund), creates a 1% pool at the curve’s final price and locks a full-range LP in the realm.'}</p>
      <button className="btn primary" disabled={busy} onClick={graduate}>{busy ? '…' : 'Graduate to GnoSwap'}</button>
      <p className="hint">{'One Adena signature, up to 400 M gas (about 8 GNOT fee). $TAPX used 293 M gas.'}</p>
      {msg && <p className={msg.ok ? 'status' : 'status error'} role="status">{msg.text}</p>}
      {pro && <GnokeyCopy calls={async () => graduateCalls(tk.realm, tk.symbol)} gasWanted={GRADUATE_GAS} />}
    </aside>
  )
}

/** Pro: the same transaction as gnokey commands, for the network this build targets. */
function GnokeyCopy({ calls, gasWanted, disabled = false }: { calls: () => Promise<Call[]>; gasWanted?: number; disabled?: boolean }) {
  const [state, setState] = useState<'idle' | 'copied' | 'error'>('idle')
  return (
    <button type="button" className="btn small copy" disabled={disabled} onClick={async () => {
      try {
        await navigator.clipboard.writeText(gnokeyCommands(await calls(), 'mykey', NETWORK.chainId, NETWORK.gnokeyRemote, gasWanted))
        setState('copied')
        toast('gnokey command copied')
      } catch {
        setState('error')
      }
      setTimeout(() => setState('idle'), 1800)
    }}>{state === 'copied' ? 'Copied' : state === 'error' ? 'Copy failed' : 'Copy gnokey command'}</button>
  )
}

/** Pro: top 10 holders from grc20 Transfer events (hidden when the indexer could not answer). */
function Holders({ holders }: { holders: TokenDetail['holders'] }) {
  if (!holders) return null
  return (
    <div className="tp-holders">
      <h3>Top holders</h3>
      {holders.length === 0 ? <p className="note">No holders yet.</p> : (
        <table className="tp-trades">
          <thead><tr><th>#</th><th>Wallet</th><th>Tokens</th><th>% of supply</th></tr></thead>
          <tbody>
            {holders.map((h, i) => (
              <tr key={h.address}>
                <td>{i + 1}</td>
                <td title={h.address}><a href={`#/u/${h.address}`}>{short(h.address)}</a></td>
                <td>{fmt(BigInt(h.balance), 0)}</td>
                <td>{holderPct(h.pctBps, h.balance)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <p className="fine">From grc20 Transfer events on the indexer, wallet-to-wallet transfers included.</p>
    </div>
  )
}
