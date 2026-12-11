// Token image, processed in the browser before upload (D28):
// check type/size/decodability, crop to a square, draw 512×512, encode WebP (PNG if the
// browser cannot), shrink quality until ≤ 200 KB, hash with SHA-256, upload.
// Re-encoding drops EXIF and anything else hidden in the original file. SVG is refused.
import { UPLOAD_TIMEOUT_MS, fetchWithTimeout, isTimeout } from './net'

export const ACCEPT = 'image/png,image/jpeg,image/webp,image/gif'
export const MAX_FILE_BYTES = 5 * 1024 * 1024
export const MAX_PIXELS = 40_000_000
export const OUT_SIZE = 512
export const TARGET_BYTES = 200 * 1024

export type Fit = 'cover' | 'contain'
export type Msg = { vi: string; en: string }
export type Processed = { blob: Blob; mime: 'image/webp' | 'image/png'; sha256: string; bytes: number; previewUrl: string; gifFirstFrame: boolean }
export type Uploaded = { url: string; sha256: string; bytes: number }

const ALLOWED = new Set(['image/png', 'image/jpeg', 'image/webp', 'image/gif'])

export class ImageError extends Error {
  msg: Msg
  constructor(msg: Msg) {
    super(msg.en)
    this.msg = msg
  }
}

export function checkFile(f: { type: string; size: number; name?: string }): Msg | null {
  if (!ALLOWED.has(f.type) || /\.svgz?$/i.test(f.name ?? '')) return { vi: 'Chỉ nhận PNG, JPG, WebP, GIF.', en: 'Only PNG, JPG, WebP, GIF are accepted.' }
  if (f.size > MAX_FILE_BYTES) return { vi: 'Ảnh lớn hơn 5 MB. Chọn ảnh nhỏ hơn.', en: 'Image is larger than 5 MB. Pick a smaller one.' }
  return null
}

export async function sha256Hex(b: Blob): Promise<string> {
  const h = await crypto.subtle.digest('SHA-256', await b.arrayBuffer())
  return Array.from(new Uint8Array(h), (x) => x.toString(16).padStart(2, '0')).join('')
}

function toBlob(c: HTMLCanvasElement, type: string, q: number): Promise<Blob | null> {
  return new Promise((r) => c.toBlob((b) => r(b), type, q))
}

/** Crop/fit to a square, 512×512, WebP ≤ 200 KB (quality 0.85 → 0.5), PNG fallback. */
export async function processImage(file: File, fit: Fit = 'cover'): Promise<Processed> {
  const bad = checkFile(file)
  if (bad) throw new ImageError(bad)
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file)
  } catch {
    throw new ImageError({ vi: 'Không đọc được ảnh này. Chọn ảnh khác.', en: 'This image could not be read. Pick another one.' })
  }
  if (bmp.width * bmp.height > MAX_PIXELS) {
    bmp.close()
    throw new ImageError({ vi: 'Ảnh quá nhiều điểm ảnh (trên 40 megapixel).', en: 'Image has too many pixels (over 40 megapixels).' })
  }
  const c = document.createElement('canvas')
  c.width = c.height = OUT_SIZE
  const ctx = c.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  const s = Math.min(bmp.width, bmp.height)
  if (fit === 'cover') {
    ctx.drawImage(bmp, (bmp.width - s) / 2, (bmp.height - s) / 2, s, s, 0, 0, OUT_SIZE, OUT_SIZE)
  } else {
    const k = OUT_SIZE / Math.max(bmp.width, bmp.height)
    const w = bmp.width * k
    const h = bmp.height * k
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, OUT_SIZE, OUT_SIZE)
    ctx.drawImage(bmp, (OUT_SIZE - w) / 2, (OUT_SIZE - h) / 2, w, h)
  }
  bmp.close()
  let blob: Blob | null = null
  let mime: Processed['mime'] = 'image/webp'
  for (const q of [0.85, 0.75, 0.65, 0.55, 0.5]) {
    blob = await toBlob(c, 'image/webp', q)
    if (!blob || blob.type !== 'image/webp') {
      blob = null
      break
    }
    if (blob.size <= TARGET_BYTES) break
  }
  if (!blob) {
    mime = 'image/png'
    blob = await toBlob(c, 'image/png', 1)
  }
  if (!blob) throw new ImageError({ vi: 'Trình duyệt không xuất được ảnh.', en: 'The browser could not encode the image.' })
  return {
    blob,
    mime,
    sha256: await sha256Hex(blob),
    bytes: blob.size,
    previewUrl: URL.createObjectURL(blob),
    gifFirstFrame: file.type === 'image/gif',
  }
}

export async function uploadImage(p: Processed, signal?: AbortSignal): Promise<Uploaded> {
  let res: Response
  try {
    res = await fetchWithTimeout('/api/upload-image', {
      method: 'POST',
      headers: { 'content-type': p.mime },
      body: p.blob,
      signal,
      timeoutMs: UPLOAD_TIMEOUT_MS,
    })
  } catch (e) {
    if (isTimeout(e)) throw new ImageError({ vi: 'Tải ảnh lên quá chậm.', en: 'Upload timed out.' })
    throw new ImageError({ vi: 'Tải ảnh lên không được.', en: 'Upload failed.' })
  }
  if (res.status === 503) throw new ImageError({ vi: 'Kho ảnh chưa được cấu hình. Có thể ra mắt không có ảnh.', en: 'Image storage is not configured. You can launch without an image.' })
  if (res.status === 429) throw new ImageError({ vi: 'Tải ảnh quá nhiều lần. Thử lại sau.', en: 'Too many uploads. Try again later.' })
  if (!res.ok) throw new ImageError({ vi: 'Tải ảnh lên không được.', en: 'Upload failed.' })
  const j = (await res.json()) as Uploaded & { sha256: string }
  if (j.sha256 !== p.sha256) throw new ImageError({ vi: 'Ảnh trên máy chủ không khớp mã băm.', en: 'The stored image does not match its hash.' })
  return { url: j.url, sha256: j.sha256, bytes: j.bytes }
}

/** Display rule (TokenImage): only URLs the upload API produced are embedded. */
const HOST_SUFFIX = (import.meta.env?.VITE_IMAGE_HOST_SUFFIX as string | undefined) || '.public.blob.vercel-storage.com'
export function isSafeImageUrl(u: string): boolean {
  const m = u.match(/^https:\/\/([a-z0-9-]+)(\.[a-z0-9.-]+)\/tokens\/[0-9a-f]{64}\.(webp|png)$/)
  return !!m && m[2] === HOST_SUFFIX
}
