import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { _resetSearchState, OffError, parseSearchALicious, searchProducts } from '../off'

const product = (code: string, name: string) => ({ code, product_name_nl: name, brands: 'Merk', nutriments: { 'energy-kcal_100g': 100 } })
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
const three = { products: [product('1', 'A'), product('2', 'B'), product('3', 'C')] }

describe('zoeken bij een overbelaste Open Food Facts', () => {
  beforeEach(() => {
    _resetSearchState()
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('probeert het na een 503 nog één keer', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(json({}, 503)).mockResolvedValueOnce(json(three))
    vi.stubGlobal('fetch', fetch)
    const p = searchProducts('yoghurt')
    await vi.runAllTimersAsync()
    expect((await p).map((f) => f.name)).toEqual(['A', 'B', 'C'])
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('wijkt uit naar de nieuwe zoekdienst als search.pl blijft weigeren', async () => {
    const fetch = vi.fn((url: string) =>
      Promise.resolve(url.includes('search.openfoodfacts.org') ? json({ hits: [{ ...product('9', 'Hagelslag'), brands: ['De Ruijter'] }] }) : json({}, 503)),
    )
    vi.stubGlobal('fetch', fetch)
    const p = searchProducts('hagelslag')
    await vi.runAllTimersAsync()
    const r = await p
    expect(r[0]).toMatchObject({ name: 'Hagelslag', brand: 'De Ruijter' })
    // Daarna gaat de volgende zoekopdracht direct naar de nieuwe dienst
    fetch.mockClear()
    const p2 = searchProducts('brood')
    await vi.runAllTimersAsync()
    await p2
    expect(fetch.mock.calls.every(([u]) => String(u).includes('search.openfoodfacts.org'))).toBe(true)
  })

  it('geeft een duidelijke melding als beide diensten niet werken', async () => {
    vi.stubGlobal('fetch', vi.fn(() => Promise.resolve(json({}, 503))))
    const p = searchProducts('kaas').catch((e) => e)
    await vi.runAllTimersAsync()
    const e = await p
    expect(e).toBeInstanceOf(OffError)
    expect(e.kind).toBe('busy')
    expect(e.message).not.toMatch(/503/)
  })

  it('verstuurt nooit meer dan 8 zoekopdrachten per minuut', async () => {
    const fetch = vi.fn(() => Promise.resolve(json(three)))
    vi.stubGlobal('fetch', fetch)
    const all = Array.from({ length: 10 }, (_, i) => searchProducts(`term${i}`))
    await vi.advanceTimersByTimeAsync(1000)
    expect(fetch).toHaveBeenCalledTimes(8)
    await vi.advanceTimersByTimeAsync(60_000)
    await Promise.all(all)
    expect(fetch).toHaveBeenCalledTimes(10)
  })

  it('leest merken als lijst of als tekst', () => {
    expect(parseSearchALicious({ hits: [{ ...product('5', 'X'), brands: ['AH', 'Jumbo'] }] })[0].brand).toBe('AH')
  })
})
