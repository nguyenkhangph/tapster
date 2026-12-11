// Rule-based request parser for the "describe it" box. It turns a sentence into
// a structured spec and refuses unsafe requests (D15). It is deterministic and
// only fills fields of the verified template; it never writes code.
// (The LLM agent over gnomcp is a separate, later component — spec 7.5.)

export type Spec = { name?: string; symbol?: string; description?: string; taxBps?: number; x?: string; telegram?: string; website?: string }
export type Parsed = { ok: true; spec: Spec } | { ok: false; reason: { vi: string; en: string } }

const UNSAFE: [RegExp, { vi: string; en: string }][] = [
  [/black\s*list|chặn ví|danh sách đen|freeze|đóng băng/i, {
    vi: 'Tapster không tạo token có blacklist hay đóng băng ví: người mua phải luôn bán được.',
    en: 'Tapster does not make tokens with a blacklist or wallet freeze: buyers must always be able to sell.',
  }],
  [/chặn bán|không (cho )?bán|no sell|block sell|disable sell|honeypot/i, {
    vi: 'Không thể chặn bán. Token Tapster luôn bán được trên đường cong.',
    en: 'Selling cannot be blocked. Tapster tokens can always be sold on the curve.',
  }],
  [/pause|tạm dừng/i, { vi: 'Token Tapster không có nút tạm dừng.', en: 'Tapster tokens have no pause switch.' }],
  [/clawback|thu hồi|rút token|mint thêm|mint vô hạn|unlimited mint/i, {
    vi: 'Không ai được mint thêm hay lấy token từ ví người khác.',
    en: 'Nobody can mint extra tokens or take tokens from other wallets.',
  }],
  [/thuế chuyển|transfer tax/i, { vi: 'Token Tapster không có thuế chuyển khoản.', en: 'Tapster tokens have no transfer tax.' }],
]

export function parseRequest(text: string): Parsed {
  for (const [re, reason] of UNSAFE) if (re.test(text)) return { ok: false, reason }

  const spec: Spec = {}
  const tax = text.match(/(?:tax|thuế)\s*:?\s*(\d+(?:[.,]\d+)?)\s*%/i) ?? text.match(/(\d+(?:[.,]\d+)?)\s*%\s*(?:tax|thuế)/i)
  if (tax) {
    const pct = Number(tax[1].replace(',', '.'))
    if (pct > 5)
      return {
        ok: false,
        reason: {
          vi: `Thuế ${pct}% vượt mức tối đa 5%. Chọn từ 0 đến 5%.`,
          en: `A ${pct}% tax is above the 5% maximum. Pick 0–5%.`,
        },
      }
    spec.taxBps = Math.round(pct * 100)
  }
  const sym = text.match(/(?:symbol|ký hiệu|ticker)\s*:?\s*\$?([A-Za-z][A-Za-z0-9]{1,9})/i) ?? text.match(/\$([A-Za-z][A-Za-z0-9]{1,9})/)
  if (sym) spec.symbol = sym[1].toUpperCase()
  const name = text.match(/(?:tên|named|called|name)\s*:?\s*["“]?([^,."”]+?)["”]?(?:,|\.|$|\s+(?:symbol|ký hiệu|ticker|thuế|tax))/i)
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
