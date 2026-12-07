import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ChevronLeft } from 'lucide-react'
import { Button, Card, IconButton, Input, NumberInput, toast } from '@/components/ui'
import type { MealSlot } from '@/db/types'
import { SLOTS, SLOT_LABEL } from '@/lib/calc/food'
import { parseNum } from '@/lib/format'
import { cn } from '@/lib/cn'
import { logQuick } from '../store'
import { useDaySlot } from '../nav'

/** Snel toevoegen: alleen calorieën (en optioneel macro's), zonder product */
export function QuickAddPage() {
  const nav = useNavigate()
  const { day, slot: s0 } = useDaySlot()
  const [slot, setSlot] = useState<MealSlot>(s0)
  const [name, setName] = useState('')
  const [kcal, setKcal] = useState('')
  const [p, setP] = useState('')
  const [c, setC] = useState('')
  const [f, setF] = useState('')
  const k = parseNum(kcal)
  return (
    <form
      className="space-y-sm pb-lg"
      onSubmit={async (e) => {
        e.preventDefault()
        if (k == null || k <= 0) return
        await logQuick(name.trim(), { kcal: k, protein: parseNum(p) ?? 0, carbs: parseNum(c) ?? 0, fat: parseNum(f) ?? 0 }, day, slot)
        toast('Toegevoegd')
        nav(`/voeding?dag=${day}`, { replace: true })
      }}
    >
      <header className="flex items-center gap-xs pb-xs pt-lg">
        <IconButton label="Terug" onClick={() => nav(-1)}>
          <ChevronLeft />
        </IconButton>
        <h1 className="text-title">Snel toevoegen</h1>
      </header>
      <div className="grid grid-cols-4 gap-xs">
        {SLOTS.map((x) => (
          <button key={x} type="button" onClick={() => setSlot(x)} className={cn('min-h-11 rounded-pill border text-caption font-medium', slot === x ? 'border-rose/70 bg-rose/20 text-blush' : 'border-line text-muted')}>
            {SLOT_LABEL[x]}
          </button>
        ))}
      </div>
      <Card className="space-y-sm">
        <Input label="Omschrijving (optioneel)" placeholder="Bijv. Lunch op het werk" value={name} onChange={(e) => setName(e.target.value)} />
        <NumberInput label="Calorieën" suffix="kcal" decimal={false} value={kcal} onChange={(e) => setKcal(e.target.value)} autoFocus />
        <div className="grid grid-cols-3 gap-xs">
          <NumberInput label="Eiwit" suffix="g" value={p} onChange={(e) => setP(e.target.value)} />
          <NumberInput label="Koolh." suffix="g" value={c} onChange={(e) => setC(e.target.value)} />
          <NumberInput label="Vet" suffix="g" value={f} onChange={(e) => setF(e.target.value)} />
        </div>
      </Card>
      <Button type="submit" block size="lg" disabled={k == null || k <= 0}>
        Toevoegen aan {SLOT_LABEL[slot].toLowerCase()}
      </Button>
    </form>
  )
}
