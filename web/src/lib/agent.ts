// Agent = LLM translation + Tapster's fixed rules, which always decide.
//
//   1. The fixed rules screen the raw text first (blacklist, sell block, …).
//   2. If allowed, /api/agent asks an LLM for JSON parameters.
//   3. The fixed rules validate that JSON (ranges, formats, unsafe intent).
//   4. No API key / error / bad JSON ⇒ fall back to the rule-based parser.

import { parseRequest, type Parsed, type Spec } from './intent'
import { AGENT_TIMEOUT_MS, fetchWithTimeout } from './net'
import { normalizeName, normalizeTelegram, normalizeWebsite, normalizeX, validateDescription } from './tokenmeta'

export type AgentResult = Parsed & { source: 'llm' | 'rules'; model?: string | null; provider?: string | null }

type LlmSpec = {
  action?: string
  name?: string | null
  symbol?: string | null
  description?: string | null
  taxPercent?: number | null
  x?: string | null
  telegram?: string | null
  website?: string | null
  reason?: string | null
}

const SYMBOL_RE = /^[A-Z][A-Z0-9]{1,9}$/
// B23: links go through the same normalizers as the form (https only, chain-safe);
// anything the chain would reject is dropped instead of being filled in.
const link = (f: (s: string) => { ok: boolean; value?: string }, s?: string | null) => {
  if (!s) return undefined
  const r = f(String(s)) as { ok: true; value: string } | { ok: false }
  return r.ok && r.value ? r.value : undefined
}

/** The fixed rules' final check of an LLM proposal. Pure and tested. */
export function validateLlmSpec(text: string, s: LlmSpec): Parsed {
  // Rules always screen the user's own words, whatever the LLM said.
  const rules = parseRequest(text)
  if (!rules.ok) return rules
  if (s.action === 'refuse') {
    return { ok: false, reason: { vi: s.reason || 'Yêu cầu không an toàn.', en: s.reason || 'Unsafe request.' } }
  }
  const spec: Spec = {}
  if (s.taxPercent != null) {
    const pct = Number(s.taxPercent)
    if (!Number.isFinite(pct) || pct < 0 || pct > 5) {
      return { ok: false, reason: { vi: `Thuế ${s.taxPercent}% không hợp lệ. Chọn từ 0 đến 5%.`, en: `A ${s.taxPercent}% tax is not allowed. Pick 0–5%.` } }
    }
    spec.taxBps = Math.round(pct * 100)
  }
  // Not cut to a length: the form shows the byte counter and the error (B23).
  if (s.name) spec.name = normalizeName(String(s.name))
  if (s.description) {
    const d = validateDescription(String(s.description))
    if (d.ok && d.value) spec.description = d.value
  }
  if (s.symbol) {
    const sym = String(s.symbol).toUpperCase()
    if (SYMBOL_RE.test(sym)) spec.symbol = sym
  }
  spec.x = link(normalizeX, s.x)
  spec.telegram = link(normalizeTelegram, s.telegram)
  spec.website = link(normalizeWebsite, s.website)
  // Keep anything the rules parser found that the LLM missed.
  for (const k of Object.keys(rules.spec) as (keyof Spec)[]) {
    if (spec[k] === undefined) (spec as Record<string, unknown>)[k] = rules.spec[k]
  }
  for (const k of Object.keys(spec) as (keyof Spec)[]) if (spec[k] === undefined) delete spec[k]
  return { ok: true, spec }
}

export async function runAgent(text: string, lang: 'vi' | 'en' = 'en'): Promise<AgentResult> {
  const screened = parseRequest(text)
  if (!screened.ok) return { ...screened, source: 'rules' }
  try {
    const r = await fetchWithTimeout('/api/agent', {
      method: 'POST',
      timeoutMs: AGENT_TIMEOUT_MS,
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text, lang }),
    })
    if (!r.ok) throw new Error(String(r.status))
    const { spec, model, provider } = (await r.json()) as { spec: LlmSpec; model?: string | null; provider?: string | null }
    return { ...validateLlmSpec(text, spec), source: 'llm', model, provider }
  } catch {
    return { ...screened, source: 'rules' }
  }
}
