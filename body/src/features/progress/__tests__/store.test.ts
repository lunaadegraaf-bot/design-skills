import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { db } from '@/db/db'
import { wipeAll } from '@/db/repo'
import type { Profile } from '@/db/types'
import { deleteBodyWeight, saveBodyWeight } from '../store'

const profile: Profile = {
  id: 'me',
  name: 'Test',
  sex: 'vrouw',
  birthDate: '1995-01-01',
  heightCm: 170,
  weightKg: 70,
  nutritionGoal: 'afvallen',
  targetWeightKg: 65,
  ratePerWeekKg: 0.5,
  trainingGoal: 'kracht',
  experience: 'gemiddeld',
  trainingDaysPerWeek: 4,
  activity: 'licht',
  targets: { kcal: 1800, proteinG: 130, carbsG: 200, fatG: 50 },
  onboardedAt: 0,
}

describe('gewicht loggen', () => {
  beforeEach(async () => {
    await wipeAll()
    await db.profile.put(profile)
  })

  it('bewaart één meting per dag', async () => {
    await saveBodyWeight('2026-12-01', 70)
    await saveBodyWeight('2026-12-01', 69.6)
    const all = await db.bodyWeights.toArray()
    expect(all).toHaveLength(1)
    expect(all[0].weightKg).toBe(69.6)
  })

  it('profielgewicht volgt de meest recente meting, ook bij een oudere invoer', async () => {
    await saveBodyWeight('2026-12-05', 69)
    await saveBodyWeight('2026-11-20', 71) // later ingevoerd, maar ouder
    expect((await db.profile.get('me'))?.weightKg).toBe(69)
  })

  it('na verwijderen volgt het profiel de meting ervoor', async () => {
    await saveBodyWeight('2026-12-01', 70)
    await saveBodyWeight('2026-12-05', 69)
    const latest = await db.bodyWeights.where('day').equals('2026-12-05').first()
    await deleteBodyWeight(latest!.id)
    expect((await db.profile.get('me'))?.weightKg).toBe(70)
  })
})
