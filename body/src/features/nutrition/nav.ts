import { useSearchParams } from 'react-router-dom'
import type { MealSlot } from '@/db/types'
import { dayKey } from '@/lib/format'
import { SLOTS, slotForHour } from '@/lib/calc/food'

/** Dag en maaltijdmoment uit de URL (?dag=YYYY-MM-DD&moment=lunch) */
export function useDaySlot() {
  const [sp] = useSearchParams()
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.get('dag') ?? '') ? sp.get('dag')! : dayKey()
  const m = sp.get('moment') as MealSlot | null
  const slot: MealSlot = m && SLOTS.includes(m) ? m : slotForHour(new Date().getHours())
  return { day, slot }
}

export const qs = (day: string, slot: MealSlot) => `?dag=${day}&moment=${slot}`

const dayFmt = new Intl.DateTimeFormat('nl-NL', { weekday: 'long', day: 'numeric', month: 'long' })

export function dayLabel(day: string) {
  const today = dayKey()
  const d = new Date(`${day}T12:00:00`)
  const y = new Date()
  y.setDate(y.getDate() - 1)
  const t = new Date()
  t.setDate(t.getDate() + 1)
  if (day === today) return 'Vandaag'
  if (day === dayKey(y)) return 'Gisteren'
  if (day === dayKey(t)) return 'Morgen'
  return dayFmt.format(d)
}

export function shiftDay(day: string, delta: number) {
  const d = new Date(`${day}T12:00:00`)
  d.setDate(d.getDate() + delta)
  return dayKey(d)
}
