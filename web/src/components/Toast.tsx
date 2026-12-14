// Small notices at the bottom right (U11): "Copied", wallet connected, transaction sent.
// Anything can call toast('…'); the <Toaster /> in App shows it for 3 s (role="status").
import { useEffect, useState } from 'react'

type Item = { id: number; text: string; kind: 'ok' | 'error' }
const EVENT = 'tapster-toast'
let next = 1

export function toast(text: string, kind: Item['kind'] = 'ok') {
  if (typeof window === 'undefined') return
  window.dispatchEvent(new CustomEvent<Item>(EVENT, { detail: { id: next++, text, kind } }))
}

export function Toaster() {
  const [items, setItems] = useState<Item[]>([])
  useEffect(() => {
    const on = (e: Event) => {
      const it = (e as CustomEvent<Item>).detail
      setItems((xs) => [...xs.slice(-2), it])
      setTimeout(() => setItems((xs) => xs.filter((x) => x.id !== it.id)), 3000)
    }
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  return (
    <div className="toasts" role="status" aria-live="polite">
      {items.map((x) => <div key={x.id} className={`toast ${x.kind}`}>{x.kind === 'ok' ? '✓ ' : ''}{x.text}</div>)}
    </div>
  )
}
