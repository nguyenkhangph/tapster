// #/token/<version>/<SYMBOL> — one token: curve progress, stats, trades, graduation (D27),
// and a Buy/Sell box signed with Adena. Data: /api/board?token=…, live quotes from the chain.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { type Lang } from '../i18n'
import { GRADUATE_GAS, buyCalls, connectOnyx, graduateCalls, sellCalls, signAndSend, walletError, withSlippage } from '../lib/adena'
import { realmAddress } from '../lib/address'
import { type TokenDetail } from '../lib/board'
import { CURVES, fullFund } from '../lib/board'
import { DEMO_V1, EST_GRADUATION_COST, feePotWhenFull, fmt, planGraduation, realReserve } from '../lib/curve'
import { gnotBalance, gnowebLink, quoteBuy, quoteSell, tokenBalance } from '../lib/gno'
import { isSafeImageUrl } from '../lib/image'
import { RPC_TIMEOUT_MS, fetchWithTimeout, isTimeout } from '../lib/net'
import { parseGnotAmount, viNum } from '../lib/tokenmeta'
import { TokenAvatar } from './create/parts'
import { ScoreChip } from './Board'

const GAS_RESERVE = 2_000_000n // keep 2 GNOT for gas

function Chart({ points }: { points: number[] }) {
  if (points.length < 2) return null
  const W = 520
  const H = 140
  const min = Math.min(...points)
  const max = Math.max(...points)
  const span = max - min || 1
  const d = points.map((v, i) => `${i ? 'L' : 'M'}${(i / (points.length - 1)) * W} ${H - 6 - ((v - min) / span) * (H - 12)}`).join(' ')
  return (
    <svg className="tp-chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="price per trade">
      <path d={`${d} L${W} ${H} L0 ${H} Z`} fill="var(--amber)" opacity="0.12" />
      <path d={d} fill="none" stroke="var(--amber)" strokeWidth="2" />
    </svg>
  )
}

export function TokenPage({ lang, pro, arg }: { lang: Lang; pro: boolean; arg?: string }) {
  const vi = lang === 'vi'
  const [ver, symbol] = (arg ?? '').split('/')
  const [d, setD] = useState<TokenDetail | null>(null)
  const [state, setState] = useState<'loading' | 'ok' | 'error' | 'missing'>('loading')
  const [err, setErr] = useState('')
  const [tab, setTab] = useState<'trades' | 'grad'>('trades')

  const load = useCallback(async () => {
    try {
      const r = await fetchWithTimeout(`/api/board?token=${encodeURIComponent(`${ver}.${symbol}`)}`, { timeoutMs: RPC_TIMEOUT_MS })
      if (r.status === 404 || r.status === 400) {
        setState('missing')
        return
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      setD((await r.json()) as TokenDetail)
      setState('ok')
    } catch (e) {
      setErr(isTimeout(e) ? (vi ? 'Mạng chậm: quá 12 giây.' : 'The network is slow: over 12 seconds.') : (vi ? 'Không tải được token.' : 'Could not load the token.'))
      setState('error')
    }
  }, [ver, symbol, vi])
  useEffect(() => {
    const id = setTimeout(load, 0)
    return () => clearTimeout(id)
  }, [load])

  if (state === 'missing') {
    return <section className="token-page"><p className="status error">{vi ? 'Không có token này.' : 'No such token.'}</p><a className="btn" href="#/board">Board</a></section>
  }
  if (!d) {
    return (
      <section className="token-page" data-mode={pro ? 'pro' : 'newbie'}>
        <a href="#/board" className="back">← Board</a>
        {state === 'error'
          ? <p className="status error" role="alert">{err} <button className="btn small" onClick={() => { setState('loading'); load() }}>{vi ? 'Thử lại' : 'Retry'}</button></p>
          : <p className="status">{vi ? 'Đang tải…' : 'Loading…'}</p>}
      </section>
    )
  }

  const tk = d.token
  const params = CURVES[tk.curveVersion] ?? DEMO_V1
  const full = fullFund(tk.curveVersion)
  const onCurve = tk.status !== 'graduated'
  const pctText = viNum((tk.progressBps / 100).toFixed(2), lang)
  const fundText = viNum(fmt(full, 0), lang)
  const g = (u: string | bigint, digits = 2) => `${viNum(fmt(BigInt(u), digits), lang)} GNOT`
  const prices = (d.trades ?? []).filter((x) => BigInt(x.tokens) > 0n).map((x) => Number((BigInt(x.gross) * 1_000_000n * 1_000_000n) / BigInt(x.tokens)) / 1e6)
  // D27 preview for a token still on the curve: pot projected as if the rest were bought at once.
  const R = realReserve(params, params.soldOnCurve)
  const potProjected = BigInt(tk.feePot) + (R - BigInt(tk.reserve)) / 99n
  const plan = onCurve ? planGraduation(params, R, potProjected, EST_GRADUATION_COST) : null
  const gr = d.graduation

  const stats: [string, string][] = [
    [vi ? 'Vốn hoá (FDV)' : 'Market cap (FDV)', g(tk.fdv)],
    [vi ? 'Holder' : 'Holders', String(tk.holders)],
    [vi ? 'Giao dịch' : 'Trades', String(tk.trades)],
    [vi ? 'Tổng cung' : 'Supply', '1,000,000,000'],
    [vi ? 'Quỹ bonding' : 'Bonding fund', g(tk.reserve)],
    [vi ? 'Hũ phí 1%' : '1% fee pot', g(tk.feePot)],
    [vi ? 'Thuế creator' : 'Creator tax', `${viNum((tk.creatorTaxBps / 100).toFixed(2), lang)}%`],
    ['Volume 24h', tk.volume24h != null ? g(tk.volume24h) : '–'],
  ]

  return (
    <section className="token-page" data-mode={pro ? 'pro' : 'newbie'} aria-labelledby="tp-h">
      <a href="#/board" className="back">← Board</a>
      <div className="tp-head">
        {isSafeImageUrl(tk.imageURI) ? <img className="avatar" src={tk.imageURI} width={72} height={72} alt="" /> : <TokenAvatar symbol={tk.symbol} name={tk.name} size={72} />}
        <div>
          <h2 id="tp-h">{tk.name} <span className="br-sym">${tk.symbol} · {tk.version}</span></h2>
          <p className="tp-tags">
            <ScoreChip tk={tk} lang={lang} />
            <span className="tag-testnet">TESTNET</span>
            <a href={gnowebLink(tk.realm, `token/${tk.symbol}`)} target="_blank" rel="noreferrer">gnoweb</a>
            <a href={`#/scan/${tk.realm}.${tk.symbol}`}>{vi ? 'Xem điểm' : 'See the score'}</a>
          </p>
        </div>
      </div>

      {onCurve && (
        <div className="tp-curve">
          <div className="bar"><span style={{ width: `${Math.max(tk.progressBps / 100, tk.progressBps > 0 ? 1 : 0)}%` }} /></div>
          <p>{vi ? `${pctText}% của ${fundText} GNOT` : `${pctText}% of ${fundText} GNOT`}{tk.curveVersion === 'demo-v1' && (vi ? ' (demo, tượng trưng)' : ' (demo, symbolic)')} · {vi ? 'quỹ bonding' : 'bonding fund'} {g(tk.reserve)}</p>
        </div>
      )}

      <div className="tp-grid">
        <div className="tp-main">
          <dl className="tp-stats">
            {stats.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
          </dl>

          <div className="board-tabs" role="tablist">
            <button role="tab" aria-selected={tab === 'trades'} className={tab === 'trades' ? 'on' : ''} onClick={() => setTab('trades')}>{vi ? 'Giao dịch' : 'Trades'}</button>
            <button role="tab" aria-selected={tab === 'grad'} className={tab === 'grad' ? 'on' : ''} onClick={() => setTab('grad')}>{vi ? 'Tốt nghiệp (D27)' : 'Graduation (D27)'}</button>
          </div>

          {tab === 'trades' && (
            d.trades == null
              ? <p className="note">{vi ? 'Indexer Onyx đang lỗi: chưa có lịch sử giao dịch.' : 'The Onyx indexer is down: no trade history right now.'}</p>
              : (
                <>
                  <Chart points={prices} />
                  {d.trades.length === 0 ? <p className="note">{vi ? 'Chưa có giao dịch.' : 'No trades yet.'}</p> : (
                    <table className="tp-trades">
                      <thead><tr><th>{vi ? 'Lúc' : 'Time'}</th><th>{vi ? 'Loại' : 'Side'}</th><th>GNOT</th><th>Token</th><th>{vi ? 'Khối' : 'Block'}</th></tr></thead>
                      <tbody>
                        {[...d.trades].reverse().slice(0, 50).map((x, i) => (
                          <tr key={i}>
                            <td>{x.t ? new Date(x.t).toLocaleString(vi ? 'vi-VN' : 'en-US', { dateStyle: 'short', timeStyle: 'short' }) : '–'}</td>
                            <td className={x.side}>{x.side === 'buy' ? (vi ? 'Mua' : 'Buy') : (vi ? 'Bán' : 'Sell')}</td>
                            <td>{viNum(fmt(BigInt(x.gross), 2), lang)}</td>
                            <td>{viNum(fmt(BigInt(x.tokens), 0), lang)}</td>
                            <td>{x.height}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                  <p className="fine">{vi ? 'Đường giá = giá trung bình mỗi giao dịch (GNOT/token), không phải nến. Holder chỉ hiện số.' : 'Line = average price per trade (GNOT per token), not candles. Holders are shown as a count only.'}</p>
                </>
              )
          )}

          {tab === 'grad' && (
            <div className="tp-grad">
              {gr?.done ? (
                <>
                  <p><strong>{vi ? 'Đã tốt nghiệp lên GnoSwap' : 'Graduated to GnoSwap'}</strong> · {vi ? 'khối' : 'block'} {gr.height} · position #{gr.positionId}</p>
                  <p className="kv-line">Pool: <code>{gr.poolPath}</code> · <a href="https://onyx.testnets.gno.land/r/gnoswap/pool" target="_blank" rel="noreferrer">GnoSwap pool realm</a></p>
                  <table className="funding"><tbody>
                    <tr><td>{vi ? 'Chi phí 100 GNS' : '100 GNS cost'}</td><td>{g(gr.costTotal)}</td></tr>
                    <tr><td>{vi ? 'Trả từ hũ phí' : 'Paid from fee pot'}</td><td>{g(gr.fromFeePot)}</td></tr>
                    <tr><td>{vi ? 'Lấy từ quỹ bonding' : 'Taken from bonding fund'}</td><td>{g(gr.fromBondingFund)}</td></tr>
                    <tr className="em"><td>{vi ? 'WUGNOT vào LP' : 'WUGNOT into LP'}</td><td>{g(gr.lpWugnot)}</td></tr>
                    <tr><td>{vi ? 'Token LP ghép / đốt' : 'LP tokens paired / burned'}</td><td>{viNum(fmt(BigInt(gr.lpTokensPaired), 0), lang)} / {viNum(fmt(BigInt(gr.lpTokensBurned), 0), lang)}</td></tr>
                  </tbody></table>
                </>
              ) : plan ? (
                <>
                  <p>{vi ? 'Ước tính khi đường cong đầy (chi phí 100 GNS đo 9/12/2026 + 5%):' : 'Estimate when the curve is full (100 GNS cost measured 2026-12-09 + 5%):'}</p>
                  <table className="funding"><tbody>
                    <tr><td>{vi ? 'Chi phí 100 GNS' : '100 GNS cost'}</td><td>{g(plan.costTotal)}</td></tr>
                    <tr><td>{vi ? 'Trả từ hũ phí' : 'Paid from fee pot'}</td><td>{g(plan.fromFeePot)}</td></tr>
                    <tr><td>{vi ? 'Lấy từ quỹ bonding' : 'Taken from bonding fund'}</td><td>{g(plan.fromBondingFund)}</td></tr>
                    <tr className="em"><td>{vi ? 'WUGNOT vào LP' : 'WUGNOT into LP'}</td><td>{g(plan.lpWugnot)}</td></tr>
                  </tbody></table>
                  <p className="fine">{vi ? `Hũ phí khi đầy ≈ ${g(feePotWhenFull(params))}.` : `Fee pot when full ≈ ${g(feePotWhenFull(params))}.`}</p>
                </>
              ) : <p className="note">{vi ? 'Launchpad v1 không có tốt nghiệp.' : 'Launchpad v1 has no graduation.'}</p>}
            </div>
          )}
        </div>

        <TradeBox lang={lang} tk={tk} onDone={load} />
      </div>
    </section>
  )
}

function TradeBox({ lang, tk, onDone }: { lang: Lang; tk: TokenDetail['token']; onDone: () => void }) {
  const vi = lang === 'vi'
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
        if (!stale) { setQuote(null); setQErr(vi ? 'Không lấy được báo giá (RPC).' : 'Could not get a quote (RPC).') }
      }
    }, 350)
    return () => { stale = true; clearTimeout(id) }
  }, [units, side, tk.realm, tk.symbol, addr, onCurve, vi])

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
      setMsg({ ok: true, text: `${vi ? 'Đã gửi giao dịch' : 'Transaction sent'}: ${hash}` })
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
        <p>{vi ? 'Token đã tốt nghiệp: giao dịch trên GnoSwap.' : 'This token graduated: trade it on GnoSwap.'}</p>
      </aside>
    )
  }
  if (tk.status === 'full') return <GraduateBox lang={lang} tk={tk} onDone={onDone} />

  const overBal = bal && units > 0n && (side === 'buy' ? units > bal.gnot : units > bal.tok)
  return (
    <aside className="tradebox" aria-label={vi ? 'Mua / Bán' : 'Buy / Sell'}>
      <div className="seg" role="radiogroup">
        <button role="radio" aria-checked={side === 'buy'} className={side === 'buy' ? 'on' : ''} onClick={() => { setSide('buy'); setAmount(''); setQuote(null) }}>{vi ? 'Mua' : 'Buy'}</button>
        <button role="radio" aria-checked={side === 'sell'} className={side === 'sell' ? 'on' : ''} onClick={() => { setSide('sell'); setAmount(''); setQuote(null) }}>{vi ? 'Bán' : 'Sell'}</button>
      </div>
      <label className="field">
        <span>{side === 'buy' ? (vi ? 'Số GNOT' : 'GNOT to spend') : (vi ? `Số $${tk.symbol}` : `$${tk.symbol} to sell`)}</span>
        <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={parsed != null && !parsed.ok} />
      </label>
      {parsed && !parsed.ok && <p className="field-err">{parsed.error[lang]}</p>}
      <div className="presets">
        {[25, 50, 75, 100].map((p) => <button key={p} className="btn small" disabled={!bal} onClick={() => preset(p)}>{p === 100 ? 'Max' : `${p}%`}</button>)}
      </div>
      {bal && <p className="hint">{vi ? 'Số dư' : 'Balance'}: {viNum(fmt(bal.gnot, 2), lang)} GNOT · {viNum(fmt(bal.tok, 0), lang)} ${tk.symbol}{side === 'buy' && (vi ? ' (giữ 2 GNOT trả gas)' : ' (2 GNOT kept for gas)')}</p>}
      {units > 0n && quote && (
        <p className="you-get">
          {vi ? 'Bạn nhận' : 'You get'} ≈ <strong>{side === 'buy' ? `${viNum(fmt(quote.out, 0), lang)} $${tk.symbol}` : `${viNum(fmt(quote.out, 4), lang)} WUGNOT`}</strong>
          {side === 'buy' && quote.charged != null && quote.charged < units && <> · {vi ? 'chỉ tính' : 'charged only'} {viNum(fmt(quote.charged, 2), lang)} GNOT ({vi ? 'đầy đường cong' : 'fills the curve'})</>}
          <span className="hint"> · {vi ? 'trượt giá tối đa 1%' : 'max slippage 1%'}</span>
        </p>
      )}
      {side === 'sell' && <p className="hint">{vi ? 'Bán xong nhận WUGNOT, tự đổi lại GNOT trong cùng giao dịch.' : 'Selling pays WUGNOT, unwrapped back to GNOT in the same transaction.'}</p>}
      {qErr && <p className="field-err">{qErr}</p>}
      {overBal && <p className="field-err">{vi ? 'Vượt số dư.' : 'More than your balance.'}</p>}
      {!addr
        ? <button className="btn primary" onClick={connect}>{vi ? 'Kết nối Adena' : 'Connect Adena'}</button>
        : <button className="btn primary" disabled={busy || units <= 0n || !quote || quote.out <= 0n || !!overBal} onClick={submit}>
            {busy ? '…' : side === 'buy' ? (vi ? 'Mua' : 'Buy') : (vi ? 'Bán' : 'Sell')}
          </button>}
      {msg && <p className={msg.ok ? 'status' : 'status error'} role="status">{msg.text}</p>}
      <p className="fine">{vi ? 'Testnet Onyx. Một lần ký Adena.' : 'Onyx testnet. One Adena signature.'}</p>
    </aside>
  )
}

/** Curve full: anyone can move it to GnoSwap with one signature (D27 pays the 100 GNS pool fee). */
function GraduateBox({ lang, tk, onDone }: { lang: Lang; tk: TokenDetail['token']; onDone: () => void }) {
  const vi = lang === 'vi'
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [busy, setBusy] = useState(false)
  if (tk.version === 'v1') {
    return <aside className="tradebox"><p>{vi ? 'Đường cong đã đầy. Launchpad v1 không có tốt nghiệp.' : 'The curve is full. Launchpad v1 has no graduation.'}</p></aside>
  }
  async function graduate() {
    setBusy(true)
    setMsg(null)
    try {
      const a = (await connectOnyx()).address
      const hash = await signAndSend(a, graduateCalls(tk.realm, tk.symbol), GRADUATE_GAS)
      setMsg({ ok: true, text: `${vi ? 'Đã gửi giao dịch tốt nghiệp' : 'Graduation sent'}: ${hash}` })
      setTimeout(onDone, 8000)
    } catch (e) {
      setMsg({ ok: false, text: walletError(e, lang) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <aside className="tradebox" aria-label={vi ? 'Tốt nghiệp' : 'Graduate'}>
      <p><strong>{vi ? 'Đường cong đã đầy.' : 'The curve is full.'}</strong> {vi
        ? 'Ai cũng có thể chuyển token lên GnoSwap: realm tự đổi 100 GNS phí tạo pool (trả từ hũ phí trước, phần thiếu từ quỹ bonding), tạo pool 1% đúng giá cuối của đường cong và khoá LP full-range trong realm.'
        : 'Anyone can move it to GnoSwap: the realm swaps for the 100 GNS pool fee (fee pot first, then the bonding fund), creates a 1% pool at the curve’s final price and locks a full-range LP in the realm.'}</p>
      <button className="btn primary" disabled={busy} onClick={graduate}>{busy ? '…' : (vi ? 'Tốt nghiệp lên GnoSwap' : 'Graduate to GnoSwap')}</button>
      <p className="hint">{vi ? 'Một chữ ký Adena, gas tối đa 400 triệu (khoảng 8 GNOT phí). $TAPX tốn 293 triệu gas.' : 'One Adena signature, up to 400 M gas (about 8 GNOT fee). $TAPX used 293 M gas.'}</p>
      {msg && <p className={msg.ok ? 'status' : 'status error'} role="status">{msg.text}</p>}
    </aside>
  )
}
