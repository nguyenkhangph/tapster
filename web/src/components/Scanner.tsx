import { useEffect, useRef, useState } from 'react'
import { t, type Lang } from '../i18n'
import { analyze, uncheckedPoints, type Analysis } from '../lib/analyzer'
import { SAMPLES } from '../lib/fixtures'
import { TAPSTER, codeHash, gnowebLink, qeval, readPackage } from '../lib/gno'
import { Glass } from './Glass'

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error' }
  | { kind: 'done'; a: Analysis; sample: boolean; hash?: string; registry?: string }

export function Scanner({ lang, pro, initial }: { lang: Lang; pro: boolean; initial?: string }) {
  const [q, setQ] = useState(initial ?? '')
  const [st, setSt] = useState<State>({ kind: 'idle' })
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const last = useRef('')

  async function run(path: string) {
    const p = path.trim()
    if (!p) return
    last.current = p
    const sample = SAMPLES.find((s) => s.id === p || s.pkgPath === p)
    if (sample) {
      last.current = sample.id
      setSt({ kind: 'done', a: analyze(sample.pkgPath, sample.files), sample: true })
      window.location.hash = `#/scan/${sample.id}`
      return
    }
    setSt({ kind: 'loading' })
    try {
      const files = await readPackage(p)
      const a = analyze(p, files, [TAPSTER.launchpad])
      const hash = await codeHash(files)
      let registry: string | undefined
      if (TAPSTER.registry) {
        try {
          registry = await qeval(TAPSTER.registry, `Score("${p}")`)
        } catch {
          /* registry optional */
        }
      }
      setSt({ kind: 'done', a, sample: false, hash, registry })
      window.location.hash = `#/scan/${p}`
    } catch {
      setSt({ kind: 'error' })
    }
  }

  useEffect(() => {
    if (initial && initial !== last.current) {
      const s = SAMPLES.find((x) => x.id === initial)
      setQ(s ? s.pkgPath : initial)
      run(initial)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial])

  const done = st.kind === 'done' ? st : null
  const label = done?.a.result.label ?? null
  const score = done?.a.result.score ?? null
  const shareUrl = typeof window !== 'undefined' ? window.location.href : ''
  const shareText = done
    ? `${done.a.pkgPath}: ${t(lang, `label${done.a.result.label}`)} ${done.a.result.score}/100 — Tapster`
    : ''

  return (
    <section className="scanner" aria-labelledby="scan-h">
      <div className="scan-main">
        <h1 id="scan-h" className="display">{t(lang, 'tagline')}</h1>
        <form
          className="scan-form"
          onSubmit={(e) => {
            e.preventDefault()
            run(q)
          }}
        >
          <label className="sr-only" htmlFor="scan-input">{t(lang, 'scanPlaceholder')}</label>
          <input
            id="scan-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t(lang, 'scanPlaceholder')}
            autoComplete="off"
            spellCheck={false}
          />
          <button type="submit" className="btn primary">{t(lang, 'scanBtn')}</button>
        </form>
        <div className="samples">
          <span>{t(lang, 'trySamples')}</span>
          {SAMPLES.map((s) => (
            <button key={s.id} className="chip" onClick={() => { setQ(s.pkgPath); run(s.id) }}>
              {s.title[lang]}
            </button>
          ))}
        </div>
        {st.kind === 'loading' && <p className="status" role="status">{t(lang, 'scanning')}</p>}
        {st.kind === 'error' && <p className="status error" role="alert">{t(lang, 'rpcError')}</p>}

        {done && (
          <div className={`verdict v-${done.a.result.label}`} role="status">
            <p className="verdict-line">
              <strong>{t(lang, `label${done.a.result.label}`)}</strong>
              <span className="score-num">{done.a.result.score}/100</span>
            </p>
            <p>{t(lang, `oneLine${done.a.result.label}`)}</p>
            {done.a.result.label === 'HONEYPOT' && (
              <ul className="reasons">
                {done.a.result.findings.map((f) => (
                  <li key={f.code}>{f.message[lang]}{pro && f.evidence ? <code> · {f.evidence}</code> : null}</li>
                ))}
              </ul>
            )}
            {done.sample && <p className="note">{t(lang, 'sampleNote')}</p>}
            {done.a.result.label !== 'HONEYPOT' && uncheckedPoints(done.a) > 0 && (
              <p className="note">
                {uncheckedPoints(done.a)} {lang === 'vi' ? 'điểm chưa kiểm được.' : 'points not checked.'} {t(lang, 'unknownData')}
              </p>
            )}
            {done.registry && <p className="note">Registry: <code>{done.registry}</code></p>}
            <div className="actions">
              <a
                className="btn"
                href={`https://x.com/intent/post?text=${encodeURIComponent(shareText)}&url=${encodeURIComponent(shareUrl)}`}
                target="_blank"
                rel="noreferrer"
              >
                {t(lang, 'share')}
              </a>
              <button
                className="btn"
                onClick={() => {
                  navigator.clipboard?.writeText(shareUrl)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              >
                {copied ? t(lang, 'copied') : t(lang, 'copyLink')}
              </button>
              {!done.sample && (
                <a className="btn" href={gnowebLink(done.a.pkgPath)} target="_blank" rel="noreferrer">{t(lang, 'openGnoweb')}</a>
              )}
              {done.a.result.label !== 'HONEYPOT' && !pro && (
                <button className="btn ghost" aria-expanded={open || pro} onClick={() => setOpen(!open)}>
                  {open ? t(lang, 'hideDetails') : t(lang, 'details')}
                </button>
              )}
            </div>
            {(open || pro) && done.a.result.label !== 'HONEYPOT' && (
              <table className="findings">
                <tbody>
                  {done.a.result.findings.map((f) => (
                    <tr key={f.code} className={f.unknown ? 'unk' : f.points === f.max ? 'pass' : 'miss'}>
                      <td>{f.unknown ? '?' : f.points === f.max ? '✓' : '–'}</td>
                      <td>
                        {f.message[lang]}
                        {f.unknown && <div className="ev">{lang === 'vi' ? 'Chưa kiểm: cần dữ liệu on-chain' : 'Not checked: needs on-chain data'}</div>}
                        {f.evidence && <div className="ev">{t(lang, 'evidence')}: <code>{f.evidence}</code></div>}
                      </td>
                      <td className="pts">{f.points}/{f.max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {pro && (
              <p className="meta">
                rules <code>{done.a.result.ruleVersion}</code> · {done.a.exported.length} exported funcs
                {done.hash && <> · sha256 <code>{done.hash.slice(0, 16)}…</code></>}
              </p>
            )}
            <p className="fine">{t(lang, 'notAdvice')}</p>
          </div>
        )}
      </div>
      <div className="scan-glass">
        <Glass score={score} label={label} />
      </div>
    </section>
  )
}
