import { Suspense, lazy, useEffect, useState } from 'react'
import { Toaster, toast } from './components/Toast'
import { BUILD_CHAIN_ID, IS_MAINNET, NETWORK, READ_ONLY } from './lib/network'
import { Board } from './components/Board'
import { TokenPage } from './components/TokenPage'
import { Create } from './components/Create'
import { Scanner } from './components/Scanner'
import { parseRoute, type Route } from './lib/route'
import { t, type Lang } from './i18n'
import { connectOnyx, walletError } from './lib/adena'
import { reducedMotion, webglOK } from './three/support'

const Bubbles = lazy(() => import('./three/Bubbles'))
// Pages most visitors never open: their code (and Deploy's bundled package sources) loads on demand.
const About = lazy(() => import('./components/About').then((m) => ({ default: m.About })))
const Curve = lazy(() => import('./components/Curve').then((m) => ({ default: m.Curve })))
const Deploy = lazy(() => import('./components/Deploy').then((m) => ({ default: m.Deploy })))
const Profile = lazy(() => import('./components/Profile').then((m) => ({ default: m.Profile })))
const bg3D = typeof window !== 'undefined' && webglOK() && !reducedMotion()

const parse = parseRoute

const load = <T,>(k: string, d: T): T => {
  try {
    const v = localStorage.getItem(k)
    return v == null ? d : (JSON.parse(v) as T)
  } catch {
    return d
  }
}
const save = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {
    /* storage unavailable */
  }
}

export default function App() {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash))
  const lang: Lang = 'en'
  const [pro, setPro] = useState<boolean>(() => load('pro', false))
  const [addr, setAddr] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    const on = () => setRoute(parse(window.location.hash))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => save('pro', pro), [pro])
  useEffect(() => {
    if (route.page === 'notfound') document.title = 'Page not found · Tapster'
    else if (route.page === 'u') document.title = 'Profile · Tapster'
    else document.title = 'Tapster — clean tokens on Gno.land'
  }, [route.page])

  const nav: [Route['page'], string][] = [
    ['scan', t(lang, 'navScan')],
    ['board', 'Board'],
    ['create', t(lang, 'navCreate')],
    ['curve', t(lang, 'navCurve')],
    ['about', t(lang, 'navAbout')],
  ]

  return (
    <div className="app" data-mode={pro ? 'pro' : 'newbie'} data-page={route.page}>
      {bg3D && !pro && route.page === 'scan' && (
        <Suspense fallback={null}>
          <Bubbles />
        </Suspense>
      )}
      <header className="top">
        <a className="brand" href="#/scan" aria-label="Tapster home">
          <svg width="26" height="30" viewBox="0 0 26 30" aria-hidden="true">
            <path d="M3 3h20l-2 24H5z" fill="var(--amber)" stroke="var(--stout)" strokeWidth="2" strokeLinejoin="round" />
            <path d="M3 3h20v5H3z" fill="var(--foam)" stroke="var(--stout)" strokeWidth="2" strokeLinejoin="round" />
          </svg>
          Tapster
        </a>
        <nav aria-label="main">
          {nav.map(([p, label]) => (
            <a key={p} href={`#/${p}`} aria-current={route.page === p || (p === 'board' && route.page === 'token') ? 'page' : undefined}>{label}</a>
          ))}
        </nav>
        <div className="controls">
          <div className="seg small" role="radiogroup" aria-label="mode">
            <button role="radio" aria-checked={!pro} className={!pro ? 'on' : ''} onClick={() => setPro(false)}>{t(lang, 'newbie')}</button>
            <button role="radio" aria-checked={pro} className={pro ? 'on' : ''} onClick={() => setPro(true)}>{t(lang, 'pro')}</button>
          </div>
          <button
            className="btn small"
            onClick={async () => {
              setErr('')
              try {
                setAddr((await connectOnyx()).address)
                toast('Wallet connected')
              } catch (e) {
                setErr(walletError(e, lang))
              }
            }}
          >
            {addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : t(lang, 'connect')}
          </button>
          {addr && <a className="btn small ghost" href={`#/u/${addr}`}>{'Profile'}</a>}
        </div>
      </header>
      {READ_ONLY && (
        <p className="status warn banner" role="note">
          {`Viewing the ${NETWORK.name} ${IS_MAINNET ? 'mainnet' : 'testnet'} (read-only).`}{!IS_MAINNET && ' Testnet GNOT has no value.'}{' '}
          <a href={`?net=${BUILD_CHAIN_ID === 'gnoland-1' ? 'mainnet' : 'onyx'}#/board`} onClick={() => { try { sessionStorage.removeItem('tapster-net') } catch { /* storage blocked */ } }}>
            {BUILD_CHAIN_ID === 'gnoland-1' ? 'Back to mainnet' : 'Back to Onyx'}
          </a>
        </p>
      )}
      {err && <p className="status error banner" role="alert">{err}</p>}
      <main key={route.page}>
        {route.page === 'scan' && <Scanner lang={lang} pro={pro} initial={route.arg} />}
        {route.page === 'board' && <Board lang={lang} pro={pro} />}
        {route.page === 'token' && <TokenPage key={route.arg} lang={lang} pro={pro} arg={route.arg} />}
        {route.page === 'create' && <Create lang={lang} pro={pro} />}
        <Suspense fallback={<p className="note">Loading…</p>}>
          {route.page === 'curve' && <Curve lang={lang} pro={pro} />}
          {route.page === 'about' && <About lang={lang} />}
          {route.page === 'deploy' && <Deploy lang={lang} />}
          {route.page === 'u' && <Profile key={route.arg} lang={lang} pro={pro} address={route.arg ?? ''} />}
        </Suspense>
        {route.page === 'notfound' && (
          <section className="notfound">
            <h1>Page not found</h1>
            <p>There is no page at this address.</p>
            <p><a className="btn primary" href="#/board">Board</a> <a className="btn" href="#/scan">Check a token</a> <a className="btn" href="#/create">Create a token</a></p>
          </section>
        )}
      </main>
      <Toaster />
      <footer>
        <span>Tapster · Gnome Tavern hackathon · {IS_MAINNET ? `Gno.land mainnet (${NETWORK.chainId})` : `${NETWORK.name} testnet (${NETWORK.chainId})`}</span>
        {IS_MAINNET && !READ_ONLY && <a href="?net=onyx#/token/v2/TAPX">See the testnet board with $TAPX graduated on GnoSwap</a>}
        <a href="https://github.com/nguyenkhangph/tapster" target="_blank" rel="noreferrer">GitHub</a>
      </footer>
    </div>
  )
}
