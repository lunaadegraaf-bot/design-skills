import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { AlertCircle, ChevronLeft, Loader2, Pencil, Star, Trash2 } from 'lucide-react'
import { Button, Card, IconButton, NumberInput, Segmented, toast } from '@/components/ui'
import { db } from '@/db/db'
import type { Food, MealSlot, Nutrients } from '@/db/types'
import { SLOTS, SLOT_LABEL, r0, r1, scale } from '@/lib/calc/food'
import { fmtDec, parseNum } from '@/lib/format'
import { cn } from '@/lib/cn'
import { fetchByBarcode, isIncomplete, OffError } from '../off'
import { cacheFood, deleteFood, logFood, setFoodPhoto, toggleFavoriteFood } from '../store'
import { PhotoPicker } from '../components/PhotoPicker'
import { qs, useDaySlot } from '../nav'
import { Thumb } from '../components/FoodSearch'

export function ProductPage() {
  const { id = '' } = useParams()
  const foodId = decodeURIComponent(id)
  const nav = useNavigate()
  const { day, slot: initialSlot } = useDaySlot()
  const stored = useLiveQuery(async () => (await db.foods.get(foodId)) ?? null, [foodId])
  const [fetchErr, setFetchErr] = useState<string>()

  // Niet lokaal en wel een OFF-product: ophalen
  useEffect(() => {
    if (stored !== null || !foodId.startsWith('off:')) return
    fetchByBarcode(foodId.slice(4))
      .then((f) => (f ? cacheFood(f) : setFetchErr('Product niet gevonden.')))
      .catch((e) => setFetchErr(e instanceof OffError ? e.message : 'Laden mislukt.'))
  }, [stored, foodId])

  if (stored === undefined) return null
  if (!stored) {
    return (
      <div className="pt-lg">
        <Back />
        <Card className="mt-sm">
          {fetchErr ? (
            <p className="flex gap-xs text-body text-blush">
              <AlertCircle className="size-5" /> {fetchErr}
            </p>
          ) : (
            <p className="flex items-center gap-xs text-muted">
              <Loader2 className="size-5 animate-spin" /> Laden…
            </p>
          )}
        </Card>
      </div>
    )
  }
  return <ProductView food={stored} day={day} initialSlot={initialSlot} onAdded={() => nav(`/voeding?dag=${day}`, { replace: true })} />
}

function Back() {
  const nav = useNavigate()
  return (
    <IconButton label="Terug" onClick={() => nav(-1)}>
      <ChevronLeft />
    </IconButton>
  )
}

function ProductView({ food, day, initialSlot, onAdded }: { food: Food; day: string; initialSlot: MealSlot; onAdded: () => void }) {
  const nav = useNavigate()
  const hasServing = !!food.servingG
  const [unit, setUnit] = useState<'gram' | 'portie'>(hasServing ? 'portie' : 'gram')
  const [amount, setAmount] = useState(hasServing ? '1' : '100')
  const [slot, setSlot] = useState<MealSlot>(initialSlot)
  const a = parseNum(amount) ?? 0
  const grams = unit === 'gram' ? a : a * (food.servingG ?? 0)
  const n = scale(food.per100, grams)

  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <Back />
        <span className="flex-1" />
        <IconButton label={food.favorite ? 'Uit favorieten' : 'Aan favorieten toevoegen'} onClick={() => void toggleFavoriteFood(food)}>
          <Star className={cn(food.favorite === 1 && 'fill-rose text-rose')} />
        </IconButton>
        {food.source === 'eigen' && (
          <>
            <IconButton label="Bewerken" onClick={() => nav(`/voeding/eigen/${encodeURIComponent(food.id)}${qs(day, slot)}`)}>
              <Pencil />
            </IconButton>
            <IconButton
              label="Verwijderen"
              onClick={async () => {
                if (!confirm(`"${food.name}" verwijderen? Al gelogde items blijven staan.`)) return
                await deleteFood(food.id)
                toast('Product verwijderd')
                nav(-1)
              }}
            >
              <Trash2 />
            </IconButton>
          </>
        )}
      </header>

      <div className="flex items-center gap-sm">
        <PhotoPicker value={food.photo} onChange={(p) => setFoodPhoto(food, p)} size={72} label="Productfoto" fallback={food.imageUrl ? <Thumb src={food.imageUrl} size={72} /> : undefined} />
        <div className="min-w-0">
          <h1 className="text-title">{food.name}</h1>
          <p className="text-caption text-muted">
            {[food.brand, food.barcode && `EAN ${food.barcode}`, food.source === 'eigen' ? 'Eigen product' : 'Open Food Facts'].filter(Boolean).join(' · ')}
          </p>
        </div>
      </div>

      {isIncomplete(food) && (
        <p className="flex gap-xs rounded-2xl border border-blush/30 bg-rose/10 p-sm text-caption text-blush">
          <AlertCircle className="size-4 shrink-0" /> Voor dit product zijn geen calorieën bekend in Open Food Facts. Controleer de waarden of maak een eigen product.
        </p>
      )}

      <Card delay={0}>
        <div className="grid grid-cols-[1fr_auto] gap-sm">
          <NumberInput label="Hoeveelheid" suffix={unit === 'gram' ? 'g' : '×'} value={amount} onChange={(e) => setAmount(e.target.value)} />
          {hasServing && (
            <div>
              <span className="mb-xs block text-caption text-muted">Eenheid</span>
              <Segmented
                value={unit}
                onChange={(u) => {
                  setUnit(u)
                  setAmount(u === 'gram' ? String(Math.round(grams || food.servingG!)) : fmtDec(Math.round(((grams || food.servingG!) / food.servingG!) * 100) / 100))
                }}
                options={[
                  { value: 'portie', label: 'Portie' },
                  { value: 'gram', label: 'Gram' },
                ]}
              />
            </div>
          )}
        </div>
        {hasServing && <p className="mt-xs text-caption text-faint">1 portie = {food.servingLabel ?? `${fmtDec(food.servingG)} g`}</p>}
        <div className="mt-sm flex items-baseline justify-between">
          <span className="text-heading">
            {r0(n.kcal)} <span className="text-body font-normal text-muted">kcal</span>
          </span>
          <span className="text-caption text-muted">{fmtDec(r1(grams))} g</span>
        </div>
        <div className="mt-xs grid grid-cols-3 gap-xs text-center">
          <Mini label="Eiwit" v={n.protein} />
          <Mini label="Koolh." v={n.carbs} />
          <Mini label="Vet" v={n.fat} />
        </div>
      </Card>

      <div role="radiogroup" aria-label="Maaltijdmoment" className="grid grid-cols-4 gap-xs">
        {SLOTS.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={slot === s}
            onClick={() => setSlot(s)}
            className={cn('min-h-11 rounded-pill border text-caption font-medium transition-all', slot === s ? 'border-rose/70 bg-rose/20 text-blush' : 'border-line text-muted')}
          >
            {SLOT_LABEL[s]}
          </button>
        ))}
      </div>

      <Button
        block
        size="lg"
        disabled={grams <= 0}
        onClick={async () => {
          await logFood(food, grams, day, slot)
          toast(`${food.name} toegevoegd aan ${SLOT_LABEL[slot].toLowerCase()}`)
          onAdded()
        }}
      >
        Toevoegen aan {SLOT_LABEL[slot].toLowerCase()}
      </Button>

      <Card delay={60} padded={false}>
        <div className="grid grid-cols-[1fr_80px_80px] border-b border-line px-md py-xs text-caption text-muted">
          <span>Voedingswaarde</span>
          <span className="text-right">100 g</span>
          <span className="text-right">{hasServing ? 'Portie' : `${fmtDec(r1(grams))} g`}</span>
        </div>
        {NUTRIENT_ROWS.map(([k, label, unitLabel, sub]) => {
          const base = food.per100[k]
          const other = hasServing ? scale(food.per100, food.servingG!)[k] : n[k]
          return (
            <div key={k} className={cn('grid grid-cols-[1fr_80px_80px] px-md py-1.5 text-body tabular-nums', sub && 'text-caption text-muted')}>
              <span className={sub ? 'pl-sm' : ''}>{label}</span>
              <span className="text-right">{base == null ? '–' : `${fmtDec(r1(base))} ${unitLabel}`}</span>
              <span className="text-right">{other == null ? '–' : `${fmtDec(r1(other))} ${unitLabel}`}</span>
            </div>
          )
        })}
      </Card>
    </div>
  )
}

const NUTRIENT_ROWS: [keyof Nutrients, string, string, boolean][] = [
  ['kcal', 'Energie', 'kcal', false],
  ['protein', 'Eiwit', 'g', false],
  ['carbs', 'Koolhydraten', 'g', false],
  ['sugars', 'waarvan suikers', 'g', true],
  ['fat', 'Vet', 'g', false],
  ['saturatedFat', 'waarvan verzadigd', 'g', true],
  ['fiber', 'Vezels', 'g', false],
  ['salt', 'Zout', 'g', false],
]

function Mini({ label, v }: { label: string; v: number }) {
  return (
    <div className="rounded-2xl border border-line bg-white/[0.03] py-xs">
      <p className="text-body font-semibold">{fmtDec(r1(v))} g</p>
      <p className="text-[11px] text-muted">{label}</p>
    </div>
  )
}
