import { describe, expect, it } from 'vitest'
import type { Program, Workout } from '@/db/types'
import { addWeeks, allRecords, niceMax, weekGoal, weekKey, etaToTarget, formatVolume, mostTrainedExercise, pctChange, streakDays, strengthSeries, weekBuckets, weekPlan, weekStart, weekSummary, weightTrend } from '../progress'

// Woensdag 10 december 2025, 18:00 lokale tijd
const NOW = new Date(2025, 11, 10, 18, 0).getTime()
const at = (y: number, m: number, d: number, h = 18) => new Date(y, m - 1, d, h).getTime()

function wo(id: string, startedAt: number, kg = 100, reps = 5, exerciseId = 'bench-press', routineId?: string): Workout {
  return {
    id,
    name: id,
    routineId,
    startedAt,
    finishedAt: startedAt + 45 * 60_000,
    exercises: [{ exerciseId, restSec: 90, sets: [{ type: 'normaal', weightKg: kg, reps, done: true }] }],
    exerciseIds: [exerciseId],
  }
}

describe('weekStart', () => {
  it('geeft maandag 00:00', () => {
    expect(new Date(weekStart(NOW)).toString()).toBe(new Date(2025, 11, 8).toString())
    // zondag hoort bij de week ervoor
    expect(new Date(weekStart(at(2025, 12, 14))).getDate()).toBe(8)
  })
})

describe('streakDays', () => {
  it('is 0 zonder trainingen of na een te lange pauze', () => {
    expect(streakDays([], 3, NOW)).toBe(0)
    expect(streakDays([wo('a', at(2025, 12, 4))], 3, NOW)).toBe(0) // 5 rustdagen, bij 3× mogen er 4
  })
  it('telt dagen vanaf de eerste training van de reeks tot vandaag', () => {
    // 3× per week: maximaal 4 rustdagen achter elkaar
    const ws = [wo('a', at(2025, 11, 20)), wo('b', at(2025, 12, 1)), wo('c', at(2025, 12, 4)), wo('d', at(2025, 12, 7))]
    expect(streakDays(ws, 3, NOW)).toBe(10) // 1 t/m 10 december
  })
  it('breekt niet door een gewoon weekend bij 4× per week', () => {
    // ma di do vr, twee weken achter elkaar
    const ws = [1, 2, 4, 5, 8, 9].map((d, i) => wo(String(i), at(2025, 12, d)))
    expect(streakDays(ws, 4, NOW)).toBe(10)
  })
  it('is strenger bij meer trainingsdagen', () => {
    const ws = [wo('a', at(2025, 12, 6)), wo('b', at(2025, 12, 9))]
    expect(streakDays(ws, 6, NOW)).toBe(2) // 9 en 10 december; gat van 3 dagen breekt de reeks
  })
})

describe('weekoverzicht', () => {
  it('telt trainingen, volume en minuten van deze week', () => {
    const ws = [wo('a', at(2025, 12, 8), 100, 5), wo('b', at(2025, 12, 9), 50, 10), wo('c', at(2025, 12, 5))]
    const s = weekSummary(ws, weekStart(NOW))
    expect(s.count).toBe(2)
    expect(s.volume).toBe(1000)
    expect(s.minutes).toBe(90)
  })
  it('procentueel verschil en volume-notatie', () => {
    expect(pctChange(120, 100)).toBe(20)
    expect(pctChange(5, 0)).toBeUndefined()
    expect(formatVolume(8450)).toEqual({ value: '8.450', unit: 'kg' })
    expect(formatVolume(42_640)).toEqual({ value: '42,6', unit: 't' })
  })
})

describe('krachtprogressie', () => {
  it('kiest de meest getrainde oefening', () => {
    const ws = [wo('a', at(2025, 12, 1), 100, 5, 'squat'), wo('b', at(2025, 12, 3), 100, 5, 'squat'), wo('c', at(2025, 12, 4))]
    expect(mostTrainedExercise(ws, NOW)).toBe('squat')
    expect(mostTrainedExercise([], NOW)).toBeUndefined()
  })
  it('geeft 12 weken 1RM en markeert een recent PR', () => {
    const ws = [wo('old', at(2025, 6, 1), 120, 1), wo('a', at(2025, 11, 1), 100, 5), wo('b', at(2025, 12, 8), 110, 5)]
    const s = strengthSeries('bench-press', ws, NOW)
    expect(s.points).toHaveLength(2) // juni valt buiten 12 weken
    expect(s.best).toBeCloseTo(110 * (1 + 5 / 30))
    expect(s.pr).toBe(true)
    expect(s.change).toBeCloseTo((110 - 100) * (1 + 5 / 30))
  })
  it('geen PR bij de allereerste training', () => {
    expect(strengthSeries('bench-press', [wo('a', at(2025, 12, 8))], NOW).pr).toBe(false)
  })
})

describe('weekplan', () => {
  const program: Program = {
    id: 'p',
    name: 'PPL',
    createdAt: 0,
    days: [
      { weekday: 5, routineId: 'legs' },
      { weekday: 1, routineId: 'push' },
      { weekday: 3, routineId: 'pull' },
      { weekday: 2, routineId: 'push' },
    ],
  }
  it('markeert gedaan, gemist, vandaag en gepland', () => {
    const ws = [wo('a', at(2025, 12, 9), 100, 5, 'bench-press', 'push')] // push op dinsdag
    const plan = weekPlan(program, ws, NOW)
    expect(plan.map((p) => [p.weekday, p.status])).toEqual([
      [1, 'gedaan'], // push van dinsdag telt voor maandag
      [2, 'gemist'],
      [3, 'vandaag'],
      [5, 'gepland'],
    ])
  })
  it('telt een training op precies die weekdag zonder routine', () => {
    const plan = weekPlan(program, [wo('x', at(2025, 12, 10))], NOW)
    expect(plan.find((p) => p.weekday === 3)?.status).toBe('gedaan')
  })
  it('leeg zonder schema', () => {
    expect(weekPlan(undefined, [], NOW)).toEqual([])
  })
})

describe('weekBuckets', () => {
  it('middelt voeding over gelogde dagen', () => {
    const logs = [
      { day: '2025-12-08', nutrients: { kcal: 1000, protein: 50, carbs: 0, fat: 0 } },
      { day: '2025-12-08', nutrients: { kcal: 1000, protein: 50, carbs: 0, fat: 0 } },
      { day: '2025-12-09', nutrients: { kcal: 1500, protein: 120, carbs: 0, fat: 0 } },
      { day: '2025-12-07', nutrients: { kcal: 9999, protein: 0, carbs: 0, fat: 0 } }, // vorige week
    ]
    const b = weekBuckets([wo('a', at(2025, 12, 9))], logs, 2, NOW)
    expect(b).toHaveLength(2)
    expect(b[1]).toMatchObject({ workouts: 1, volume: 500, kcal: 1750, protein: 110 })
    expect(b[0]).toMatchObject({ workouts: 0, kcal: 9999 })
  })
})

describe('gewichtstrend', () => {
  it('berekent de helling per week', () => {
    const t = weightTrend([
      { day: '2025-12-01', weightKg: 80 },
      { day: '2025-12-08', weightKg: 79.5 },
      { day: '2025-12-15', weightKg: 79 },
    ])!
    expect(t.perWeek).toBeCloseTo(-0.5)
  })
  it('schat wanneer het streefgewicht gehaald wordt', () => {
    expect(etaToTarget(80, 78, -0.5, 0)).toBe(4 * 7 * 86_400_000)
    expect(etaToTarget(80, 78, 0.2, 0)).toBeUndefined() // verkeerde kant op
  })
})

describe('allRecords', () => {
  it('geeft records per oefening', () => {
    const rows = allRecords([wo('a', 1, 100, 5), wo('b', 2, 110, 3), wo('c', 3, 60, 10, 'squat')])
    const bench = rows.find((r) => r.exerciseId === 'bench-press')!
    expect(bench.heaviestKg).toBe(110)
    expect(bench.sessions).toBe(2)
    expect(rows).toHaveLength(2)
  })
})

describe('vergelijking en assen', () => {
  it('vergelijkt met hetzelfde moment vorige week', () => {
    const ws = [wo('a', at(2025, 12, 1)), wo('b', at(2025, 12, 5))]
    const prev = weekSummary(ws, addWeeks(weekStart(NOW), -1), NOW - 7 * 86_400_000)
    expect(prev.count).toBe(1) // vrijdag telt nog niet mee op woensdag
  })
  it('rondt asgrenzen netjes af', () => {
    expect(niceMax(2090)).toBe(2500)
    expect(niceMax(7)).toBe(10)
    expect(niceMax(0)).toBe(1)
  })
})

describe('weekdoel', () => {
  it('gebruikt het afwijkende doel van die week, anders de standaard', () => {
    const ws = weekStart(NOW)
    expect(weekKey(ws)).toBe('2025-12-08')
    expect(weekGoal(ws, 4, { '2025-12-08': 5 })).toBe(5)
    expect(weekGoal(addWeeks(ws, 1), 4, { '2025-12-08': 5 })).toBe(4)
    expect(weekGoal(ws, 4)).toBe(4)
  })
})
