import { describe, expect, it } from 'vitest'
import { viewNetFrom } from './network'

describe('viewNetFrom', () => {
  it('reads ?net= from the URL only', () => {
    expect(viewNetFrom('?net=onyx')).toBe('onyx')
    expect(viewNetFrom('?net=mainnet')).toBe('mainnet')
  })
  it('a link without ?net= is the build\'s own network (no sticky tab)', () => {
    expect(viewNetFrom('')).toBeNull()
    expect(viewNetFrom('?x=1')).toBeNull()
    expect(viewNetFrom('?net=evil')).toBeNull()
  })
})
