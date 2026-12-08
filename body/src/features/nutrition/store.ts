import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { Food, FoodLog, MealSlot, Nutrients, Recipe, RecipeItem } from '@/db/types'
import { newId } from '@/lib/id'
import { recipeTotals, scale } from '@/lib/calc/food'

// ---------- Dagboek ----------

export const useDayLogs = (day: string) => useLiveQuery(() => db.foodLogs.where('day').equals(day).sortBy('createdAt'), [day])

export async function logFood(food: Food, grams: number, day: string, slot: MealSlot) {
  // product lokaal bewaren (offline beschikbaar) en als recent markeren
  const existing = await db.foods.get(food.id)
  await db.foods.put({ ...food, favorite: existing?.favorite ?? food.favorite ?? 0, photo: existing?.photo ?? food.photo, lastUsedAt: Date.now(), updatedAt: Date.now() })
  await db.foodLogs.add({
    id: newId(),
    day,
    slot,
    kind: 'food',
    refId: food.id,
    name: food.name,
    brand: food.brand,
    grams,
    nutrients: scale(food.per100, grams),
    createdAt: Date.now(),
  })
}

export async function logRecipe(recipe: Recipe, portions: number, day: string, slot: MealSlot) {
  await db.recipes.update(recipe.id, { lastUsedAt: Date.now() })
  const { perPortion } = recipeTotals(recipe.items, recipe.portions)
  await db.foodLogs.add({
    id: newId(),
    day,
    slot,
    kind: 'recipe',
    refId: recipe.id,
    name: recipe.name,
    portions,
    nutrients: scale(perPortion, portions * 100),
    createdAt: Date.now(),
  })
}

export async function logQuick(name: string, nutrients: Nutrients, day: string, slot: MealSlot) {
  await db.foodLogs.add({ id: newId(), day, slot, kind: 'quick', name: name || 'Snel toegevoegd', nutrients, createdAt: Date.now() })
}

/** Hoeveelheid van een gelogd item aanpassen; schaalt de voedingswaarden mee */
export async function updateLogAmount(log: FoodLog, amount: number) {
  if (log.kind === 'food' && log.grams) {
    await db.foodLogs.update(log.id, { grams: amount, nutrients: scale(log.nutrients, (amount / log.grams) * 100) })
  } else if (log.kind === 'recipe' && log.portions) {
    await db.foodLogs.update(log.id, { portions: amount, nutrients: scale(log.nutrients, (amount / log.portions) * 100) })
  }
}

export async function moveLog(id: string, slot: MealSlot) {
  await db.foodLogs.update(id, { slot })
}

export async function deleteLog(id: string) {
  await db.foodLogs.delete(id)
}

/** Kopieert alle items van een maaltijdmoment naar een andere dag (en moment) */
export async function copySlot(fromDay: string, slot: MealSlot, toDay: string, toSlot: MealSlot = slot) {
  const items = await db.foodLogs.where('[day+slot]').equals([fromDay, slot]).toArray()
  const now = Date.now()
  await db.foodLogs.bulkAdd(items.map((l, i) => ({ ...l, id: newId(), day: toDay, slot: toSlot, createdAt: now + i })))
  return items.length
}

/** Slaat een gelogd maaltijdmoment op als eigen maaltijd (alleen items met grammen) */
export async function saveSlotAsRecipe(day: string, slot: MealSlot, name: string) {
  const logs = await db.foodLogs.where('[day+slot]').equals([day, slot]).toArray()
  const items: RecipeItem[] = logs
    .filter((l) => l.kind === 'food' && l.grams && l.refId)
    .map((l) => ({ foodId: l.refId!, name: l.name, brand: l.brand, grams: l.grams!, per100: scale(l.nutrients, (100 * 100) / l.grams!) }))
  if (!items.length) return undefined
  return saveRecipe({ name, items, portions: 1, favorite: 0 })
}

// ---------- Producten ----------

export const useRecentFoods = () => useLiveQuery(() => db.foods.orderBy('lastUsedAt').reverse().filter((f) => !!f.lastUsedAt).limit(40).toArray(), []) ?? []
export const useFavoriteFoods = () => useLiveQuery(() => db.foods.where('favorite').equals(1).toArray(), []) ?? []
export const useCustomFoods = () => useLiveQuery(() => db.foods.where('source').equals('eigen').sortBy('name'), []) ?? []

export async function toggleFavoriteFood(food: Food) {
  const cur = await db.foods.get(food.id)
  if (cur) await db.foods.update(food.id, { favorite: cur.favorite ? 0 : 1 })
  else await db.foods.put({ ...food, favorite: 1, updatedAt: Date.now() })
}

export async function saveCustomFood(f: Omit<Food, 'id' | 'source' | 'favorite' | 'updatedAt'> & { id?: string }) {
  const id = f.id ?? `eigen:${newId()}`
  const existing = await db.foods.get(id)
  await db.foods.put({ ...f, id, source: 'eigen', favorite: existing?.favorite ?? 0, lastUsedAt: existing?.lastUsedAt, updatedAt: Date.now() })
  return id
}

/** De foto die we tonen: eigen foto eerst, anders die van Open Food Facts */
export const foodImage = (f: Pick<Food, 'photo' | 'imageUrl'>) => f.photo ?? f.imageUrl

export async function setFoodPhoto(food: Food, photo: string | undefined) {
  const cur = await db.foods.get(food.id)
  if (cur) await db.foods.update(food.id, { photo, updatedAt: Date.now() })
  else await db.foods.put({ ...food, photo, updatedAt: Date.now() })
}

export async function deleteFood(id: string) {
  await db.foods.delete(id)
}

/** Zoekt lokaal opgeslagen producten (eigen, favorieten, recent) */
export async function searchLocalFoods(q: string): Promise<Food[]> {
  const words = norm(q).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  const all = await db.foods.toArray()
  return all
    .filter((f) => {
      const hay = norm(`${f.name} ${f.brand ?? ''} ${f.barcode ?? ''}`)
      return words.every((w) => hay.includes(w))
    })
    .sort((a, b) => (a.source === b.source ? (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0) : a.source === 'eigen' ? -1 : 1))
}

export async function findFoodByBarcode(code: string) {
  return db.foods.where('barcode').equals(code).first()
}

// ---------- Eigen maaltijden ----------

export const useRecipes = () => useLiveQuery(() => db.recipes.orderBy('name').toArray(), []) ?? []

export async function saveRecipe(r: Omit<Recipe, 'id' | 'updatedAt'> & { id?: string }) {
  const id = r.id ?? newId()
  const existing = r.id ? await db.recipes.get(r.id) : undefined
  await db.recipes.put({ ...r, id, lastUsedAt: existing?.lastUsedAt, updatedAt: Date.now() })
  return id
}

export async function deleteRecipe(id: string) {
  await db.recipes.delete(id)
}

export async function toggleFavoriteRecipe(id: string) {
  const r = await db.recipes.get(id)
  if (r) await db.recipes.update(id, { favorite: r.favorite ? 0 : 1 })
}

export async function searchRecipes(q: string) {
  const words = norm(q).split(/\s+/).filter(Boolean)
  if (!words.length) return []
  return (await db.recipes.toArray()).filter((r) => words.every((w) => norm(r.name).includes(w)))
}

const norm = (s: string) => s.toLocaleLowerCase('nl').normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Bewaart een product lokaal (zonder het als recent te markeren), behoudt favoriet en gebruik */
export async function cacheFood(food: Food) {
  const cur = await db.foods.get(food.id)
  await db.foods.put({ ...food, favorite: cur?.favorite ?? 0, lastUsedAt: cur?.lastUsedAt, photo: cur?.photo ?? food.photo, updatedAt: Date.now() })
}
