import { describe, expect, it } from 'vitest'
import { fitWithin } from '../image'

describe('foto verkleinen', () => {
  it('houdt de verhouding en de langste zijde op het maximum', () => {
    expect(fitWithin(4032, 3024, 600)).toEqual({ w: 600, h: 450 })
    expect(fitWithin(3024, 4032, 600)).toEqual({ w: 450, h: 600 })
  })
  it('vergroot kleine foto’s niet', () => {
    expect(fitWithin(300, 200, 600)).toEqual({ w: 300, h: 200 })
  })
})
