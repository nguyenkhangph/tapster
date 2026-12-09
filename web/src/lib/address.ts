// Realm address = bech32("g", sha256("pkgPath:" + pkgPath)[:20]) (gnovm misc.go DerivePkgCryptoAddr).

const CHARSET = 'qpzry9x8gf2tvdw0s3jn54khce6mua7l'

function polymod(values: number[]): number {
  const G = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3]
  let chk = 1
  for (const v of values) {
    const b = chk >>> 25
    chk = (((chk & 0x1ffffff) << 5) ^ v) >>> 0
    for (let i = 0; i < 5; i++) if ((b >>> i) & 1) chk = (chk ^ G[i]) >>> 0
  }
  return chk
}

export function bech32(hrp: string, bytes: Uint8Array): string {
  const data: number[] = []
  let acc = 0
  let bits = 0
  for (const b of bytes) {
    acc = (acc << 8) | b
    bits += 8
    while (bits >= 5) {
      bits -= 5
      data.push((acc >>> bits) & 31)
    }
    acc &= (1 << bits) - 1
  }
  if (bits) data.push((acc << (5 - bits)) & 31)
  const hv = [...hrp].map((c) => c.charCodeAt(0) >> 5).concat([0], [...hrp].map((c) => c.charCodeAt(0) & 31))
  const pm = polymod(hv.concat(data, [0, 0, 0, 0, 0, 0])) ^ 1
  const chk = Array.from({ length: 6 }, (_, i) => (pm >>> (5 * (5 - i))) & 31)
  return hrp + '1' + data.concat(chk).map((d) => CHARSET[d]).join('')
}

export async function realmAddress(pkgPath: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('pkgPath:' + pkgPath)))
  return bech32('g', h.slice(0, 20))
}
