// Tapster Gno sources bundled at build time, so the web app can deploy them
// with Adena (/vm.m_addpkg) under the user's own address namespace.

// On a mainnet build (VITE_CHAIN_ID=gnoland-1) the app deploys deploy/mainnet instead:
// the English, mainnet-only copy made by scripts/build-mainnet.py (8 packages).
import { IS_MAINNET } from './network'

const testnetRaw = import.meta.glob('../../../gno/**/*.{gno,toml}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>
const mainnetRaw = import.meta.glob('../../../deploy/mainnet/**/*.{gno,toml}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** The address deploy/mainnet is built for; other wallets get the same code in their namespace. */
export const MAINNET_BUILD_ADDR = 'g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj'
const MAINNET_PREFIX = (rel: string) => {
  const [kind, ...sub] = rel.split('/')
  return `../../../deploy/mainnet/gno.land/${kind}/${MAINNET_BUILD_ADDR}/${sub.join('/')}/`
}
const raw = IS_MAINNET ? mainnetRaw : testnetRaw

/** Mainnet: what the app needs, with -max-deposit caps in ugnot (about 1.2x storage on Onyx;
 * measured on a chain/mainnet node: 150,506 bytes in total, see docs/MAINNET.md). */
export const MAINNET_PACKAGES: [string, number][] = [
  ['p/tapster/curve/v0', 3_200_000],
  ['p/tapster/fees/v0', 900_000],
  ['p/tapster/taxpolicy/v0', 1_050_000],
  ['p/tapster/antisnipe/v0', 200_000],
  ['p/tapster/score/v0', 650_000],
  ['r/tapster/registry/v1', 3_700_000],
  ['r/tapster/launchpad/v3', 12_300_000],
  ['r/tapster/tokenmeta/v1', 3_000_000],
]

/** Dependency order: /p before /r (Onyx "inert" policy needs deps first). */
const TESTNET_ORDER = [
  'p/tapster/curve/v0',
  'p/tapster/fees/v0',
  'p/tapster/taxpolicy/v0',
  'p/tapster/antisnipe/v0',
  'p/tapster/score/v0',
  'r/tapster/registry/v1',
  'r/tapster/launchpad/v1',
  'r/tapster/consumer',
  'r/tapster/launchpad/v2',
  'r/tapster/launchpad/v3',
  'r/tapster/tokenmeta/v1',
  'r/tapster/samples/cleancoin',
  'r/tapster/samples/mooncat',
]
export const PACKAGE_ORDER = IS_MAINNET ? MAINNET_PACKAGES.map(([r]) => r) : TESTNET_ORDER
export const maxDepositFor = (rel: string) => (IS_MAINNET ? MAINNET_PACKAGES.find(([r]) => r === rel)?.[1] ?? 0 : 0)

export type DeployPkg = { rel: string; path: string; name: string; files: { name: string; body: string }[] }

export function rewrite(src: string, addr: string): string {
  if (IS_MAINNET) return src.replaceAll(MAINNET_BUILD_ADDR, addr)
  return src
    .replaceAll('gno.land/p/tapster/', `gno.land/p/${addr}/tapster/`)
    .replaceAll('gno.land/r/tapster/', `gno.land/r/${addr}/tapster/`)
    .replaceAll('g1tapsterdeployerplaceholder', addr)
}

/** Build the packages to deploy for addr (tests and filetests excluded). */
export function deployPackages(addr: string): DeployPkg[] {
  return PACKAGE_ORDER.map((rel) => {
    const prefix = IS_MAINNET ? MAINNET_PREFIX(rel) : `../../../gno/${rel}/`
    const files = Object.entries(raw)
      .filter(([k]) => k.startsWith(prefix) && !k.slice(prefix.length).includes('/'))
      .filter(([k]) => !k.endsWith('_test.gno'))
      .map(([k, body]) => ({ name: k.slice(prefix.length), body: rewrite(body, addr) }))
      .sort((a, b) => a.name.localeCompare(b.name))
    const [kind, ...sub] = rel.split('/')
    const path = `gno.land/${kind}/${addr}/${sub.join('/')}`
    const pkgFile = files.find((f) => f.name.endsWith('.gno'))
    const name = pkgFile?.body.match(/^package\s+(\w+)/m)?.[1] ?? sub[sub.length - 2]
    return { rel, path, name, files }
  })
}

export const bundledFileCount = () => Object.keys(raw).length
