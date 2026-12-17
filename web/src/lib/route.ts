// Hash routes (#/board, #/token/v3/TAPX, #/u/g1…): pure, unit-tested.

export type Route = {
  page: 'scan' | 'board' | 'token' | 'create' | 'curve' | 'about' | 'deploy' | 'u' | 'notfound'
  arg?: string
}

const PLAIN = new Set(['board', 'create', 'curve', 'about', 'deploy'])

export function parseRoute(hash: string): Route {
  const [, page, ...rest] = hash.replace(/^#/, '').split('/')
  const arg = rest.join('/') || undefined
  if (page === undefined || page === '' || page === 'scan') return { page: 'scan', arg }
  if (page === 'token') return { page: 'token', arg: arg ?? '' }
  if (page === 'u') return { page: 'u', arg: arg ?? '' }
  if (PLAIN.has(page)) return { page: page as Route['page'] }
  return { page: 'notfound' }
}

/** A Gno address: g1 + 38 lowercase bech32 characters. */
export const isAddress = (a: string) => /^g1[0-9a-z]{38}$/.test(a)
