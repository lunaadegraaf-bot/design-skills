import { useMemo } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import type { ActiveWorkout, Exercise, Program, Routine, SetType, Workout, WorkoutExercise, WorkoutSet } from '@/db/types'
import { newId } from '@/lib/id'
import { orderLikeWorkout, previousSets } from '@/lib/calc/training'
import { BUILTIN_EXERCISES } from './data/exercises'

// ---------- Oefeningen ----------

const BUILTIN_BY_ID = new Map(BUILTIN_EXERCISES.map((e) => [e.id, e]))

export function useExercises(): Exercise[] {
  const custom = useLiveQuery(() => db.exercises.toArray(), [])
  return useMemo(
    () => [...BUILTIN_EXERCISES, ...(custom ?? [])].sort((a, b) => a.name.localeCompare(b.name, 'en')),
    [custom],
  )
}

export function useExerciseMap(): Map<string, Exercise> {
  const list = useExercises()
  return useMemo(() => new Map(list.map((e) => [e.id, e])), [list])
}

export async function getExercise(id: string): Promise<Exercise | undefined> {
  return BUILTIN_BY_ID.get(id) ?? (await db.exercises.get(id))
}

export async function saveCustomExercise(e: Omit<Exercise, 'id' | 'custom'> & { id?: string }) {
  const id = e.id ?? `eigen-${newId()}`
  await db.exercises.put({ ...e, id, custom: true })
  return id
}

/** Verwijdert een eigen oefening. Geeft false als ze nog in routines of trainingen staat. */
export async function deleteCustomExercise(id: string): Promise<{ ok: boolean; reason?: string }> {
  const inWorkouts = await db.workouts.where('exerciseIds').equals(id).count()
  const inRoutines = (await db.routines.toArray()).filter((r) => r.exercises.some((x) => x.exerciseId === id)).length
  if (inRoutines) return { ok: false, reason: `Deze oefening staat nog in ${inRoutines} training${inRoutines > 1 ? 'en' : ''}. Haal haar daar eerst uit.` }
  if (inWorkouts) return { ok: false, reason: `Deze oefening staat in ${inWorkouts} afgeronde training${inWorkouts > 1 ? 'en' : ''} en blijft daarom bewaard.` }
  await db.exercises.delete(id)
  return { ok: true }
}

// ---------- Routines ----------

export const useRoutines = () => useLiveQuery(() => db.routines.orderBy('name').toArray(), []) ?? []

export async function saveRoutine(r: Omit<Routine, 'id' | 'createdAt' | 'updatedAt'> & { id?: string }) {
  const now = Date.now()
  const existing = r.id ? await db.routines.get(r.id) : undefined
  const id = r.id ?? newId()
  await db.routines.put({ ...r, id, createdAt: existing?.createdAt ?? now, updatedAt: now })
  return id
}

export async function duplicateRoutine(id: string) {
  const r = await db.routines.get(id)
  if (!r) return
  return saveRoutine({ name: `${r.name} (kopie)`, exercises: structuredClone(r.exercises), notes: r.notes })
}

export async function deleteRoutine(id: string) {
  await db.transaction('rw', db.routines, db.programs, async () => {
    await db.routines.delete(id)
    // Uit schema's halen
    const programs = await db.programs.toArray()
    for (const p of programs) {
      if (p.days.some((d) => d.routineId === id)) {
        await db.programs.put({ ...p, days: p.days.filter((d) => d.routineId !== id) })
      }
    }
  })
}

// ---------- Schema's ----------

export const usePrograms = () => useLiveQuery(() => db.programs.orderBy('name').toArray(), []) ?? []

export async function saveProgram(p: Omit<Program, 'id' | 'createdAt'> & { id?: string }) {
  const existing = p.id ? await db.programs.get(p.id) : undefined
  const id = p.id ?? newId()
  await db.programs.put({ ...p, id, createdAt: existing?.createdAt ?? Date.now() })
  return id
}

export async function deleteProgram(id: string) {
  await db.programs.delete(id)
  const s = await db.settings.get('app')
  if (s?.activeProgramId === id) await db.settings.put({ ...s, activeProgramId: undefined })
}

// ---------- Trainingen ----------

export const useWorkouts = () => useLiveQuery(() => db.workouts.orderBy('startedAt').reverse().toArray(), [])

/** Gegevens van een afgeronde training aanpassen (naam, tijden, notitie) */
export async function updateWorkout(id: string, patch: Partial<Pick<Workout, 'name' | 'startedAt' | 'finishedAt' | 'notes' | 'routineId'>>) {
  await db.workouts.update(id, patch)
}

/** Training achteraf toevoegen, zonder sets (telt mee voor het weekdoel en de reeks) */
export async function addPastWorkout(w: { name: string; startedAt: number; minutes: number; routineId?: string; notes?: string }) {
  const id = newId()
  await db.workouts.put({
    id,
    name: w.name,
    routineId: w.routineId,
    startedAt: w.startedAt,
    finishedAt: w.startedAt + Math.max(1, w.minutes) * 60_000,
    exercises: [],
    exerciseIds: [],
    notes: w.notes,
  })
  return id
}

export async function deleteWorkout(id: string) {
  await db.workouts.delete(id)
}

// ---------- Actieve training ----------

export const useActiveWorkout = () => useLiveQuery(() => db.activeWorkout.get('current'), [])

const emptySet = (type: SetType = 'normaal'): WorkoutSet => ({ type, weightKg: null, reps: null, done: false })

/** Bouwt de sets voor een oefening, op basis van de vorige keer of het aantal uit de routine */
async function buildExercise(exerciseId: string, setCount: number | undefined, restSec: number): Promise<WorkoutExercise> {
  const history = await db.workouts.where('exerciseIds').equals(exerciseId).toArray()
  const prev = previousSets(exerciseId, history)
  const n = setCount ?? Math.max(prev.length, 3)
  const sets = Array.from({ length: n }, (_, i) => emptySet(prev[i]?.type === 'warmup' ? 'warmup' : 'normaal'))
  return { exerciseId, sets, restSec }
}

export async function startWorkout(opts: { routine?: Routine; defaultRestSec: number }) {
  const { routine } = opts
  const exercises: WorkoutExercise[] = []
  for (const re of routine?.exercises ?? []) exercises.push(await buildExercise(re.exerciseId, re.sets, re.restSec))
  const active: ActiveWorkout = {
    id: 'current',
    name: routine?.name ?? 'Lege training',
    routineId: routine?.id,
    startedAt: Date.now(),
    exercises,
  }
  await db.activeWorkout.put(active)
}

export async function updateActive(mut: (w: ActiveWorkout) => void) {
  await db.transaction('rw', db.activeWorkout, async () => {
    const w = await db.activeWorkout.get('current')
    if (!w) return
    mut(w)
    await db.activeWorkout.put(w)
  })
}

export async function addExercisesToActive(ids: string[], defaultRestSec: number) {
  const built = await Promise.all(ids.map((id) => buildExercise(id, undefined, defaultRestSec)))
  await updateActive((w) => {
    w.exercises.push(...built)
  })
}

export async function replaceExerciseInActive(index: number, newExerciseId: string, defaultRestSec: number) {
  const built = await buildExercise(newExerciseId, undefined, defaultRestSec)
  await updateActive((w) => {
    const old = w.exercises[index]
    if (!old) return
    w.exercises[index] = { ...built, restSec: old.restSec, sets: old.sets.map((s) => ({ ...emptySet(s.type) })) }
  })
}

/** Rondt af: alleen sets die afgevinkt zijn blijven bewaard */
export async function finishWorkout(): Promise<Workout | undefined> {
  const w = await db.activeWorkout.get('current')
  if (!w) return
  const exercises = w.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
    .filter((e) => e.sets.length > 0)
  const workout: Workout = {
    id: newId(),
    name: w.name,
    routineId: w.routineId,
    startedAt: w.startedAt,
    finishedAt: Date.now(),
    exercises,
    exerciseIds: [...new Set(exercises.map((e) => e.exerciseId))],
    notes: w.notes,
  }
  await db.transaction('rw', db.workouts, db.activeWorkout, async () => {
    if (exercises.length) await db.workouts.add(workout)
    await db.activeWorkout.delete('current')
  })
  return exercises.length ? workout : undefined
}

export async function discardWorkout() {
  await db.activeWorkout.delete('current')
}

/** Zet de oefeningen van een routine in dezelfde volgorde als in een training */
export async function applyWorkoutOrder(routineId: string, workoutExerciseIds: string[]) {
  const r = await db.routines.get(routineId)
  if (!r) return
  const order = orderLikeWorkout(r.exercises.map((e) => e.exerciseId), workoutExerciseIds)
  await db.routines.update(routineId, { exercises: order.map((i) => r.exercises[i]), updatedAt: Date.now() })
}
