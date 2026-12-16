import { IS_MAINNET } from '../../lib/network'
// Pro: Pons-style single page (Identity + Economics), dark theme, live "On the board" card.
import type { Lang } from '../../i18n'
import { t } from '../../i18n'
import { fdv, fmt } from '../../lib/curve'
import { LAUNCH_CURVE, LAUNCH_FULL_FUND } from '../../lib/launchCurve'
import { DESC_MAX_CP, UI_NAME_MAX, byteLen, cpLen } from '../../lib/tokenmeta'
import type { CreateForm } from '../../lib/useCreateForm'
import { AiFillBar, FirstBuyField, ImagePicker, LaunchBlock, SafetyBox, TaxField, TextField, TokenImage, TxReview } from './parts'

export function TokenPreviewCard({ f }: { f: CreateForm; lang: Lang }) {
  const v = f.values
  const short = (a: string) => `${a.slice(0, 8)}…${a.slice(-4)}`
  const rows: [string, string][] = [
    ['Supply', '1,000,000,000'],
    ['Graduates at', `${fmt(LAUNCH_FULL_FUND, 0)} GNOT${LAUNCH_CURVE.isDemo ? ' (demo, symbolic)' : ''}`],
    ['Creator fee', `${(v.taxBps / 100).toFixed(2)}%`],
    ['Launch fee', 'none (gas only)'],
    ['Fees to', f.addr ? short(f.addr) : 'creator wallet (yours)'],
  ]
  return (
    <aside className="board-card" aria-label={'On the board'}>
      <p className="eyebrow">{'On the board'} <span className="tag-testnet">{IS_MAINNET ? 'MAINNET-V1' : 'TESTNET DEMO'}</span></p>
      <div className="bc-head">
        <TokenImage f={f} size={64} />
        <div className="bc-id">
          <strong className="bc-name">{v.name || 'Token name'}</strong>
          <span className="bc-sym">${v.symbol || 'TICKER'}</span>
          <span className="chip-pair">WUGNOT pair</span>
        </div>
      </div>
      <p className="bc-desc">{v.description || <span className="muted">{'No description yet.'}</span>}</p>
      <div className="bc-market">
        <span className="muted">Market cap at launch</span>
        <strong>{fmt(fdv(LAUNCH_CURVE, 0n), 2)} GNOT</strong>
        <span className="mini-bar"><span style={{ width: 0 }} /></span>
        <span className="muted">0% bonding fund · score after launch</span>
      </div>
      <dl className="bc-stats">
        {rows.map(([k, val]) => (
          <div key={k}><dt>{k}</dt><dd>{val}</dd></div>
        ))}
      </dl>
    </aside>
  )
}

export function ProCreate({ f, lang }: { f: CreateForm; lang: Lang }) {
  const v = f.values
  const launchLabel = 'Launch token'
  return (
    <>
      <AiFillBar f={f} lang={lang} withDescription />
      <div className="pro-grid">
        <div className="pro-form">
          <section className="pro-card" aria-labelledby="pro-id-h">
            <h3 id="pro-id-h">{'Give it a name and a face.'}</h3>
            <ImagePicker f={f} lang={lang} />
            <div className="row2">
              <TextField lang={lang} label={t(lang, 'name')} value={f.name} onChange={f.setName} onBlur={() => f.touch('name')}
                error={f.err('name')} count={{ n: byteLen(f.name.trim()), max: UI_NAME_MAX, unit: 'byte' }} />
              <TextField lang={lang} label={'Ticker'} value={f.symbol} onChange={f.setSymbol} onBlur={() => f.touch('symbol')}
                error={f.err('symbol')} upper count={{ n: f.symbol.replace(/\s+/g, '').length, max: 10 }} />
            </div>
            <TextField lang={lang} multiline label={'Description'} value={f.description} onChange={f.setDescription}
              onBlur={() => f.touch('description')} error={f.err('description')} count={{ n: cpLen(f.description.trim()), max: DESC_MAX_CP }}
              hint={'One line. No links: use the fields below.'} />
            <div className="row3">
              <TextField lang={lang} label="X" value={f.x} onChange={f.setX} onBlur={() => f.touch('x')} error={f.err('x')} placeholder="@handle" inputMode="url" />
              <TextField lang={lang} label="Telegram" value={f.telegram} onChange={f.setTelegram} onBlur={() => f.touch('telegram')} error={f.err('telegram')} placeholder="t.me/…" inputMode="url" />
              <TextField lang={lang} label="Website" value={f.website} onChange={f.setWebsite} onBlur={() => f.touch('website')} error={f.err('website')} placeholder="https://abc.com" inputMode="url" />
            </div>
          </section>

          <section className="pro-card" aria-labelledby="pro-eco-h">
            <h3 id="pro-eco-h">Economics</h3>
            <div className="field">
              <span className="lbl">{'Pair'}</span>
              <span className="chip-pair">WUGNOT</span>
            </div>
            <TaxField f={f} lang={lang} />
            <FirstBuyField f={f} lang={lang} />
            <SafetyBox lang={lang} />
            <div className="summary">
              <p className="lbl">{'Launch summary'}</p>
              <ul>
                <li>{'One Adena signature'}: {f.calls.length} {f.calls.length === 1 ? 'call' : 'calls'} ({f.calls.map((c) => c.func).join(' → ')})</li>
                <li>{'First buy'}: {v.devBuyUgnot > 0n ? `${fmt(v.devBuyUgnot, 6)} GNOT` : 'none'}{f.quote ? ` ≈ ${f.quote.pct}%` : ''}</li>
                <li>{'Creator tax'} {(v.taxBps / 100).toFixed(2)}% + 1% {'platform fee'}</li>
                <li>{'Image'}: {f.img.s === 'done' ? 'Vercel Blob + SHA-256' : 'generated avatar'}</li>
              </ul>
            </div>
            <div className="pro-actions">
              <LaunchBlock f={f} lang={lang} label={launchLabel} />
            </div>
          </section>
        </div>
        <TokenPreviewCard f={f} lang={lang} />
      </div>

      <TxReview calls={f.calls} lang={lang} pro open img={f.img} />
    </>
  )
}
