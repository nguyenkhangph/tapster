import { describe, expect, it } from 'vitest'
import { validateLlmSpec } from './agent'
import { shouldFailover } from './gno'
import { parseCreateForm } from './tokenmeta'
import { TimeoutError } from './net'

describe('B23: agent output goes through the form rules', () => {
  it('does not cut a long name; the form reports it', () => {
    const long = 'A very long token name that is over thirty two bytes'
    const r = validateLlmSpec('make a token', { action: 'create', name: long, symbol: 'LONG' })
    expect(r.ok && r.spec.name).toBe(long)
    const p = parseCreateForm({ name: long, symbol: 'LONG', description: '', x: '', telegram: '', website: '', taxPct: 2, firstBuy: '0' })
    expect(p.errors.name).toBeTruthy()
  })
  it('normalizes links and drops what the chain would reject', () => {
    const r = validateLlmSpec('make a token', {
      action: 'create', name: 'Cat', symbol: 'CAT', x: '@catcoin', telegram: 't.me/catcoin_chat', website: 'javascript:alert(1)',
    })
    expect(r.ok).toBe(true)
    if (!r.ok) return
    expect(r.spec.x).toBe('https://x.com/catcoin')
    expect(r.spec.telegram).toBe('https://t.me/catcoin_chat')
    expect(r.spec.website).toBeUndefined()
  })
  it('keeps a valid description and drops one with a link', () => {
    const ok = validateLlmSpec('a cat token', { action: 'create', name: 'Cat', description: 'A friendly cat token' })
    expect(ok.ok && ok.spec.description).toBe('A friendly cat token')
    const bad = validateLlmSpec('a cat token', { action: 'create', name: 'Cat', description: 'see cat.com' })
    expect(bad.ok && bad.spec.description).toBeUndefined()
  })
})

describe('B04: RPC fallback', () => {
  it('fails over on network errors, 5xx and timeouts, not on query errors', () => {
    expect(shouldFailover(new TypeError('Failed to fetch'))).toBe(true)
    expect(shouldFailover(new TimeoutError(6_000))).toBe(true)
    expect(shouldFailover(new Error('query error'))).toBe(false)
  })
})

import { gnokeyCommands as gk, graduateCalls as gradCalls } from './adena'
import { NETWORK as NET, b64ToHex, txLink } from './network'
describe('P0-14: gnokey commands follow the network config', () => {
  it('graduate uses 400M gas, an 8 GNOT fee, and the configured chain/remote', () => {
    const cmd = gk(gradCalls('gno.land/r/x/tapster/launchpad/v3', 'PINT'), 'mykey', NET.chainId, NET.gnokeyRemote, 400_000_000)
    expect(cmd).toContain('-func "Graduate"')
    expect(cmd).toContain('-gas-wanted 400000000')
    expect(cmd).toContain('-gas-fee 8000000ugnot')
    expect(cmd).toContain(`-chainid ${NET.chainId} -remote ${NET.gnokeyRemote}`)
  })
  it('defaults stay on Onyx', () => {
    expect(NET.chainId).toBe('onyx-1')
    expect(gk([{ pkg: 'gno.land/r/x', func: 'F', args: [] }])).toContain('-gas-fee 1000000ugnot -gas-wanted 50000000 -broadcast -chainid onyx-1')
  })
  it('tx links: base64 hash from the indexer → hex gnoscope link', () => {
    const hex = '8b1f1db2f4d328d2ffd4eb8bbcebfd1f75a83e6d3c432003700602075a45001b'
    const b64 = btoa(String.fromCharCode(...hex.match(/../g)!.map((h) => parseInt(h, 16))))
    expect(b64ToHex(b64)).toBe(hex)
    expect(txLink(hex)).toBe(`https://gnoscope.com/tx/${hex}?network=onyx`)
  })
})
