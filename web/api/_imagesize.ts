// Pure helpers for the upload route: check magic bytes and read width/height from the
// file header, without decoding the image. Tested in src/lib/d28.test.ts.

export type ImageKind = 'webp' | 'png'
export type Size = { width: number; height: number }

const u32be = (b: Uint8Array, o: number) => ((b[o] << 24) | (b[o + 1] << 16) | (b[o + 2] << 8) | b[o + 3]) >>> 0
const u16le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8)
const u24le = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8) | (b[o + 2] << 16)
const ascii = (b: Uint8Array, o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n))

const PNG_SIG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

export function sniff(b: Uint8Array): ImageKind | null {
  if (b.length >= 16 && PNG_SIG.every((v, i) => b[i] === v)) return 'png'
  if (b.length >= 16 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') return 'webp'
  return null
}

/** IHDR is always the first chunk: width/height big-endian at bytes 16..23. */
export function parsePngSize(b: Uint8Array): Size | null {
  if (sniff(b) !== 'png' || b.length < 24 || ascii(b, 12, 4) !== 'IHDR') return null
  return { width: u32be(b, 16), height: u32be(b, 20) }
}

/** VP8 (lossy), VP8L (lossless) or VP8X (extended) chunk right after the RIFF header. */
export function parseWebpSize(b: Uint8Array): Size | null {
  if (sniff(b) !== 'webp' || b.length < 30) return null
  const chunk = ascii(b, 12, 4)
  if (chunk === 'VP8X') return { width: u24le(b, 24) + 1, height: u24le(b, 27) + 1 }
  if (chunk === 'VP8L') {
    if (b[20] !== 0x2f) return null
    const bits = b[21] | (b[22] << 8) | (b[23] << 16) | (b[24] << 24)
    return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 }
  }
  if (chunk === 'VP8 ') {
    // frame tag (3 bytes) then start code 9d 01 2a, then 14-bit width/height
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null
    return { width: u16le(b, 26) & 0x3fff, height: u16le(b, 28) & 0x3fff }
  }
  return null
}

export function imageSize(b: Uint8Array): (Size & { kind: ImageKind }) | null {
  const kind = sniff(b)
  if (!kind) return null
  const s = kind === 'png' ? parsePngSize(b) : parseWebpSize(b)
  return s ? { ...s, kind } : null
}
