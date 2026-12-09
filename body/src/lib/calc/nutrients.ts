// Welke voedingsstoffen als kopje in het dagoverzicht staan, en hun doelen.
import type { Nutrients, Sex, Targets } from '@/db/types'

export type TileKey = 'carbs' | 'protein' | 'fat' | 'fiber' | 'sugars' | 'saturatedFat' | 'salt'
export type ExtraKey = Exclude<TileKey, 'carbs' | 'protein' | 'fat'>

export const TILE_KEYS: TileKey[] = ['carbs', 'protein', 'fat', 'fiber', 'sugars', 'saturatedFat', 'salt']
export const EXTRA_KEYS: ExtraKey[] = ['fiber', 'sugars', 'saturatedFat', 'salt']
export const DEFAULT_TILES: TileKey[] = ['carbs', 'protein', 'fat']
export const MAX_TILES = 6

export const NUTRIENT_INFO: Record<TileKey, { label: string; short: string; kind: 'doel' | 'max' }> = {
  carbs: { label: 'Koolhydraten', short: 'Koolh.', kind: 'doel' },
  protein: { label: 'Eiwitten', short: 'Eiwit', kind: 'doel' },
  fat: { label: 'Vetten', short: 'Vet', kind: 'doel' },
  fiber: { label: 'Vezels', short: 'Vezels', kind: 'doel' },
  sugars: { label: 'Suikers', short: 'Suikers', kind: 'max' },
  saturatedFat: { label: 'Verzadigd vet', short: 'Verz. vet', kind: 'max' },
  salt: { label: 'Zout', short: 'Zout', kind: 'max' },
}

/**
 * Standaarddoelen voor de extra voedingsstoffen (aanpasbaar):
 * - vezels: 30 g (vrouw) / 40 g (man), Gezondheidsraad
 * - suikers: hooguit 10% van je calorieën
 * - verzadigd vet: hooguit 10% van je calorieën
 * - zout: hooguit 6 g
 */
export function defaultExtraGoal(key: ExtraKey, targets: Targets, sex: Sex): number {
  switch (key) {
    case 'fiber':
      return sex === 'man' ? 40 : 30
    case 'sugars':
      return Math.round((targets.kcal * 0.1) / 4)
    case 'saturatedFat':
      return Math.round((targets.kcal * 0.1) / 9)
    case 'salt':
      return 6
  }
}

export function goalFor(key: TileKey, targets: Targets, sex: Sex, custom?: Partial<Record<ExtraKey, number>>): number {
  if (key === 'carbs') return targets.carbsG
  if (key === 'protein') return targets.proteinG
  if (key === 'fat') return targets.fatG
  return custom?.[key] ?? defaultExtraGoal(key, targets, sex)
}

export const amountOf = (n: Nutrients, key: TileKey) => n[key] ?? 0

/** Geldige, geordende selectie (in vaste volgorde, 1 tot 6 kopjes) */
export function normalizeTiles(sel?: TileKey[]): TileKey[] {
  const set = new Set(sel ?? DEFAULT_TILES)
  const out = TILE_KEYS.filter((k) => set.has(k)).slice(0, MAX_TILES)
  return out.length ? out : DEFAULT_TILES
}

/**
 * Indeling op een raster van 6 kolommen, zodat elk aantal mooi past:
 * 1 → één brede, 2 → twee, 3 → drie op een rij, 4 → 2×2, 5 → drie en twee, 6 → 3×2.
 */
export function tileSpans(n: number): number[] {
  switch (n) {
    case 1:
      return [6]
    case 2:
      return [3, 3]
    case 4:
      return [3, 3, 3, 3]
    case 5:
      return [2, 2, 2, 3, 3]
    default:
      return Array.from({ length: n }, () => 2)
  }
}

/** Hoeveel van één voedingsstof in elke maaltijd en elk product zit (grootste eerst) */
export function nutrientBreakdown<S extends string, L extends { slot: string; nutrients: Nutrients }>(logs: L[], key: TileKey, slots: readonly S[]) {
  const perSlot = slots.map((slot) => {
    const items = logs
      .filter((l) => l.slot === slot)
      .map((log) => ({ log, value: log.nutrients[key] ?? null }))
      .sort((a, b) => (b.value ?? -1) - (a.value ?? -1))
    const total = items.reduce((s, i) => s + (i.value ?? 0), 0)
    return { slot, total, items }
  })
  const total = perSlot.reduce((s, x) => s + x.total, 0)
  const unknown = logs.filter((l) => l.nutrients[key] == null).length
  return { perSlot, total, unknown }
}
