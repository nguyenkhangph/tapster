// Single source of truth for token-form validation (B01, B05, B17–B19, B23).
// Rules here are always as strict as, or stricter than, the chain:
//   launchpad/v3 validName / validSymbol / validURL, tokenmeta/v1 validDescription.
// Form, agent, intent parser and Pro all build parameters through parseCreateForm,
// so nobody can be asked to sign a transaction the realm would reject.

export type Lang = 'vi' | 'en'
export type Msg = { en: string }
export type R<T> = { ok: true; value: T } | { ok: false; error: Msg }

const ok = <T>(value: T): R<T> => ({ ok: true, value })
const bad = <T>(en: string): R<T> => ({ ok: false, error: { en } })

export const byteLen = (s: string) => new TextEncoder().encode(s).length
export const cpLen = (s: string) => Array.from(s).length

/** launchpad/v3 maxNameLen (bytes). */
export const CHAIN_NAME_MAX = 40
/** Product limit, as on Pons. */
export const UI_NAME_MAX = 32
export const SYMBOL_MAX = 10
export const DESC_MAX_CP = 256
export const DESC_MAX_BYTES = 768
export const URL_MAX_BYTES = 200

/** Characters launchpad/v3 rejects in names: [ ] ( ) | < > ` * _ # \ */
export const NAME_FORBIDDEN = '[]()|<>`*_#\\'
const NAME_BAD = new Set(NAME_FORBIDDEN.split(''))

/** A lone surrogate (half of an emoji) cannot be encoded as valid UTF-8. */
const hasLoneSurrogate = (s: string) => /[\ud800-\udfff]/.test(s.replace(/[\ud800-\udbff][\udc00-\udfff]/g, ''))

const isControl = (c: number) => c < 0x20 || c === 0x7f

export function normalizeName(raw: string) {
  return raw.trim().replace(/ {2,}/g, ' ')
}

export function validateName(raw: string, max = UI_NAME_MAX): R<string> {
  // Control characters (line breaks, tabs) are refused, not silently turned into spaces.
  for (const ch of raw) if (isControl(ch.codePointAt(0)!)) return bad('The name has a control character (line break, tab).')
  const s = normalizeName(raw)
  if (!s) return bad('Enter a token name.')
  if (hasLoneSurrogate(s)) return bad('The name has an invalid character.')
  for (const ch of s) {
    const c = ch.codePointAt(0)!
    if (isControl(c)) return bad('The name has a control character.')
    if (NAME_BAD.has(ch)) {
      return bad(
        `Name can't contain ${ch}. Not allowed: [ ] ( ) < > * _ #, pipe, backtick, backslash.`,
      )
    }
  }
  const n = byteLen(s)
  if (n > max) return bad(`Name is ${n}/${max} bytes. Shorten it.`)
  return ok(s)
}

export const SYMBOL_RE = /^[A-Z][A-Z0-9]{1,9}$/
export const normalizeSymbol = (raw: string) => raw.toUpperCase().replace(/\s+/g, '')

export function validateSymbol(raw: string): R<string> {
  const s = normalizeSymbol(raw)
  if (!s) return bad('Enter a ticker.')
  if (!SYMBOL_RE.test(s)) return bad('Ticker: 2–10 letters/digits, starting with a letter.')
  return ok(s)
}

const DESC_BAD = /[[\]<>`\\]/
const DESC_LINK = /:\/\/|www\.|t\.me|javascript:|data:/i
const DESC_DOMAIN = /\b[a-z0-9-]+\.(com|net|org|io|xyz|app|gg|me|ai|dev|ly|co|sh|fi|finance|tech)\b/i

export function validateDescription(raw: string): R<string> {
  const s = raw.trim()
  if (s === '') return ok('')
  if (hasLoneSurrogate(s)) return bad('The description has an invalid character.')
  for (const ch of s) {
    if (isControl(ch.codePointAt(0)!)) {
      return bad("Description can't contain [ ] < >, backticks or line breaks.")
    }
  }
  if (DESC_BAD.test(s)) return bad("Description can't contain [ ] < >, backticks or line breaks.")
  if (DESC_LINK.test(s) || DESC_DOMAIN.test(s)) {
    return bad('No links in the description. Use the X / Telegram / Website fields.')
  }
  const n = cpLen(s)
  if (n > DESC_MAX_CP) return bad(`Description is ${n}/${DESC_MAX_CP}. Shorten it.`)
  if (byteLen(s) > DESC_MAX_BYTES) return bad(`Description is over ${DESC_MAX_BYTES} bytes. Shorten it.`)
  return ok(s)
}

const URL_BAD = /[\s"'<>()[\]`|\\]/

/** What launchpad/v3 validURL accepts, restricted to https. */
export function validateChainUrl(u: string): R<string> {
  if (u === '') return ok('')
  if (byteLen(u) > URL_MAX_BYTES) return bad('Link is over 200 bytes.')
  if (!u.startsWith('https://')) return bad('Only https:// links are accepted.')
  if (URL_BAD.test(u)) {
    return bad(
      'Link has characters the chain rejects (spaces, quotes, ( ) [ ] < >).',
    )
  }
  return ok(u)
}

const isPrivateHost = (h: string) =>
  h === 'localhost' ||
  h.endsWith('.localhost') ||
  h.endsWith('.local') ||
  /^\d+\.\d+\.\d+\.\d+$/.test(h) ||
  h.startsWith('[') ||
  !h.includes('.')

const HANDLE_X = /^[A-Za-z0-9_]{1,15}$/
const HANDLE_TG = /^[A-Za-z][A-Za-z0-9_]{4,31}$/

/** @handle, x.com/<handle>, x.com/<handle>/status/<id>, x.com/i/communities/<id> → https://x.com/… */
export function normalizeX(raw: string): R<string> {
  const s = raw.trim()
  if (s === '') return ok('')
  const err = bad<string>('Enter an @handle or an x.com link.')
  if (s.startsWith('@') || HANDLE_X.test(s)) {
    const h = s.replace(/^@/, '')
    return HANDLE_X.test(h) ? validateChainUrl(`https://x.com/${h}`) : err
  }
  let u: URL
  try {
    u = new URL(/^[a-z]+:\/\//i.test(s) ? s : `https://${s}`)
  } catch {
    return err
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return err
  const host = u.hostname.toLowerCase().replace(/^(www\.|mobile\.)/, '')
  if (host !== 'x.com' && host !== 'twitter.com') return err
  const parts = u.pathname.split('/').filter(Boolean)
  let path: string | null = null
  if (parts.length === 1 && HANDLE_X.test(parts[0])) path = parts[0]
  else if (parts.length >= 3 && HANDLE_X.test(parts[0]) && parts[1] === 'status' && /^\d{1,25}$/.test(parts[2])) path = `${parts[0]}/status/${parts[2]}`
  else if (parts.length >= 3 && parts[0] === 'i' && parts[1] === 'communities' && /^\d{1,25}$/.test(parts[2])) path = `i/communities/${parts[2]}`
  if (!path) return err
  return validateChainUrl(`https://x.com/${path}`)
}

/** username or t.me link → https://t.me/<user> */
export function normalizeTelegram(raw: string): R<string> {
  const s = raw.trim()
  if (s === '') return ok('')
  const err = bad<string>('Enter a username (5–32 chars) or a t.me link.')
  const h = s.replace(/^@/, '')
  if (HANDLE_TG.test(h)) return validateChainUrl(`https://t.me/${h}`)
  let u: URL
  try {
    u = new URL(/^[a-z]+:\/\//i.test(s) ? s : `https://${s}`)
  } catch {
    return err
  }
  const host = u.hostname.toLowerCase()
  if ((u.protocol !== 'https:' && u.protocol !== 'http:') || (host !== 't.me' && host !== 'telegram.me')) return err
  const parts = u.pathname.split('/').filter(Boolean)
  if (parts.length === 1 && HANDLE_TG.test(parts[0])) return validateChainUrl(`https://t.me/${parts[0]}`)
  if (parts.length === 1 && /^\+[A-Za-z0-9_-]{8,40}$/.test(parts[0])) return validateChainUrl(`https://t.me/${parts[0]}`)
  return err
}

/** https only; adds https:// to "abc.com"; refuses credentials, localhost, private IPs, other schemes. */
export function normalizeWebsite(raw: string): R<string> {
  const s = raw.trim()
  if (s === '') return ok('')
  const only = bad<string>('Only https:// links are accepted.')
  if (/^[a-z][a-z0-9+.-]*:/i.test(s) && !/^https:\/\//i.test(s)) return only
  let u: URL
  try {
    u = new URL(/^https:\/\//i.test(s) ? s : `https://${s}`)
  } catch {
    return only
  }
  if (u.protocol !== 'https:' || u.username || u.password || isPrivateHost(u.hostname.toLowerCase())) return only
  u.hash = ''
  let out = u.toString()
  if (u.pathname === '/' && !u.search && !s.endsWith('/')) out = out.replace(/\/$/, '')
  return validateChainUrl(out)
}

// ---- amounts -------------------------------------------------------------------

export const UGNOT = 1_000_000n

export function fmtGnot(ugnot: bigint, digits = 2) {
  const neg = ugnot < 0n
  const v = neg ? -ugnot : ugnot
  const whole = v / UGNOT
  const frac = (v % UGNOT).toString().padStart(6, '0').slice(0, digits)
  const w = whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',')
  return `${neg ? '-' : ''}${w}${digits ? '.' + frac : ''}`
}

/** "1", "0.5", "0,5" → ugnot, with BigInt only. 0 means no first buy. */
export function parseGnotAmount(text: string, maxUgnot?: bigint): R<bigint> {
  const t = text.trim()
  if (t === '') return bad('Enter an amount in GNOT, or 0 for no first buy.')
  const n = t.replace(',', '.')
  if (!/^\d+(\.\d{1,6})?$/.test(n)) {
    if (/^\d+\.\d{7,}$/.test(n)) return bad('At most 6 decimal places.')
    return bad('Enter a positive number, e.g. 1 or 0.5.')
  }
  const [w, f = ''] = n.split('.')
  const ugnot = BigInt(w) * UGNOT + BigInt(f.padEnd(6, '0'))
  if (maxUgnot != null && ugnot > maxUgnot) {
    return bad(`Max ${fmtGnot(maxUgnot, 2)} GNOT to fill the curve.`)
  }
  return ok(ugnot)
}

// ---- the whole form -------------------------------------------------------------

export type CreateInput = {
  name: string
  symbol: string
  description: string
  x: string
  telegram: string
  website: string
  taxPct: number | string
  firstBuy: string
  imageUrl?: string
  imageSha256?: string
}

export type CreateValues = {
  name: string
  symbol: string
  description: string
  x: string
  telegram: string
  website: string
  taxBps: number
  devBuyUgnot: bigint
  imageUrl: string
  imageSha256: string
}

export type Field = 'name' | 'symbol' | 'description' | 'x' | 'telegram' | 'website' | 'tax' | 'firstBuy' | 'image'
export const FIELD_ORDER: Field[] = ['image', 'name', 'symbol', 'description', 'x', 'telegram', 'website', 'tax', 'firstBuy']

export type Parsed = {
  ok: boolean
  values: CreateValues
  errors: Partial<Record<Field, Msg>>
  warnings: Partial<Record<Field, Msg>>
}

const IMAGE_URL_RE = /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\/tokens\/([0-9a-f]{64})\.(webp|png)$/

/** Accepts only an image URL that the upload API produced, with a matching SHA-256. */
export function validateImage(url = '', sha = ''): R<{ url: string; sha: string }> {
  if (!url && !sha) return ok({ url: '', sha: '' })
  const m = url.match(IMAGE_URL_RE)
  if (!m || m[1] !== sha) return bad('The image is not uploaded yet. Retry or remove it.')
  return ok({ url, sha })
}

/**
 * Validates every field and builds the exact values that go on chain.
 * maxFirstBuyUgnot: the cap (GNOT needed to fill the curve, or wallet balance − 2 GNOT).
 * supplyUnits + quote let it warn when the creator would hold > 10% of supply.
 */
export function parseCreateForm(
  input: CreateInput,
  opts: { maxFirstBuyUgnot?: bigint; firstBuyPct?: (ugnot: bigint, taxBps: number) => number | null } = {},
): Parsed {
  const errors: Parsed['errors'] = {}
  const warnings: Parsed['warnings'] = {}
  const take = <T>(f: Field, r: R<T>, fallback: T): T => {
    if (r.ok) return r.value
    errors[f] = r.error
    return fallback
  }
  const name = take('name', validateName(input.name), normalizeName(input.name))
  const symbol = take('symbol', validateSymbol(input.symbol), normalizeSymbol(input.symbol))
  const description = take('description', validateDescription(input.description), input.description.trim())
  const x = take('x', normalizeX(input.x), '')
  const telegram = take('telegram', normalizeTelegram(input.telegram), '')
  const website = take('website', normalizeWebsite(input.website), '')
  const pct = Number(input.taxPct)
  let taxBps = 0
  if (!Number.isFinite(pct) || pct < 0 || pct > 5) errors.tax = { en: 'Tax must be 0–5%.' }
  else taxBps = Math.round(pct * 100)
  const devBuyUgnot = take('firstBuy', parseGnotAmount(input.firstBuy, opts.maxFirstBuyUgnot), 0n)
  const img = take('image', validateImage(input.imageUrl, input.imageSha256), { url: '', sha: '' })
  if (!errors.firstBuy && devBuyUgnot > 0n && opts.firstBuyPct) {
    const p = opts.firstBuyPct(devBuyUgnot, taxBps)
    if (p != null && p > 10) {
      warnings.firstBuy = { en: `You'd hold ${p.toFixed(2)}% of supply: you lose 7 points (“creator ≤ 10%”), so ✓ is unlikely.` }
    }
  }
  return {
    ok: Object.keys(errors).length === 0,
    values: { name, symbol, description, x, telegram, website, taxBps, devBuyUgnot, imageUrl: img.url, imageSha256: img.sha },
    errors,
    warnings,
  }
}

/** Short labels for the "Missing / wrong" list under the launch button. */
export const FIELD_LABEL: Record<Field, Msg> = {
  image: { en: 'image' },
  name: { en: 'name' },
  symbol: { en: 'ticker' },
  description: { en: 'description' },
  x: { en: 'X' },
  telegram: { en: 'Telegram' },
  website: { en: 'website' },
  tax: { en: 'tax' },
  firstBuy: { en: 'first buy' },
}

