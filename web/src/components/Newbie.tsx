// Newbie helpers: "Is it safe?" (P1-8), the 3-step journey (P1-6) and the first-visit guide (P1-9).
import { useState } from 'react'
import { NETWORK } from '../lib/network'

export type SafetyLevel = 'safe' | 'new' | 'danger'

/** Three levels from the label actually shown (B03 maturity layer already applied). */
export function safetyLevel(shown: string | null | undefined): SafetyLevel {
  if (shown === 'VERIFIED') return 'safe'
  if (shown === 'HONEYPOT') return 'danger'
  return 'new'
}

const COPY: Record<SafetyLevel, { title: string; text: (shown: string | null | undefined) => string }> = {
  safe: { title: 'Looks safe', text: () => 'Clean code and real market activity: ✓ Tapster Verified.' },
  new: {
    title: 'Too new to judge',
    text: (shown) => shown === 'BASIC_NEW'
      ? 'The code is clean, but the token is new: few holders and trades so far.'
      : shown === 'BASIC' ? 'Basic: the code passes, with some points missing.' : 'Not rated yet, or not enough data.',
  },
  danger: { title: 'Dangerous', text: () => 'A critical issue was found in the code. Do not buy.' },
}

export function SafetyCard({ shown, detailsHref, onDetails }: { shown: string | null | undefined; detailsHref?: string; onDetails?: () => void }) {
  const level = safetyLevel(shown)
  const c = COPY[level]
  return (
    <div className={`safe-card ${level}`} role="status">
      <span className="safe-dot" aria-hidden="true">{level === 'safe' ? '✓' : level === 'danger' ? '!' : '…'}</span>
      <div>
        <p className="safe-q">Is it safe?</p>
        <p className="safe-title">{c.title}</p>
        <p className="safe-text">{c.text(shown)}{' '}{detailsHref ? <a href={detailsHref}>See details</a> : onDetails ? <button className="linkish" onClick={onDetails}>See details</button> : null}</p>
        <p className="fine">A score is not investment advice.</p>
      </div>
    </div>
  )
}

/** Launch → Bonding full → Live on GnoSwap, with what is left to graduate. */
export function Journey({ status, toGraduate }: { status: string; toGraduate: string | null }) {
  const step = status === 'graduated' ? 2 : status === 'full' ? 1 : 0
  const steps = ['Launched', 'Bonding full', 'Live on GnoSwap']
  return (
    <div className="journey" aria-label="Token journey">
      <ol>
        {steps.map((s, i) => (
          <li key={s} className={i < step ? 'done' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}>
            <span className="j-dot" aria-hidden="true">{i < step ? '✓' : i + 1}</span>{s}
          </li>
        ))}
      </ol>
      {step === 0 && toGraduate && <p className="j-left">{toGraduate} GNOT to graduate</p>}
      {step === 1 && <p className="j-left">Anyone can now move it to GnoSwap.</p>}
    </div>
  )
}

const GUIDE_KEY = 'tapster-guide-done'

/** Shown once, in Newbie mode, on the Board or Create page. Skip stores tapster-guide-done. */
export function FirstGuide() {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(GUIDE_KEY) == null
    } catch {
      return false
    }
  })
  if (!open) return null
  const done = () => {
    try {
      localStorage.setItem(GUIDE_KEY, '1')
    } catch { /* storage unavailable */ }
    setOpen(false)
  }
  return (
    <aside className="guide" aria-labelledby="guide-h">
      <div className="guide-head">
        <h3 id="guide-h">New here? Four steps</h3>
        <button className="btn small" onClick={done}>Skip</button>
      </div>
      <ol>
        <li><a href="https://adena.app" target="_blank" rel="noreferrer">Install Adena</a>, the Gno.land wallet.</li>
        {NETWORK.faucet
          ? <li><a href={NETWORK.faucet} target="_blank" rel="noreferrer">Get test GNOT</a> from the faucet.</li>
          : <li>Hold some GNOT in Adena: every launch, buy and sell pays a small gas fee.</li>}
        <li>Open a token on the board and try a small buy.</li>
        <li>Look for the <strong>✓ Verified</strong> badge: clean code and real activity.</li>
      </ol>
      <button className="btn small primary" onClick={done}>Got it</button>
    </aside>
  )
}
