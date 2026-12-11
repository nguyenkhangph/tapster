// Relative imports end in .js: on the Node.js runtime the function is ESM and is not bundled.
// POST /api/upload-image — stores a token image on Vercel Blob (D28).
//
// The browser already cropped and re-encoded the picture (512×512 WebP, or PNG).
// Here we trust nothing: content-type and magic bytes must agree, the size header
// must say square 256–1024 px, the body must fit UPLOAD_MAX_BYTES, and the SHA-256 is
// computed on the server. The file name is tokens/<sha256>.<ext>, so the same image is
// stored once and the on-chain hash (tokenmeta/v1) matches the URL.
// No file name or path is taken from the client.

import { put } from '@vercel/blob'
import { clientIp, hit, intEnv } from './_ratelimit.js'
import { imageSize } from './_imagesize.js'

const TYPES: Record<string, 'webp' | 'png'> = { 'image/webp': 'webp', 'image/png': 'png' }

function json(obj: unknown, status = 200): Response {
  return new Response(JSON.stringify(obj), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  })
}

async function readCapped(req: Request, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = req.body?.getReader()
  if (!reader) return new Uint8Array(new ArrayBuffer(0))
  const parts: Uint8Array[] = []
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    n += value.byteLength
    if (n > max) {
      await reader.cancel()
      return null
    }
    parts.push(value)
  }
  const out = new Uint8Array(new ArrayBuffer(n))
  let o = 0
  for (const p of parts) {
    out.set(p, o)
    o += p.byteLength
  }
  return out
}

const hex = (buf: ArrayBuffer) => Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')

async function handler(req: Request): Promise<Response> {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)
  const env = process.env
  if (!env.BLOB_READ_WRITE_TOKEN) return json({ error: 'image storage not configured' }, 503)

  const ip = clientIp(req)
  const hourly = intEnv(env.UPLOAD_RATE_HOURLY, 10)
  const daily = intEnv(env.UPLOAD_RATE_DAILY, 40)
  const global = intEnv(env.UPLOAD_RATE_GLOBAL_DAILY, 400)
  const rl = await hit(
    [
      { key: `up:h:${ip}`, limit: hourly, windowSec: 3600 },
      { key: `up:d:${ip}`, limit: daily, windowSec: 86_400 },
      { key: 'up:g', limit: global, windowSec: 86_400 },
    ],
    [
      { key: `up:h:${ip}`, limit: Math.min(5, hourly), windowSec: 3600 },
      { key: 'up:g', limit: Math.min(100, global), windowSec: 86_400 },
    ],
  )
  if (!rl.ok) return json({ error: 'too many uploads, try again later' }, 429)

  const ext = TYPES[(req.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase()]
  if (!ext) return json({ error: 'only image/webp or image/png' }, 415)
  const max = intEnv(env.UPLOAD_MAX_BYTES, 262_144)
  const declared = Number(req.headers.get('content-length'))
  if (Number.isFinite(declared) && declared > max) return json({ error: `image over ${max} bytes` }, 413)

  const body = await readCapped(req, max)
  if (body === null) return json({ error: `image over ${max} bytes` }, 413)
  if (body.byteLength === 0) return json({ error: 'empty body' }, 400)

  const size = imageSize(body)
  if (!size || size.kind !== ext) return json({ error: 'file content does not match its type' }, 415)
  if (size.width !== size.height || size.width < 256 || size.width > 1024) {
    return json({ error: 'image must be square, 256–1024 px' }, 422)
  }

  const sha256 = hex(await crypto.subtle.digest('SHA-256', body))
  const mime = ext === 'webp' ? 'image/webp' : 'image/png'
  const blob = await put(`tokens/${sha256}.${ext}`, new Blob([body], { type: mime }), {
    access: 'public',
    contentType: mime,
    addRandomSuffix: false,
    allowOverwrite: true,
    cacheControlMaxAge: 31_536_000,
  })
  return json({ url: blob.url, sha256, bytes: body.byteLength, mime, width: size.width, height: size.height })
}

// Node.js runtime (not Edge): @vercel/blob pulls in undici and node:stream, which the
// Edge runtime refuses ("unsupported modules"), and that failed every deploy of d28.
// Web-standard handler: Vercel calls POST/GET with a Request and expects a Response.
export const POST = handler
export const GET = handler
export const config = { runtime: 'nodejs' }
