// Pro: Pons-style single page (Identity + Economics), dark theme, live "On the board" card.
import type { Lang } from '../../i18n'
import { t } from '../../i18n'
import { DEMO_V1, fmt, realReserve } from '../../lib/curve'
import { DESC_MAX_CP, UI_NAME_MAX, byteLen, cpLen, viNum } from '../../lib/tokenmeta'
import type { CreateForm } from '../../lib/useCreateForm'
import { AiFillBar, FirstBuyField, ImagePicker, LaunchBlock, SafetyBox, TaxField, TextField, TokenImage, TxReview } from './parts'

export function TokenPreviewCard({ f, lang }: { f: CreateForm; lang: Lang }) {
  const vi = lang === 'vi'
  const v = f.values
  const short = (a: string) => `${a.slice(0, 8)}…${a.slice(-4)}`
  const rows: [string, string][] = [
    ['Supply', '1,000,000,000'],
    [vi ? 'Tốt nghiệp ở' : 'Graduates at', `${fmt(realReserve(DEMO_V1, DEMO_V1.soldOnCurve), 0)} GNOT ${vi ? '(demo, tượng trưng)' : '(demo, symbolic)'}`],
    [vi ? 'Phí creator' : 'Creator fee', `${viNum((v.taxBps / 100).toFixed(2), lang)}%`],
    [vi ? 'Phí ra mắt' : 'Launch fee', vi ? 'không có (chỉ gas)' : 'none (gas only)'],
    [vi ? 'Phí về' : 'Fees to', f.addr ? short(f.addr) : (vi ? 'ví creator (ví của bạn)' : 'creator wallet (yours)')],
  ]
  return (
    <aside className="board-card" aria-label={vi ? 'Trên board' : 'On the board'}>
      <p className="eyebrow">{vi ? 'Trên board' : 'On the board'} <span className="tag-testnet">TESTNET DEMO</span></p>
      <div className="bc-head">
        <TokenImage f={f} size={64} />
        <div className="bc-id">
          <strong className="bc-name">{v.name || (vi ? 'Tên token' : 'Token name')}</strong>
          <span className="bc-sym">${v.symbol || 'TICKER'}</span>
          <span className="chip-pair">WUGNOT pair</span>
        </div>
      </div>
      <p className="bc-desc">{v.description || <span className="muted">{vi ? 'Chưa có mô tả.' : 'No description yet.'}</span>}</p>
      <dl className="bc-stats">
        {rows.map(([k, val]) => (
          <div key={k}><dt>{k}</dt><dd>{val}</dd></div>
        ))}
      </dl>
    </aside>
  )
}

export function ProCreate({ f, lang }: { f: CreateForm; lang: Lang }) {
  const vi = lang === 'vi'
  const v = f.values
  const launchLabel = vi ? 'Ra mắt token' : 'Launch token'
  return (
    <>
      <AiFillBar f={f} lang={lang} withDescription />
      <div className="pro-grid">
        <div className="pro-form">
          <section className="pro-card" aria-labelledby="pro-id-h">
            <h3 id="pro-id-h">{vi ? 'Đặt tên và gương mặt cho token.' : 'Give it a name and a face.'}</h3>
            <ImagePicker f={f} lang={lang} />
            <div className="row2">
              <TextField lang={lang} label={t(lang, 'name')} value={f.name} onChange={f.setName} onBlur={() => f.touch('name')}
                error={f.err('name')} count={{ n: byteLen(f.name.trim()), max: UI_NAME_MAX, unit: 'byte' }} />
              <TextField lang={lang} label={vi ? 'Ký hiệu' : 'Ticker'} value={f.symbol} onChange={f.setSymbol} onBlur={() => f.touch('symbol')}
                error={f.err('symbol')} upper count={{ n: f.symbol.replace(/\s+/g, '').length, max: 10 }} />
            </div>
            <TextField lang={lang} multiline label={vi ? 'Mô tả' : 'Description'} value={f.description} onChange={f.setDescription}
              onBlur={() => f.touch('description')} error={f.err('description')} count={{ n: cpLen(f.description.trim()), max: DESC_MAX_CP }}
              hint={vi ? 'Một dòng. Không dán link: dùng các ô bên dưới.' : 'One line. No links: use the fields below.'} />
            <div className="row3">
              <TextField lang={lang} label="X" value={f.x} onChange={f.setX} onBlur={() => f.touch('x')} error={f.err('x')} placeholder="@handle" inputMode="url" />
              <TextField lang={lang} label="Telegram" value={f.telegram} onChange={f.setTelegram} onBlur={() => f.touch('telegram')} error={f.err('telegram')} placeholder="t.me/…" inputMode="url" />
              <TextField lang={lang} label="Website" value={f.website} onChange={f.setWebsite} onBlur={() => f.touch('website')} error={f.err('website')} placeholder="https://abc.com" inputMode="url" />
            </div>
          </section>

          <section className="pro-card" aria-labelledby="pro-eco-h">
            <h3 id="pro-eco-h">Economics</h3>
            <div className="field">
              <span className="lbl">{vi ? 'Cặp giao dịch' : 'Pair'}</span>
              <span className="chip-pair">WUGNOT</span>
            </div>
            <TaxField f={f} lang={lang} />
            <FirstBuyField f={f} lang={lang} />
            <SafetyBox lang={lang} />
            <div className="summary">
              <p className="lbl">{vi ? 'Tóm tắt ra mắt' : 'Launch summary'}</p>
              <ul>
                <li>{vi ? 'Một lần ký Adena' : 'One Adena signature'}: {f.calls.length} {vi ? 'lời gọi' : f.calls.length === 1 ? 'call' : 'calls'} ({f.calls.map((c) => c.func).join(' → ')})</li>
                <li>{vi ? 'Mua trước' : 'First buy'}: {v.devBuyUgnot > 0n ? `${viNum(fmt(v.devBuyUgnot, 6), lang)} GNOT` : (vi ? 'không' : 'none')}{f.quote ? ` ≈ ${f.quote.pct}%` : ''}</li>
                <li>{vi ? 'Thuế creator' : 'Creator tax'} {viNum((v.taxBps / 100).toFixed(2), lang)}% + 1% {vi ? 'phí nền tảng' : 'platform fee'}</li>
                <li>{vi ? 'Ảnh' : 'Image'}: {f.img.s === 'done' ? 'Vercel Blob + SHA-256' : (vi ? 'ảnh đại diện tự sinh' : 'generated avatar')}</li>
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
