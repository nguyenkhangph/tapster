import { Suspense, lazy, useEffect, useState } from 'react'
import { About } from './components/About'
import { Board } from './components/Board'
import { TokenPage } from './components/TokenPage'
import { Create } from './components/Create'
import { Curve } from './components/Curve'
import { Deploy } from './components/Deploy'
import { Scanner } from './components/Scanner'
import { t, type Lang } from './i18n'
import { connectOnyx, walletError } from './lib/adena'
import { reducedMotion, webglOK } from './three/support'

const Bubbles = lazy(() => import('./three/Bubbles'))
const bg3D = typeof window !== 'undefined' && webglOK() && !reducedMotion()

type Route = { page: 'scan' | 'board' | 'token' | 'create' | 'curve' | 'about' | 'deploy'; arg?: string }

function parse(hash: string): Route {
  const [, page, ...rest] = hash.replace(/^#/, '').split('/')
  if (page === 'token') return { page, arg: rest.join('/') }
  if (page === 'board' || page === 'create' || page === 'curve' || page === 'about' || page === 'deploy') return { page }
  return { page: 'scan', arg: rest.join('/') || undefined }
}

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
  const [lang, setLang] = useState<Lang>(() => load('lang', navigator.language?.startsWith('vi') ? 'vi' : 'en'))
  const [pro, setPro] = useState<boolean>(() => load('pro', false))
  const [addr, setAddr] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    const on = () => setRoute(parse(window.location.hash))
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  // B32: the language is stored only when the user picks one, not on every visit.
  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])
  const pickLang = (l: Lang) => {
    setLang(l)
    save('lang', l)
  }
  useEffect(() => save('pro', pro), [pro])

  const nav: [Route['page'], string][] = [
    ['scan', t(lang, 'navScan')],
    ['board', 'Board'],
    ['create', t(lang, 'navCreate')],
    ['curve', t(lang, 'navCurve')],
    ['about', t(lang, 'navAbout')],
  ]

  return (
    <div className="app">
      {bg3D && (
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
          <div className="seg small" role="radiogroup" aria-label="language">
            {(['vi', 'en'] as const).map((l) => (
              <button key={l} role="radio" aria-checked={lang === l} className={lang === l ? 'on' : ''} onClick={() => pickLang(l)}>
                {l.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            className="btn small"
            onClick={async () => {
              setErr('')
              try {
                setAddr((await connectOnyx()).address)
              } catch (e) {
                setErr(walletError(e, lang))
              }
            }}
          >
            {addr ? `${addr.slice(0, 6)}…${addr.slice(-4)}` : t(lang, 'connect')}
          </button>
        </div>
      </header>
      {err && <p className="status error banner" role="alert">{err}</p>}
      <main>
        {route.page === 'scan' && <Scanner lang={lang} pro={pro} initial={route.arg} />}
        {route.page === 'board' && <Board lang={lang} pro={pro} />}
        {route.page === 'token' && <TokenPage key={route.arg} lang={lang} pro={pro} arg={route.arg} />}
        {route.page === 'create' && <Create lang={lang} pro={pro} />}
        {route.page === 'curve' && <Curve lang={lang} pro={pro} />}
        {route.page === 'about' && <About lang={lang} />}
        {route.page === 'deploy' && <Deploy lang={lang} />}
      </main>
      <footer>
        <span>Tapster · Gnome Tavern hackathon · Onyx testnet (onyx-1)</span>
        <a href="https://github.com/nguyenkhangph/tapster" target="_blank" rel="noreferrer">GitHub</a>
      </footer>
    </div>
  )
}
