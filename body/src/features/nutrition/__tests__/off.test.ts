import { describe, expect, it } from 'vitest'
import { isIncomplete, normalizeOff } from '../off'

describe('Open Food Facts omzetten', () => {
  it('neemt de Nederlandse naam en alle waarden per 100 g', () => {
    const f = normalizeOff({
      code: '8710400000000',
      product_name: 'Chocolate sprinkles',
      product_name_nl: 'Hagelslag puur',
      brands: 'De Ruijter, Lotus',
      image_front_small_url: 'https://images.openfoodfacts.org/x.jpg',
      serving_size: '15 g',
      serving_quantity: '15',
      nutriments: {
        'energy-kcal_100g': 490,
        proteins_100g: 5.5,
        carbohydrates_100g: 67,
        sugars_100g: 60,
        fat_100g: 21,
        'saturated-fat_100g': 13,
        fiber_100g: 6,
        salt_100g: 0.02,
      },
    })!
    expect(f.id).toBe('off:8710400000000')
    expect(f.name).toBe('Hagelslag puur')
    expect(f.brand).toBe('De Ruijter')
    expect(f.per100).toEqual({ kcal: 490, protein: 5.5, carbs: 67, sugars: 60, fat: 21, saturatedFat: 13, fiber: 6, salt: 0.02 })
    expect(f.servingG).toBe(15)
    expect(isIncomplete(f)).toBe(false)
  })

  it('rekent kJ om naar kcal en natrium naar zout', () => {
    const f = normalizeOff({ code: '1', product_name: 'X', nutriments: { 'energy-kj_100g': 418.4, sodium_100g: 0.4 } })!
    expect(f.per100.kcal).toBeCloseTo(100)
    expect(f.per100.salt).toBeCloseTo(1)
    expect(f.per100.protein).toBe(0)
  })

  it('markeert producten zonder energie en negeert producten zonder naam', () => {
    expect(isIncomplete(normalizeOff({ code: '2', product_name: 'Y', nutriments: {} })!)).toBe(true)
    expect(normalizeOff({ code: '3', nutriments: {} })).toBeUndefined()
  })

  it('tolereert tekst en ongeldige waarden', () => {
    const f = normalizeOff({ code: '4', product_name: 'Z', nutriments: { 'energy-kcal_100g': '250', fat_100g: 'onbekend', proteins_100g: -1 } })!
    expect(f.per100.kcal).toBe(250)
    expect(f.per100.fat).toBe(0)
    expect(f.per100.protein).toBe(0)
  })
})
