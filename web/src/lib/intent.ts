// Rule-based request parser for the "describe it" box. It turns a sentence into
// a structured spec and refuses unsafe requests (D15). It is deterministic and
// only fills fields of the verified template; it never writes code.
// (The LLM agent over gnomcp is a separate, later component — spec 7.5.)

export type Spec = { name?: string; symbol?: string; description?: string; taxBps?: number; x?: string; telegram?: string; website?: string }
export type Parsed = { ok: true; spec: Spec } | { ok: false; reason: { en: string } }

const UNSAFE: [RegExp, { en: string }][] = [
  [/black\s*list|freeze/i, { en: 'Tapster does not make tokens with a blacklist or wallet freeze: buyers must always be able to sell.' }],
  [/no sell|block sell|disable sell|honeypot/i, { en: 'Selling cannot be blocked. Tapster tokens can always be sold on the curve.' }],
  [/pause/i, { en: 'Tapster tokens have no pause switch.' }],
  [/clawback|mint more|unlimited mint/i, { en: 'Nobody can mint extra tokens or take tokens from other wallets.' }],
  [/transfer tax/i, { en: 'Tapster tokens have no transfer tax.' }],
]

export function parseRequest(text: string): Parsed {
  for (const [re, reason] of UNSAFE) if (re.test(text)) return { ok: false, reason }

  const spec: Spec = {}
  const tax = text.match(/(?:tax)\s*:?\s*(\d+(?:[.,]\d+)?)\s*%/i) ?? text.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:tax)/i)
  if (tax) {
    const pct = Number(tax[1].replace(',', '.'))
    if (pct > 5)
      return {
        ok: false,
        reason: { en: `A ${pct}% tax is above the 5% maximum. Pick 0–5%.` },
      }
    spec.taxBps = Math.round(pct * 100)
  }
  const sym = text.match(/(?:symbol|ticker)\s*:?\s*\$?([A-Za-z][A-Za-z0-9]{1,9})/i) ?? text.match(/\$([A-Za-z][A-Za-z0-9]{1,9})/)
  if (sym) spec.symbol = sym[1].toUpperCase()
  const name = text.match(/(?:named|called|name)\s*:?\s*["“]?([^,."”]+?)["”]?(?:,|\.|$|\s+(?:symbol|ticker|tax))/i)
  if (name) spec.name = name[1].trim().replace(/ {2,}/g, ' ')
  if (!spec.name) {
    const animal = text.match(/token\s+(\p{L}+)/iu)
    if (animal) spec.name = animal[1][0].toUpperCase() + animal[1].slice(1) + ' Coin'
  }
  if (!spec.symbol && spec.name) spec.symbol = spec.name.replace(/[^A-Za-z]/g, '').slice(0, 4).toUpperCase() || undefined
  for (const url of text.match(/https?:\/\/\S+/g) ?? []) {
    if (/x\.com|twitter\.com/.test(url)) spec.x = url
    else if (/t\.me|telegram/.test(url)) spec.telegram = url
    else spec.website = url
  }
  return { ok: true, spec }
}
