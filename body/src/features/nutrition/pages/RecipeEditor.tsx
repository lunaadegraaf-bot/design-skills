import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ChefHat, ChevronLeft, Plus, Star, Trash2 } from 'lucide-react'
import { Button, Card, FullScreen, IconButton, Input, NumberInput, Sheet, toast } from '@/components/ui'
import { db } from '@/db/db'
import type { Food, RecipeItem } from '@/db/types'
import { r0, r1, recipeTotals } from '@/lib/calc/food'
import { fmtDec, parseNum } from '@/lib/format'
import { cn } from '@/lib/cn'
import { FoodSearch } from '../components/FoodSearch'
import { cacheFood, deleteRecipe, saveRecipe, toggleFavoriteRecipe } from '../store'
import { useDaySlot } from '../nav'
import { PhotoPicker } from '../components/PhotoPicker'

/** Eigen maaltijd of recept: meerdere producten met hoeveelheden */
export function RecipeEditor() {
  const { id = 'nieuw' } = useParams()
  const isNew = id === 'nieuw'
  const nav = useNavigate()
  const { day } = useDaySlot()
  const [name, setName] = useState('')
  const [portions, setPortions] = useState('1')
  const [items, setItems] = useState<RecipeItem[]>([])
  const [favorite, setFavorite] = useState<0 | 1>(0)
  const [photo, setPhoto] = useState<string>()
  const [picking, setPicking] = useState(false)
  const [pending, setPending] = useState<Food | null>(null)
  const [grams, setGrams] = useState('100')

  useEffect(() => {
    if (isNew) return
    void db.recipes.get(id).then((r) => {
      if (!r) return
      setName(r.name)
      setPortions(fmtDec(r.portions))
      setItems(r.items)
      setFavorite(r.favorite)
      setPhoto(r.photo)
    })
  }, [id, isNew])

  const p = Math.max(1, parseNum(portions) ?? 1)
  const t = recipeTotals(items, p)
  const ok = name.trim() && items.length > 0

  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="flex-1 text-title">{isNew ? 'Eigen maaltijd' : 'Maaltijd bewerken'}</h1>
        {!isNew && (
          <IconButton label="Favoriet" onClick={() => void toggleFavoriteRecipe(id).then(() => setFavorite(favorite ? 0 : 1))}>
            <Star className={cn(favorite === 1 && 'fill-rose text-rose')} />
          </IconButton>
        )}
        <Button
          size="sm"
          disabled={!ok}
          onClick={async () => {
            await saveRecipe({ id: isNew ? undefined : id, name: name.trim(), items, portions: p, favorite, photo })
            toast('Maaltijd opgeslagen')
            nav(-1)
          }}
        >
          Opslaan
        </Button>
      </header>

      <div className="flex items-end gap-sm">
        <PhotoPicker value={photo} onChange={setPhoto} size={84} label="Foto van de maaltijd" />
        <div className="min-w-0 flex-1">
          <Input label="Naam" placeholder="Bijv. Overnight oats" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      <NumberInput label="Aantal porties" decimal={false} value={portions} onChange={(e) => setPortions(e.target.value)} />

      <Card delay={0}>
        <div className="flex items-baseline justify-between">
          <span className="text-caption text-muted">Per portie ({fmtDec(r1(t.portionGrams))} g)</span>
          <span className="text-title">{r0(t.perPortion.kcal)} kcal</span>
        </div>
        <p className="text-caption text-muted">
          Eiwit {r1(t.perPortion.protein)} g · Koolh. {r1(t.perPortion.carbs)} g · Vet {r1(t.perPortion.fat)} g
        </p>
      </Card>

      {items.length > 0 && (
        <ul className="glass overflow-hidden rounded-card">
          {items.map((it, i) => (
            <li key={i} className="flex min-h-14 items-center gap-sm border-b border-line px-md py-xs last:border-b-0">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-body">{it.name}</span>
                <span className="text-caption text-muted">{r0((it.per100.kcal * it.grams) / 100)} kcal</span>
              </span>
              <input
                aria-label={`Gram ${it.name}`}
                inputMode="decimal"
                className="glass h-11 w-20 rounded-xl text-center text-body outline-none"
                value={fmtDec(it.grams)}
                onChange={(e) => {
                  const g = parseNum(e.target.value) ?? 0
                  setItems((l) => l.map((x, j) => (j === i ? { ...x, grams: g } : x)))
                }}
              />
              <span className="text-caption text-muted">g</span>
              <IconButton label="Verwijderen" className="!text-muted" onClick={() => setItems((l) => l.filter((_, j) => j !== i))}>
                <Trash2 />
              </IconButton>
            </li>
          ))}
        </ul>
      )}

      <Button variant="secondary" block onClick={() => setPicking(true)}>
        <Plus /> Product toevoegen
      </Button>

      {!isNew && (
        <Button
          variant="ghost"
          block
          className="!border-danger/40 !text-danger"
          onClick={async () => {
            if (!confirm('Deze maaltijd verwijderen? Al gelogde items blijven staan.')) return
            await deleteRecipe(id)
            nav(`/voeding?dag=${day}`, { replace: true })
          }}
        >
          <Trash2 /> Maaltijd verwijderen
        </Button>
      )}

      <FullScreen open={picking} onClose={() => setPicking(false)} title="Product kiezen">
        <FoodSearch
          allowRecipes={false}
          autoFocus
          onPick={async (pk) => {
            if (pk.kind !== 'food') return
            await cacheFood(pk.food)
            setPending(pk.food)
            setGrams(pk.food.servingG ? String(pk.food.servingG) : '100')
          }}
        />
        <Sheet open={!!pending} onClose={() => setPending(null)} title={pending?.name}>
          <form
            className="space-y-sm"
            onSubmit={(e) => {
              e.preventDefault()
              const g = parseNum(grams)
              if (!pending || !g) return
              setItems((l) => [...l, { foodId: pending.id, name: pending.name, brand: pending.brand, grams: g, per100: pending.per100 }])
              setPending(null)
              setPicking(false)
            }}
          >
            <NumberInput label="Hoeveelheid" suffix="g" value={grams} onChange={(e) => setGrams(e.target.value)} autoFocus />
            <Button type="submit" block>
              <ChefHat /> Toevoegen aan maaltijd
            </Button>
          </form>
        </Sheet>
      </FullScreen>
    </div>
  )
}
