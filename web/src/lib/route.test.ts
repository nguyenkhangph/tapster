import { describe, expect, it } from 'vitest'
import { isAddress, parseRoute } from './route'

describe('parseRoute', () => {
  it('keeps the Check page for an empty hash and #/scan/…', () => {
    expect(parseRoute('')).toEqual({ page: 'scan', arg: undefined })
    expect(parseRoute('#/')).toEqual({ page: 'scan', arg: undefined })
    expect(parseRoute('#/scan/gno.land/r/x/y')).toEqual({ page: 'scan', arg: 'gno.land/r/x/y' })
  })
  it('routes pages, tokens and profiles', () => {
    expect(parseRoute('#/board')).toEqual({ page: 'board' })
    expect(parseRoute('#/token/v3/TAPX')).toEqual({ page: 'token', arg: 'v3/TAPX' })
    expect(parseRoute('#/u/g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj')).toEqual({ page: 'u', arg: 'g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj' })
  })
  it('sends an unknown page to "not found", not to Check', () => {
    expect(parseRoute('#/nope')).toEqual({ page: 'notfound' })
  })
})

describe('isAddress', () => {
  it('accepts a g1 address and refuses the rest', () => {
    expect(isAddress('g1dcvhx38d80v5zjhhtlx55exnevm4x7ltycgwzj')).toBe(true)
    expect(isAddress('g1short')).toBe(false)
    expect(isAddress('gno.land/r/x')).toBe(false)
  })
})
