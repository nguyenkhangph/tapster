import { useEffect, useMemo, useRef, useState } from 'react'
import { t, type Lang } from '../i18n'
import { connect, gnokeyCommands, hasAdena, launchCalls, signAndSend } from '../lib/adena'
import { realmAddress } from '../lib/address'
import { DEMO_V1, GNOT, buyQuote, feeSplit, fmt } from '../lib/curve'
import { ONYX, TAPSTER, freeSymbol, gnowebLink, symbolTaken } from '../lib/gno'
import { runAgent } from '../lib/agent'

const SYMBOL_RE = /^[A-Za-z][A-Za-z0-9]{1,9}$/

export function Create({ lang, pro }: { lang: Lang; pro: boolean }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [image, setImage] = useState('')
  const [x, setX] = useState('')
  const [tg, setTg] = useState('')
  const [web, setWeb] = useState('')
  const [taxPct, setTaxPct] = useState(2)
  const [devBuy, setDevBuy] = useState(1)
  const [desc, setDesc] = useState('')
  const [agentMsg, setAgentMsg] = useState<{ ok: boolean; text: string } | null>(null)
  const [addr, setAddr] = useState('')
  const [lpAddr, setLpAddr] = useState('')
  const [tx, setTx] = useState<{ ok: boolean; text: string } | null>(null)

  const deployed = !!TAPSTER.launchpad
  const launchpadPath = TAPSTER.launchpad || 'gno.land/r/<your-g1-address>/tapster/launchpad/v1'
  useEffect(() => {
    if (deployed) realmAddress(TAPSTER.launchpad).then(setLpAddr)
  }, [deployed])

  const taxBps = Math.round(taxPct * 100)
  const devUgnot = BigInt(Math.round(devBuy * 1e6))
  const preview = useMemo(() => {
    if (devUgnot <= 0n) return null
    const s = feeSplit(devUgnot, BigInt(taxBps))
    try {
      const { tokensOut } = buyQuote(DEMO_V1, 0n, s.net)
      return { tokens: tokensOut, pct: Number((tokensOut * 10_000n) / DEMO_V1.supply) / 100 }
    } catch {
      return null
    }
  }, [devUgnot, taxBps])

  const calls = launchCalls(launchpadPath, lpAddr || '<launchpad-realm-address>', {
    name, symbol: symbol.toUpperCase(), image, x, telegram: tg, website: web, taxBps, devBuyUgnot: devUgnot, demo: true,
  })
  const valid = name.trim().length > 0 && name.length <= 40 && SYMBOL_RE.test(symbol) && taxBps >= 0 && taxBps <= 500

  const [thinking, setThinking] = useState(false)

  // Each request gets an id; a reply that arrives after the text changed or after a newer
  // request is dropped, so an answer never shows under the wrong sentence.
  const reqId = useRef(0)

  async function fill() {
    const id = ++reqId.current
    const asked = desc.trim()
    const stale = () => id !== reqId.current
    setAgentMsg(null)
    setThinking(true)
    // Reply in the interface language; Vietnamese with diacritics always gets Vietnamese.
    const ml: Lang = /[ăâđêôơưàáạảãèéẹẻẽìíịỉĩòóọỏõùúụủũỳýỵỷỹ]/i.test(desc) ? 'vi' : lang
    const r = await runAgent(asked, ml)
    if (stale()) return
    const via = r.source === 'llm'
      ? (ml === 'vi' ? ' (AI đề xuất, luật Tapster kiểm tra cuối · testnet Onyx)' : ' (suggested by AI, checked by Tapster rules · Onyx testnet)')
      : (ml === 'vi' ? ' (bộ luật cố định · testnet Onyx)' : ' (fixed rules · Onyx testnet)')
    const supplyNote = /tổng cung|nguồn cung|supply|tỷ token|billion/i.test(asked) ? ' ' + t(ml, 'supplyFixed') : ''
    if (!r.ok) {
      // Rules carry both languages; an LLM refusal is already in the user's language.
      setThinking(false)
      setAgentMsg({ ok: false, text: `“${asked}” → ${r.reason[ml]}${via}` })
      return
    }
    const s = r.spec
    // On-chain check: is the symbol already launched? Suggest the first free variant.
    let symNote = ''
    if (s.symbol && deployed) {
      const taken = await symbolTaken(s.symbol)
      if (stale()) return
      if (taken) {
        const alt = await freeSymbol(s.symbol)
        if (stale()) return
        symNote = ' ' + (ml === 'vi'
          ? `Ký hiệu ${s.symbol} đã có trên Onyx${alt ? `, đổi sang ${alt}` : ', hãy chọn ký hiệu khác'}.`
          : `${s.symbol} is already taken on Onyx${alt ? `; switched to ${alt}` : '; pick another symbol'}.`)
        if (alt) s.symbol = alt
      } else if (taken === false) {
        symNote = ' ' + (ml === 'vi' ? `Ký hiệu ${s.symbol} còn trống trên Onyx.` : `${s.symbol} is free on Onyx.`)
      }
    }
    if (s.name) setName(s.name)
    if (s.symbol) setSymbol(s.symbol)
    if (s.taxBps != null) setTaxPct(s.taxBps / 100)
    if (s.x) setX(s.x)
    if (s.telegram) setTg(s.telegram)
    if (s.website) setWeb(s.website)
    setThinking(false)
    setAgentMsg({ ok: true, text: `“${asked}” → ` + (ml === 'vi' ? 'Đã điền. Kiểm tra lại rồi ký.' : 'Filled in. Review, then sign.') + symNote + supplyNote + via })
  }

  async function launch() {
    setTx(null)
    try {
      const a = addr || (await connect()).address
      setAddr(a)
      const hash = await signAndSend(a, calls)
      setTx({ ok: true, text: `${t(lang, 'sent')}: ${hash}` })
    } catch (e) {
      const m = (e as Error).message
      setTx({ ok: false, text: m === 'ADENA_MISSING' ? t(lang, 'noAdena') : m })
    }
  }

  const steps = [t(lang, 'step1'), t(lang, 'step2'), t(lang, 'step3')]
  const showAll = pro

  return (
    <section className="create" aria-labelledby="create-h">
      <h2 id="create-h">{t(lang, 'navCreate')}</h2>
      <p className="badge-demo" role="note">{t(lang, 'demoBadge')}</p>

      <div className="describe">
        <label htmlFor="desc">{t(lang, 'describe')}</label>
        <div className="row">
          <input id="desc" value={desc} onChange={(e) => {
            setDesc(e.target.value)
            if (thinking || agentMsg) {
              reqId.current++ // cancel the pending reply
              setThinking(false)
              setAgentMsg(null)
            }
          }} placeholder={t(lang, 'describePh')} />
          <button className="btn" onClick={fill} disabled={!desc.trim() || thinking}>{thinking ? '…' : t(lang, 'fill')}</button>
        </div>
        {agentMsg && <p className={agentMsg.ok ? 'status' : 'status error'} role="status">{agentMsg.text}</p>}
      </div>

      {!showAll && (
        <ol className="stepper" aria-label="steps">
          {steps.map((s, i) => (
            <li key={s} aria-current={i === step ? 'step' : undefined} className={i < step ? 'done' : ''}>{s}</li>
          ))}
        </ol>
      )}

      <div className="create-grid">
        <div className="form">
          {(showAll || step === 0) && (
            <fieldset>
              <legend className="sr-only">{steps[0]}</legend>
              <label>{t(lang, 'name')}<input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} /></label>
              <label>{t(lang, 'symbol')}<input value={symbol} maxLength={10} onChange={(e) => setSymbol(e.target.value.toUpperCase())} /></label>
              {symbol && !SYMBOL_RE.test(symbol) && (
                <p className="status error">{lang === 'vi' ? '2–10 chữ/số, bắt đầu bằng chữ.' : '2–10 letters/digits, starting with a letter.'}</p>
              )}
              <p className="hint">{t(lang, 'supplyFixed')}</p>
              <label>{t(lang, 'image')}<input value={image} onChange={(e) => setImage(e.target.value)} placeholder="https://" /></label>
              {showAll && (
                <>
                  <label>X<input value={x} onChange={(e) => setX(e.target.value)} placeholder="https://x.com/…" /></label>
                  <label>Telegram<input value={tg} onChange={(e) => setTg(e.target.value)} placeholder="https://t.me/…" /></label>
                  <label>Website<input value={web} onChange={(e) => setWeb(e.target.value)} placeholder="https://" /></label>
                </>
              )}
            </fieldset>
          )}
          {(showAll || step === 1) && (
            <fieldset>
              <legend className="sr-only">{steps[1]}</legend>
              <label>
                {t(lang, 'step2')}: <strong>{taxPct.toFixed(taxPct % 1 ? 2 : 0)}%</strong>
                <input type="range" min={0} max={5} step={0.1} value={taxPct} onChange={(e) => setTaxPct(Number(e.target.value))} />
              </label>
              <p className="hint">{t(lang, 'taxHelp')} {lang === 'vi' ? 'Tổng' : 'Total'}: {((taxBps + 100) / 100).toFixed(2)}%.</p>
              <label>
                {t(lang, 'devBuy')}
                <input type="number" min={0} step={0.1} value={devBuy} onChange={(e) => setDevBuy(Math.max(0, Number(e.target.value)))} />
              </label>
              <p className="hint">
                {t(lang, 'devBuyHelp')}
                {preview && <> ≈ {fmt(preview.tokens, 0)} token ({preview.pct}%).</>}
              </p>
            </fieldset>
          )}
          {(showAll || step === 2) && (
            <div className="sign">
              {!deployed && <p className="note">{t(lang, 'notDeployed')}</p>}
              <button className="btn primary" disabled={!valid || !deployed} onClick={launch}>{t(lang, 'launchBtn')}</button>
              {!hasAdena() && <p className="hint">{t(lang, 'noAdena')}</p>}
              <p className="hint">
                <a href={ONYX.faucet} target="_blank" rel="noreferrer">{t(lang, 'faucet')}</a>
                {' · '}
                <a href="https://docs.gno.land/users/third-party-wallets" target="_blank" rel="noreferrer">{t(lang, 'bridge')}</a>
              </p>
              {tx && <p className={tx.ok ? 'status' : 'status error'} role="status">{tx.text}</p>}
              {tx?.ok && deployed && (
                <a className="btn" href={gnowebLink(TAPSTER.launchpad, `token/${symbol}`)} target="_blank" rel="noreferrer">gnoweb</a>
              )}
            </div>
          )}
          {!showAll && (
            <div className="nav-steps">
              {step > 0 && <button className="btn ghost" onClick={() => setStep(step - 1)}>{t(lang, 'back')}</button>}
              {step < 2 && (
                <button className="btn" onClick={() => setStep(step + 1)} disabled={step === 0 && !(name.trim() && SYMBOL_RE.test(symbol))}>
                  {t(lang, 'next')}
                </button>
              )}
            </div>
          )}
        </div>

        <aside className="safety" aria-label={t(lang, 'safety')}>
          <h3>{t(lang, 'safety')}</h3>
          <ul>
            <li>{t(lang, 'safety1')}</li>
            <li>{t(lang, 'safety2')}</li>
            <li>{t(lang, 'safety3')}</li>
            <li>{t(lang, 'safety4')}</li>
          </ul>
        </aside>
      </div>

      {(pro || step === 2) && (
        <details className="txreview" open={pro}>
          <summary>{t(lang, 'txReview')}</summary>
          <ol>
            {calls.map((c, i) => (
              <li key={i}><code>{c.pkg}.{c.func}({c.args.map((a) => JSON.stringify(a)).join(', ')}){c.send ? ` send=${c.send}` : ''}</code></li>
            ))}
          </ol>
          {pro && (
            <>
              <p className="hint">gnokey</p>
              <pre>{gnokeyCommands(calls)}</pre>
            </>
          )}
          <p className="hint">{lang === 'vi' ? 'Mua 1 GNOT ở giá đầu' : '1 GNOT at the start price'}: ≈ {fmt(buyQuote(DEMO_V1, 0n, feeSplit(GNOT, BigInt(taxBps)).net).tokensOut, 0)} token (demo-v1)</p>
        </details>
      )}
    </section>
  )
}
