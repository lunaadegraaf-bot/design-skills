import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { wipeAll } from '@/db/repo'
import type { Food } from '@/db/types'
import { cacheFood, foodImage, logFood, setFoodPhoto } from '../store'

const off: Food = { id: 'off:1', source: 'off', name: 'Hagelslag', imageUrl: 'https://images.openfoodfacts.org/x.jpg', per100: { kcal: 490, protein: 5, carbs: 67, fat: 21 }, favorite: 0, updatedAt: 0 }

describe('eigen foto bij een product', () => {
  beforeEach(() => wipeAll())

  it('gaat voor de foto van Open Food Facts', async () => {
    await setFoodPhoto(off, 'data:image/jpeg;base64,AAA')
    const f = (await db.foods.get('off:1'))!
    expect(foodImage(f)).toBe('data:image/jpeg;base64,AAA')
    await setFoodPhoto(f, undefined)
    expect(foodImage((await db.foods.get('off:1'))!)).toBe(off.imageUrl)
  })

  it('blijft bewaard als het product opnieuw uit OFF komt of gelogd wordt', async () => {
    await setFoodPhoto(off, 'data:image/jpeg;base64,BBB')
    await cacheFood({ ...off }) // vers van OFF, zonder eigen foto
    await logFood({ ...off }, 30, '2026-12-08', 'ontbijt')
    expect((await db.foods.get('off:1'))?.photo).toBe('data:image/jpeg;base64,BBB')
  })
})
