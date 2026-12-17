// #/board — every Tapster token on Onyx, Pons-style (D29). Data: /api/board.
import { apiBoard, IS_MAINNET, NETWORK, READ_ONLY } from '../lib/network'
import { GraduationProof } from './Proof'
import { boardStats } from '../lib/stats'
import { change24hLabel, chartState, fundPct, yRange } from '../lib/display'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { t, type Lang } from '../i18n'
import { TABS, TIME_TABS, duplicateSymbols, shownLabel, tabRows, trending, type BoardData, type BoardToken, type TabId } from '../lib/board'
import { fmt } from '../lib/curve'
import { isSafeImageUrl } from '../lib/image'
import { RPC_TIMEOUT_MS, fetchWithTimeout, isTimeout } from '../lib/net'
import { MATURITY_ON } from '../lib/maturity'
import { TokenAvatar } from './create/parts'
import { gnowebLink } from '../lib/gno'
import { FirstGuide } from './Newbie'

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
  const { min, max } = yRange(data)
  const span = max - min
  const pts = data.map((v, i) => `${(i / (data.length - 1)) * 60},${18 - ((v - min) / span) * 16}`).join(' ')
  const up = data[data.length - 1] >= data[0]
  return (
    <svg className={`spark ${up ? 'up' : 'down'}`} width="60" height="20" viewBox="0 0 60 20" aria-hidden="true">
      <polyline points={pts} fill="none" strokeWidth="1.6" />
    </svg>
  )
}

/** Pons-style market cap chart: area under the line, green when up over 24 h, orange when down. */
function CapChart({ data, up, known = true }: { data: number[] | null; up: boolean; known?: boolean }) {
  // Without the indexer we do not know the trades: an empty box, not 'No trades yet'.
  if (!known) return <div className="cap-chart empty" aria-hidden="true" />
  const W = 220
  const H = 64
  // Point 0 is the launch cap; one point per trade after it. Draw from the first trade.
  if (chartState(data) !== 'chart' || !data) return <div className="cap-chart flat"><span>No trades yet</span></div>
  const { min, max } = yRange(data)
  const span = max - min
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

/** The Tapster pint, for empty and error states. */
function GlassIcon({ empty = false }: { empty?: boolean }) {
  return (
    <svg className="state-icon" viewBox="0 0 26 30" aria-hidden="true">
      <path d="M3 3h20l-2 24H5z" fill={empty ? 'none' : 'var(--accent)'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M3 3h20v5H3z" fill={empty ? 'none' : '#fffdf7'} stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  )
}

/** "+3.1%" / "-37%" in green / orange, like Pons. */
function Change({ v, trades24h }: { v: number | null; trades24h?: number | null }) {
  const txt = change24hLabel(v, trades24h)
  if (txt == null) return <span className="chg" title="No change in 24 h">—</span>
  return <span className={`chg ${v! > 0 ? 'up' : 'down'}`} title="Market cap change over 24 h">{txt}</span>
}

export function ScoreChip({ tk, lang, long = false }: { tk: BoardToken; lang: Lang; long?: boolean }) {
  const label = shownLabel(tk, MATURITY_ON)
  if (label == null) return <span className="score-chip">–</span>
  const cls = label === 'VERIFIED' ? 'ok' : label === 'HONEYPOT' ? 'bad' : label === 'BASIC' || label === 'BASIC_NEW' ? 'basic' : ''
  const text = label === 'VERIFIED' ? (long ? '✓ Verified' : '✓') : label === 'HONEYPOT' ? 'HONEYPOT' : label === 'BASIC' ? 'Basic'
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
  // Pro filters (P1-13)
  const [minProgress, setMinProgress] = useState(false)
  const [minHolders, setMinHolders] = useState('')
  const [minVol, setMinVol] = useState('')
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
        r = await fetchWithTimeout(apiBoard(), { timeoutMs: RPC_TIMEOUT_MS })
        if (r.status >= 500) throw new Error(`HTTP ${r.status}`)
      } catch {
        r = await fetchWithTimeout(apiBoard(), { timeoutMs: RPC_TIMEOUT_MS })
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
  // Indexer slow: keep Volume / New / Active visible but disabled, and retry a few times.
  const tabs = TABS
  const retries = useRef(0)
  useEffect(() => {
    if (!data || data.indexer || retries.current >= 3) return
    const id = setTimeout(() => { retries.current += 1; load() }, 8_000)
    return () => clearTimeout(id)
  }, [data, load])
  const activeTab = indexerUp || !TIME_TABS.includes(tab) ? tab : 'mcap'
  const tokens = useMemo(() => data?.tokens ?? [], [data])
  const dup = useMemo(() => duplicateSymbols(tokens), [tokens])
  const rows = useMemo(() => {
    const filters = pro ? {
      minProgressBps: minProgress ? 5_000 : undefined,
      minHolders: /^\d+$/.test(minHolders) ? Number(minHolders) : undefined,
      minVolume24h: /^\d+(\.\d{0,6})?$/.test(minVol) ? BigInt(Math.round(Number(minVol) * 1e6)) : undefined,
    } : undefined
    const r = tabRows(tokens, { tab: activeTab, window24h, verifiedOnly, query, now, maturity: MATURITY_ON, filters })
    // Pinned first, keeping the tab order inside each group.
    return [...r.filter((x) => pins.includes(x.key)), ...r.filter((x) => !pins.includes(x.key))]
  }, [tokens, activeTab, window24h, verifiedOnly, query, now, pins, pro, minProgress, minHolders, minVol])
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
        {!IS_MAINNET && <span className="tag-testnet">TESTNET</span>}
      </div>
      {!pro && <FirstGuide />}
      {data && <StatsStrip tokens={tokens} indexerUp={indexerUp} updated={updated} />}
      {IS_MAINNET && !READ_ONLY && <GraduationProof />}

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
          <button key={x} role="tab" aria-selected={x === activeTab} className={x === activeTab ? 'on' : ''}
            disabled={!indexerUp && TIME_TABS.includes(x)} title={!indexerUp && TIME_TABS.includes(x) ? 'Indexer slow, retrying…' : undefined}
            onClick={(e) => { setTab(x); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }) }}>
            {TAB_LABEL[x][lang]}
          </button>
        ))}
      </div>

      <div className="board-controls">
        <input type="text" value={query} onChange={(e) => setQuery(e.target.value)} placeholder={'Search name or ticker'} aria-label={'Search tokens'} />
        <label className="check"><input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} /> {'Verified only'}</label>
        {pro && (
          <div className="pro-filters" role="group" aria-label="Filters">
            <label className="check"><input type="checkbox" checked={minProgress} onChange={(e) => setMinProgress(e.target.checked)} /> Progress ≥ 50%</label>
            <label className="mini-field">Holders ≥<input type="text" inputMode="numeric" value={minHolders} placeholder="0" onChange={(e) => setMinHolders(e.target.value.replace(/\D/g, ''))} /></label>
            <label className="mini-field" title={indexerUp ? '' : 'Needs the indexer'}>Vol 24h ≥<input type="text" inputMode="decimal" value={minVol} placeholder="0" disabled={!indexerUp} onChange={(e) => setMinVol(e.target.value)} /> GNOT</label>
          </div>
        )}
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
        {state === 'error' && !data && (
          <div className="state-card error" role="alert">
            <GlassIcon />
            <h3>Couldn't load the board</h3>
            <p>{errMsg === 'The network is slow: over 12 seconds.' ? errMsg : `The ${NETWORK.name} network is slow right now.`}</p>
            <div className="state-actions">
              <button className="btn primary" onClick={() => { setState('loading'); load() }}>Retry</button>
              <a className="btn" href="#/scan">Check a token instead</a>
            </div>
          </div>
        )}
        {state === 'error' && data && (
          <p className="stale-note" role="alert">
            <span>{errMsg} {`Showing the board from ${updated}.`}</span>
            <button className="btn small primary" onClick={() => { setState('loading'); load() }}>Retry</button>
          </p>
        )}
        {data?.stale && <p className="note">{'The chain is slow: showing the last good board.'}</p>}
        {data && !indexerUp && (
          <p className="note">{`The ${NETWORK.name} indexer is slow: tabs that need times (Volume, New, Active) are off for now; retrying.`}</p>
        )}
      </div>

      {state === 'loading' && !data && (
        <ul className="board-grid" aria-busy="true" aria-label="Loading tokens">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="card skeleton" aria-hidden="true">
              <div className="sk-row"><span className="skel" style={{ width: 44, height: 44, borderRadius: 12 }} /><span style={{ display: 'grid', gap: 6, flex: 1 }}><span className="skel" style={{ height: 14, width: '70%' }} /><span className="skel" style={{ height: 11, width: '45%' }} /></span></div>
              <span className="skel" style={{ height: 40 }} />
              <span className="skel" style={{ height: 12, width: '40%' }} />
              <div className="sk-row"><span className="skel" style={{ height: 18, width: '50%' }} /><span className="skel" style={{ height: 22, width: 70, marginLeft: 'auto', borderRadius: 999 }} /></div>
              <span className="skel" style={{ height: 6, borderRadius: 999 }} />
            </li>
          ))}
        </ul>
      )}

      {data && rows.length === 0 && (
        <div className="state-card">
          <GlassIcon empty />
          {query.trim()
            ? <><h3>No token matches “{query.trim()}”</h3><p>Try another name or ticker, or clear the search.</p>
                <div className="state-actions"><button className="btn" onClick={() => setQuery('')}>Clear search</button></div></>
            : <><h3>No tokens in this tab yet</h3>
                <p>{verifiedOnly ? 'No ✓ Verified token here yet. Untick “Verified only” to see every token.' : 'Tokens show up here as soon as they are launched.'}</p>
                <div className="state-actions"><a className="btn primary" href="#/create">Create a token</a></div></>}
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
                  <a className="card-by" href={`#/u/${tk.creator}`} title={tk.creator}>{`by ${tk.creator.slice(0, 6)}…${tk.creator.slice(-4)}`}</a>
                  <a href={tokenLink(tk)} className="card-chart" tabIndex={-1} aria-hidden="true">
                    <CapChart data={tk.spark} up={(tk.change24h ?? 0) >= 0} known={indexerUp} />
                  </a>
                  <div className="card-cap">
                    <span className="muted">Market cap</span> <Change v={tk.change24h} trades24h={tk.trades24h} />
                  </div>
                  <div className="card-cap-row">
                    <strong className="card-cap-v">{gnot(tk.fdv, lang)}</strong>
                    <ScoreChip tk={tk} lang={lang} long />
                  </div>
                  <div className="card-progress" title={`Bonding fund: ${gnot(tk.reserve, lang)} / ${gnot(tk.fullFund, lang, 0)}`}>
                    <span className="mini-bar" role="progressbar" aria-label="bonding fund" aria-valuemin={0} aria-valuemax={100} aria-valuenow={tk.progressBps / 100}>
                      <span style={{ width: tk.progressBps > 0 ? `max(3px, ${tk.progressBps / 100}%)` : 0 }} />
                    </span>
                    <span className="pct-label">{tk.status === 'graduated' ? 'Live on GnoSwap' : `${fundPct(tk.progressBps, tk.reserve)} bonding fund`}</span>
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
              <Change v={tk.change24h} trades24h={tk.trades24h} />
              <span className="br-progress" title={`Bonding fund: ${gnot(tk.reserve, lang)} / ${gnot(tk.fullFund, lang, 0)}`}>
                <span className="mini-bar"><span style={{ width: tk.progressBps > 0 ? `max(3px, ${tk.progressBps / 100}%)` : 0 }} /></span>
                {tk.status === 'graduated' ? 'GnoSwap' : fundPct(tk.progressBps, tk.reserve)}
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
          {`Updated at ${updated}. % is the bonding fund against the full fund (${IS_MAINNET ? '≈ 219,124 GNOT on mainnet-v1' : '200 GNOT on demo-v1'}), not the share of tokens sold. Times come from the ${NETWORK.name} indexer.`}
          {' '}{IS_MAINNET ? 'Real GNOT on Gno.land mainnet.' : 'Symbolic testnet numbers.'}
        </p>
      )}
    </section>
  )
}

/** Live totals from /api/board only: "–" when the indexer is down, never a made-up 0. */
function StatsStrip({ tokens, indexerUp, updated }: { tokens: BoardToken[]; indexerUp: boolean; updated: string }) {
  const s = boardStats(tokens, indexerUp)
  const items: [string, string, string?][] = [
    ['Tokens launched', String(s.launched)],
    ['Trades', indexerUp ? String(s.trades) : '–'],
    ['Volume', s.volume == null ? '–' : `${fmt(s.volume, 2)} GNOT`],
    ['Holders', String(s.holders), 'Summed per token: a wallet holding two tokens counts twice'],
    ['Graduated', String(s.graduated)],
  ]
  return (
    <div className="stats-wrap">
      <ul className="stats-strip" aria-label={`Live ${NETWORK.name} stats`}>
        {items.map(([k, v, tip]) => <li key={k} title={tip}><strong>{v}</strong><span>{k}{tip ? ' ⓘ' : ''}</span></li>)}
      </ul>
      <p className="fine">
        {`Updated ${updated}, from ${NETWORK.chainId} via RPC + indexer.`}
        {s.onlyOwnWallet && ' All activity so far is from the project\'s own wallet; no outside users yet.'}
      </p>
    </div>
  )
}
