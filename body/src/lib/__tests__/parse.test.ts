import { describe, expect, it } from 'vitest'
import { fmtDec, parseNum } from '../format'

describe('parseNum', () => {
  it('accepteert komma en punt', () => {
    expect(parseNum('72,5')).toBe(72.5)
    expect(parseNum('72.5')).toBe(72.5)
  })
  it('leeg of ongeldig is null', () => {
    expect(parseNum('')).toBeNull()
    expect(parseNum('abc')).toBeNull()
  })
  it('fmtDec', () => expect(fmtDec(72.5)).toBe('72,5'))
})
