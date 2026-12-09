import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowRightLeft, BookmarkPlus, ChefHat, SlidersHorizontal, ChevronDown, ChevronLeft, ChevronRight, Copy, Flame, Loader2, MoreHorizontal, Plus, ScanBarcode, Trash2 } from 'lucide-react'
import { ActionSheet, Button, Card, IconButton, Input, NumberInput, ProgressBar, Sheet, toast } from '@/components/ui'
import type { FoodLog, MealSlot } from '@/db/types'
import { useProfile } from '@/db/repo'
import { dayKey, fmtDec, formatNumber, parseNum } from '@/lib/format'
import { SLOTS, SLOT_LABEL, dayTotals, r0, r1 } from '@/lib/calc/food'
import { cn } from '@/lib/cn'
import { BarcodeScanner } from '../components/BarcodeScanner'
import { SwipeRow } from '../components/SwipeRow'
import { foodImage, copySlot, deleteLog, moveLog, saveSlotAsRecipe, updateLogAmount, useDayLogs } from '../store'
import { dayLabel, qs, shiftDay, useDaySlot } from '../nav'
import { useBarcodeFlow } from '../useBarcodeFlow'
import { NotFoundSheet } from '../components/NotFoundSheet'
import { Thumb } from '../components/FoodSearch'
import { NutrientTiles, NutrientTilesSheet } from '../components/NutrientTiles'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'

export function DayPage() {
  const nav = useNavigate()
  const profile = useProfile()
  const { day, slot: defaultSlot } = useDaySlot()
  const logs = useDayLogs(day)
  // Foto's van de gelogde producten en maaltijden (eigen foto eerst)
  const images = useLiveQuery(async () => {
    const ids = [...new Set((logs ?? []).map((l) => l.refId).filter((x): x is string => !!x))]
    const [foods, recipes] = await Promise.all([db.foods.bulkGet(ids), db.recipes.bulkGet(ids)])
    const m = new Map<string, string>()
    foods.forEach((f) => f && foodImage(f) && m.set(f.id, foodImage(f)!))
    recipes.forEach((r) => r?.photo && m.set(r.id, r.photo))
    return m
  }, [logs])
  const [edit, setEdit] = useState<FoodLog | null>(null)
  const [slotMenu, setSlotMenu] = useState<MealSlot | null>(null)
  const [copyFrom, setCopyFrom] = useState<MealSlot | null>(null)
  const [saveAs, setSaveAs] = useState<MealSlot | null>(null)
  const [tilesOpen, setTilesOpen] = useState(false)
  const scan = useBarcodeFlow(day, defaultSlot)
  const setDay = (d: string) => nav(`/voeding?dag=${d}`, { replace: true })

  if (!profile || !logs) return null
  const t = profile.targets
  const { total, bySlot } = dayTotals(logs)
  const left = t.kcal - total.kcal


  return (
    <div className="space-y-sm">
      <header className="flex items-center gap-1 pb-xs pt-lg">
        <IconButton label="Vorige dag" onClick={() => setDay(shiftDay(day, -1))}>
          <ChevronLeft />
        </IconButton>
        <label className="relative flex min-h-11 flex-1 items-center gap-1">
          <span className="truncate text-heading first-letter:uppercase">{dayLabel(day)}</span>
          <ChevronDown className="size-5 shrink-0 text-muted" />
          <input type="date" aria-label="Kies een datum" className="absolute inset-0 opacity-0" value={day} onChange={(e) => e.target.value && setDay(e.target.value)} />
        </label>
        <IconButton label="Volgende dag" onClick={() => setDay(shiftDay(day, 1))} className={cn(day >= dayKey() && 'invisible')}>
          <ChevronRight />
        </IconButton>
        <IconButton label="Barcode scannen" onClick={() => scan.setScanning(true)}>
          {scan.busy ? <Loader2 className="animate-spin" /> : <ScanBarcode />}
        </IconButton>
      </header>

      <Card delay={0}>
        <div className="flex items-start justify-between">
          <p className="text-body">
            {left >= 0 ? (
              <>
                Je kunt nog <span className="text-title font-bold">{formatNumber(left)}</span> calorieën eten
              </>
            ) : (
              <>
                <span className="text-title font-bold text-blush">{formatNumber(-left)}</span> calorieën boven je doel
              </>
            )}
          </p>
          <Flame className="size-5 shrink-0 text-blush" />
        </div>
        <ProgressBar value={total.kcal / t.kcal} className="my-sm" label="Calorieën" />
        <div className="flex justify-between text-caption">
          <span className="text-blush">{formatNumber(total.kcal)} calorieën gegeten</span>
          <span className="text-muted">Doel: {formatNumber(t.kcal)}</span>
        </div>
      </Card>

      <div>
        <div className="mb-xs flex items-center justify-between px-xs">
          <span className="text-caption font-medium text-muted">Voedingsstoffen</span>
          <button type="button" onClick={() => setTilesOpen(true)} className="flex min-h-11 items-center gap-1.5 text-caption font-semibold text-blush active:opacity-70">
            <SlidersHorizontal className="size-4" /> Aanpassen
          </button>
        </div>
        <NutrientTiles total={total} day={day} />
      </div>
      <NutrientTilesSheet open={tilesOpen} onClose={() => setTilesOpen(false)} />

      {SLOTS.map((s, si) => {
        const items = logs.filter((l) => l.slot === s)
        const kcal = bySlot[s].kcal
        const pct = t.kcal > 0 ? Math.round((kcal / t.kcal) * 100) : 0
        return (
          <section key={s} className="animate-rise pt-xs" style={{ animationDelay: `${140 + si * 30}ms` }}>
            <div className="flex items-center gap-xs px-xs">
              <div className="flex-1">
                <h2 className="text-body font-semibold">{SLOT_LABEL[s]}</h2>
                <p className="text-caption text-rose">
                  {formatNumber(kcal)} calorieën ({pct}%)
                </p>
              </div>
              <IconButton label={`Opties voor ${SLOT_LABEL[s]}`} className="!text-muted" onClick={() => setSlotMenu(s)}>
                <MoreHorizontal />
              </IconButton>
              <IconButton label={`Toevoegen aan ${SLOT_LABEL[s]}`} onClick={() => nav(`/voeding/toevoegen${qs(day, s)}`)}>
                <Plus className="rounded-full border border-rose p-0.5" />
              </IconButton>
            </div>
            {items.length > 0 && (
              <div className="glass mt-xs overflow-hidden rounded-card">
                {items.map((l) => (
                  <SwipeRow key={l.id} onDelete={() => void deleteLog(l.id).then(() => toast(`${l.name} verwijderd`))}>
                    <button type="button" onClick={() => setEdit(l)} className="flex min-h-14 w-full items-center gap-sm border-b border-line px-md py-xs text-left last:border-b-0 active:bg-white/5">
                      <Thumb size={40} src={l.refId ? images?.get(l.refId) : undefined} icon={l.kind === 'recipe' ? <ChefHat /> : l.kind === 'quick' ? <Flame /> : undefined} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-body">
                          {l.name}
                          {l.brand && <span className="ml-xs text-caption text-muted">{l.brand}</span>}
                        </span>
                        <span className="block text-caption">
                          <span className="text-rose">{r0(l.nutrients.kcal)} kcal</span>
                          <span className="text-muted"> · {amountLabel(l)}</span>
                        </span>
                      </span>
                    </button>
                  </SwipeRow>
                ))}
              </div>
            )}
          </section>
        )
      })}

      <Button variant="ghost" block className="!mt-md" onClick={() => nav(`/voeding/toevoegen${qs(day, defaultSlot)}`)}>
        <Plus /> Voeding toevoegen
      </Button>

      <LogEditSheet log={edit} onClose={() => setEdit(null)} />

      <ActionSheet
        open={!!slotMenu}
        onClose={() => setSlotMenu(null)}
        title={slotMenu ? SLOT_LABEL[slotMenu] : undefined}
        actions={
          slotMenu
            ? [
                { label: 'Kopiëren naar andere dag', icon: <Copy />, onSelect: () => setCopyFrom(slotMenu) },
                { label: 'Opslaan als eigen maaltijd', icon: <BookmarkPlus />, onSelect: () => setSaveAs(slotMenu) },
                { label: 'Snel calorieën toevoegen', icon: <Flame />, onSelect: () => nav(`/voeding/snel${qs(day, slotMenu)}`) },
              ]
            : []
        }
      />

      <CopySheet fromDay={day} slot={copyFrom} onClose={() => setCopyFrom(null)} />
      <SaveAsSheet day={day} slot={saveAs} onClose={() => setSaveAs(null)} />

      <BarcodeScanner open={scan.scanning} onClose={() => scan.setScanning(false)} onResult={(c) => void scan.onResult(c)} />
      <NotFoundSheet code={scan.notFound} onClose={() => scan.setNotFound(null)} day={day} slot={defaultSlot} />
    </div>
  )
}

export function amountLabel(l: FoodLog) {
  if (l.kind === 'food') return `${fmtDec(r1(l.grams))} gram`
  if (l.kind === 'recipe') return `${fmtDec(l.portions)} portie${l.portions === 1 ? '' : 's'}`
  return 'snel toegevoegd'
}

function LogEditSheet({ log, onClose }: { log: FoodLog | null; onClose: () => void }) {
  const [amount, setAmount] = useState('')
  const [slot, setSlot] = useState<MealSlot>('ontbijt')
  const [key, setKey] = useState<string | null>(null)
  if (log && key !== log.id) {
    setKey(log.id)
    setAmount(fmtDec(log.kind === 'food' ? r1(log.grams) : (log.portions ?? 1)))
    setSlot(log.slot)
  }
  if (!log && key) setKey(null)
  const a = parseNum(amount)
  const editable = log?.kind !== 'quick'
  const factor = log && a ? a / (log.kind === 'food' ? log.grams! : (log.portions ?? 1)) : 1
  return (
    <Sheet open={!!log} onClose={onClose} title={log?.name}>
      {log && (
        <form
          className="space-y-sm"
          onSubmit={async (e) => {
            e.preventDefault()
            if (editable && a && a > 0) await updateLogAmount(log, a)
            if (slot !== log.slot) await moveLog(log.id, slot)
            onClose()
          }}
        >
          {editable && <NumberInput label={log.kind === 'food' ? 'Hoeveelheid' : 'Porties'} suffix={log.kind === 'food' ? 'g' : '×'} value={amount} onChange={(e) => setAmount(e.target.value)} autoFocus />}
          <p className="text-caption text-muted">
            {r0(log.nutrients.kcal * factor)} kcal · E {r1(log.nutrients.protein * factor)} g · K {r1(log.nutrients.carbs * factor)} g · V {r1(log.nutrients.fat * factor)} g
          </p>
          <div className="grid grid-cols-4 gap-xs">
            {SLOTS.map((s) => (
              <button key={s} type="button" onClick={() => setSlot(s)} className={cn('glass min-h-11 rounded-2xl text-caption', slot === s && 'border-rose/70 text-rose shadow-glow-strong')}>
                <ArrowRightLeft className={cn('mx-auto mb-0.5 size-3.5', slot === s ? 'opacity-100' : 'opacity-0')} />
                {SLOT_LABEL[s]}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-sm">
            <Button
              variant="ghost"
              className="!border-danger/40 !text-danger"
              aria-label="Verwijderen"
              onClick={async () => {
                await deleteLog(log.id)
                onClose()
              }}
            >
              <Trash2 />
            </Button>
            <Button type="submit" block disabled={editable && !(a && a > 0)}>
              Opslaan
            </Button>
          </div>
        </form>
      )}
    </Sheet>
  )
}

function CopySheet({ fromDay, slot, onClose }: { fromDay: string; slot: MealSlot | null; onClose: () => void }) {
  const [to, setTo] = useState(shiftDay(fromDay, 1) > dayKey() ? dayKey() : shiftDay(fromDay, 1))
  const [toSlot, setToSlot] = useState<MealSlot | null>(null)
  return (
    <Sheet open={!!slot} onClose={onClose} title={slot ? `${SLOT_LABEL[slot]} kopiëren` : undefined}>
      {slot && (
        <div className="space-y-sm">
          <Input label="Naar datum" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
          <div className="grid grid-cols-4 gap-xs">
            {SLOTS.map((s) => (
              <button key={s} type="button" onClick={() => setToSlot(s)} className={cn('glass min-h-11 rounded-2xl text-caption', (toSlot ?? slot) === s && 'border-rose/70 text-rose')}>
                {SLOT_LABEL[s]}
              </button>
            ))}
          </div>
          <Button
            block
            onClick={async () => {
              const n = await copySlot(fromDay, slot, to, toSlot ?? slot)
              toast(n ? `${n} item${n === 1 ? '' : 's'} gekopieerd` : 'Niets om te kopiëren')
              onClose()
            }}
          >
            Kopiëren
          </Button>
        </div>
      )}
    </Sheet>
  )
}

function SaveAsSheet({ day, slot, onClose }: { day: string; slot: MealSlot | null; onClose: () => void }) {
  const [name, setName] = useState('')
  return (
    <Sheet open={!!slot} onClose={onClose} title="Opslaan als eigen maaltijd">
      <form
        className="space-y-sm"
        onSubmit={async (e) => {
          e.preventDefault()
          if (!slot || !name.trim()) return
          const id = await saveSlotAsRecipe(day, slot, name.trim())
          toast(id ? 'Maaltijd opgeslagen bij Eigen' : 'Geen producten om op te slaan')
          setName('')
          onClose()
        }}
      >
        <Input label="Naam" placeholder="Bijv. Mijn vaste ontbijt" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
        <Button type="submit" block disabled={!name.trim()}>
          Opslaan
        </Button>
      </form>
    </Sheet>
  )
}
