// Rekenlogica voor het dashboard en Voortgang. Alles puur, zodat het te testen is.
import type { BodyWeight, FoodLog, Program, Workout } from '@/db/types'
import { dayKey } from '@/lib/format'
import { best1RM, isWorkingSet, recordsFor, workoutVolume, type Records } from './training'

const DAY = 86_400_000

/** Maandag 00:00 (lokale tijd) van de week waarin `t` valt */
export function weekStart(t: number | Date): number {
  const d = new Date(t)
  d.setHours(0, 0, 0, 0)
  const dow = d.getDay() || 7 // 1 = maandag … 7 = zondag
  d.setDate(d.getDate() - (dow - 1))
  return d.getTime()
}

/** Weekstart n weken eerder of later (veilig rond zomertijd) */
export function addWeeks(ws: number, n: number): number {
  const d = new Date(ws)
  d.setDate(d.getDate() + n * 7)
  return d.getTime()
}

/** 1 = maandag … 7 = zondag */
export const weekday = (t: number | Date) => new Date(t).getDay() || 7

export const inWeek = (t: number, ws: number) => t >= ws && t < addWeeks(ws, 1)

/** Aantal hele kalenderdagen tussen twee dagsleutels (b − a) */
export function daysBetween(a: string, b: string): number {
  return Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / DAY)
}

/**
 * Reeks in dagen: hoeveel dagen je al "op schema" traint.
 * De reeks breekt als er meer rustdagen achter elkaar zitten dan bij je weekdoel past:
 * hooguit 7 − doel (bij 4× per week dus 3 rustdagen, bij 6× één).
 * Telt van de eerste trainingsdag van de reeks tot en met vandaag.
 */
export function streakDays(workouts: Pick<Workout, 'startedAt'>[], daysPerWeek: number, now = Date.now()): number {
  if (!workouts.length) return 0
  const maxGap = maxRestDays(daysPerWeek) + 1 // verschil in dagen tussen twee trainingsdagen
  const days = [...new Set(workouts.map((w) => dayKey(new Date(w.startedAt))))].sort()
  const today = dayKey(new Date(now))
  const last = days[days.length - 1]
  if (daysBetween(last, today) > maxGap) return 0
  let first = last
  for (let i = days.length - 2; i >= 0; i--) {
    if (daysBetween(days[i], first) > maxGap) break
    first = days[i]
  }
  return daysBetween(first, today) + 1
}

/** Hoeveel rustdagen achter elkaar de reeks niet breken */
export const maxRestDays = (daysPerWeek: number) => 7 - Math.max(1, Math.min(7, Math.round(daysPerWeek)))

export type WeekSummary = { count: number; volume: number; minutes: number }

/** Samenvatting van een week; met `until` alleen trainingen die vóór dat moment begonnen */
export function weekSummary(workouts: Workout[], ws: number, until = Infinity): WeekSummary {
  const list = workouts.filter((w) => inWeek(w.startedAt, ws) && w.startedAt < until)
  return {
    count: list.length,
    volume: list.reduce((s, w) => s + workoutVolume(w), 0),
    minutes: list.reduce((s, w) => s + Math.max(0, w.finishedAt - w.startedAt) / 60000, 0),
  }
}

/** Trainingsminuten op een kalenderdag (afgeronde trainingen) */
export function minutesOnDay(workouts: Workout[], day: string): number {
  return workouts
    .filter((w) => dayKey(new Date(w.startedAt)) === day)
    .reduce((s, w) => s + Math.max(0, w.finishedAt - w.startedAt) / 60000, 0)
}

/** Procentueel verschil; undefined als er geen vergelijking mogelijk is */
export function pctChange(now: number, before: number): number | undefined {
  if (before <= 0) return undefined
  return ((now - before) / before) * 100
}

/** Volume in kg, of in ton vanaf 10.000 kg */
export function formatVolume(kg: number): { value: string; unit: 'kg' | 't' } {
  if (kg >= 10_000) return { value: (Math.round(kg / 100) / 10).toLocaleString('nl-NL'), unit: 't' }
  return { value: Math.round(kg).toLocaleString('nl-NL'), unit: 'kg' }
}

/** Oefening die in de laatste `weeks` weken het vaakst getraind is (met werksets) */
export function mostTrainedExercise(workouts: Workout[], now = Date.now(), weeks = 12): string | undefined {
  const from = addWeeks(weekStart(now), -weeks)
  const count = new Map<string, number>()
  const recent = workouts.filter((w) => w.startedAt >= from)
  for (const w of recent.length ? recent : workouts) {
    for (const e of w.exercises) {
      if (!e.sets.some(isWorkingSet)) continue
      count.set(e.exerciseId, (count.get(e.exerciseId) ?? 0) + 1)
    }
  }
  let best: string | undefined
  let n = 0
  for (const [id, c] of count) if (c > n) [best, n] = [id, c]
  return best
}

export type StrengthPoint = { t: number; v: number }

/**
 * Geschatte 1RM van één oefening over de laatste `weeks` weken.
 * `pr` is waar als het beste resultaat ooit in de laatste `prDays` dagen is gehaald
 * (en er daarvoor al eerdere data was om te verbeteren).
 */
export function strengthSeries(exerciseId: string, workouts: Workout[], now = Date.now(), weeks = 12, prDays = 14) {
  const from = addWeeks(weekStart(now), -(weeks - 1))
  const all = workouts
    .filter((w) => w.exercises.some((e) => e.exerciseId === exerciseId && e.sets.some(isWorkingSet)))
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((w) => ({ t: w.startedAt, v: Math.max(...w.exercises.filter((e) => e.exerciseId === exerciseId).map(best1RM)) }))
  const points = all.filter((p) => p.t >= from)
  const bestEver = all.reduce((m, p) => Math.max(m, p.v), 0)
  const firstBest = all.find((p) => p.v === bestEver)
  const pr = !!firstBest && all.indexOf(firstBest) > 0 && now - firstBest.t <= prDays * DAY
  const latest = points[points.length - 1]?.v ?? 0
  const startV = points[0]?.v ?? 0
  return { points, best: bestEver, latest, change: points.length > 1 ? latest - startV : 0, pr }
}

export type PlanStatus = 'gedaan' | 'vandaag' | 'gepland' | 'gemist'
export type PlanEntry = { weekday: number; routineId: string; status: PlanStatus; workoutId?: string }

/**
 * Weekplan uit het actieve schema. Een geplande dag is "gedaan" als er deze week een training
 * van die routine is gedaan (ook op een andere dag), anders een training op precies die weekdag.
 */
export function weekPlan(program: Program | undefined, workouts: Workout[], now = Date.now()): PlanEntry[] {
  if (!program) return []
  const ws = weekStart(now)
  const thisWeek = workouts.filter((w) => inWeek(w.startedAt, ws)).sort((a, b) => a.startedAt - b.startedAt)
  const used = new Set<string>()
  const today = weekday(now)
  const days = [...program.days].sort((a, b) => a.weekday - b.weekday)
  const match = days.map((d) => {
    const w = thisWeek.find((x) => !used.has(x.id) && x.routineId === d.routineId)
    if (w) used.add(w.id)
    return w
  })
  return days.map((d, i) => {
    let w = match[i]
    if (!w) {
      w = thisWeek.find((x) => !used.has(x.id) && weekday(x.startedAt) === d.weekday)
      if (w) used.add(w.id)
    }
    const status: PlanStatus = w ? 'gedaan' : d.weekday === today ? 'vandaag' : d.weekday < today ? 'gemist' : 'gepland'
    return { weekday: d.weekday, routineId: d.routineId, status, workoutId: w?.id }
  })
}

export type WeekBucket = {
  ws: number
  workouts: number
  volume: number
  /** gemiddelde per dag met gelogde voeding, of null */
  kcal: number | null
  protein: number | null
}

/** Weekoverzichten voor de grafieken in Voortgang, oudste eerst */
export function weekBuckets(workouts: Workout[], logs: Pick<FoodLog, 'day' | 'nutrients'>[], weeks: number, now = Date.now()): WeekBucket[] {
  const current = weekStart(now)
  const out: WeekBucket[] = []
  for (let i = weeks - 1; i >= 0; i--) {
    const ws = addWeeks(current, -i)
    const s = weekSummary(workouts, ws)
    const from = dayKey(new Date(ws))
    const to = dayKey(new Date(addWeeks(ws, 1)))
    const byDay = new Map<string, { kcal: number; protein: number }>()
    for (const l of logs) {
      if (l.day < from || l.day >= to) continue
      const d = byDay.get(l.day) ?? { kcal: 0, protein: 0 }
      d.kcal += l.nutrients.kcal
      d.protein += l.nutrients.protein
      byDay.set(l.day, d)
    }
    const n = byDay.size
    const tot = [...byDay.values()].reduce((a, b) => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein }), { kcal: 0, protein: 0 })
    out.push({ ws, workouts: s.count, volume: s.volume, kcal: n ? tot.kcal / n : null, protein: n ? tot.protein / n : null })
  }
  return out
}

/** Lineaire trend (kleinste kwadraten) door gewichtsmetingen; helling in kg per dag */
export function weightTrend(entries: Pick<BodyWeight, 'day' | 'weightKg'>[]) {
  if (entries.length < 2) return undefined
  const pts = entries.map((e) => ({ x: new Date(`${e.day}T12:00:00`).getTime() / DAY, y: e.weightKg }))
  const n = pts.length
  const mx = pts.reduce((s, p) => s + p.x, 0) / n
  const my = pts.reduce((s, p) => s + p.y, 0) / n
  const sxx = pts.reduce((s, p) => s + (p.x - mx) ** 2, 0)
  if (sxx === 0) return undefined
  const slope = pts.reduce((s, p) => s + (p.x - mx) * (p.y - my), 0) / sxx
  const at = (t: number) => my + slope * (t / DAY - mx)
  return { slopePerDay: slope, perWeek: slope * 7, at }
}

/** Geschatte datum waarop het streefgewicht wordt bereikt, als de trend die kant op gaat */
export function etaToTarget(current: number, target: number, perWeek: number, now = Date.now()): number | undefined {
  const diff = target - current
  if (Math.abs(diff) < 0.05) return now
  if (perWeek === 0 || Math.sign(diff) !== Math.sign(perWeek)) return undefined
  const weeks = diff / perWeek
  if (weeks > 520) return undefined
  return now + weeks * 7 * DAY
}

export type RecordRow = Records & { exerciseId: string; lastAt: number; sessions: number }

/** Persoonlijke records van alle getrainde oefeningen */
export function allRecords(workouts: Workout[]): RecordRow[] {
  const ids = new Map<string, { lastAt: number; sessions: number }>()
  for (const w of workouts) {
    for (const id of new Set(w.exercises.filter((e) => e.sets.some(isWorkingSet)).map((e) => e.exerciseId))) {
      const m = ids.get(id) ?? { lastAt: 0, sessions: 0 }
      ids.set(id, { lastAt: Math.max(m.lastAt, w.startedAt), sessions: m.sessions + 1 })
    }
  }
  return [...ids].map(([exerciseId, m]) => ({ exerciseId, ...m, ...recordsFor(exerciseId, workouts) }))
}

/** Mooie bovengrens voor een as: 1, 2, 2,5 of 5 × 10^n */
export function niceMax(v: number): number {
  if (v <= 0) return 1
  const p = 10 ** Math.floor(Math.log10(v))
  for (const m of [1, 2, 2.5, 5, 10]) if (v <= m * p) return m * p
  return 10 * p
}

/** Sleutel van een week: de maandag als YYYY-MM-DD */
export const weekKey = (ws: number) => dayKey(new Date(ws))

/** Weekdoel: afwijkend doel voor die week, anders het standaarddoel uit het profiel */
export function weekGoal(ws: number, defaultGoal: number, overrides?: Record<string, number>): number {
  return overrides?.[weekKey(ws)] ?? defaultGoal
}
