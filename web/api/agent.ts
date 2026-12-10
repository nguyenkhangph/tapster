// Tapster agent endpoint (Vercel Function).
//
// The LLM does ONE job: translate a plain-language request into structured
// token parameters (JSON). It never writes code, never signs, holds no keys.
// The browser then runs Tapster's fixed rules on the result (src/lib/agent.ts),
// which have the final word: unsafe requests are refused even if the LLM got
// them wrong. Without ANTHROPIC_API_KEY, or on any error, this endpoint returns
// 503 and the browser falls back to the rule-based parser.
//
// Env: ANTHROPIC_API_KEY (required for LLM mode), AGENT_MODEL (optional,
// default a small Claude model). Set a spending limit on the API account.

const SYSTEM = `You turn a user's request to create a token on Tapster (a clean-token launchpad on Gno.land) into JSON.
Reply with ONE JSON object and nothing else:
{"action":"create"|"refuse","name":string|null,"symbol":string|null,"taxPercent":number|null,"x":string|null,"telegram":string|null,"website":string|null,"devBuyGnot":number|null,"reason":string|null}
Rules:
- name: up to 40 characters, as the user said it (invent a short fitting name only if they clearly describe one, e.g. "a cat token" -> "Cat Coin").
- symbol: 2-10 letters/digits, uppercase, starting with a letter.
- taxPercent: the creator tax the user asked for, as a number (e.g. 2 or 0.5). null if not mentioned.
- x/telegram/website: only URLs the user gave.
- devBuyGnot: how much GNOT the creator wants to buy at launch, if mentioned.
- If the user asks for anything that would make the token unsafe (blacklist, freezing wallets, blocking sells, pausing, honeypot, tax over 5%, transfer tax, minting more later, taking tokens from holders), set action "refuse" and explain briefly in "reason", in the user's language.
- Never output code.`

type Body = { text?: string }

export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return json({ error: 'agent LLM not configured' }, 503)

  let body: Body
  try {
    body = (await req.json()) as Body
  } catch {
    return json({ error: 'bad JSON' }, 400)
  }
  const text = (body.text ?? '').toString().slice(0, 400).trim()
  if (!text) return json({ error: 'empty request' }, 400)

  try {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: process.env.AGENT_MODEL || 'claude-haiku-5-5',
        max_tokens: 300,
        system: SYSTEM,
        messages: [{ role: 'user', content: text }],
      }),
    })
    if (!r.ok) return json({ error: `LLM HTTP ${r.status}` }, 503)
    const data = (await r.json()) as { content?: { type: string; text?: string }[]; model?: string }
    const out = data.content?.find((c) => c.type === 'text')?.text ?? ''
    const m = out.match(/\{[\s\S]*\}/)
    if (!m) return json({ error: 'no JSON from LLM' }, 503)
    return json({ spec: JSON.parse(m[0]), model: data.model ?? null })
  } catch (e) {
    return json({ error: (e as Error).message }, 503)
  }
}

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } })
}

export const config = { runtime: 'edge' }
