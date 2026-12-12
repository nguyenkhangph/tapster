// Small building blocks of the create form (Newbie and Pro share them).
import { useId, useState, type ReactNode } from 'react'
import type { Lang } from '../../i18n'
import { t } from '../../i18n'
import { gnokeyCommands, type Call } from '../../lib/adena'
import { DEMO_V1, GNOT, buyQuote, feeSplit, fmt } from '../../lib/curve'
import { ONYX, TAPSTER, gnowebLink } from '../../lib/gno'
import { ACCEPT } from '../../lib/image'
import { fmtGnot, viNum, type Msg } from '../../lib/tokenmeta'
import type { CreateForm } from '../../lib/useCreateForm'

/** A labelled input with counter, error under it, aria-invalid and aria-describedby. No maxLength (B18). */
export function TextField(p: {
  label: ReactNode
  value: string
  onChange: (s: string) => void
  onBlur?: () => void
  error?: Msg
  lang: Lang
  count?: { n: number; max: number; unit?: string }
  hint?: ReactNode
  placeholder?: string
  multiline?: boolean
  inputMode?: 'text' | 'decimal' | 'url'
  upper?: boolean
  className?: string
}) {
  const id = useId()
  const errId = `${id}-err`
  const hintId = `${id}-hint`
  const over = p.count && p.count.n > p.count.max
  const describedBy = [p.error ? errId : '', p.hint ? hintId : ''].filter(Boolean).join(' ') || undefined
  const common = {
    id,
    value: p.value,
    placeholder: p.placeholder,
    'aria-invalid': p.error ? true : undefined,
    'aria-describedby': describedBy,
    onBlur: p.onBlur,
  }
  return (
    <div className={`field ${p.className ?? ''}`}>
      <div className="field-top">
        <label htmlFor={id}>{p.label}</label>
        {p.count && <span className={over ? 'count over' : 'count'} aria-live="polite">{p.count.n}/{p.count.max}{p.count.unit ? ` ${p.count.unit}` : ''}</span>}
      </div>
      {p.multiline
        ? <textarea rows={2} {...common} onChange={(e) => p.onChange(e.target.value)} />
        : <input type="text" inputMode={p.inputMode} autoCapitalize={p.upper ? 'characters' : undefined} {...common}
            onChange={(e) => p.onChange(p.upper ? e.target.value.toUpperCase() : e.target.value)} />}
      {p.hint && <p className="hint" id={hintId}>{p.hint}</p>}
      {p.error && <p className="field-err" id={errId} role="alert">{p.error[p.lang]}</p>}
    </div>
  )
}

const PALETTE = ['#D8892B', '#3E7D52', '#2F6690', '#9C3D54', '#6B4E9B', '#B5651D', '#1F7A8C', '#7A6C1F']

/** Generated avatar for a token without an image: first letter + a color from the ticker. */
export function TokenAvatar({ symbol, name, size = 64 }: { symbol: string; name?: string; size?: number }) {
  const key = symbol || name || '?'
  let h = 0
  for (const ch of key) h = (h * 31 + ch.codePointAt(0)!) >>> 0
  const bg = PALETTE[h % PALETTE.length]
  const letter = (Array.from(symbol || name || '?')[0] ?? '?').toUpperCase()
  return (
    <svg className="avatar" width={size} height={size} viewBox="0 0 64 64" role="img" aria-label={symbol || name || 'token'}>
      <rect width="64" height="64" rx="14" fill={bg} />
      <text x="32" y="42" textAnchor="middle" fontSize="30" fontWeight="700" fill="#fffdf7" fontFamily="var(--display)">{letter}</text>
    </svg>
  )
}

export function TokenImage({ f, size = 64 }: { f: CreateForm; size?: number }) {
  const prev = 'preview' in f.img ? f.img.preview : undefined
  return prev
    ? <img className="avatar" src={prev} width={size} height={size} alt="" />
    : <TokenAvatar symbol={f.values.symbol} name={f.values.name} size={size} />
}

/** Choose or drop a file. There is no URL field anywhere (D28). */
export function ImagePicker({ f, lang }: { f: CreateForm; lang: Lang }) {
  const [over, setOver] = useState(false)
  const id = useId()
  const vi = lang === 'vi'
  const img = f.img
  return (
    <div className="imgpick">
      <span className="lbl" id={`${id}-l`}>{vi ? 'Ảnh token' : 'Token image'} <span className="opt">{vi ? '(tuỳ chọn)' : '(optional)'}</span></span>
      <div
        className={`dropzone${over ? ' over' : ''}`}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); f.pickImage(e.dataTransfer.files?.[0]) }}
      >
        <div className="imgbox"><TokenImage f={f} size={88} /></div>
        <div className="imgctl">
          <label className="btn small filebtn">
            {vi ? 'Chọn ảnh' : 'Choose image'}
            <input id={id} type="file" accept={ACCEPT} className="sr-only" aria-labelledby={`${id}-l`} disabled={f.imgBusy}
              onChange={(e) => { f.pickImage(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <span className="hint">{vi ? 'hoặc kéo-thả vào đây. Vuông, tối đa 5 MB (PNG, JPG, WebP, GIF).' : 'or drop it here. Square, max 5 MB (PNG, JPG, WebP, GIF).'}</span>
          <div className="seg small" role="radiogroup" aria-label={vi ? 'Cách cắt ảnh' : 'Crop'}>
            <button type="button" role="radio" aria-checked={f.fit === 'cover'} className={f.fit === 'cover' ? 'on' : ''} onClick={() => f.changeFit('cover')}>{vi ? 'Cắt giữa' : 'Crop center'}</button>
            <button type="button" role="radio" aria-checked={f.fit === 'contain'} className={f.fit === 'contain' ? 'on' : ''} onClick={() => f.changeFit('contain')}>{vi ? 'Vừa khung' : 'Fit'}</button>
          </div>
          <div aria-live="polite">
            {img.s === 'none' && <span className="hint">{vi ? 'Không chọn ảnh thì dùng ảnh đại diện tự sinh.' : 'No image: a generated avatar is used.'}</span>}
            {img.s === 'busy' && <span className="hint">{vi ? 'Đang xử lý và tải lên…' : 'Processing and uploading…'}</span>}
            {img.s === 'done' && (
              <span className="hint ok">✓ 512×512 · {Math.round(img.bytes / 1024)} KB · SHA-256 <code title={img.sha256}>{img.sha256.slice(0, 10)}…</code>
                {img.gif && (vi ? ' · GIF chỉ giữ khung đầu.' : ' · GIF keeps its first frame.')}</span>
            )}
          </div>
          {img.s === 'error' && (
            <p className="field-err" role="alert">{img.msg[lang]}{' '}
              {img.processed && <button type="button" className="btn ghost small" onClick={f.retryImage}>{vi ? 'Thử lại' : 'Retry'}</button>}
            </p>
          )}
          {img.s !== 'none' && <button type="button" className="btn ghost small" onClick={f.removeImage}>{vi ? 'Bỏ ảnh' : 'Remove image'}</button>}
        </div>
      </div>
    </div>
  )
}

export function AiFillBar({ f, lang, withDescription }: { f: CreateForm; lang: Lang; withDescription: boolean }) {
  return (
    <div className="describe">
      <label htmlFor="desc">{t(lang, 'describe')}</label>
      <div className="row">
        <input id="desc" type="text" value={f.ask} onChange={(e) => f.changeAsk(e.target.value)} placeholder={t(lang, 'describePh')}
          onKeyDown={(e) => { if (e.key === 'Enter' && f.ask.trim() && !f.thinking) f.fill(withDescription) }} />
        <button type="button" className="btn" onClick={() => f.fill(withDescription)} disabled={!f.ask.trim() || f.thinking}>{f.thinking ? '…' : t(lang, 'fill')}</button>
      </div>
      {f.agentMsg && <p className={f.agentMsg.ok ? 'status' : 'status error'} role="status">{f.agentMsg.text}</p>}
    </div>
  )
}

export function FirstBuyField({ f, lang }: { f: CreateForm; lang: Lang }) {
  const vi = lang === 'vi'
  // Rounded down, so the number shown is always accepted (the error message uses the same).
  const max = viNum(fmtGnot(f.maxFirstBuy, 2), lang)
  return (
    <>
      <TextField
        lang={lang}
        label={t(lang, 'devBuy')}
        value={f.firstBuy}
        onChange={f.setFirstBuy}
        onBlur={() => f.touch('firstBuy')}
        inputMode="decimal"
        error={f.err('firstBuy')}
        hint={<>
          {t(lang, 'devBuyHelp')}{f.quote && <> ≈ {fmt(f.quote.tokens, 0)} token ({f.quote.pct}%).</>}{' '}
          {vi ? 'Tối đa' : 'Max'} {max} GNOT{' '}
          <button type="button" className="btn ghost small" onClick={() => { f.setFirstBuy((Number(f.maxFirstBuy) / 1e6).toFixed(6).replace(/\.?0+$/, '')); f.touch('firstBuy') }}>Max</button>
        </>}
      />
      {!f.parsed.errors.firstBuy && f.parsed.warnings.firstBuy && <p className="status warn">{f.parsed.warnings.firstBuy[lang]}</p>}
    </>
  )
}

export function TaxField({ f, lang }: { f: CreateForm; lang: Lang }) {
  const id = useId()
  return (
    <div className="field">
      <label htmlFor={id}>{t(lang, 'step2')}: <strong>{viNum(f.taxPct.toFixed(f.taxPct % 1 ? 2 : 0), lang)}%</strong></label>
      <input id={id} type="range" min={0} max={5} step={0.1} value={f.taxPct} onChange={(e) => f.setTaxPct(Number(e.target.value))} />
      <p className="hint">{t(lang, 'taxHelp')} {lang === 'vi' ? 'Tổng' : 'Total'}: {viNum(((f.values.taxBps + 100) / 100).toFixed(2), lang)}%.</p>
    </div>
  )
}

export function SafetyBox({ lang }: { lang: Lang }) {
  return (
    <aside className="safety" aria-label={t(lang, 'safety')}>
      <h3>{t(lang, 'safety')}</h3>
      <ul>
        <li>{t(lang, 'safety1')}</li>
        <li>{t(lang, 'safety2')}</li>
        <li>{t(lang, 'safety3')}</li>
        <li>{t(lang, 'safety4')}</li>
      </ul>
    </aside>
  )
}

/** Launch button, "missing / wrong" list, wallet result. */
export function LaunchBlock({ f, lang, label }: { f: CreateForm; lang: Lang; label: string }) {
  const vi = lang === 'vi'
  const missing = f.missing()
  return (
    <div className="sign">
      {!f.deployed && <p className="note">{t(lang, 'notDeployed')}</p>}
      <button type="button" className="btn primary launch" disabled={!f.deployed || f.imgBusy || f.signing} onClick={f.launch}>
        {f.signing ? '…' : label}
      </button>
      {f.submitTried && missing.length > 0 && (
        <p className="field-err" role="alert">{vi ? 'Còn thiếu / sai' : 'Missing / wrong'}: {missing.join(', ')}</p>
      )}
      {f.imgBusy && <p className="hint">{vi ? 'Chờ ảnh tải lên xong.' : 'Waiting for the image upload.'}</p>}
      <p className="hint">
        <a href={ONYX.faucet} target="_blank" rel="noreferrer">{t(lang, 'faucet')}</a>
        {' · '}
        <a href="https://docs.gno.land/users/third-party-wallets" target="_blank" rel="noreferrer">{t(lang, 'bridge')}</a>
      </p>
      {f.tx && (
        <p className={f.tx.ok ? 'status' : 'status error'} role="status">
          {f.tx.text}{' '}
          {f.tx.retry && <button type="button" className="btn small" onClick={f.launch}>{vi ? 'Thử lại' : 'Retry'}</button>}
        </p>
      )}
      {f.tx?.ok && f.deployed && (
        <a className="btn" href={gnowebLink(TAPSTER.launchpad, `token/${f.values.symbol}`)} target="_blank" rel="noreferrer">gnoweb</a>
      )}
    </div>
  )
}

export function CopyButton({ text, lang }: { text: string; lang: Lang }) {
  const [done, setDone] = useState(false)
  return (
    <button type="button" className="btn small copy" onClick={async () => {
      try {
        await navigator.clipboard?.writeText(text)
        setDone(true)
        setTimeout(() => setDone(false), 1500)
      } catch { /* clipboard blocked */ }
    }}>{done ? (lang === 'vi' ? 'Đã chép' : 'Copied') : (lang === 'vi' ? 'Sao chép' : 'Copy')}</button>
  )
}

/** Every call of the single signature, the image URL + SHA-256, and gnokey commands (B21: scrolls inside). */
export function TxReview({ calls, lang, pro, open, img }: { calls: Call[]; lang: Lang; pro: boolean; open?: boolean; img?: CreateForm['img'] }) {
  const taxNet = (bps: number) => buyQuote(DEMO_V1, 0n, feeSplit(GNOT, BigInt(bps)).net).tokensOut
  const lp = calls.find((c) => c.func === 'LaunchToken')
  const bps = lp ? Number(lp.args[6]) || 0 : 0
  const cmds = gnokeyCommands(calls)
  return (
    <details className="txreview" open={open}>
      <summary>{t(lang, 'txReview')}</summary>
      <ol>
        {calls.map((c, i) => (
          <li key={i}><code>{c.pkg}.{c.func}({c.args.map((a) => JSON.stringify(a)).join(', ')}){c.send ? ` send=${c.send}` : ''}</code></li>
        ))}
      </ol>
      {pro && img?.s === 'done' && (
        <dl className="kv">
          <dt>{lang === 'vi' ? 'URL ảnh' : 'Image URL'}</dt><dd><a href={img.url} target="_blank" rel="noreferrer">{img.url}</a></dd>
          <dt>SHA-256</dt><dd><code>{img.sha256}</code></dd>
        </dl>
      )}
      {pro && !TAPSTER.tokenmeta && (
        <p className="hint">{lang === 'vi' ? 'tokenmeta/v1 chưa triển khai trên Onyx: chưa có lời gọi SetMeta (mô tả, SHA-256 ảnh).' : 'tokenmeta/v1 is not deployed on Onyx yet: no SetMeta call (description, image SHA-256).'}</p>
      )}
      {pro && (
        <>
          <div className="pre-head"><span className="hint">gnokey</span><CopyButton text={cmds} lang={lang} /></div>
          <pre>{cmds}</pre>
        </>
      )}
      <p className="hint">{lang === 'vi' ? 'Mua 1 GNOT ở giá đầu' : '1 GNOT at the start price'}: ≈ {fmt(taxNet(bps), 0)} token (demo-v1)</p>
    </details>
  )
}
