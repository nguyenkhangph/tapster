import { useMemo, useState } from 'react'
import { t, type Lang } from '../i18n'
import {
  DEMO_V1, MAINNET_V1, MEASURED_GNS_COST, fdv, feePotWhenFull, fmt, planGraduation, realReserve, type CurveParams,
} from '../lib/curve'

const GNOT_USD = 0.03776748 // CoinGecko gno-land, 2026-12-09 16:12:56 UTC+7

export function Curve({ lang, pro }: { lang: Lang; pro: boolean }) {
  const [v, setV] = useState<'demo-v1' | 'mainnet-v1'>('demo-v1')
  const [pct, setPct] = useState(45)
  const p: CurveParams = v === 'demo-v1' ? DEMO_V1 : MAINNET_V1
  const sold = (p.soldOnCurve * BigInt(Math.round(pct * 100))) / 10_000n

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
  const f = planGraduation(p, realReserve(p, p.soldOnCurve), feePotWhenFull(p), MEASURED_GNS_COST)
  const usd = (u: bigint) => (Number(u) / 1e6) * GNOT_USD

  const W = 520
  const H = 220
  const path = points.map(([x, y], i) => `${i ? 'L' : 'M'}${(x / 100) * W} ${H - y * (H - 10)}`).join(' ')
  const cx = (pct / 100) * W
  const cy = H - (Number(fdv(p, sold)) / Number(fdv(p, p.soldOnCurve))) * (H - 10)

  return (
    <section className="curve" aria-labelledby="curve-h">
      <h2 id="curve-h">{t(lang, 'navCurve')}</h2>
      <div className="seg" role="radiogroup" aria-label="curve version">
        {(['demo-v1', 'mainnet-v1'] as const).map((x) => (
          <button key={x} role="radio" aria-checked={v === x} className={v === x ? 'on' : ''} onClick={() => setV(x)}>{x}</button>
        ))}
      </div>
      {p.isDemo && <p className="badge-demo" role="note">{t(lang, 'demoBadge')}</p>}

      <div className="progress" aria-label="progress">
        <div className="bar"><span style={{ width: `${pct}%` }} /></div>
        <p>
          {lang === 'vi'
            ? `Đã bán ${pct}%. Đầy thì token lên GnoSwap.`
            : `${pct}% sold. When full, the token moves to GnoSwap.`}
        </p>
        <input type="range" min={0} max={100} value={pct} onChange={(e) => setPct(Number(e.target.value))} aria-label="% sold" />
      </div>

      {pro && (
        <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="FDV along the curve">
          <path d={path} fill="none" stroke="var(--stout)" strokeWidth="2.5" />
          <line x1={cx} x2={cx} y1={0} y2={H} stroke="var(--amber)" strokeDasharray="4 4" />
          <circle cx={cx} cy={cy} r="5" fill="var(--amber)" />
        </svg>
      )}

      <dl className="facts">
        <div><dt>{lang === 'vi' ? 'Vốn hoá (FDV)' : 'FDV'}</dt><dd>{fmt(fdv(p, sold), 2)} GNOT{!p.isDemo && <small> ≈ ${usd(fdv(p, sold)).toLocaleString('en-US', { maximumFractionDigits: 0 })}</small>}</dd></div>
        <div><dt>{lang === 'vi' ? 'Quỹ bonding (R)' : 'Bonding fund (R)'}</dt><dd>{fmt(R, 2)} WUGNOT</dd></div>
        <div><dt>{lang === 'vi' ? 'Đầy khi' : 'Full at'}</dt><dd>{fmt(realReserve(p, p.soldOnCurve), 2)} WUGNOT</dd></div>
        <div><dt>{lang === 'vi' ? 'Vốn hoá lúc đầy' : 'FDV when full'}</dt><dd>{fmt(fdv(p, p.soldOnCurve), 0)} GNOT{!p.isDemo && <small> ≈ $40,000</small>}</dd></div>
      </dl>

      <h3>{lang === 'vi' ? 'Ai trả phí tạo pool và chi phí thêm thanh khoản? (D27)' : 'Who pays the pool fee and LP costs? (D27)'}</h3>
      <p className="hint">
        {lang === 'vi'
          ? 'GnoSwap thu 100 GNS để tạo pool. Tapster trả trước bằng phí giao dịch 1% mà đường cong đã thu; thiếu thì lấy phần thiếu từ quỹ bonding.'
          : 'GnoSwap charges 100 GNS to create a pool. Tapster pays it first from the 1% trading fees the curve collected; any shortfall comes from the bonding fund.'}
      </p>
      <table className="funding">
        <tbody>
          <tr><td>{lang === 'vi' ? 'Chi phí 100 GNS (đo 9/12/2026)' : '100 GNS cost (measured 2026-12-09)'}</td><td>{fmt(f.costTotal)}</td></tr>
          <tr><td>{lang === 'vi' ? 'Hũ phí 1% khi đầy' : '1% fee pot when full'}</td><td>{fmt(feePotWhenFull(p))}</td></tr>
          <tr><td>{lang === 'vi' ? 'Trả từ hũ phí' : 'Paid from fee pot'}</td><td>{fmt(f.fromFeePot)}</td></tr>
          <tr><td>{lang === 'vi' ? 'Lấy từ quỹ bonding' : 'Taken from bonding fund'}</td><td>{fmt(f.fromBondingFund)}</td></tr>
          <tr className="em"><td>{lang === 'vi' ? 'WUGNOT vào LP' : 'WUGNOT into LP'}</td><td>{fmt(f.lpWugnot)}</td></tr>
          <tr><td>{lang === 'vi' ? 'Token LP ghép / đốt' : 'LP tokens paired / burned'}</td><td>{fmt(f.lpTokensPaired, 0)} / {fmt(f.lpTokensBurned, 0)}</td></tr>
        </tbody>
      </table>
      <p className="fine">
        {lang === 'vi'
          ? 'Phương án (a): chỉ ghép đủ token để giá pool bằng giá cuối đường cong, phần dư bị đốt. Đã tốt nghiệp thật trên Onyx: token $TAPX (launchpad/v2), 176,98 WUGNOT vào LP, đốt 23,79 triệu token LP dư.'
          : 'Option (a): pair just enough tokens for the pool to open at the final curve price, burn the rest. Graduation ran on Onyx: token $TAPX (launchpad/v2), 176.98 WUGNOT into LP, 23.79 M unused LP tokens burned.'}
      </p>
    </section>
  )
}
