import { useEffect, useState } from 'react'
import { AlertCircle, ChefHat, Loader2, RotateCw, Package, Star, WifiOff } from 'lucide-react'
import { EmptyState, SearchInput, Segmented } from '@/components/ui'
import type { Food, Recipe } from '@/db/types'
import { r0, recipeTotals } from '@/lib/calc/food'
import { cn } from '@/lib/cn'
import { isIncomplete, OffError, searchProducts } from '../off'
import { searchLocalFoods, searchRecipes, useCustomFoods, useFavoriteFoods, useRecentFoods, useRecipes, foodImage } from '../store'

export type Pick = { kind: 'food'; food: Food } | { kind: 'recipe'; recipe: Recipe }

type Tab = 'recent' | 'favorieten' | 'eigen'

/** Zoeken in eigen producten en Open Food Facts, met tabs Recent/Favorieten/Eigen */
export function FoodSearch({ onPick, allowRecipes = true, autoFocus }: { onPick: (p: Pick) => void; allowRecipes?: boolean; autoFocus?: boolean }) {
  const [q, setQ] = useState('')
  const [tab, setTab] = useState<Tab>('recent')
  const [local, setLocal] = useState<{ foods: Food[]; recipes: Recipe[] }>({ foods: [], recipes: [] })
  const [remote, setRemote] = useState<Food[]>([])
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle')
  const [error, setError] = useState<OffError | null>(null)
  const [attempt, setAttempt] = useState(0)

  const recent = useRecentFoods()
  const favorites = useFavoriteFoods()
  const custom = useCustomFoods()
  const recipes = useRecipes()

  // Lokaal: direct; Open Food Facts: na korte pauze in het typen
  useEffect(() => {
    const query = q.trim()
    if (query.length < 2) {
      setLocal({ foods: [], recipes: [] })
      setRemote([])
      setState('idle')
      return
    }
    let cancelled = false
    void Promise.all([searchLocalFoods(query), allowRecipes ? searchRecipes(query) : Promise.resolve([])]).then(([foods, recs]) => {
      if (!cancelled) setLocal({ foods, recipes: recs })
    })
    const ctrl = new AbortController()
    setState('loading')
    setError(null)
    const t = setTimeout(() => {
      searchProducts(query, ctrl.signal)
        .then((r) => {
          if (cancelled) return
          setRemote(r)
          setState('done')
        })
        .catch((e) => {
          if (cancelled || (e as Error).name === 'AbortError') return
          setError(e instanceof OffError ? e : new OffError('Zoeken mislukt.', 'http'))
          setState('error')
        })
    }, attempt ? 0 : 700)
    return () => {
      cancelled = true
      clearTimeout(t)
      ctrl.abort()
    }
  }, [q, allowRecipes, attempt])

  const searching = q.trim().length >= 2
  const localIds = new Set(local.foods.map((f) => f.id))
  const remoteOnly = remote.filter((f) => !localIds.has(f.id))

  return (
    <div className="space-y-sm">
      <div className="sticky top-0 z-10 -mx-md bg-midnight/80 px-md py-xs backdrop-blur-xl">
        <SearchInput placeholder="Zoek een product, maaltijd of recept…" value={q} onChange={(e) => {
          setQ(e.target.value)
          setAttempt(0)
        }} autoFocus={autoFocus} enterKeyHint="search" />
      </div>

      {!searching && (
        <>
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'recent', label: 'Recent' },
              { value: 'favorieten', label: 'Favorieten' },
              { value: 'eigen', label: 'Eigen' },
            ]}
          />
          {tab === 'recent' && <List foods={recent} onPick={onPick} empty="Producten die je toevoegt, verschijnen hier." />}
          {tab === 'favorieten' && (
            <List foods={favorites} recipes={allowRecipes ? recipes.filter((r) => r.favorite) : []} onPick={onPick} empty="Markeer producten met een ster om ze hier snel terug te vinden." />
          )}
          {tab === 'eigen' && <List foods={custom} recipes={allowRecipes ? recipes : []} onPick={onPick} empty="Je eigen producten en maaltijden verschijnen hier." />}
        </>
      )}

      {searching && (
        <>
          {(local.foods.length > 0 || local.recipes.length > 0) && (
            <>
              <h3 className="px-xs text-caption font-semibold uppercase tracking-wide text-muted">Mijn producten</h3>
              <List foods={local.foods} recipes={local.recipes} onPick={onPick} />
            </>
          )}
          <h3 className="flex items-center gap-xs px-xs text-caption font-semibold uppercase tracking-wide text-muted">
            Open Food Facts {state === 'loading' && <Loader2 className="size-3.5 animate-spin text-blush" />}
          </h3>
          {state === 'error' && error && (
            <div className="glass flex items-start gap-sm rounded-card p-md text-caption text-blush">
              {error.kind === 'offline' ? <WifiOff className="size-5 shrink-0" /> : <AlertCircle className="size-5 shrink-0" />}
              <span className="flex-1">
                {error.message}
                {error.kind !== 'offline' && (
                  <button type="button" onClick={() => setAttempt((n) => n + 1)} className="mt-xs flex min-h-11 items-center gap-1.5 font-semibold text-mist">
                    <RotateCw className="size-4" /> Opnieuw proberen
                  </button>
                )}
              </span>
            </div>
          )}
          {state === 'loading' && remoteOnly.length === 0 && <Skeleton />}
          {state === 'done' && remoteOnly.length === 0 && local.foods.length === 0 && (
            <EmptyState icon={<Package />} title="Niets gevonden" text="Probeer een andere zoekterm, scan de barcode of maak een eigen product." />
          )}
          {remoteOnly.length > 0 && <List foods={remoteOnly} onPick={onPick} />}
        </>
      )}
    </div>
  )
}

function List({ foods, recipes = [], onPick, empty }: { foods: Food[]; recipes?: Recipe[]; onPick: (p: Pick) => void; empty?: string }) {
  if (!foods.length && !recipes.length) return empty ? <p className="px-xs py-md text-center text-caption text-muted">{empty}</p> : null
  return (
    <ul className="glass overflow-hidden rounded-card">
      {recipes.map((r) => {
        const { perPortion } = recipeTotals(r.items, r.portions)
        return (
          <li key={r.id} className="border-b border-line last:border-b-0">
            <button type="button" className="flex min-h-16 w-full items-center gap-sm px-md py-xs text-left active:bg-white/5" onClick={() => onPick({ kind: 'recipe', recipe: r })}>
              <Thumb src={r.photo} icon={<ChefHat />} />
              <span className="min-w-0 flex-1">
                <span className="flex items-center gap-1 truncate text-body">
                  {r.name} {r.favorite === 1 && <Star className="size-3.5 shrink-0 fill-blush text-blush" />}
                </span>
                <span className="block truncate text-caption text-muted">
                  Maaltijd · <span className="text-rose">{r0(perPortion.kcal)} kcal</span> per portie
                </span>
              </span>
            </button>
          </li>
        )
      })}
      {foods.map((f) => (
        <li key={f.id} className="border-b border-line last:border-b-0">
          <button type="button" className="flex min-h-16 w-full items-center gap-sm px-md py-xs text-left active:bg-white/5" onClick={() => onPick({ kind: 'food', food: f })}>
            <Thumb src={foodImage(f)} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1 text-body">
                <span className="truncate">{f.name}</span>
                {f.favorite === 1 && <Star className="size-3.5 shrink-0 fill-blush text-blush" />}
              </span>
              <span className="block truncate text-caption text-muted">
                {f.brand ? `${f.brand} · ` : ''}
                {isIncomplete(f) ? <span className="text-blush">geen kcal bekend</span> : <span className="text-rose">{r0(f.per100.kcal)} kcal</span>} per 100 g
                {f.source === 'eigen' && ' · eigen'}
              </span>
            </span>
          </button>
        </li>
      ))}
    </ul>
  )
}

export function Thumb({ src, icon, size = 44 }: { src?: string; icon?: React.ReactNode; size?: number }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className={cn('grid shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white/[0.06] text-blush [&_svg]:size-5')} style={{ width: size, height: size }}>
      {src && !failed ? <img
          src={src}
          alt=""
          loading="lazy"
          // eigen foto's (data-URL) vullen het vak; productfoto's van OFF blijven helemaal zichtbaar
          className={cn('size-full', src.startsWith('data:') ? 'object-cover' : 'bg-white object-contain')}
          onError={() => setFailed(true)}
        /> : (icon ?? <Package />)}
    </span>
  )
}

function Skeleton() {
  return (
    <div className="glass overflow-hidden rounded-card">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="flex items-center gap-sm border-b border-line px-md py-sm last:border-b-0">
          <span className="size-11 animate-pulse rounded-xl bg-white/[0.06]" />
          <span className="flex-1 space-y-1.5">
            <span className="block h-3.5 w-2/3 animate-pulse rounded bg-white/[0.08]" />
            <span className="block h-3 w-1/3 animate-pulse rounded bg-white/[0.05]" />
          </span>
        </div>
      ))}
    </div>
  )
}
