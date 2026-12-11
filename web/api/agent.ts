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
// Set a spending limit on whichever account you use: it is the hard cap.
// Rate limit (B02): shared KV counters via ./_ratelimit (per-instance memory fallback).
// LLM calls are aborted after 12 s (B04) and answer 504; the browser then uses the rules.

import { clientIp, hit } from './_ratelimit'

const SYSTEM = `You turn a user's request to create a token on Tapster (a clean-token launchpad on Gno.land) into JSON.
Reply with ONE JSON object and nothing else:
{"action":"create"|"refuse","name":string|null,"symbol":string|null,"description":string|null,"taxPercent":number|null,"x":string|null,"telegram":string|null,"website":string|null,"devBuyGnot":number|null,"reason":string|null}
Rules:
- name: at most 32 bytes, plain text, as the user said it (invent a short fitting name only if they clearly describe one, e.g. "a cat token" -> "Cat Coin"). No brackets, parentheses, pipes, underscores, asterisks, hashes or backticks.
- description: one line, at most 256 characters, plain text, no links or domain names, only if the user described the token. null otherwise.
- symbol: 2-10 letters/digits, uppercase, starting with a letter.
- taxPercent: the creator tax the user asked for, as a number (e.g. 2 or 0.5). null if not mentioned.
- x/telegram/website: only handles or URLs the user gave. Never invent one.
- Never output an image, logo or avatar field: images are uploaded by the user as a file.
- devBuyGnot: how much GNOT the creator wants to buy at launch, if mentioned.
- If the user asks for anything that would make the token unsafe (blacklist, freezing wallets, blocking sells, pausing, honeypot, tax over 5%, transfer tax, minting more later, taking tokens from holders), set action "refuse" and explain briefly in "reason". Write "reason" in the language named in the [reply in: …] tag.
- Never output code.`

type Body = { text?: string; lang?: string }

type Out = { text: string; model: string | null; provider: 'anthropic' | 'openai-compatible' }

async function callAnthropic(key: string, text: string, signal: AbortSignal): Promise<Out> {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    signal,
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

async function callOpenAICompatible(base: string, key: string, model: string, text: string, signal: AbortSignal): Promise<Out> {
  const r = await fetch(`${base.replace(/\/+$/, '')}/chat/completions`, {
    method: 'POST',
    signal,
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

  // 429: the browser falls back to the fixed rules, so the user still gets an answer.
  const ip = clientIp(req)
  const rl = await hit(
    [
      { key: `agent:m:${ip}`, limit: 6, windowSec: 60 },
      { key: `agent:d:${ip}`, limit: 40, windowSec: 86_400 },
      { key: 'agent:g', limit: 400, windowSec: 3600 },
    ],
    [
      { key: `agent:m:${ip}`, limit: 4, windowSec: 60 },
      { key: `agent:d:${ip}`, limit: 20, windowSec: 86_400 },
      { key: 'agent:g', limit: 100, windowSec: 3600 },
    ],
  )
  if (!rl.ok) return json({ error: 'too many requests, try again later' }, 429)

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

  const ctl = new AbortController()
  const timer = setTimeout(() => ctl.abort(), 12_000)
  try {
    const out = anthropicKey
      ? await callAnthropic(anthropicKey, prompt, ctl.signal)
      : await callOpenAICompatible(base!, llmKey!, llmModel!, prompt, ctl.signal)
    const m = out.text.match(/\{[\s\S]*\}/)
    if (!m) return json({ error: 'no JSON from LLM' }, 503)
    return json({ spec: JSON.parse(m[0]), model: out.model, provider: out.provider })
  } catch (e) {
    if (ctl.signal.aborted) return json({ error: 'timeout' }, 504)
    return json({ error: (e as Error).message }, 503)
  } finally {
    clearTimeout(timer)
  }
}

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json' } })
}

export const config = { runtime: 'edge' }
