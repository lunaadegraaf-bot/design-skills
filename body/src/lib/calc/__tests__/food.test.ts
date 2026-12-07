import { describe, expect, it } from 'vitest'
import type { FoodLog } from '@/db/types'
import { dayTotals, r1, recipeTotals, scale, slotForHour, sum } from '../food'

describe('omrekenen', () => {
  it('per 100 g naar hoeveelheid', () => {
    const n = scale({ kcal: 380, protein: 10, carbs: 60, fat: 12, sugars: 30 }, 25)
    expect(n.kcal).toBe(95)
    expect(n.protein).toBe(2.5)
    expect(n.sugars).toBe(7.5)
    expect(n.fiber).toBeUndefined()
  })
  it('optellen behandelt ontbrekende waarden als 0', () => {
    const t = sum([{ kcal: 100, protein: 5, carbs: 10, fat: 2 }, { kcal: 50, protein: 1, carbs: 2, fat: 1, fiber: 3 }])
    expect(t).toMatchObject({ kcal: 150, protein: 6, carbs: 12, fat: 3, fiber: 3 })
  })
})

describe('recept', () => {
  const items = [
    { foodId: 'a', name: 'Havermout', grams: 60, per100: { kcal: 370, protein: 13, carbs: 60, fat: 7 } },
    { foodId: 'b', name: 'Melk', grams: 200, per100: { kcal: 47, protein: 3.4, carbs: 4.8, fat: 1.5 } },
  ]
  it('totaal, per portie en per 100 g', () => {
    const r = recipeTotals(items, 2)
    expect(r.total.kcal).toBeCloseTo(222 + 94)
    expect(r.perPortion.kcal).toBeCloseTo(158)
    expect(r.grams).toBe(260)
    expect(r.portionGrams).toBe(130)
    expect(r.per100.kcal).toBeCloseTo((316 / 260) * 100)
  })
})

describe('dagtotalen', () => {
  it('per maaltijdmoment en totaal', () => {
    const log = (slot: FoodLog['slot'], kcal: number): FoodLog => ({ id: slot + kcal, day: '2026-12-07', slot, kind: 'quick', name: 'x', nutrients: { kcal, protein: 1, carbs: 1, fat: 1 }, createdAt: 0 })
    const t = dayTotals([log('ontbijt', 300), log('ontbijt', 100), log('diner', 600)])
    expect(t.total.kcal).toBe(1000)
    expect(t.bySlot.ontbijt.kcal).toBe(400)
    expect(t.bySlot.lunch.kcal).toBe(0)
  })
})

describe('hulpjes', () => {
  it('slotForHour', () => {
    expect(slotForHour(8)).toBe('ontbijt')
    expect(slotForHour(12)).toBe('lunch')
    expect(slotForHour(18)).toBe('diner')
    expect(slotForHour(22)).toBe('snacks')
  })
  it('r1', () => {
    expect(r1(3.456)).toBe(3.5)
    expect(r1(23.6)).toBe(24)
  })
})
