// #/curve — how the bonding curve prices a token, who pays the GnoSwap pool fee, and a
// buy/sell simulator. Newbie: one "try a buy" card. Pro: full fee split, parameters, exact units.
// Nothing here signs anything: every number comes from lib/curve.ts (same integers as the realm).
import { useMemo, useState } from 'react'
import { t, type Lang } from '../i18n'
import {
  DEMO_V1, GNOT, MAINNET_V1, MEASURED_GNS_COST, SAMPLE_15USD, exact, fdv, feePotWhenFull, fmt, lpAllocation,
  planGraduation, realReserve, simulateBuy, simulateSell, type CurveParams,
} from '../lib/curve'
import { gnowebLink, TAPSTER } from '../lib/gno'
import { IS_MAINNET, txLink } from '../lib/network'
import { Tip } from './Tip'

const GNOT_USD = 0.03776748 // CoinGecko gno-land, 2026-12-09 16:12:56 UTC+7
const PRICE_NOTE = 'at 0.03776748 USD/GNOT (CoinGecko, 9 Dec 2026)'
/** $TAPX graduation on Onyx: launchpad/v2, block 1,747,176, GnoSwap position #19. */
const TAPX_GRAD_TX = '8b1f1db2f4d328d2ffd4eb8bbcebfd1f75a83e6d3c432003700602075a45001b'

type Preset = 'demo-v1' | 'sample' | 'mainnet-v1'
const PRESETS: { id: Preset; label: string; p: CurveParams }[] = [
  { id: 'demo-v1', label: IS_MAINNET ? 'demo-v1 (testnet sample)' : 'demo-v1', p: DEMO_V1 },
  { id: 'sample', label: '≈15 USD sample', p: SAMPLE_15USD },
  { id: 'mainnet-v1', label: 'mainnet-v1', p: MAINNET_V1 },
]

const TIPS = {
  fdv: 'Fully diluted value: price per token × 1,000,000,000 tokens.',
  fund: 'The GNOT buyers paid into the curve (after fees). Sellers are paid back from it.',
  pot: 'The 1% platform fee from every buy and sell, kept to pay the GnoSwap pool fee at graduation.',
  lp: 'At graduation the pool position belongs to the launchpad realm, which has no function to withdraw it: the liquidity stays forever.',
  burned: 'Tokens set aside for the pool that are not needed to open it at the final curve price are burned, so nobody holds them.',
}

/** Parse a GNOT amount typed by the user into ugnot (6 decimals); null when invalid. */
function toUgnot(s: string): bigint | null {
  const m = s.trim().replace(/,/g, '').match(/^(\d{1,12})(?:\.(\d{0,6}))?$/)
  if (!m) return null
  return BigInt(m[1]) * GNOT + BigInt((m[2] ?? '').padEnd(6, '0') || '0')
}
const TAX_CHOICES = [0, 100, 200, 300, 400, 500]

export function Curve({ lang, pro = false }: { lang: Lang; pro?: boolean }) {
  const [preset, setPreset] = useState<Preset>(IS_MAINNET ? 'mainnet-v1' : 'demo-v1')
  const [pct, setPct] = useState(45)
  const [exactUnits, setExactUnits] = useState(false)
  const p = PRESETS.find((x) => x.id === preset)!.p
  const sold = (p.soldOnCurve * BigInt(Math.round(pct * 100))) / 10_000n
  const show = (u: bigint, d = 2) => (pro && exactUnits ? exact(u) : fmt(u, d))

  const points = useMemo(() => {
    const out: [number, number][] = []
    const end = Number(fdv(p, p.soldOnCurve))
    for (let i = 0; i <= 50; i++) {
      const s = (p.soldOnCurve * BigInt(i)) / 50n
      out.push([i * 2, Number(fdv(p, s)) / end])
    }
    return out
  }, [p])
  const R = realReserve(p, sold)
  const full = realReserve(p, p.soldOnCurve)
  const f = planGraduation(p, full, feePotWhenFull(p), MEASURED_GNS_COST)
  const usd = (u: bigint) => (Number(u) / 1e6) * GNOT_USD
  const symbolic = p.isDemo

  const W = 520
  const H = 220
  const path = points.map(([x, y], i) => `${i ? 'L' : 'M'}${(x / 100) * W} ${H - y * (H - 10)}`).join(' ')
  const cx = (pct / 100) * W
  const cy = H - (Number(fdv(p, sold)) / Number(fdv(p, p.soldOnCurve))) * (H - 10)

  return (
    <section className="curve" aria-labelledby="curve-h" data-mode={pro ? 'pro' : 'newbie'}>
      <h2 id="curve-h">{t(lang, 'navCurve')}</h2>

      <div className="proves" role="note" aria-label="What this page proves">
        <h3>What this page proves</h3>
        <ol>
          <li><strong>Price follows the curve.</strong> It rises when people buy and falls when they sell. No starting liquidity is needed.</li>
          <li><strong>Who pays the pool fee.</strong> GnoSwap's 100 GNS pool fee is paid from the 1% fee pot first; any shortfall comes from the bonding fund.</li>
          <li><strong>LP locked, leftovers burned.</strong> The pool position belongs to the realm for good, and tokens not paired into the pool are burned.</li>
        </ol>
      </div>

      <div className="curve-controls">
        <div className="seg" role="radiogroup" aria-label="curve version">
          {PRESETS.map((x) => (
            <button key={x.id} role="radio" aria-checked={preset === x.id} className={preset === x.id ? 'on' : ''} onClick={() => setPreset(x.id)}>{x.label}</button>
          ))}
        </div>
        {pro && (
          <label className="check">
            <input type="checkbox" checked={exactUnits} onChange={(e) => setExactUnits(e.target.checked)} /> Show exact units (ugnot)
          </label>
        )}
      </div>
      {preset === 'sample' && (
        <p className="badge-demo" role="note">
          Demo sample only (testnet / simulation). Production uses the mainnet-v1 curve (bonding fund ≈ 219,124 GNOT, FDV ≈ 1,059,112 GNOT).
          {' '}Full at {fmt(full, 2)} GNOT ≈ ${usd(full).toFixed(2)} {PRICE_NOTE}.
        </p>
      )}
      {preset === 'demo-v1' && (
        <p className="badge-demo" role="note">
          {IS_MAINNET
            ? 'Testnet sample: demo-v1 fills at 200 GNOT so the full create → buy → graduate flow can be tried on Onyx. launchpad/v3 refuses demo-v1 on Gno.land mainnet; mainnet launches use mainnet-v1.'
            : t(lang, 'demoBadge')}
        </p>
      )}
      {preset === 'mainnet-v1' && IS_MAINNET && <p className="badge-demo" role="note">{t(lang, 'demoBadge')}</p>}

      <div className="progress" aria-label="progress">
        <div className="bar"><span style={{ width: `${pct}%` }} /></div>
        <p>{`${pct}% sold. When full, the token moves to GnoSwap.`}</p>
        <input type="range" min={0} max={100} value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label="% sold" />
      </div>

      <figure className="chart-wrap">
        <svg className="chart" viewBox={`-60 -26 ${W + 72} ${H + 52}`} role="img" aria-label="FDV in GNOT by percent of the curve sold">
          <text x={-58} y={-12} fontSize="14" fill="currentColor" fontWeight="600">FDV (GNOT)</text>
          {[0, 0.25, 0.5, 0.75, 1].map((g) => (
            <g key={g}>
              <line x1={0} x2={W} y1={H - g * (H - 10)} y2={H - g * (H - 10)} stroke="var(--line, #0002)" />
              <text x={-6} y={H - g * (H - 10) + 4} textAnchor="end" fontSize="15" fill="currentColor">
                {fmt(BigInt(Math.round(Number(fdv(p, p.soldOnCurve)) * g)), 0)}
              </text>
            </g>
          ))}
          {[0, 25, 50, 75, 100].map((x) => (
            <text key={x} x={(x / 100) * W} y={H + 18} textAnchor={x === 100 ? 'end' : 'middle'} fontSize="15" fill="currentColor">{x}%</text>
          ))}
          <path d={`${path} L${W} ${H} L0 ${H} Z`} fill="var(--amber)" opacity="0.15" />
          <path d={path} fill="none" stroke="var(--stout)" strokeWidth="2.5" />
          <line x1={cx} x2={cx} y1={0} y2={H} stroke="var(--amber)" strokeDasharray="4 4" />
          <circle cx={cx} cy={cy} r="6" fill="var(--amber)" stroke="var(--stout)" strokeWidth="2" />
        </svg>
        <figcaption className="hint">
          {'Vertical: FDV in GNOT, which moves with the price. Horizontal: percent of the curve sold. Drag the slider to move the dot.'}
        </figcaption>
      </figure>

      <dl className="facts">
        <div>
          <dt>FDV <Tip term="FDV">{TIPS.fdv}</Tip></dt>
          <dd>{show(fdv(p, sold))} GNOT <small>≈ ${usd(fdv(p, sold)).toLocaleString('en-US', { maximumFractionDigits: symbolic ? 2 : 0 })}{symbolic && ' (symbolic)'} {PRICE_NOTE}</small></dd>
        </div>
        <div>
          <dt>Bonding fund (GNOT raised) <Tip term="bonding fund">{TIPS.fund}</Tip></dt>
          <dd>{show(R)} WUGNOT</dd>
        </div>
        <div><dt>Full at</dt><dd>{show(full)} WUGNOT</dd></div>
        <div>
          <dt>FDV when full</dt>
          <dd>{show(fdv(p, p.soldOnCurve))} GNOT <small>≈ ${usd(fdv(p, p.soldOnCurve)).toLocaleString('en-US', { maximumFractionDigits: symbolic ? 2 : 0 })}{symbolic && ' (symbolic)'}</small></dd>
        </div>
      </dl>
      <ul className="fee-lines">
        <li><strong>Platform fee:</strong> 1% on every buy and sell, into the fee pot.</li>
        <li><strong>Creator tax:</strong> 0–5%, set by the creator, paid straight to the creator on every buy/sell.</li>
        <li><strong>Anti-snipe:</strong> buys in the first 2 blocks after launch pay 99% total, locked forever; the creator is exempt.</li>
      </ul>

      {pro ? <FeeSplit p={p} sold={sold} show={show} /> : <TryBuy p={p} sold={sold} />}
      {pro && <Params show={show} current={preset} />}

      <h3>{'Who pays the pool fee and LP costs?'}</h3>
      <p className="hint">
        {'GnoSwap charges 100 GNS to create a pool. Tapster pays it first from the 1% trading fees the curve collected; any shortfall comes from the bonding fund.'}
      </p>
      <table className="funding">
        <tbody>
          <tr><td>{'100 GNS cost (paid by $TAPX graduation)'}</td><td>{show(f.costTotal, 6)}</td></tr>
          <tr><td>1% fee pot when full <Tip term="fee pot">{TIPS.pot}</Tip></td><td>{show(feePotWhenFull(p), 6)}</td></tr>
          <tr><td>{'Paid from fee pot'}</td><td>{show(f.fromFeePot, 6)}</td></tr>
          <tr><td>{'Taken from bonding fund'}</td><td>{show(f.fromBondingFund, 6)}</td></tr>
          <tr className="em"><td>WUGNOT into LP (locked) <Tip term="LP locked">{TIPS.lp}</Tip></td><td>{show(f.lpWugnot, 6)}</td></tr>
          <tr><td>LP tokens paired / burned <Tip term="tokens burned">{TIPS.burned}</Tip></td><td>{fmt(f.lpTokensPaired, 0)} / {fmt(f.lpTokensBurned, 0)}</td></tr>
        </tbody>
      </table>
      <p className="fine">
        {'At graduation Tapster pairs just enough tokens for the pool to open at the final curve price and burns the rest. Graduation ran on the Onyx testnet: token $TAPX (launchpad/v2), 176.98 WUGNOT into LP, 23.79 M unused LP tokens burned.'}
      </p>
      {!IS_MAINNET && (
        <div className="proof-links">
          <h3>On-chain proof</h3>
          <ul>
            <li><a href={txLink(TAPX_GRAD_TX)} target="_blank" rel="noreferrer">$TAPX graduation transaction</a> (block 1,747,176, GnoSwap position #19)</li>
            <li><a href="#/token/v2/TAPX">$TAPX token page</a></li>
            <li><a href={gnowebLink(TAPSTER.launchpad.replace(/\/v\d+$/, '/v2') || 'gno.land/r/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj/tapster/launchpad/v2', 'token/TAPX')} target="_blank" rel="noreferrer">$TAPX on gnoweb</a></li>
          </ul>
        </div>
      )}
    </section>
  )
}

/** Newbie: "Try buying 10 GNOT" — simulation only, nothing is signed. */
function TryBuy({ p, sold }: { p: CurveParams; sold: bigint }) {
  const [amount, setAmount] = useState('10')
  const [tax, setTax] = useState(200)
  const [snipe, setSnipe] = useState(false)
  const gross = toUgnot(amount)
  const sim = gross != null ? simulateBuy(p, sold, gross, BigInt(tax), snipe) : null
  return (
    <div className="sim" aria-labelledby="try-h">
      <h3 id="try-h">Try a buy</h3>
      <div className="sim-inputs">
        <label>GNOT to spend
          <input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={gross == null} />
        </label>
        <label>Creator tax
          <select value={tax} onChange={(e) => setTax(Number(e.target.value))}>
            {TAX_CHOICES.map((b) => <option key={b} value={b}>{b / 100}%</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={snipe} onChange={(e) => setSnipe(e.target.checked)} /> In the first 2 blocks (anti-snipe)</label>
      </div>
      {gross == null && <p className="status error">Type an amount like 10 or 2.5.</p>}
      {gross != null && !sim && <p className="status warn">Nothing to buy here: the curve is full at this point.</p>}
      {sim && (
        <dl className="sim-out">
          <div><dt>You get</dt><dd>{fmt(sim.tokensOut, 0)} tokens</dd></div>
          <div><dt>FDV before → after</dt><dd>{fmt(sim.fdvBefore)} → {fmt(sim.fdvAfter)} GNOT</dd></div>
          <div><dt>Price change</dt><dd>+{(Number(sim.changeBps) / 100).toFixed(2)}%</dd></div>
          <div className="wide">
            <dt>Where your GNOT goes</dt>
            <dd className="split-line">
              {fmt(sim.split.platform, 6)} to the fee pot (1%)
              {' · '}{fmt(sim.split.creator, 6)} to the creator ({snipe ? '0%: anti-snipe' : `${tax / 100}%`})
              {snipe && <> · <strong>{fmt(sim.split.snipe, 6)} locked forever (anti-snipe)</strong></>}
              {' · '}{fmt(sim.split.net, 6)} into the bonding fund
            </dd>
          </div>
          {sim.fills && <div className="wide"><dt>Fills the curve</dt><dd>Only {fmt(sim.charged, 6)} GNOT is needed; the rest stays in your wallet.</dd></div>}
        </dl>
      )}
      <p className="fine">Simulation only, nothing is signed.</p>
    </div>
  )
}

/** Pro: the exact fee split of one buy and one sell (BigInt, same rounding as the realm). */
function FeeSplit({ p, sold, show }: { p: CurveParams; sold: bigint; show: (u: bigint, d?: number) => string }) {
  const [amount, setAmount] = useState('10')
  const [tax, setTax] = useState(200)
  const [snipe, setSnipe] = useState(false)
  const [sellAmt, setSellAmt] = useState('1000000')
  const gross = toUgnot(amount)
  const sim = gross != null ? simulateBuy(p, sold, gross, BigInt(tax), snipe) : null
  const sellUnits = toUgnot(sellAmt)
  const sell = sellUnits != null ? simulateSell(p, sold, sellUnits, BigInt(tax)) : null
  return (
    <div className="sim pro-split" aria-labelledby="split-h">
      <h3 id="split-h">Fee split per order</h3>
      <div className="sim-inputs">
        <label>Buy (GNOT)<input type="text" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} aria-invalid={gross == null} /></label>
        <label>Creator tax
          <select value={tax} onChange={(e) => setTax(Number(e.target.value))}>
            {TAX_CHOICES.map((b) => <option key={b} value={b}>{b / 100}%</option>)}
          </select>
        </label>
        <label className="check"><input type="checkbox" checked={snipe} onChange={(e) => setSnipe(e.target.checked)} /> Within anti-snipe window</label>
        <label>Sell (tokens)<input type="text" inputMode="decimal" value={sellAmt} onChange={(e) => setSellAmt(e.target.value)} aria-invalid={sellUnits == null} /></label>
      </div>
      <div className="split-tables">
        <table className="funding">
          <caption>Buy</caption>
          <tbody>
            {sim ? <>
              <tr><td>Gross{sim.fills ? ' (charged, fills the curve)' : ''}</td><td>{show(sim.split.gross, 6)}</td></tr>
              <tr><td>Platform 1% → fee pot</td><td>{show(sim.split.platform, 6)}</td></tr>
              <tr><td>Creator tax → creator</td><td>{show(sim.split.creator, 6)}</td></tr>
              <tr><td>Anti-snipe (locked)</td><td>{show(sim.split.snipe, 6)}</td></tr>
              <tr className="em"><td>Net into the curve</td><td>{show(sim.split.net, 6)}</td></tr>
              <tr><td>Tokens out</td><td>{fmt(sim.tokensOut, 6)}</td></tr>
              <tr><td>Average GNOT per 1M tokens</td><td>{sim.tokensOut > 0n ? show((sim.split.gross * 1_000_000n * GNOT) / sim.tokensOut, 6) : '–'}</td></tr>
            </> : <tr><td colSpan={2}>{gross == null ? 'Type a GNOT amount.' : 'The curve is full at this point.'}</td></tr>}
          </tbody>
        </table>
        <table className="funding">
          <caption>Sell</caption>
          <tbody>
            {sell ? <>
              <tr><td>Gross from the curve</td><td>{show(sell.gross, 6)}</td></tr>
              <tr><td>Platform 1% → fee pot</td><td>{show(sell.split.platform, 6)}</td></tr>
              <tr><td>Creator tax → creator</td><td>{show(sell.split.creator, 6)}</td></tr>
              <tr className="em"><td>Net to the seller</td><td>{show(sell.split.net, 6)}</td></tr>
            </> : <tr><td colSpan={2}>{sellUnits == null ? 'Type a token amount.' : 'More than has been sold at this point.'}</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="fine">Simulation only, nothing is signed. Integers in ugnot and token units, same rounding as the realm.</p>
    </div>
  )
}

/** Pro: every curve's parameters side by side. */
function Params({ show, current }: { show: (u: bigint, d?: number) => string; current: Preset }) {
  const rows: [string, (p: CurveParams) => string][] = [
    ['Supply', (p) => fmt(p.supply, 0)],
    ['Tokens sold on curve', (p) => fmt(p.soldOnCurve, 0)],
    ['LP allocation', (p) => fmt(lpAllocation(p), 0)],
    ['Virtual tokens', (p) => fmt(p.virtualToken0, 0)],
    ['Virtual WUGNOT', (p) => show(p.virtualWugnot0, 6)],
    ['Bonding fund when full', (p) => show(realReserve(p, p.soldOnCurve), 6)],
    ['FDV at start', (p) => show(fdv(p, 0n))],
    ['FDV when full', (p) => show(fdv(p, p.soldOnCurve))],
    ['Platform fee', () => '1%'],
    ['Max creator tax', () => '5%'],
    ['Anti-snipe', () => '2 blocks, 99%'],
  ]
  return (
    <div className="params">
      <h3>Curve parameters</h3>
      <div className="table-scroll">
        <table className="funding">
          <thead><tr><th scope="col">Parameter</th>{PRESETS.map((x) => <th key={x.id} scope="col" className={x.id === current ? 'cur' : ''}>{x.label}</th>)}</tr></thead>
          <tbody>
            {rows.map(([label, fn]) => (
              <tr key={label}><td>{label}</td>{PRESETS.map((x) => <td key={x.id} className={x.id === current ? 'cur' : ''}>{fn(x.p)}</td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="fine">The ≈15 USD sample is a web simulation only; launchpad/v3 accepts demo-v1 only on testnet and refuses it on gnoland-1; mainnet-v1 works everywhere.</p>
    </div>
  )
}
