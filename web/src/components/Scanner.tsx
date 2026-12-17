import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { toast } from './Toast'
import { IS_MAINNET, NETWORK } from '../lib/network'
import { SafetyCard } from './Newbie'
import { t, type Lang } from '../i18n'
import { analyze, uncheckedPoints, withMarket, type Analysis } from '../lib/analyzer'
import { SAMPLES } from '../lib/fixtures'
import { fixFor } from '../lib/fixes'
import { TAPSTER, codeHash, getInfo, gnowebLink, latestHeight, parseTapsterKey, qeval, qevalValue, readPackage } from '../lib/gno'
import { connectOnyx, signAndSend, walletError } from '../lib/adena'
import { evaluate, RULE_VERSION } from '../lib/score'
import { Glass } from './Glass'
import { reducedMotion, webglOK } from '../three/support'
import { isTimeout } from '../lib/net'
import { MATURITY_ON, displayLabel, maturityFromInfo } from '../lib/maturity'

const Glass3D = lazy(() => import('../three/Glass3D'))
const use3D = typeof window !== 'undefined' && webglOK() && !reducedMotion()

type State =
  | { kind: 'idle' }
  | { kind: 'loading' }
  | { kind: 'error'; why: 'badPath' | 'notFound' | 'netError' }
  | { kind: 'done'; a: Analysis; sample: boolean; hash?: string; registry?: string; onChain?: boolean; shown?: string }

export function Scanner({ lang, pro, initial }: { lang: Lang; pro: boolean; initial?: string }) {
  const [q, setQ] = useState(initial ?? '')
  const [st, setSt] = useState<State>({ kind: 'idle' })
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState(false)
  const [attest, setAttest] = useState('')

  async function recordAttestation(d: Extract<State, { kind: 'done' }>) {
    setAttest('…')
    try {
      const me = (await connectOnyx()).address
      const scanner = qevalValue(await qeval(TAPSTER.registry, 'Scanner()'))
      if (scanner !== me) throw new Error(`Only the scanner wallet (${scanner}) can write.`)
      const r = d.a.result
      const codes = r.findings.filter((f) => f.critical || f.points < f.max).map((f) => f.code).join(',')
      const h = await latestHeight()
      const hash = await signAndSend(me, [{
        pkg: TAPSTER.registry,
        func: 'RecordAttestation',
        args: [d.a.pkgPath, d.hash ?? '', String(r.score), String(r.label === 'HONEYPOT'), RULE_VERSION, codes, String(h)],
      }])
      setAttest('Recorded on the registry: ' + hash)
    } catch (e) {
      setAttest(walletError(e, lang))
    }
  }
  const last = useRef('')

  const [lastRun, setLastRun] = useState('')
  async function run(path: string) {
    setLastRun(path)
    const p = path.trim()
    if (!p) return
    last.current = p
    const sample = SAMPLES.find((s) => s.id === p || s.pkgPath === p)
    if (sample) {
      last.current = sample.id
      const a0 = analyze(sample.pkgPath, sample.files)
      setSt({ kind: 'done', a: sample.market ? withMarket(a0, sample.market) : a0, sample: true })
      window.location.hash = `#/scan/${sample.id}`
      return
    }
    if (!/^gno\.land\/[pr]\/[a-z0-9_]+(\/[a-zA-Z0-9_.-]+)*$/.test(p)) {
      setSt({ kind: 'error', why: 'badPath' })
      return
    }
    setSt({ kind: 'loading' })
    try {
      const tk = parseTapsterKey(p)
      const files = await readPackage(tk ? tk[0] : p)
      const a = analyze(p, files, tk ? [tk[0]] : [TAPSTER.launchpad])
      const hash = await codeHash(files)
      let onChain = false
      let shown: string | undefined
      if (tk) {
        // Tapster tokens are scored on-chain by the launchpad realm itself.
        // Rebuild the same Input from the realm's ScoreInput() and cross-check.
        const f = async (field: string) => qevalValue(await qeval(tk[0], `ScoreInput("${tk[1]}").${field}`))
        const bps = Number(await f('BuyTaxBps'))
        const input = {
          buyTaxBps: bps, sellTaxBps: bps, canSell: true, sellWhitelistOnly: false, ownerUnboundedTax: false,
          hasBlacklistOrFreeze: false, ownerCanEditBalances: false, ownerUnlimitedMint: false, hasLPWithdraw: false,
          mintRenounced: true, noDangerousAdmin: true, creatorPublic: true, lpLocked: true,
          hasLiquidity: (await f('HasLiquidity')) === 'true', graduatedOrCurve: true, taxLockedOrRuled: true,
          noTransferTax: true, top10Bps: Number(await f('Top10Bps')), creatorBps: Number(await f('CreatorBps')),
          sourceMatchesBlock: true, metadataOnChain: (await f('MetadataOnChain')) === 'true', noScamPattern: true,
        }
        const onchainScore = Number(qevalValue(await qeval(tk[0], `Score("${tk[1]}").Score`)))
        a.input = input
        a.evidence = {}
        a.result = evaluate(input)
        if (a.result.score !== onchainScore) throw new Error(`score mismatch ${a.result.score} vs on-chain ${onchainScore}`)
        onChain = true
        // B03 maturity: the on-chain score stays; the ✓ waits for market evidence.
        if (MATURITY_ON && a.result.label === 'VERIFIED') {
          const info = await getInfo(tk[0], tk[1])
          if (info) shown = displayLabel('VERIFIED', maturityFromInfo(info))
        }
      }
      let registry: string | undefined
      if (TAPSTER.registry) {
        try {
          const raw = await qeval(TAPSTER.registry, `Score("${p}")`)
          const m = raw.match(/\((\d+) int\)\s*\("(\w+)" string\)/)
          // 0 + UNRATED means nobody has recorded this package yet, not a score of zero.
          registry = m ? (m[1] === '0' && m[2] === 'UNRATED' ? 'none' : `${m[2]} ${m[1]}/100`) : raw
        } catch {
          /* registry optional */
        }
      }
      setSt({ kind: 'done', a, sample: false, hash, registry, onChain, shown })
      window.location.hash = `#/scan/${p}`
    } catch (e) {
      // B04: timeouts and 5xx are network errors (with Retry), not "not found".
      setSt({ kind: 'error', why: isTimeout(e) || e instanceof TypeError || /RPC HTTP/.test((e as Error).message) ? 'netError' : 'notFound' })
    }
  }

  // Real tokens launched through Tapster on Onyx: scored on-chain, so they can reach ✓.
  const lpBase = TAPSTER.launchpad.replace(/\/v\d+$/, '')
  // A mainnet build has none of these testnet tokens.
  const live = TAPSTER.launchpad && !IS_MAINNET
    ? [
        { key: `${lpBase}/v2.TAPX`, label: '$TAPX (on GnoSwap)' },
        { key: `${lpBase}/v3.MCAT`, label: '$MCAT (v3)' },
        { key: `${lpBase}/v2.TAPX2`, label: '$TAPX2' },
        { key: `${lpBase}/v1.CAT`, label: '$CAT' },
      ]
    : []
  const suggestions = ['gno.land/r/gnoland/wugnot', 'gno.land/r/gnoswap/gns', ...live.map((l) => l.key)]
  const go = (k: string) => { setQ(k); run(k) }

  useEffect(() => {
    if (initial && initial !== last.current) {
      const s = SAMPLES.find((x) => x.id === initial)
      setQ(s ? s.pkgPath : initial)
      run(initial)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial])

  const done = st.kind === 'done' ? st : null
  const shownLabel = done ? (done.shown ?? done.a.result.label) : null
  // The glass is drawn with the four on-chain colours: a new token is drawn like Basic.
  const label = shownLabel === 'BASIC_NEW' ? 'BASIC' : (done?.a.result.label ?? null)
  const score = done?.a.result.score ?? null
  // B33: no query string (utm, fbclid…) in shared links: origin + path + #/scan/<target>.
  const shareUrl = typeof window !== 'undefined' && done
    ? `${window.location.origin}${window.location.pathname}${window.location.hash.startsWith('#/scan/') ? window.location.hash : `#/scan/${done.a.pkgPath}`}`
    : ''
  const shareText = done
    ? `${done.a.pkgPath}: ${t(lang, `label${shownLabel}`)} ${done.a.result.score}/100 — Tapster (${IS_MAINNET ? 'Gno.land mainnet' : 'testnet demo, Onyx'})`
    : ''

  return (
    <section className="scanner" aria-labelledby="scan-h">
      <div className="scan-main">
        {!IS_MAINNET && <p className="badge-demo" role="note">{`TESTNET DEMO – runs on ${NETWORK.name} (${NETWORK.chainId}), not mainnet`}</p>}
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
        <div className="hero-ctas">
          <a className="btn" href="#/board">Explore board</a>
          <a className="btn" href="#/create">Create a token</a>
        </div>
        {live.length > 0 && (
          <div className="samples">
            <span>{t(lang, 'liveTokens')}</span>
            {live.map((l) => (
              <button key={l.key} className="chip live" onClick={() => go(l.key)}>{l.label}</button>
            ))}
          </div>
        )}
        <div className="samples">
          <span>{t(lang, 'trySamples')}</span>
          {SAMPLES.map((s) => (
            <button key={s.id} className="chip" onClick={() => { setQ(s.pkgPath); run(s.id) }}>
              {s.title[lang]}
            </button>
          ))}
        </div>
        <ul className="hero-points">
          <li>No blacklist, no pause, no sell block</li>
          <li>Liquidity locked at graduation on GnoSwap</li>
          <li>Score any Gno token 0–100</li>
        </ul>
        {st.kind === 'loading' && <p className="status" role="status">{t(lang, 'scanning')}</p>}
        {st.kind === 'error' && (
          <div className="status error" role="alert">
            <p>{t(lang, st.why)}</p>
            {st.why === 'notFound' && IS_MAINNET && lastRun && /\/tapster\/samples\//.test(lastRun) && (
              <p>
                {'The Tapster sample realms live on the Onyx testnet. '}
                <a href={`?net=onyx#/scan/${lastRun}`}>{'Open this one on Onyx (read-only)'}</a>
                {' or try the built-in '}<a href="#/scan/honeypot">{'honeypot sample'}</a>{'.'}
              </p>
            )}
            {st.why === 'netError' && lastRun && (
              <p><button className="btn small" onClick={() => run(lastRun)}>{'Retry'}</button></p>
            )}
            {st.why !== 'netError' && (
              <p className="samples">
                {st.why === 'badPath' && <span>{'For example:'}</span>}
                {suggestions.map((s) => (
                  <button key={s} className="chip" onClick={() => go(s)}>{s.replace(/^gno\.land\/r\/g1\w+\//, '…/')}</button>
                ))}
              </p>
            )}
          </div>
        )}

        {done && !pro && (
          <SafetyCard shown={shownLabel} onDetails={() => { setOpen(true); document.getElementById('verdict')?.scrollIntoView({ behavior: 'smooth', block: 'start' }) }} />
        )}
        {done && (
          <div id="verdict" className={`verdict v-${shownLabel === 'BASIC_NEW' ? 'BASIC' : done.a.result.label}`} role="status">
            <p className="verdict-line">
              <strong>{shownLabel === 'VERIFIED'
                ? <><span className="big-check" aria-hidden="true">✓</span>{t(lang, 'labelVERIFIED').replace(/^✓\s*/, '')}</>
                : t(lang, `label${shownLabel}`)}</strong>
              <span className="score-num">{done.a.result.score}/100</span>
            </p>
            <p>{t(lang, `oneLine${shownLabel}`)}</p>
            {done.a.result.label === 'HONEYPOT' && (
              <ul className="reasons">
                {done.a.result.findings.map((f) => (
                  <li key={f.code}>
                    {f.message[lang]}{pro && f.evidence ? <code> · {f.evidence}</code> : null}
                    {pro && fixFor(f.code, lang) && <div className="fix">{'How to fix: '}{fixFor(f.code, lang)}</div>}
                  </li>
                ))}
              </ul>
            )}
            {done.sample && <p className="note">{t(lang, 'sampleNote')}</p>}
            {done.a.result.label !== 'HONEYPOT' && uncheckedPoints(done.a) > 0 && (
              <p className="note">
                {uncheckedPoints(done.a)} {'points not checked.'} {t(lang, 'unknownData')}
                {done.sample && live.length > 0 && (
                  <> {'See a live token with full data: '}
                    <button className="linkish" onClick={() => go(live[0].key)}>{live[0].label}</button></>
                )}
              </p>
            )}
            {done.registry && (
              <p className="note">
                {done.registry === 'none'
                  ? 'On-chain registry: no record for this package yet. The score above is the scan that just ran in your browser; the registry only has a score once the scanner records one on chain.'
                  : <>
                      {'On-chain registry (score recorded on chain): '}
                      <code>{done.registry}</code>
                    </>}
              </p>
            )}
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
                  toast('Link copied')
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
                        {f.unknown && <div className="ev">{'Not checked: needs on-chain data'}</div>}
                        {f.evidence && <div className="ev">{t(lang, 'evidence')}: <code>{f.evidence}</code></div>}
                        {pro && !f.unknown && f.points < f.max && fixFor(f.code, lang) && (
                          <div className="fix">{'How to fix: '}{fixFor(f.code, lang)}</div>
                        )}
                      </td>
                      <td className="pts">{f.points}/{f.max}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {done.onChain && (
              <p className="note">{'This score is computed on-chain by the Tapster realm.'}</p>
            )}
            {pro && !done.sample && TAPSTER.registry && (
              <div className="actions">
                <button className="btn" onClick={() => recordAttestation(done)}>
                  {'Record on the registry (scanner wallet)'}
                </button>
                {attest && <span className="note" role="status">{attest}</span>}
              </div>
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
        {use3D ? (
          <Suspense fallback={<Glass score={score} label={label} />}>
            <Glass3D score={score} label={label} />
          </Suspense>
        ) : (
          <Glass score={score} label={label} />
        )}
      </div>
    </section>
  )
}
