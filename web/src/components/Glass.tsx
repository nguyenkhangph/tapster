import type { Label } from '../lib/score'

// The score as a poured pint: the glass fills to the score. A honeypot glass is
// cracked and empty. Pure SVG; the pour animates once and respects reduced motion.
export function Glass({ score, label, size = 180 }: { score: number | null; label: Label | null; size?: number }) {
  const h = 200
  const top = 18
  const bottom = 190
  const level = score == null ? 0 : Math.max(0, Math.min(100, score))
  const fillY = bottom - ((bottom - top) * level) / 100
  const color =
    label === 'HONEYPOT' ? 'var(--bad)' : label === 'VERIFIED' ? 'var(--amber)' : label === 'BASIC' ? 'var(--brass)' : 'var(--muted-fill)'
  // Pint outline (slight taper)
  const glass = `M30 ${top} L130 ${top} L120 ${bottom} Q119 196 112 196 L48 196 Q41 196 40 ${bottom} Z`
  const key = `${label}-${score}`
  return (
    <svg
      className="glass"
      viewBox={`0 0 160 ${h + 4}`}
      width={size}
      height={(size * (h + 4)) / 160}
      role="img"
      aria-label={score == null ? 'empty glass' : `${score}/100 ${label}`}
    >
      <defs>
        <clipPath id="pint">
          <path d={glass} />
        </clipPath>
      </defs>
      <g clipPath="url(#pint)">
        <rect x="0" y="0" width="160" height={h + 4} fill="var(--glass-in)" />
        {score != null && label !== 'HONEYPOT' && (
          <g key={key} className="pour">
            <rect x="0" y={fillY} width="160" height={h} fill={color} />
            {label === 'VERIFIED' && <path d={`M0 ${fillY} q20 -12 40 0 t40 0 t40 0 t40 0 v10 H0 Z`} fill="var(--foam)" />}
            {[44, 70, 98, 112].map((x, i) => (
              <circle key={i} className="bubble" cx={x} cy={bottom - 12 - i * 9} r={2 + (i % 2)} fill="var(--foam)" opacity=".55" />
            ))}
          </g>
        )}
      </g>
      <path d={glass} fill="none" stroke="var(--stout)" strokeWidth="3" strokeLinejoin="round" />
      {label === 'HONEYPOT' && (
        <path
          d="M78 22 L70 64 L88 88 L72 126 L84 150"
          fill="none"
          stroke="var(--bad)"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  )
}
