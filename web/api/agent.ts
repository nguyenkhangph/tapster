// Tapster agent endpoint (Vercel Function).
//
// The LLM does ONE job: translate a plain-language request into structured
// token parameters (JSON). It never writes code, never signs, holds no keys.
// The browser then runs Tapster's fixed rules on the result (src/lib/agent.ts),
// which have the final word: unsafe requests are refused even if the LLM got
// them wrong. With no key configured, or on any error, this endpoint returns
// 503 and the browser falls back to the rule-based parser.
//
// Provider is chosen by environment variables (no code change to switch):
//   Anthropic (official Claude API):
//     ANTHROPIC_API_KEY, optional AGENT_MODEL
//   Any OpenAI-compatible endpoint (e.g. a relay):
//     LLM_BASE_URL (e.g. https://host/v1), LLM_API_KEY, LLM_MODEL
// Set a spending limit on whichever account you use.

const SYSTEM = `You turn a user's request to create a token on Tapster (a clean-token launchpad on Gno.land) into JSON.
Reply with ONE JSON object and nothing else:
{"action":"create"|"refuse","name":string|null,"symbol":string|null,"taxPercent":number|null,"x":string|null,"telegram":string|null,"website":string|null,"devBuyGnot":number|null,"reason":string|null}
Rules:
- name: up to 40 characters, as the user said it (invent a short fitting name only if they clearly describe one, e.g. "a cat token" -> "Cat Coin").
- symbol: 2-10 letters/digits, uppercase, starting with a letter.
- taxPercent: the creator tax the user asked for, as a number (e.g. 2 or 0.5). null if not mentioned.
- x/telegram/website: only URLs the user gave.
- devBuyGnot: how much GNOT the creator wants to buy at launch, if mentioned.
- If the user asks for anything that would make the token unsafe (blacklist, freezing wallets, blocking sells, pausing, honeypot, tax over 5%, transfer tax, minting more later, taking tokens from holders), set action "refuse" and explain briefly in "reason". Write "reason" in the language named in the [reply in: …] tag.
- Never output code.`

type Body = { text?: string; lang?: string }

// Abuse guard, so nobody can burn the LLM key by looping requests. Per IP: 6 a minute,
// 40 a day; per instance: 400 an hour. Memory is per serverless instance, so this is a
// brake, not an exact quota: the provider-side spending limit is the hard cap.
const hits = new Map<string, number[]>()
let globalHits: number[] = []
function limited(ip: string): string | null {
  const now = Date.now()
  const mine = (hits.get(ip) ?? []).filter((t) => now - t < 86_400_000)
  globalHits = globalHits.filter((t) => now - t < 3_600_000)
  if (mine.filter((t) => now - t < 60_000).length >= 6) return 'too many requests, wait a minute'
  if (mine.length >= 40) return 'daily limit reached for this address'
  if (globalHits.length >= 400) return 'agent busy, try again later'
  mine.push(now)
  globalHits.push(now)
  hits.set(ip, mine)
  if (hits.size > 5000) hits.clear()
  return null
}
type Out = { text: string; model: string | null; provider: 'anthropic' | 'openai-compatible' }

async function callAnthropic(key: string, text: string): Promise<Out> {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.AGENT_MODEL || 'claude-haiku-5-5',
      max_tokens: 300,
      system: SYSTEM,
      messages: [{ role: 'user', content: text }],
    }),
  })
  if (!r.ok) throw new Error(`LLM HTTP ${r.status}`)
  const d = (await r.json()) as { content?: { type: string; text?: string }[]; model?: string }
  return { text: d.content?.find((c) => c.type === 'text')?.text ?? '', model: d.model ?? null, provider: 'anthropic' }
}

async function callOpenAICompatible(base: string, key: string, model: string, text: string): Promise<Out> {
  const r = await fetch(`${base.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      max_tokens: 300,
      temperature: 0,
      messages: [
        { role: 'system', content: SYSTEM },
        { role: 'user', content: text },
      ],
    }),
  })
  if (!r.ok) throw new Error(`LLM HTTP ${r.status}`)
  const d = (await r.json()) as { choices?: { message?: { content?: string } }[]; model?: string }
  return { text: d.choices?.[0]?.message?.content ?? '', model: d.model ?? model, provider: 'openai-compatible' }
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const anthropicKey = process.env.ANTHROPIC_API_KEY
  const base = process.env.LLM_BASE_URL
  const llmKey = process.env.LLM_API_KEY
  const llmModel = process.env.LLM_MODEL
  if (!anthropicKey && !(base && llmKey && llmModel)) return json({ error: 'agent LLM not configured' }, 503)

  const ip = (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim() || req.headers.get('x-real-ip') || 'unknown'
  const why = limited(ip)
  // 429: the browser falls back to the fixed rules, so the user still gets an answer.
  if (why) return json({ error: why }, 429)

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return json({ error: 'bad JSON' }, 400)
  }
  const text = (body.text ?? '').toString().slice(0, 400).trim()
  if (!text) return json({ error: 'empty request' }, 400)
  const replyLang = body.lang === 'vi' ? 'Vietnamese' : 'English'
  const prompt = `${text}\n\n[reply in: ${replyLang}]`

  try {
    const out = anthropicKey ? await callAnthropic(anthropicKey, prompt) : await callOpenAICompatible(base!, llmKey!, llmModel!, prompt)
    const m = out.text.match(/\{[\s\S]*\}/)
    if (!m) return json({ error: 'no JSON from LLM' }, 503)
    return json({ spec: JSON.parse(m[0]), model: out.model, provider: out.provider })
  } catch (e) {
    return json({ error: (e as Error).message }, 503)
  }
}

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } })
}

export const config = { runtime: 'edge' }
