import { describe, expect, it } from 'vitest'
import type { Workout, WorkoutSet } from '@/db/types'
import { detectPRs, epley1RM, exerciseSeries, previousSets, recordsFor, workoutVolume, workingSetCount } from '../training'

const set = (w: number | null, r: number | null, type: WorkoutSet['type'] = 'normaal', done = true): WorkoutSet => ({ weightKg: w, reps: r, type, done })

function wo(id: string, startedAt: number, exercises: Workout['exercises']): Workout {
  return { id, name: id, startedAt, finishedAt: startedAt + 3600, exercises, exerciseIds: exercises.map((e) => e.exerciseId) }
}

describe('Epley 1RM', () => {
  it('gewicht × (1 + reps/30)', () => {
    expect(epley1RM(100, 10)).toBeCloseTo(133.33, 2)
    expect(epley1RM(80, 5)).toBeCloseTo(93.33, 2)
  })
  it('1 rep is het gewicht zelf, 0 is 0', () => {
    expect(epley1RM(120, 1)).toBe(120)
    expect(epley1RM(0, 5)).toBe(0)
    expect(epley1RM(50, 0)).toBe(0)
  })
})

describe('volume', () => {
  it('telt alleen afgeronde werksets, geen warming-up', () => {
    const w = wo('a', 1, [
      { exerciseId: 'bench', restSec: 90, sets: [set(40, 10, 'warmup'), set(80, 8), set(80, 7), set(80, null), set(90, 5, 'normaal', false)] },
      { exerciseId: 'row', restSec: 90, sets: [set(60, 10, 'drop')] },
    ])
    expect(workoutVolume(w)).toBe(80 * 8 + 80 * 7 + 600)
    expect(workingSetCount(w)).toBe(3)
  })
})

describe('vorige keer', () => {
  const history = [
    wo('oud', 100, [{ exerciseId: 'bench', restSec: 90, sets: [set(70, 8), set(70, 8)] }]),
    wo('nieuw', 200, [{ exerciseId: 'bench', restSec: 90, sets: [set(75, 8), set(75, 6), set(75, 5, 'normaal', false)] }]),
    wo('anders', 300, [{ exerciseId: 'squat', restSec: 90, sets: [set(100, 5)] }]),
  ]
  it('pakt de meest recente training met deze oefening, alleen afgeronde sets', () => {
    expect(previousSets('bench', history)).toEqual([set(75, 8), set(75, 6)])
  })
  it('respecteert de starttijd van de huidige training', () => {
    expect(previousSets('bench', history, 150)).toEqual([set(70, 8), set(70, 8)])
  })
  it('lege lijst als de oefening nieuw is', () => {
    expect(previousSets('deadlift', history)).toEqual([])
  })
})

describe('records en PR’s', () => {
  const history = [
    wo('1', 100, [{ exerciseId: 'bench', restSec: 90, sets: [set(80, 5), set(70, 10)] }]),
    wo('2', 200, [{ exerciseId: 'bench', restSec: 90, sets: [set(82.5, 3)] }]),
  ]
  it('records over alle trainingen', () => {
    const r = recordsFor('bench', history)
    expect(r.heaviestKg).toBe(82.5)
    expect(r.best1RM).toBeCloseTo(93.33, 2) // 70 × 10 en 80 × 5 geven allebei 93,33
    expect(r.bestSetVolume).toBe(700)
    expect(r.bestSessionVolume).toBe(1100)
  })
  it('detecteert nieuwe PR’s', () => {
    const now = { startedAt: 300, exercises: [{ exerciseId: 'bench', restSec: 90, sets: [set(85, 4)] }] }
    const kinds = detectPRs(now, history).map((p) => p.kind)
    expect(kinds).toContain('gewicht')
    expect(kinds).toContain('1rm')
    expect(kinds).not.toContain('volume')
  })
  it('geen PR bij de allereerste keer', () => {
    const now = { startedAt: 300, exercises: [{ exerciseId: 'squat', restSec: 90, sets: [set(100, 5)] }] }
    expect(detectPRs(now, history)).toEqual([])
  })
  it('reeks voor grafieken op volgorde van datum', () => {
    const s = exerciseSeries('bench', [...history].reverse())
    expect(s.map((p) => p.t)).toEqual([100, 200])
    expect(s[1].heaviest).toBe(82.5)
  })
})

describe('volgorde van routine aanpassen', () => {
  it('neemt de trainingsvolgorde over', async () => {
    const { orderLikeWorkout, orderDiffers } = await import('../training')
    expect(orderLikeWorkout(['a', 'b', 'c'], ['c', 'a', 'b'])).toEqual([2, 0, 1])
    expect(orderDiffers(['a', 'b', 'c'], ['a', 'b', 'c'])).toBe(false)
  })
  it('laat weggelaten oefeningen op hun plek en negeert toegevoegde', async () => {
    const { orderLikeWorkout, orderDiffers } = await import('../training')
    // b niet gedaan, x toegevoegd; c en a omgedraaid
    expect(orderLikeWorkout(['a', 'b', 'c'], ['x', 'c', 'a'])).toEqual([2, 1, 0])
    expect(orderDiffers(['a', 'b', 'c'], ['a', 'x', 'c'])).toBe(false)
  })
  it('kan met dubbele oefeningen omgaan', async () => {
    const { orderLikeWorkout } = await import('../training')
    expect(orderLikeWorkout(['a', 'b', 'a'], ['a', 'a', 'b'])).toEqual([0, 2, 1])
  })
})

describe('schema bijwerken na training', () => {
  const R = [
    { exerciseId: 'a', sets: 3, targetReps: '8' },
    { exerciseId: 'b', sets: 3, targetReps: '10' },
    { exerciseId: 'c', sets: 4, targetReps: '12' },
  ]
  it('ziet minder sets en een andere volgorde', async () => {
    const { routineChanges } = await import('../training')
    const r = routineChanges(R, [
      { exerciseId: 'b', setCount: 2 },
      { exerciseId: 'a', setCount: 3 },
      { exerciseId: 'c', setCount: 4 },
    ])
    expect(r.order).toBe(true)
    expect(r.sets).toEqual([{ index: 1, exerciseId: 'b', from: 3, to: 2 }])
  })
  it('ziet niets als alleen een oefening is overgeslagen of toegevoegd', async () => {
    const { routineChanges } = await import('../training')
    const r = routineChanges(R, [
      { exerciseId: 'a', setCount: 3 },
      { exerciseId: 'x', setCount: 5 },
      { exerciseId: 'c', setCount: 4 },
    ])
    expect(r).toEqual({ order: false, sets: [] })
  })
  it('past sets en volgorde toe en houdt de rest van de oefening', async () => {
    const { applyRoutineChanges } = await import('../training')
    const out = applyRoutineChanges(R, [
      { exerciseId: 'c', setCount: 3 },
      { exerciseId: 'a', setCount: 3 },
      { exerciseId: 'b', setCount: 3 },
    ])
    expect(out).toEqual([
      { exerciseId: 'c', sets: 3, targetReps: '12' },
      { exerciseId: 'a', sets: 3, targetReps: '8' },
      { exerciseId: 'b', sets: 3, targetReps: '10' },
    ])
  })
})
