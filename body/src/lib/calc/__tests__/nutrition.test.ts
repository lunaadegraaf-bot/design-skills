import { describe, expect, it } from 'vitest'
import {
  ageFromBirthDate,
  bmrMifflin,
  calorieTarget,
  computeTargets,
  kcalFromMacros,
  macroTargets,
  tdee,
} from '../nutrition'

describe('leeftijd', () => {
  it('telt pas op na de verjaardag', () => {
    const today = new Date(2026, 11, 7)
    expect(ageFromBirthDate('1996-12-07', today)).toBe(30)
    expect(ageFromBirthDate('1996-12-08', today)).toBe(29)
  })
})

describe('Mifflin-St Jeor', () => {
  it('man: 10w + 6,25h − 5a + 5', () => {
    expect(bmrMifflin({ sex: 'man', weightKg: 80, heightCm: 180, age: 30 })).toBe(1780)
  })
  it('vrouw: 10w + 6,25h − 5a − 161', () => {
    expect(bmrMifflin({ sex: 'vrouw', weightKg: 65, heightCm: 168, age: 28 })).toBe(1399)
  })
})

describe('TDEE', () => {
  it('vermenigvuldigt met de activiteitsfactor', () => {
    expect(tdee(1500, 'zittend', 0)).toBeCloseTo(1800)
    expect(tdee(1500, 'actief', 0)).toBeCloseTo(2325)
  })
  it('telt trainingsdagen licht mee', () => {
    expect(tdee(1500, 'zittend', 4)).toBeCloseTo(1500 * 1.3)
  })
})

describe('caloriedoel', () => {
  it('afvallen 0,5 kg/week ≈ −550 kcal', () => {
    expect(calorieTarget(2500, 'afvallen', 0.5, 'man')).toBe(1950)
  })
  it('aankomen 0,25 kg/week ≈ +275 kcal', () => {
    expect(calorieTarget(2500, 'aankomen', 0.25, 'man')).toBe(2780)
  })
  it('onderhouden blijft gelijk (afgerond op 10)', () => {
    expect(calorieTarget(2234, 'onderhouden')).toBe(2230)
  })
  it('gaat niet onder de veilige ondergrens', () => {
    expect(calorieTarget(1400, 'afvallen', 1, 'vrouw')).toBe(1200)
  })
})

describe('macro’s', () => {
  it('eiwit 1,8–2,0 g/kg, vet 25%, rest koolhydraten', () => {
    const t = macroTargets(2000, 70, 'onderhouden')
    expect(t.proteinG).toBe(133)
    expect(t.proteinG / 70).toBeGreaterThanOrEqual(1.8)
    expect(t.proteinG / 70).toBeLessThanOrEqual(2.0)
    expect(t.fatG).toBe(56)
    expect(t.carbsG).toBe(241)
    expect(Math.abs(kcalFromMacros(t.proteinG, t.carbsG, t.fatG) - 2000)).toBeLessThan(10)
  })
  it('bij afvallen 2,0 g/kg eiwit', () => {
    expect(macroTargets(1800, 80, 'afvallen').proteinG).toBe(160)
  })
})

describe('volledige berekening', () => {
  it('geeft consistente doelen', () => {
    const r = computeTargets(
      {
        sex: 'vrouw',
        birthDate: '1998-03-01',
        heightCm: 170,
        weightKg: 68,
        activity: 'licht',
        trainingDaysPerWeek: 4,
        nutritionGoal: 'afvallen',
        ratePerWeekKg: 0.25,
      },
      new Date(2026, 11, 7),
    )
    expect(r.age).toBe(28)
    expect(r.bmr).toBe(1442) // 680 + 1062,5 − 140 − 161 = 1441,5
    expect(r.tdee).toBe(Math.round(1441.5 * 1.475))
    expect(r.targets.kcal).toBe(1850)
  })
})
