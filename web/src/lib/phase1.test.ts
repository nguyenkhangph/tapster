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
  it('fails over on network errors and 5xx, not on timeouts or query errors', () => {
    expect(shouldFailover(new TypeError('Failed to fetch'))).toBe(true)
    expect(shouldFailover(new TimeoutError(12_000))).toBe(false)
    expect(shouldFailover(new Error('query error'))).toBe(false)
  })
})
