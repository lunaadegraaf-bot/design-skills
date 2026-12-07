// Koppeling met Open Food Facts (gratis, geen sleutel).
// - Product op barcode: /api/v2/product/{code}
// - Zoeken op naam:     /cgi/search.pl (volledige-tekst zoeken)
// Rate limits van OFF zijn laag voor zoeken (±10 per minuut): daarom debounce en een cache.
// Browsers mogen de User-Agent niet zelf zetten; we identificeren ons met app_name/app_version.

import type { Food, Nutrients } from '@/db/types'

const BASE = 'https://world.openfoodfacts.org'
const APP = 'app_name=body&app_version=1.0'
const FIELDS = [
  'code',
  'product_name',
  'product_name_nl',
  'generic_name_nl',
  'generic_name',
  'brands',
  'image_front_small_url',
  'image_small_url',
  'nutriments',
  'serving_size',
  'serving_quantity',
].join(',')

export type OffProduct = {
  code?: string
  product_name?: string
  product_name_nl?: string
  generic_name_nl?: string
  generic_name?: string
  brands?: string
  image_front_small_url?: string
  image_small_url?: string
  serving_size?: string
  serving_quantity?: number | string
  nutriments?: Record<string, number | string | undefined>
}

export class OffError extends Error {
  constructor(
    message: string,
    public kind: 'offline' | 'http' | 'notfound' | 'timeout',
  ) {
    super(message)
  }
}

const num = (v: unknown): number | undefined => {
  const n = typeof v === 'string' ? Number(v.replace(',', '.')) : typeof v === 'number' ? v : NaN
  return Number.isFinite(n) && n >= 0 ? n : undefined
}

/** Zet een OFF-product om naar ons Food-model. Geeft undefined als er geen bruikbare naam of energie is. */
export function normalizeOff(p: OffProduct): Food | undefined {
  const code = p.code?.trim()
  const name = (p.product_name_nl || p.product_name || p.generic_name_nl || p.generic_name || '').trim()
  if (!code || !name) return undefined
  const n = p.nutriments ?? {}
  const kj = num(n['energy-kj_100g']) ?? (n['energy_unit'] === 'kcal' ? undefined : num(n['energy_100g']))
  const kcal = num(n['energy-kcal_100g']) ?? (kj != null ? kj / 4.184 : undefined)
  const sodium = num(n['sodium_100g'])
  const per100: Nutrients = {
    kcal: kcal ?? 0,
    protein: num(n['proteins_100g']) ?? 0,
    carbs: num(n['carbohydrates_100g']) ?? 0,
    fat: num(n['fat_100g']) ?? 0,
    sugars: num(n['sugars_100g']),
    saturatedFat: num(n['saturated-fat_100g']),
    fiber: num(n['fiber_100g']),
    salt: num(n['salt_100g']) ?? (sodium != null ? sodium * 2.5 : undefined),
  }
  const servingG = num(p.serving_quantity)
  return {
    id: `off:${code}`,
    source: 'off',
    name,
    brand: p.brands?.split(',')[0]?.trim() || undefined,
    barcode: code,
    imageUrl: p.image_front_small_url || p.image_small_url || undefined,
    per100,
    servingG: servingG && servingG > 0 ? servingG : undefined,
    servingLabel: p.serving_size?.trim() || undefined,
    favorite: 0,
    updatedAt: Date.now(),
    // markeer of energie ontbrak, zodat de UI dat kan tonen
    ...(kcal == null ? { missingKcal: true } : {}),
  } as Food
}

/** True als het product geen energiewaarde had in OFF */
export const isIncomplete = (f: Food) => (f as Food & { missingKcal?: boolean }).missingKcal === true

async function get(url: string, signal?: AbortSignal, timeoutMs = 12000): Promise<unknown> {
  if (!navigator.onLine) throw new OffError('Je bent offline. Zoeken in Open Food Facts lukt pas weer met internet.', 'offline')
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  signal?.addEventListener('abort', () => ctrl.abort())
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (res.status === 404) throw new OffError('Product niet gevonden.', 'notfound')
    if (res.status === 429) throw new OffError('Even te veel zoekopdrachten. Probeer het over een minuut opnieuw.', 'http')
    if (!res.ok) throw new OffError(`Open Food Facts gaf een fout (${res.status}).`, 'http')
    return await res.json()
  } catch (e) {
    if (e instanceof OffError) throw e
    if ((e as Error).name === 'AbortError') {
      if (signal?.aborted) throw e
      throw new OffError('De verbinding is traag. Probeer het opnieuw.', 'timeout')
    }
    throw new OffError('Geen verbinding met Open Food Facts.', 'offline')
  } finally {
    clearTimeout(t)
  }
}

/** Zoek een product op barcode */
export async function fetchByBarcode(code: string, signal?: AbortSignal): Promise<Food | undefined> {
  const clean = code.replace(/\D/g, '')
  if (!clean) return undefined
  try {
    const data = (await get(`${BASE}/api/v2/product/${clean}.json?fields=${FIELDS}&lc=nl&${APP}`, signal)) as { status?: number; product?: OffProduct }
    if (data.status !== 1 || !data.product) return undefined
    return normalizeOff({ ...data.product, code: data.product.code || clean })
  } catch (e) {
    if (e instanceof OffError && e.kind === 'notfound') return undefined
    throw e
  }
}

const cache = new Map<string, Food[]>()

/**
 * Zoek op naam. Eerst producten die in Nederland verkocht worden;
 * als dat (bijna) niets oplevert, wereldwijd.
 */
export async function searchProducts(query: string, signal?: AbortSignal): Promise<Food[]> {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  const hit = cache.get(q)
  if (hit) return hit
  const base = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&lc=nl&fields=${FIELDS}&${APP}`
  const parse = (d: unknown) =>
    (((d as { products?: OffProduct[] }).products ?? []).map(normalizeOff).filter(Boolean) as Food[]).filter((f, i, arr) => arr.findIndex((x) => x.id === f.id) === i)
  let results = parse(await get(`${base}&tagtype_0=countries&tag_contains_0=contains&tag_0=netherlands`, signal))
  if (results.length < 3) {
    const world = parse(await get(base, signal))
    results = [...results, ...world.filter((w) => !results.some((r) => r.id === w.id))]
  }
  cache.set(q, results)
  return results
}
