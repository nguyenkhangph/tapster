// #/board — every Tapster token on Onyx, Pons-style (D29). Data: /api/board.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { t, type Lang } from '../i18n'
import { TABS, TIME_TABS, duplicateSymbols, shownLabel, tabRows, trending, type BoardData, type BoardToken, type TabId } from '../lib/board'
import { fmt } from '../lib/curve'
import { isSafeImageUrl } from '../lib/image'
import { RPC_TIMEOUT_MS, fetchWithTimeout, isTimeout } from '../lib/net'
import { MATURITY_ON } from '../lib/maturity'
import { TokenAvatar } from './create/parts'
import { gnowebLink } from '../lib/gno'

const TAB_LABEL: Record<TabId, { en: string }> = {
  mcap: { en: 'Market cap' },
  volume: { en: 'Volume' },
  new: { en: 'New' },
  active: { en: 'Active' },
  near: { en: 'Near graduation' },
  live: { en: 'Live on GnoSwap' },
}

const CACHE_KEY = 'board-cache'
const PINS_KEY = 'pins'
const readLS = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v ? (JSON.parse(v) as T) : d
  } catch {
    return d
  }
}
const writeLS = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage unavailable */
  }
}

function ago(ms: number | null, now: number, _lang: Lang): string {
  if (ms == null) return '–'
  const s = Math.max(0, (now - ms) / 1000)
  if (s < 3600) return `${Math.max(1, Math.floor(s / 60))}${'m'}`
  if (s < 86400) return `${Math.floor(s / 3600)}${'h'}`
  return `${Math.floor(s / 86400)}${'d'}`
}

const gnot = (ugnot: string | null, _lang: Lang, digits = 2) => (ugnot == null ? '–' : `${fmt(BigInt(ugnot), digits)} GNOT`)
const pct = (bps: number, _lang: Lang) => (bps / 100).toFixed(bps > 0 && bps < 100 ? 2 : bps % 100 ? 1 : 0) + '%'

function Sparkline({ data }: { data: number[] | null }) {
  if (!data || data.length < 2) return <span className="spark empty" aria-hidden="true" />
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 60},${18 - ((v - min) / span) * 16}`).join(' ')
  const up = data[data.length - 1] >= data[0]
  return (
    <svg className={`spark ${up ? 'up' : 'down'}`} width="60" height="20" viewBox="0 0 60 20" aria-hidden="true">
      <polyline points={pts} fill="none" strokeWidth="1.6" />
    </svg>
  )
}

/** Pons-style market cap chart: area under the line, green when up over 24 h, orange when down. */
function CapChart({ data, up }: { data: number[] | null; up: boolean }) {
  const W = 220
  const H = 64
  if (!data || data.length < 2) return <div className="cap-chart empty" aria-hidden="true" />
  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  // Step line: the cap only moves at a trade.
  const pts: string[] = []
  data.forEach((v, i) => {
    const x = (i / (data.length - 1)) * W
    const y = H - 4 - ((v - min) / span) * (H - 10)
    if (i > 0) pts.push(`${x.toFixed(1)},${pts[pts.length - 1].split(',')[1]}`)
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`)
  })
  const line = pts.join(' ')
  return (
    <svg className={`cap-chart ${up ? 'up' : 'down'}`} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,${H} ${line} ${W},${H}`} className="fill" />
      <polyline points={line} fill="none" className="line" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/** "+3.1%" / "-37%" in green / orange, like Pons. */
function Change({ v }: { v: number | null }) {
  if (v == null) return <span className="chg">–</span>
  const txt = v === 0 ? '0%' : `${v > 0 ? '+' : ''}${Math.abs(v) >= 10 ? Math.round(v) : v.toFixed(1)}%`
  return <span className={`chg ${v > 0 ? 'up' : v < 0 ? 'down' : ''}`} title="Market cap change over 24 h">{txt}</span>
}

export function ScoreChip({ tk, lang }: { tk: BoardToken; lang: Lang }) {
  const label = shownLabel(tk, MATURITY_ON)
  if (label == null) return <span className="score-chip">–</span>
  const cls = label === 'VERIFIED' ? 'ok' : label === 'HONEYPOT' ? 'bad' : label === 'BASIC' || label === 'BASIC_NEW' ? 'basic' : ''
  const text = label === 'VERIFIED' ? '✓' : label === 'HONEYPOT' ? 'HONEYPOT' : label === 'BASIC' ? 'Basic'
    : label === 'BASIC_NEW' ? 'Basic · new' : label
  const title = label === 'BASIC_NEW'
    ? 'Clean code (on-chain score ≥ 80) but a new token: ✓ shows once the fund is ≥ 10%, with ≥ 5 holders and ≥ 10 trades, or after graduation.'
    : t(lang, `label${label}`)
  return <span className={`score-chip ${cls}`} title={title}>{text} {tk.score}</span>
}

function TokenPic({ tk, size }: { tk: BoardToken; size: number }) {
  return isSafeImageUrl(tk.imageURI)
    ? <img className="avatar" src={tk.imageURI} width={size} height={size} alt="" loading="lazy" />
    : <TokenAvatar symbol={tk.symbol} name={tk.name} size={size} />
}

function metric(tab: TabId, tk: BoardToken, now: number, lang: Lang, window24h: boolean): string {
  switch (tab) {
    case 'mcap': return gnot(tk.fdv, lang)
    case 'volume': return gnot(window24h ? tk.volume24h : tk.volumeAll, lang)
    case 'new': return ago(tk.createdAt, now, lang)
    case 'active': return tk.lastTradeAt != null ? ago(tk.lastTradeAt, now, lang) : `${tk.trades} tx`
    case 'near': return pct(tk.progressBps, lang)
    case 'live': return 'GnoSwap'
  }
}

export function Board({ lang, pro }: { lang: Lang; pro: boolean }) {
  const [data, setData] = useState<BoardData | null>(() => readLS<BoardData | null>(CACHE_KEY, null))
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading')
  const [errMsg, setErrMsg] = useState('')
  const [tab, setTab] = useState<TabId>('mcap')
  const [window24h, setWindow24h] = useState(true)
  const [verifiedOnly, setVerifiedOnly] = useState(false)
  const [query, setQuery] = useState('')
  // Cards (Pons style) by default; the choice is remembered.
  const [grid, setGridState] = useState<boolean>(() => readLS<boolean>('board-grid', true))
  const setGrid = (g: boolean) => { setGridState(g); writeLS('board-grid', g) }
  const [pins, setPins] = useState<string[]>(() => readLS<string[]>(PINS_KEY, []))
  const [now, setNow] = useState(() => Date.now())

  const load = useCallback(async () => {
    try {
      // A cold start of the serverless function can take ~10 s: one automatic retry
      // before the error and the Retry button are shown.
      let r: Response
      try {
        r = await fetchWithTimeout('/api/board', { timeoutMs: RPC_TIMEOUT_MS })
        if (r.status >= 500) throw new Error(`HTTP ${r.status}`)
      } catch {
        r = await fetchWithTimeout('/api/board', { timeoutMs: RPC_TIMEOUT_MS })
      }
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
      const d = (await r.json()) as BoardData
      setData(d)
      writeLS(CACHE_KEY, d)
      setNow(Date.now())
      setState('ok')
    } catch (e) {
      setErrMsg(isTimeout(e) ? 'The network is slow: over 12 seconds.' : 'Could not load the board.')
      setState('error')
    }
  }, [])
  useEffect(() => {
    const id = setTimeout(load, 0) // fetch after the first paint (cached rows show at once)
    return () => clearTimeout(id)
  }, [load])

  const indexerUp = data?.indexer ?? false
  const tabs = TABS.filter((x) => indexerUp || !TIME_TABS.includes(x))
  const activeTab = tabs.includes(tab) ? tab : 'mcap'
  const tokens = useMemo(() => data?.tokens ?? [], [data])
  const dup = useMemo(() => duplicateSymbols(tokens), [tokens])
  const rows = useMemo(() => {
    const r = tabRows(tokens, { tab: activeTab, window24h, verifiedOnly, query, now, maturity: MATURITY_ON })
    // Pinned first, keeping the tab order inside each group.
    return [...r.filter((x) => pins.includes(x.key)), ...r.filter((x) => !pins.includes(x.key))]
  }, [tokens, activeTab, window24h, verifiedOnly, query, now, pins])
  const trend = useMemo(() => (indexerUp ? trending(tokens) : []), [tokens, indexerUp])

  function togglePin(key: string) {
    setPins((p) => {
      const n = p.includes(key) ? p.filter((x) => x !== key) : [...p, key]
      writeLS(PINS_KEY, n)
      return n
    })
  }

  const label = (tk: BoardToken) => `${tk.name}`
  const sym = (tk: BoardToken) => `$${tk.symbol}${dup.has(tk.symbol) ? ` (${tk.version})` : ''}`
  const tokenLink = (tk: BoardToken) => `#/token/${tk.version}/${tk.symbol}`
  const updated = data ? new Date(data.updatedAt).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }) : ''

  return (
    <section className="board" data-mode={pro ? 'pro' : 'newbie'} aria-labelledby="board-h">
      <div className="board-top">
        <h2 id="board-h">Board</h2>
        <span className="tag-testnet">TESTNET</span>
      </div>

      {trend.length > 0 && (
        <div className="trending" aria-label="Trending">
          <span className="eyebrow">Trending · 24h</span>
          <ul>
            {trend.map((tk) => (
              <li key={tk.key}>
                <a href={tokenLink(tk)}>
                  <TokenPic tk={tk} size={28} /> <strong>{sym(tk)}</strong> <span className="muted">{gnot(tk.volume24h, lang, 0)}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="board-tabs" role="tablist" aria-label={'Tabs'}>
        {tabs.map((x) => (
          <button key={x} role="tab" aria-selected={x === activeTab} className={x === activeTab ? 'on' : ''} onClick={() => setTab(x)}>
            {TAB_LABEL[x][lang]}
          </button>
        ))}
      </div>

      <div className="board-controls">
        <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={'Search name or ticker'} aria-label={'Search tokens'} />
        <label className="check"><input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} /> {'Verified only'}</label>
        {activeTab === 'volume' && (
          <div className="seg small" role="radiogroup" aria-label="volume window">
            <button role="radio" aria-checked={window24h} className={window24h ? 'on' : ''} onClick={() => setWindow24h(true)}>24h</button>
            <button role="radio" aria-checked={!window24h} className={!window24h ? 'on' : ''} onClick={() => setWindow24h(false)}>{'All'}</button>
          </div>
        )}
        <div className="seg small" role="radiogroup" aria-label={'View'}>
          <button role="radio" aria-checked={!grid} className={!grid ? 'on' : ''} onClick={() => setGrid(false)}>{'List'}</button>
          <button role="radio" aria-checked={grid} className={grid ? 'on' : ''} onClick={() => setGrid(true)}>{'Grid'}</button>
        </div>
      </div>

      <div aria-live="polite">
        {state === 'loading' && !data && <p className="status">{'Loading…'}</p>}
        {state === 'error' && (
          <p className="status error" role="alert">
            {errMsg}{data && ` ${'Showing older data, updated at'} ${updated}.`}{' '}
            <button className="btn small" onClick={() => { setState('loading'); load() }}>{'Retry'}</button>
          </p>
        )}
        {data && !indexerUp && (
          <p className="note">{'The Onyx indexer is down: tabs that need times (Volume, New, Active) are hidden for now.'}</p>
        )}
      </div>

      {data && rows.length === 0 && (
        <div className="board-empty">
          <p>{'No tokens in this tab yet.'}</p>
          <a className="btn primary" href="#/create">{'Create a token'}</a>
        </div>
      )}

      {rows.length > 0 && (grid ? (
          <ul className="board-grid">
            {rows.map((tk) => {
              const pinned = pins.includes(tk.key)
              return (
                <li key={tk.key} className="card">
                  <div className="card-head">
                    <a className="br-main" href={tokenLink(tk)}>
                      <TokenPic tk={tk} size={44} />
                      <span className="br-id">
                        <span className="card-title"><strong className="br-name">{label(tk)}</strong> <span className="card-sym">{tk.symbol}{dup.has(tk.symbol) ? ` ${tk.version}` : ''}</span></span>
                        <span className="br-sym" title={`creator ${tk.creator} · launchpad ${tk.version}`}>{tk.creator.slice(0, 6)}…{tk.creator.slice(-3)} · {ago(tk.createdAt, now, lang)}</span>
                      </span>
                    </a>
                    <span className="card-tools">
                      <button className={`pin${pinned ? ' on' : ''}`} onClick={() => togglePin(tk.key)}
                        aria-pressed={pinned} aria-label={(pinned ? 'Unpin ' : 'Pin ') + tk.symbol}>{pinned ? '★' : '☆'}</button>
                    </span>
                  </div>
                  <a href={tokenLink(tk)} className="card-chart" tabIndex={-1} aria-hidden="true">
                    <CapChart data={tk.spark} up={(tk.change24h ?? 0) >= 0} />
                  </a>
                  <div className="card-cap">
                    <span className="muted">Market cap</span> <Change v={tk.change24h} />
                  </div>
                  <div className="card-cap-row">
                    <strong className="card-cap-v">{gnot(tk.fdv, lang)}</strong>
                    <ScoreChip tk={tk} lang={lang} />
                  </div>
                  <div className="card-progress" title={`Bonding fund: ${gnot(tk.reserve, lang)} / ${gnot(tk.fullFund, lang, 0)}`}>
                    <span className="mini-bar"><span style={{ width: `${Math.max(tk.progressBps / 100, tk.progressBps > 0 ? 1.5 : 0)}%` }} /></span>
                    <span>{tk.status === 'graduated' ? 'GnoSwap' : pct(tk.progressBps, lang)}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        ) : (
        <ul className="board-list">
          <li className="board-row board-head" aria-hidden="true">
            <span>Token</span><span>Chart</span><span>{TAB_LABEL[activeTab].en}</span><span>24h</span><span>Bonding</span><span>Score</span><span />
          </li>
          {rows.map((tk) => (
            <li key={tk.key} className="board-row">
              <a className="br-main" href={tokenLink(tk)}>
                <TokenPic tk={tk} size={grid ? 56 : 40} />
                <span className="br-id">
                  <strong className="br-name">{label(tk)}</strong>
                  <span className="br-sym">{sym(tk)} · {ago(tk.createdAt, now, lang)}</span>
                </span>
              </a>
              <Sparkline data={tk.spark} />
              <span className="br-metric">{metric(activeTab, tk, now, lang, window24h)}</span>
              <Change v={tk.change24h} />
              <span className="br-progress" title={`Bonding fund: ${gnot(tk.reserve, lang)} / ${gnot(tk.fullFund, lang, 0)}`}>
                <span className="mini-bar"><span style={{ width: `${Math.max(tk.progressBps / 100, tk.progressBps > 0 ? 2 : 0)}%` }} /></span>
                {tk.status === 'graduated' ? 'GnoSwap' : pct(tk.progressBps, lang)}
              </span>
              <ScoreChip tk={tk} lang={lang} />
              <button className={`pin${pins.includes(tk.key) ? ' on' : ''}`} onClick={() => togglePin(tk.key)}
                aria-pressed={pins.includes(tk.key)} aria-label={(pins.includes(tk.key) ? 'Unpin ' : 'Pin ') + tk.symbol}>
                {pins.includes(tk.key) ? '★' : '☆'}
              </button>
              {tk.status === 'graduated' && tk.poolPath && (
                <span className="br-pool">
                  <a href={gnowebLink('gno.land/r/gnoswap/pool')} target="_blank" rel="noreferrer" title={tk.poolPath}>{'GnoSwap pool'}</a>
                </span>
              )}
            </li>
          ))}
        </ul>
      ))}

      {data && (
        <p className="fine">
          {`Updated at ${updated}. % is the bonding fund against the full fund (200 GNOT on demo-v1), not the share of tokens sold. Times come from the Onyx indexer.`}
          {' '}{'Symbolic testnet numbers.'}
        </p>
      )}
    </section>
  )
}
