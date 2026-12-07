import type { FoodLog, MealSlot, Nutrients, RecipeItem } from '@/db/types'

export const ZERO: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, sugars: 0, saturatedFat: 0, fiber: 0, salt: 0 }

const KEYS: (keyof Nutrients)[] = ['kcal', 'protein', 'carbs', 'sugars', 'fat', 'saturatedFat', 'fiber', 'salt']

/** Waarden per 100 g omrekenen naar een hoeveelheid in gram. Ontbrekende optionele waarden blijven ontbrekend. */
export function scale(per100: Nutrients, grams: number): Nutrients {
  const f = grams / 100
  const out = {} as Nutrients
  for (const k of KEYS) {
    const v = per100[k]
    if (v != null) out[k] = v * f
  }
  return out
}

export function sum(list: Nutrients[]): Nutrients {
  const out = { ...ZERO }
  for (const n of list) for (const k of KEYS) out[k] = (out[k] ?? 0) + (n[k] ?? 0)
  return out
}

/** Totaal van een recept en de waarden per portie en per 100 g */
export function recipeTotals(items: RecipeItem[], portions: number) {
  const total = sum(items.map((i) => scale(i.per100, i.grams)))
  const grams = items.reduce((g, i) => g + i.grams, 0)
  const p = Math.max(1, portions)
  const perPortion = scale(total, 100 / p) // total × (1/p)
  const per100 = grams > 0 ? scale(total, (100 * 100) / grams) : { ...ZERO }
  return { total, grams, perPortion, per100, portionGrams: grams / p }
}

export const SLOTS: MealSlot[] = ['ontbijt', 'lunch', 'diner', 'snacks']
export const SLOT_LABEL: Record<MealSlot, string> = { ontbijt: 'Ontbijt', lunch: 'Lunch', diner: 'Diner', snacks: 'Snacks' }

/** Standaard maaltijdmoment op basis van het tijdstip */
export function slotForHour(h: number): MealSlot {
  if (h < 10) return 'ontbijt'
  if (h < 14) return 'lunch'
  if (h >= 17 && h < 21) return 'diner'
  return 'snacks'
}

export function dayTotals(logs: FoodLog[]) {
  const bySlot = Object.fromEntries(SLOTS.map((s) => [s, sum(logs.filter((l) => l.slot === s).map((l) => l.nutrients))])) as Record<MealSlot, Nutrients>
  return { total: sum(logs.map((l) => l.nutrients)), bySlot }
}

/** Afronden voor weergave: kcal op heel, grammen op 1 decimaal onder de 10 */
export const r0 = (n: number | undefined) => Math.round(n ?? 0)
export const r1 = (n: number | undefined) => {
  const v = n ?? 0
  return v < 10 ? Math.round(v * 10) / 10 : Math.round(v)
}
