import type { Workout, WorkoutExercise, WorkoutSet } from '@/db/types'

/** Telt mee voor records en volume: afgerond, geen warming-up, met gewicht en reps */
export function isWorkingSet(s: WorkoutSet): s is WorkoutSet & { weightKg: number; reps: number } {
  return s.done && s.type !== 'warmup' && s.weightKg != null && s.reps != null && s.reps > 0 && s.weightKg >= 0
}

/** Geschatte 1RM volgens Epley: gewicht × (1 + reps / 30). Bij 1 rep is het het gewicht zelf. */
export function epley1RM(weightKg: number, reps: number): number {
  if (reps <= 0 || weightKg <= 0) return 0
  if (reps === 1) return weightKg
  return weightKg * (1 + reps / 30)
}

export const setVolume = (s: WorkoutSet) => (isWorkingSet(s) ? s.weightKg * s.reps : 0)

export const exerciseVolume = (e: WorkoutExercise) => e.sets.reduce((sum, s) => sum + setVolume(s), 0)

export const workoutVolume = (w: Pick<Workout, 'exercises'>) => w.exercises.reduce((sum, e) => sum + exerciseVolume(e), 0)

export const workingSetCount = (w: Pick<Workout, 'exercises'>) =>
  w.exercises.reduce((n, e) => n + e.sets.filter(isWorkingSet).length, 0)

/** Beste geschatte 1RM van een oefening binnen één training */
export function best1RM(e: WorkoutExercise): number {
  return e.sets.filter(isWorkingSet).reduce((m, s) => Math.max(m, epley1RM(s.weightKg, s.reps)), 0)
}

export function heaviest(e: WorkoutExercise): number {
  return e.sets.filter(isWorkingSet).reduce((m, s) => Math.max(m, s.weightKg), 0)
}

/**
 * "Vorige keer": de sets van deze oefening uit de meest recente afgeronde training
 * waarin ze voorkomt (en die vóór `before` begon). Workouts mogen in elke volgorde staan.
 */
export function previousSets(exerciseId: string, workouts: Workout[], before = Infinity): WorkoutSet[] {
  let latest: Workout | undefined
  for (const w of workouts) {
    if (w.startedAt >= before) continue
    if (!w.exercises.some((e) => e.exerciseId === exerciseId)) continue
    if (!latest || w.startedAt > latest.startedAt) latest = w
  }
  if (!latest) return []
  // Als de oefening meerdere keren voorkomt, neem dan alle sets na elkaar
  return latest.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter((s) => s.done))
}

/** De vorige set op dezelfde positie, of anders de laatste vorige set */
export function previousForIndex(prev: WorkoutSet[], index: number): WorkoutSet | undefined {
  return prev[index] ?? undefined
}

export type Records = {
  heaviestKg: number
  best1RM: number
  bestSetVolume: number
  bestSessionVolume: number
}

export const EMPTY_RECORDS: Records = { heaviestKg: 0, best1RM: 0, bestSetVolume: 0, bestSessionVolume: 0 }

/** Persoonlijke records van een oefening over een lijst trainingen */
export function recordsFor(exerciseId: string, workouts: Workout[]): Records {
  const r = { ...EMPTY_RECORDS }
  for (const w of workouts) {
    const entries = w.exercises.filter((e) => e.exerciseId === exerciseId)
    if (!entries.length) continue
    let session = 0
    for (const e of entries) {
      for (const s of e.sets) {
        if (!isWorkingSet(s)) continue
        r.heaviestKg = Math.max(r.heaviestKg, s.weightKg)
        r.best1RM = Math.max(r.best1RM, epley1RM(s.weightKg, s.reps))
        r.bestSetVolume = Math.max(r.bestSetVolume, s.weightKg * s.reps)
        session += s.weightKg * s.reps
      }
    }
    r.bestSessionVolume = Math.max(r.bestSessionVolume, session)
  }
  return r
}

export type PR = { exerciseId: string; kind: 'gewicht' | '1rm' | 'volume'; value: number }

/** Records die deze training verbetert ten opzichte van alle eerdere trainingen */
export function detectPRs(workout: Pick<Workout, 'exercises' | 'startedAt'>, history: Workout[]): PR[] {
  const before = history.filter((w) => w.startedAt < workout.startedAt)
  const ids = [...new Set(workout.exercises.map((e) => e.exerciseId))]
  const prs: PR[] = []
  for (const id of ids) {
    const old = recordsFor(id, before)
    // Zonder eerdere data is er niets om te verbeteren
    if (old.best1RM === 0 && old.heaviestKg === 0) continue
    const now = recordsFor(id, [{ ...workout, id: 'x', name: '', finishedAt: 0, exerciseIds: [] } as Workout])
    if (now.heaviestKg > old.heaviestKg) prs.push({ exerciseId: id, kind: 'gewicht', value: now.heaviestKg })
    if (now.best1RM > old.best1RM + 1e-9) prs.push({ exerciseId: id, kind: '1rm', value: now.best1RM })
    if (now.bestSessionVolume > old.bestSessionVolume) prs.push({ exerciseId: id, kind: 'volume', value: now.bestSessionVolume })
  }
  return prs
}

/** Punt per training voor grafieken (beste 1RM en volume van deze oefening) */
export function exerciseSeries(exerciseId: string, workouts: Workout[]) {
  return workouts
    .filter((w) => w.exercises.some((e) => e.exerciseId === exerciseId))
    .sort((a, b) => a.startedAt - b.startedAt)
    .map((w) => {
      const entries = w.exercises.filter((e) => e.exerciseId === exerciseId)
      return {
        t: w.startedAt,
        oneRM: Math.max(...entries.map(best1RM)),
        volume: entries.reduce((s, e) => s + exerciseVolume(e), 0),
        heaviest: Math.max(...entries.map(heaviest)),
      }
    })
}

/** Afronden op 0,5 kg voor weergave */
export const roundKg = (n: number) => Math.round(n * 2) / 2

/**
 * Nieuwe volgorde voor een routine, op basis van de volgorde in een training.
 * Oefeningen die in beide staan krijgen de trainingsvolgorde; oefeningen die alleen
 * in de routine staan blijven op hun plek. Geeft indexen in de routine terug.
 */
/** Voor elke routine-oefening: de positie in de training (n-de voorkomen), of -1 */
function matchToWorkout(routineIds: string[], workoutIds: string[]): number[] {
  const seen = new Map<string, number>()
  return routineIds.map((id) => {
    const n = seen.get(id) ?? 0
    seen.set(id, n + 1)
    let count = 0
    for (let i = 0; i < workoutIds.length; i++) {
      if (workoutIds[i] === id && count++ === n) return i
    }
    return -1
  })
}

export function orderLikeWorkout(routineIds: string[], workoutIds: string[]): number[] {
  const posInWorkout = matchToWorkout(routineIds, workoutIds)
  const slots = routineIds.map((_, i) => i).filter((i) => posInWorkout[i] >= 0)
  const sorted = [...slots].sort((a, b) => posInWorkout[a] - posInWorkout[b])
  const out = routineIds.map((_, i) => i)
  slots.forEach((slot, k) => (out[slot] = sorted[k]))
  return out
}

/** Is de volgorde in de training anders dan in de routine? */
export function orderDiffers(routineIds: string[], workoutIds: string[]): boolean {
  return orderLikeWorkout(routineIds, workoutIds).some((v, i) => v !== i)
}

type RoutineLike = { exerciseId: string; sets: number }
type WorkoutLike = { exerciseId: string; setCount: number }

/** Wat er in een training anders ging dan in de routine: volgorde en aantal sets per oefening */
export function routineChanges(routine: RoutineLike[], workout: WorkoutLike[]) {
  const rIds = routine.map((e) => e.exerciseId)
  const wIds = workout.map((e) => e.exerciseId)
  const pos = matchToWorkout(rIds, wIds)
  const sets = routine.flatMap((e, i) => {
    const to = pos[i] >= 0 ? workout[pos[i]].setCount : 0
    return to > 0 && to !== e.sets ? [{ index: i, exerciseId: e.exerciseId, from: e.sets, to }] : []
  })
  return { order: orderDiffers(rIds, wIds), sets }
}

/** Routine bijwerken met de volgorde en het aantal sets uit de training */
export function applyRoutineChanges<T extends RoutineLike>(routine: T[], workout: WorkoutLike[]): T[] {
  const { sets } = routineChanges(routine, workout)
  const updated = routine.map((e, i) => {
    const c = sets.find((x) => x.index === i)
    return c ? { ...e, sets: c.to } : e
  })
  return orderLikeWorkout(routine.map((e) => e.exerciseId), workout.map((e) => e.exerciseId)).map((i) => updated[i])
}
