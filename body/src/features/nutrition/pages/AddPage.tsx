import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChefHat, Flame, Loader2, PackagePlus, ScanBarcode } from 'lucide-react'
import { Button, IconButton, NumberInput, Sheet, toast } from '@/components/ui'
import type { Recipe } from '@/db/types'
import { SLOTS, SLOT_LABEL, r0, r1, recipeTotals } from '@/lib/calc/food'
import { fmtDec, parseNum } from '@/lib/format'
import { cn } from '@/lib/cn'
import { ChevronLeft } from 'lucide-react'
import { FoodSearch } from '../components/FoodSearch'
import { BarcodeScanner } from '../components/BarcodeScanner'
import { NotFoundSheet } from '../components/NotFoundSheet'
import { cacheFood, logRecipe } from '../store'
import { qs, useDaySlot } from '../nav'
import { useBarcodeFlow } from '../useBarcodeFlow'

export function AddPage() {
  const nav = useNavigate()
  const { day, slot } = useDaySlot()
  const [curSlot, setCurSlot] = useState(slot)
  const [recipe, setRecipe] = useState<Recipe | null>(null)
  const scan = useBarcodeFlow(day, curSlot)

  return (
    <div className="space-y-sm pb-lg">
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="flex-1 text-title">Toevoegen</h1>
        <IconButton label="Barcode scannen" onClick={() => scan.setScanning(true)}>
          {scan.busy ? <Loader2 className="animate-spin" /> : <ScanBarcode />}
        </IconButton>
      </header>

      <div role="radiogroup" aria-label="Maaltijdmoment" className="grid grid-cols-4 gap-xs">
        {SLOTS.map((s) => (
          <button
            key={s}
            type="button"
            role="radio"
            aria-checked={curSlot === s}
            onClick={() => setCurSlot(s)}
            className={cn('min-h-11 rounded-pill border text-caption font-medium transition-all', curSlot === s ? 'border-rose/70 bg-rose/20 text-blush' : 'border-line text-muted')}
          >
            {SLOT_LABEL[s]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-xs">
        <Button variant="secondary" size="sm" onClick={() => nav(`/voeding/snel${qs(day, curSlot)}`)}>
          <Flame /> Snel
        </Button>
        <Button variant="secondary" size="sm" onClick={() => nav(`/voeding/eigen/nieuw${qs(day, curSlot)}`)}>
          <PackagePlus /> Product
        </Button>
        <Button variant="secondary" size="sm" onClick={() => nav(`/voeding/maaltijd/nieuw${qs(day, curSlot)}`)}>
          <ChefHat /> Maaltijd
        </Button>
      </div>

      <FoodSearch
        onPick={async (p) => {
          if (p.kind === 'recipe') return setRecipe(p.recipe)
          await cacheFood(p.food)
          nav(`/voeding/product/${encodeURIComponent(p.food.id)}${qs(day, curSlot)}`)
        }}
      />

      <RecipeSheet recipe={recipe} onClose={() => setRecipe(null)} day={day} slot={curSlot} onAdded={() => nav(`/voeding?dag=${day}`, { replace: true })} />
      <BarcodeScanner open={scan.scanning} onClose={() => scan.setScanning(false)} onResult={(c) => void scan.onResult(c)} />
      <NotFoundSheet code={scan.notFound} onClose={() => scan.setNotFound(null)} day={day} slot={curSlot} />
    </div>
  )
}

function RecipeSheet({ recipe, onClose, day, slot, onAdded }: { recipe: Recipe | null; onClose: () => void; day: string; slot: (typeof SLOTS)[number]; onAdded: () => void }) {
  const nav = useNavigate()
  const [portions, setPortions] = useState('1')
  const p = parseNum(portions) ?? 0
  const per = recipe ? recipeTotals(recipe.items, recipe.portions).perPortion : null
  return (
    <Sheet open={!!recipe} onClose={onClose} title={recipe?.name}>
      {recipe && per && (
        <form
          className="space-y-sm"
          onSubmit={async (e) => {
            e.preventDefault()
            if (p <= 0) return
            await logRecipe(recipe, p, day, slot)
            toast(`${recipe.name} toegevoegd aan ${SLOT_LABEL[slot].toLowerCase()}`)
            onClose()
            onAdded()
          }}
        >
          <NumberInput label="Porties" suffix="×" value={portions} onChange={(e) => setPortions(e.target.value)} />
          <p className="text-caption text-muted">
            {r0(per.kcal * p)} kcal · Eiwit {r1(per.protein * p)} g · Koolh. {r1(per.carbs * p)} g · Vet {r1(per.fat * p)} g
          </p>
          <div className="grid grid-cols-2 gap-sm">
            <Button variant="secondary" onClick={() => nav(`/voeding/maaltijd/${recipe.id}${qs(day, slot)}`)}>
              Bewerken
            </Button>
            <Button type="submit" disabled={p <= 0}>
              Toevoegen ({fmtDec(p)})
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  )
}
