import { useEffect, useMemo, useRef, useState } from 'react'
import { t, type Lang } from '../i18n'
import { connect, gnokeyCommands, hasAdena, launchCalls, signAndSend } from '../lib/adena'
import { realmAddress } from '../lib/address'
import { DEMO_V1, GNOT, buyQuote, feeSplit, firstBuyPct, fmt, grossToFill } from '../lib/curve'
import { ONYX, TAPSTER, freeSymbol, gnowebLink, symbolTaken } from '../lib/gno'
import { runAgent } from '../lib/agent'
import { ACCEPT, ImageError, processImage, uploadImage, type Processed } from '../lib/image'
import { DESC_MAX_CP, FIELD_LABEL, FIELD_ORDER, UI_NAME_MAX, byteLen, cpLen, fmtGnot, parseCreateForm, type Field, type Msg } from '../lib/tokenmeta'

type ImgState =
  | { s: 'none' }
  | { s: 'busy'; preview?: string }
  | { s: 'done'; preview: string; url: string; sha256: string; bytes: number; gif: boolean }
  | { s: 'error'; preview?: string; msg: Msg; processed?: Processed }

export function Create({ lang, pro }: { lang: Lang; pro: boolean }) {
  const [step, setStep] = useState(0)
  const [name, setName] = useState('')
  const [symbol, setSymbol] = useState('')
  const [img, setImg] = useState<ImgState>({ s: 'none' })
  const [tokenDesc, setTokenDesc] = useState('')
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({})
  const [x, setX] = useState('')
  const [tg, setTg] = useState('')
  const [web, setWeb] = useState('')
  const [taxPct, setTaxPct] = useState(2)
  const [devBuy, setDevBuy] = useState('1')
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
  // Cap: one buy may not overfill the demo-v1 curve (≈ 202.02 GNOT at 0% tax, 212.77 at 5%).
  const maxFirstBuy = useMemo(() => grossToFill(DEMO_V1, BigInt(taxBps)), [taxBps])
  const parsed = useMemo(() => parseCreateForm(
    {
      name, symbol, description: tokenDesc, x, telegram: tg, website: web, taxPct, firstBuy: devBuy,
      imageUrl: img.s === 'done' ? img.url : '', imageSha256: img.s === 'done' ? img.sha256 : '',
    },
    { maxFirstBuyUgnot: maxFirstBuy, firstBuyPct: (g, bps) => firstBuyPct(DEMO_V1, g, bps) },
  ), [name, symbol, tokenDesc, x, tg, web, taxPct, devBuy, img, maxFirstBuy])
  const v = parsed.values
  const devUgnot = v.devBuyUgnot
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
    name: v.name, symbol: v.symbol, image: v.imageUrl, x: v.x, telegram: v.telegram, website: v.website,
    taxBps: v.taxBps, devBuyUgnot: devUgnot, demo: true,
  })
  // tokenmeta/v1: description + image hash, last message of the same tx (creator-only, once).
  if (TAPSTER.tokenmeta && (v.description || v.imageSha256)) {
    calls.push({ pkg: TAPSTER.tokenmeta, func: 'SetMeta', args: [v.symbol, v.description, v.imageSha256] })
  }
  const imgBusy = img.s === 'busy'
  const valid = parsed.ok && !imgBusy && img.s !== 'error'
  const [submitTried, setSubmitTried] = useState(false)
  const err = (f: Field) => (touched[f] || submitTried) && parsed.errors[f]
  const touch = (f: Field) => setTouched((o) => (o[f] ? o : { ...o, [f]: true }))
  const missing = FIELD_ORDER.filter((f) => parsed.errors[f]).map((f) => FIELD_LABEL[f][lang])

  const imgAbort = useRef<AbortController | null>(null)
  async function pickImage(file: File | undefined) {
    if (!file) return
    imgAbort.current?.abort()
    const ac = new AbortController()
    imgAbort.current = ac
    setImg({ s: 'busy' })
    let p: Processed | undefined
    try {
      p = await processImage(file)
      if (ac.signal.aborted) return
      setImg({ s: 'busy', preview: p.previewUrl })
      const u = await uploadImage(p, ac.signal)
      if (ac.signal.aborted) return
      setImg({ s: 'done', preview: p.previewUrl, url: u.url, sha256: u.sha256, bytes: u.bytes, gif: p.gifFirstFrame })
    } catch (e) {
      if (ac.signal.aborted) return
      const msg = e instanceof ImageError ? e.msg : { vi: 'Không xử lý được ảnh.', en: 'Could not process the image.' }
      setImg({ s: 'error', preview: p?.previewUrl, msg, processed: p })
    }
  }
  async function retryUpload() {
    if (img.s !== 'error' || !img.processed) return
    const p = img.processed
    const ac = new AbortController()
    imgAbort.current = ac
    setImg({ s: 'busy', preview: p.previewUrl })
    try {
      const u = await uploadImage(p, ac.signal)
      if (!ac.signal.aborted) setImg({ s: 'done', preview: p.previewUrl, url: u.url, sha256: u.sha256, bytes: u.bytes, gif: p.gifFirstFrame })
    } catch (e) {
      if (!ac.signal.aborted) setImg({ s: 'error', preview: p.previewUrl, msg: e instanceof ImageError ? e.msg : { vi: 'Tải ảnh lên không được.', en: 'Upload failed.' }, processed: p })
    }
  }
  function removeImage() {
    imgAbort.current?.abort()
    setImg({ s: 'none' })
  }
  useEffect(() => () => imgAbort.current?.abort(), [])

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
    setSubmitTried(true)
    if (!valid) return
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
              <div className="imgpick">
                <span className="lbl">{lang === 'vi' ? 'Ảnh token (tuỳ chọn)' : 'Token image (optional)'}</span>
                <div className="imgrow">
                  <div className="imgbox" aria-hidden="true">
                    {'preview' in img && img.preview ? <img src={img.preview} alt="" /> : <span>+</span>}
                  </div>
                  <div className="imgctl">
                    <input id="imgfile" type="file" accept={ACCEPT} disabled={imgBusy}
                      onChange={(e) => { pickImage(e.target.files?.[0]); e.target.value = '' }} />
                    <p className="hint">{lang === 'vi'
                      ? 'PNG, JPG, WebP, GIF ≤ 5 MB. Ảnh được cắt vuông 512×512, xoá EXIF, lưu kèm mã SHA-256.'
                      : 'PNG, JPG, WebP, GIF ≤ 5 MB. Cropped square to 512×512, EXIF removed, stored with its SHA-256.'}</p>
                    {imgBusy && <p className="hint" role="status">{lang === 'vi' ? 'Đang xử lý và tải lên…' : 'Processing and uploading…'}</p>}
                    {img.s === 'done' && (
                      <p className="hint" role="status">
                        ✓ {Math.round(img.bytes / 1024)} KB · <code title={img.sha256}>{img.sha256.slice(0, 12)}…</code>
                        {img.gif && (lang === 'vi' ? ' · GIF chỉ giữ khung đầu.' : ' · GIF keeps its first frame only.')}
                      </p>
                    )}
                    {img.s === 'error' && (
                      <p className="status error" role="alert">{img.msg[lang]}{' '}
                        {img.processed && <button type="button" className="btn ghost" onClick={retryUpload}>{lang === 'vi' ? 'Thử lại' : 'Retry'}</button>}
                      </p>
                    )}
                    {img.s !== 'none' && <button type="button" className="btn ghost" onClick={removeImage}>{lang === 'vi' ? 'Bỏ ảnh' : 'Remove image'}</button>}
                  </div>
                </div>
              </div>
              <label>{t(lang, 'name')} <span className="count">{byteLen(name.trim())}/{UI_NAME_MAX} byte</span>
                <input value={name} onChange={(e) => setName(e.target.value)} onBlur={() => touch('name')} aria-invalid={!!err('name')} />
              </label>
              {err('name') && <p className="status error">{parsed.errors.name![lang]}</p>}
              <label>{t(lang, 'symbol')}<input value={symbol} maxLength={10} onChange={(e) => setSymbol(e.target.value.toUpperCase())} onBlur={() => touch('symbol')} aria-invalid={!!err('symbol')} /></label>
              {err('symbol') && <p className="status error">{parsed.errors.symbol![lang]}</p>}
              <p className="hint">{t(lang, 'supplyFixed')}</p>
              <label>{lang === 'vi' ? 'Mô tả (tuỳ chọn)' : 'Description (optional)'} <span className="count">{cpLen(tokenDesc.trim())}/{DESC_MAX_CP}</span>
                <textarea rows={2} value={tokenDesc} onChange={(e) => setTokenDesc(e.target.value)} onBlur={() => touch('description')} aria-invalid={!!err('description')}
                  placeholder={lang === 'vi' ? 'Một dòng, không link' : 'One line, no links'} />
              </label>
              {err('description') && <p className="status error">{parsed.errors.description![lang]}</p>}
              {tokenDesc.trim() && !TAPSTER.tokenmeta && (
                <p className="hint">{lang === 'vi' ? 'tokenmeta/v1 chưa triển khai: mô tả sẽ chưa được ghi lên chuỗi.' : 'tokenmeta/v1 is not deployed yet: the description will not be stored on chain.'}</p>
              )}
              {showAll && (
                <>
                  <label>X<input value={x} onChange={(e) => setX(e.target.value)} onBlur={() => touch('x')} placeholder="@handle / https://x.com/…" /></label>
                  {err('x') && <p className="status error">{parsed.errors.x![lang]}</p>}
                  <label>Telegram<input value={tg} onChange={(e) => setTg(e.target.value)} onBlur={() => touch('telegram')} placeholder="https://t.me/…" /></label>
                  {err('telegram') && <p className="status error">{parsed.errors.telegram![lang]}</p>}
                  <label>Website<input value={web} onChange={(e) => setWeb(e.target.value)} onBlur={() => touch('website')} placeholder="https://" /></label>
                  {err('website') && <p className="status error">{parsed.errors.website![lang]}</p>}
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
                <input inputMode="decimal" value={devBuy} onChange={(e) => setDevBuy(e.target.value)} onBlur={() => touch('firstBuy')} aria-invalid={!!err('firstBuy')} />
              </label>
              <p className="hint">
                {t(lang, 'devBuyHelp')}
                {preview && <> ≈ {fmt(preview.tokens, 0)} token ({preview.pct}%).</>}
                {' '}{lang === 'vi' ? 'Tối đa' : 'Max'} {fmtGnot(maxFirstBuy)} GNOT
                {' '}<button type="button" className="btn ghost" onClick={() => setDevBuy(fmtGnot(maxFirstBuy, 6).replace(/,/g, ''))}>Max</button>
              </p>
              {err('firstBuy') && <p className="status error">{parsed.errors.firstBuy![lang]}</p>}
              {!parsed.errors.firstBuy && parsed.warnings.firstBuy && <p className="status warn">{parsed.warnings.firstBuy[lang]}</p>}
            </fieldset>
          )}
          {(showAll || step === 2) && (
            <div className="sign">
              {!deployed && <p className="note">{t(lang, 'notDeployed')}</p>}
              <button className="btn primary" disabled={!deployed || imgBusy} onClick={launch}>
                {pro ? (lang === 'vi' ? 'Ra mắt token' : 'Launch token') : t(lang, 'launchBtn')}
              </button>
              {submitTried && missing.length > 0 && (
                <p className="status error" role="alert">{lang === 'vi' ? 'Thiếu / sai' : 'Missing / wrong'}: {missing.join(', ')}</p>
              )}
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
                <button className="btn" onClick={() => setStep(step + 1)}
                  disabled={(step === 0 && !!(parsed.errors.name || parsed.errors.symbol || parsed.errors.description || imgBusy)) || (step === 1 && !!(parsed.errors.tax || parsed.errors.firstBuy))}>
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
