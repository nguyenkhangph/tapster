// Tapster Gno sources bundled at build time, so the web app can deploy them
// with Adena (/vm.m_addpkg) under the user's own address namespace.

const raw = import.meta.glob('../../../gno/**/*.{gno,toml}', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

/** Dependency order: /p before /r (Onyx "inert" policy needs deps first). */
export const PACKAGE_ORDER = [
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

export type DeployPkg = { rel: string; path: string; name: string; files: { name: string; body: string }[] }

export function rewrite(src: string, addr: string): string {
  return src
    .replaceAll('gno.land/p/tapster/', `gno.land/p/${addr}/tapster/`)
    .replaceAll('gno.land/r/tapster/', `gno.land/r/${addr}/tapster/`)
    .replaceAll('g1tapsterdeployerplaceholder', addr)
}

/** Build the packages to deploy for addr (tests and filetests excluded). */
export function deployPackages(addr: string): DeployPkg[] {
  return PACKAGE_ORDER.map((rel) => {
    const prefix = `../../../gno/${rel}/`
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
