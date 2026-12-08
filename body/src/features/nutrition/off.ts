// Koppeling met Open Food Facts (gratis, geen sleutel).
// - Product op barcode: /api/v2/product/{code}
// - Zoeken op naam:     /cgi/search.pl (volledige-tekst zoeken)
// Rate limits van OFF zijn laag voor zoeken (±10 per minuut): daarom debounce, een cache en een eigen limiet.
// search.pl is soms overbelast (503). Dan proberen we het één keer opnieuw en wijken daarna uit naar
// de nieuwe zoekdienst search.openfoodfacts.org (search-a-licious).
// Browsers mogen de User-Agent niet zelf zetten; we identificeren ons met app_name/app_version.

import type { Food, Nutrients } from '@/db/types'

const BASE = 'https://world.openfoodfacts.org'
const SEARCH_BASE = 'https://search.openfoodfacts.org'
const APP = 'app_name=body&app_version=1.0.1'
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
  brands?: string | string[]
  image_front_small_url?: string
  image_small_url?: string
  serving_size?: string
  serving_quantity?: number | string
  nutriments?: Record<string, number | string | undefined>
}

export class OffError extends Error {
  constructor(
    message: string,
    public kind: 'offline' | 'http' | 'notfound' | 'timeout' | 'busy',
    public status?: number,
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
    brand: (Array.isArray(p.brands) ? p.brands[0] : p.brands?.split(',')[0])?.trim() || undefined,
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

const BUSY = 'Open Food Facts is even overbelast. Probeer het over een paar seconden opnieuw.'

/** Wacht `ms`, of stopt meteen als het verzoek wordt afgebroken */
function sleep(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException('Afgebroken', 'AbortError'))
    const t = setTimeout(resolve, ms)
    signal?.addEventListener('abort', () => {
      clearTimeout(t)
      reject(new DOMException('Afgebroken', 'AbortError'))
    })
  })
}

// Eigen limiet: hooguit 8 zoekopdrachten per minuut, zodat OFF ons niet blokkeert
const SEARCH_LIMIT = 8
const stamps: number[] = []
async function throttle(signal?: AbortSignal) {
  for (;;) {
    const now = Date.now()
    while (stamps.length && now - stamps[0] > 60_000) stamps.shift()
    if (stamps.length < SEARCH_LIMIT) {
      stamps.push(now)
      return
    }
    await sleep(60_000 - (now - stamps[0]) + 50, signal)
  }
}

/** Alleen echt offline als de browser dat zegt (in tests bestaat onLine soms niet) */
const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

const isServerBusy = (e: unknown) => e instanceof OffError && (e.kind === 'busy' || e.kind === 'timeout')

async function fetchOnce(url: string, signal: AbortSignal | undefined, timeoutMs: number): Promise<unknown> {
  if (isOffline()) throw new OffError('Je bent offline. Zoeken in Open Food Facts lukt pas weer met internet.', 'offline')
  const ctrl = new AbortController()
  const t = setTimeout(() => ctrl.abort(), timeoutMs)
  const onAbort = () => ctrl.abort()
  signal?.addEventListener('abort', onAbort)
  try {
    const res = await fetch(url, { signal: ctrl.signal })
    if (res.status === 404) throw new OffError('Product niet gevonden.', 'notfound', 404)
    if (res.status === 429 || res.status >= 500) throw new OffError(BUSY, 'busy', res.status)
    if (!res.ok) throw new OffError(`Open Food Facts gaf een fout (${res.status}).`, 'http', res.status)
    return await res.json()
  } catch (e) {
    if (e instanceof OffError) throw e
    if ((e as Error).name === 'AbortError') {
      if (signal?.aborted) throw e
      throw new OffError('De verbinding is traag. Probeer het opnieuw.', 'timeout')
    }
    // Netwerkfout (of CORS-weigering bij een overbelaste server)
    if (isOffline()) throw new OffError('Je bent offline. Zoeken in Open Food Facts lukt pas weer met internet.', 'offline')
    throw new OffError('Geen verbinding met Open Food Facts. Probeer het opnieuw.', 'busy')
  } finally {
    clearTimeout(t)
    signal?.removeEventListener('abort', onAbort)
  }
}

/** Haalt JSON op; bij overbelasting (429/5xx) of time-out nog één keer na een korte pauze */
async function get(url: string, signal?: AbortSignal, timeoutMs = 10000): Promise<unknown> {
  try {
    return await fetchOnce(url, signal, timeoutMs)
  } catch (e) {
    if (!isServerBusy(e)) throw e
    await sleep(1200, signal)
    return await fetchOnce(url, signal, timeoutMs)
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

// Na een overbelaste search.pl een tijdje direct de nieuwe zoekdienst gebruiken
let classicBlockedUntil = 0

const dedupe = (list: Food[]) => list.filter((f, i, arr) => arr.findIndex((x) => x.id === f.id) === i)

function parseClassic(d: unknown): Food[] {
  return dedupe(((d as { products?: OffProduct[] }).products ?? []).map(normalizeOff).filter(Boolean) as Food[])
}

/** Antwoord van search.openfoodfacts.org: { hits: [...] } met (bijna) dezelfde velden */
export function parseSearchALicious(d: unknown): Food[] {
  const hits = (d as { hits?: OffProduct[] }).hits ?? []
  return dedupe(hits.map(normalizeOff).filter(Boolean) as Food[])
}

async function searchClassic(q: string, signal?: AbortSignal): Promise<Food[]> {
  const base = `${BASE}/cgi/search.pl?search_terms=${encodeURIComponent(q)}&search_simple=1&action=process&json=1&page_size=30&lc=nl&fields=${FIELDS}&${APP}`
  await throttle(signal)
  let results = parseClassic(await get(`${base}&tagtype_0=countries&tag_contains_0=contains&tag_0=netherlands`, signal))
  // Weinig Nederlandse resultaten: wereldwijd aanvullen (alleen als de limiet het toelaat)
  if (results.length < 3 && stamps.length < SEARCH_LIMIT - 2) {
    try {
      await throttle(signal)
      const world = parseClassic(await get(base, signal))
      results = [...results, ...world.filter((w) => !results.some((r) => r.id === w.id))]
    } catch (e) {
      if ((e as Error).name === 'AbortError' || !results.length) throw e
    }
  }
  return results
}

async function searchNew(q: string, signal?: AbortSignal): Promise<Food[]> {
  await throttle(signal)
  const url = `${SEARCH_BASE}/search?q=${encodeURIComponent(q)}&langs=nl,en&page_size=30&fields=${FIELDS}`
  const all = parseSearchALicious(await get(url, signal))
  return all
}

/**
 * Zoek op naam. Eerst producten die in Nederland verkocht worden; als dat (bijna) niets oplevert,
 * wereldwijd. Is de klassieke zoekfunctie overbelast, dan via de nieuwe zoekdienst.
 */
export async function searchProducts(query: string, signal?: AbortSignal): Promise<Food[]> {
  const q = query.trim().toLowerCase()
  if (q.length < 2) return []
  const hit = cache.get(q)
  if (hit) return hit
  let results: Food[]
  if (Date.now() < classicBlockedUntil) {
    results = await searchNew(q, signal)
  } else {
    try {
      results = await searchClassic(q, signal)
    } catch (e) {
      if (!isServerBusy(e)) throw e
      classicBlockedUntil = Date.now() + 2 * 60_000
      try {
        results = await searchNew(q, signal)
      } catch (e2) {
        if ((e2 as Error).name === 'AbortError') throw e2
        throw e // de oorspronkelijke, duidelijke melding
      }
    }
  }
  cache.set(q, results)
  return results
}

/** Alleen voor tests */
export function _resetSearchState() {
  cache.clear()
  stamps.length = 0
  classicBlockedUntil = 0
}
