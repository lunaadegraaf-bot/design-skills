import { describe, expect, it } from 'vitest'
import { defaultExtraGoal, goalFor, normalizeTiles, tileSpans } from '../nutrients'

const targets = { kcal: 2000, proteinG: 130, carbsG: 230, fatG: 56 }

describe('voedingskopjes', () => {
  it('standaarddoelen voor extra voedingsstoffen', () => {
    expect(defaultExtraGoal('fiber', targets, 'vrouw')).toBe(30)
    expect(defaultExtraGoal('fiber', targets, 'man')).toBe(40)
    expect(defaultExtraGoal('sugars', targets, 'vrouw')).toBe(50) // 10% van 2000 kcal
    expect(defaultExtraGoal('saturatedFat', targets, 'vrouw')).toBe(22)
    expect(defaultExtraGoal('salt', targets, 'vrouw')).toBe(6)
  })
  it('eigen doel gaat voor, macro’s komen uit de dagdoelen', () => {
    expect(goalFor('fiber', targets, 'vrouw', { fiber: 35 })).toBe(35)
    expect(goalFor('protein', targets, 'vrouw', { fiber: 35 })).toBe(130)
  })
  it('selectie in vaste volgorde, maximaal 6, nooit leeg', () => {
    expect(normalizeTiles(['fiber', 'carbs'])).toEqual(['carbs', 'fiber'])
    expect(normalizeTiles([])).toEqual(['carbs', 'protein', 'fat'])
    expect(normalizeTiles(undefined)).toEqual(['carbs', 'protein', 'fat'])
    expect(normalizeTiles(['carbs', 'protein', 'fat', 'fiber', 'sugars', 'saturatedFat', 'salt'])).toHaveLength(6)
  })
  it('elke rij vult precies 6 kolommen', () => {
    for (let n = 1; n <= 6; n++) {
      const spans = tileSpans(n)
      expect(spans).toHaveLength(n)
      let row = 0
      for (const s of spans) {
        row += s
        if (row > 6) throw new Error(`rij te breed bij ${n}`)
        if (row === 6) row = 0
      }
      expect(row).toBe(0)
    }
  })
})

describe('nutrientBreakdown', () => {
  it('telt per maaltijd en sorteert producten van veel naar weinig', async () => {
    const { nutrientBreakdown } = await import('../nutrients')
    const n = (fiber?: number) => ({ kcal: 100, protein: 1, carbs: 1, fat: 1, fiber })
    const logs = [
      { slot: 'lunch', nutrients: n(2), name: 'a' },
      { slot: 'lunch', nutrients: n(8), name: 'b' },
      { slot: 'lunch', nutrients: n(), name: 'c' },
      { slot: 'ontbijt', nutrients: n(5), name: 'd' },
    ]
    const r = nutrientBreakdown(logs, 'fiber', ['ontbijt', 'lunch'] as const)
    expect(r.total).toBe(15)
    expect(r.unknown).toBe(1)
    expect(r.perSlot[1].total).toBe(10)
    expect(r.perSlot[1].items.map((i) => i.log.name)).toEqual(['b', 'a', 'c'])
    expect(r.perSlot[1].items[2].value).toBeNull()
  })
})
