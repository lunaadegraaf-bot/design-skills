import type { ActivityLevel, NutritionGoal, Sex, Targets } from '@/db/types'

/** Activiteitsfactoren buiten het sporten, plus een kleine toeslag per trainingsdag */
export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  zittend: 1.2,
  licht: 1.375,
  actief: 1.55,
  'zeer-actief': 1.725,
}

/** kcal per kg lichaamsvet (vuistregel) */
const KCAL_PER_KG = 7700

export function ageFromBirthDate(birthDate: string, today: Date = new Date()): number {
  const [y, m, d] = birthDate.split('-').map(Number)
  let age = today.getFullYear() - y
  const beforeBirthday = today.getMonth() + 1 < m || (today.getMonth() + 1 === m && today.getDate() < d)
  if (beforeBirthday) age--
  return age
}

/** BMR volgens Mifflin-St Jeor */
export function bmrMifflin({ sex, weightKg, heightCm, age }: { sex: Sex; weightKg: number; heightCm: number; age: number }): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age
  return sex === 'man' ? base + 5 : base - 161
}

/**
 * TDEE = BMR × activiteitsfactor.
 * Trainingsdagen verhogen de factor licht (0,025 per dag per week),
 * omdat de activiteitsvraag gaat over activiteit buiten het sporten.
 */
export function tdee(bmr: number, activity: ActivityLevel, trainingDaysPerWeek = 0): number {
  const factor = ACTIVITY_FACTOR[activity] + 0.025 * Math.max(0, Math.min(7, trainingDaysPerWeek))
  return bmr * factor
}

/** Dagelijks caloriedoel op basis van het voedingsdoel en tempo (kg per week) */
export function calorieTarget(tdeeKcal: number, goal: NutritionGoal, ratePerWeekKg = 0.5, sex: Sex = 'vrouw'): number {
  const delta = (ratePerWeekKg * KCAL_PER_KG) / 7
  let kcal = tdeeKcal
  if (goal === 'afvallen') kcal = tdeeKcal - delta
  if (goal === 'aankomen') kcal = tdeeKcal + delta
  // Veilige ondergrens
  const floor = sex === 'man' ? 1500 : 1200
  return Math.round(Math.max(kcal, floor) / 10) * 10
}

/**
 * Macroverdeling: eiwit 1,8–2,0 g/kg (1,9 als midden; 2,0 bij afvallen),
 * vet 25% van de calorieën, rest koolhydraten.
 */
export function macroTargets(kcal: number, weightKg: number, goal: NutritionGoal): Targets {
  const proteinPerKg = goal === 'afvallen' ? 2.0 : 1.9
  const proteinG = Math.round(weightKg * proteinPerKg)
  const fatG = Math.round((kcal * 0.25) / 9)
  const carbsG = Math.max(0, Math.round((kcal - proteinG * 4 - fatG * 9) / 4))
  return { kcal, proteinG, carbsG, fatG }
}

export type TargetInput = {
  sex: Sex
  birthDate: string
  heightCm: number
  weightKg: number
  activity: ActivityLevel
  trainingDaysPerWeek: number
  nutritionGoal: NutritionGoal
  ratePerWeekKg?: number
}

/** Volledige berekening van onboarding-invoer naar doelen */
export function computeTargets(input: TargetInput, today: Date = new Date()) {
  const age = ageFromBirthDate(input.birthDate, today)
  const bmr = bmrMifflin({ sex: input.sex, weightKg: input.weightKg, heightCm: input.heightCm, age })
  const t = tdee(bmr, input.activity, input.trainingDaysPerWeek)
  const kcal = calorieTarget(t, input.nutritionGoal, input.ratePerWeekKg ?? 0.5, input.sex)
  return { age, bmr: Math.round(bmr), tdee: Math.round(t), targets: macroTargets(kcal, input.weightKg, input.nutritionGoal) }
}

/** Kcal die bij macro's horen (ter controle bij handmatig aanpassen) */
export const kcalFromMacros = (p: number, c: number, f: number) => Math.round(p * 4 + c * 4 + f * 9)
