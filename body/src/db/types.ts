// Datamodel van body. Alles staat lokaal in IndexedDB.

export type Sex = 'man' | 'vrouw'
export type NutritionGoal = 'afvallen' | 'onderhouden' | 'aankomen'
export type TrainingGoal = 'spiermassa' | 'kracht' | 'conditie' | 'fit'
export type Experience = 'beginner' | 'gemiddeld' | 'gevorderd'
export type ActivityLevel = 'zittend' | 'licht' | 'actief' | 'zeer-actief'

export interface Targets {
  kcal: number
  proteinG: number
  carbsG: number
  fatG: number
}

/** Eén rij met id 'me' */
export interface Profile {
  id: 'me'
  name: string
  sex: Sex
  birthDate: string // YYYY-MM-DD
  heightCm: number
  weightKg: number
  nutritionGoal: NutritionGoal
  targetWeightKg?: number
  ratePerWeekKg?: number // 0.25 / 0.5 ...
  trainingGoal: TrainingGoal
  experience: Experience
  trainingDaysPerWeek: number
  activity: ActivityLevel
  targets: Targets
  onboardedAt: number
}

/** Eén rij met id 'app' */
export interface Settings {
  id: 'app'
  defaultRestSec: number
  dashboardExerciseId?: string
  activeProgramId?: string
  /** Voedingsstoffen die als kopje in het dagoverzicht staan (standaard koolhydraten, eiwit, vet) */
  nutrientTiles?: ('carbs' | 'protein' | 'fat' | 'fiber' | 'sugars' | 'saturatedFat' | 'salt')[]
  /** Eigen doelen (of maxima) in gram voor de extra voedingsstoffen */
  nutrientGoals?: Partial<Record<'fiber' | 'sugars' | 'saturatedFat' | 'salt', number>>
  /** Afwijkend weekdoel per week (sleutel: maandag als YYYY-MM-DD), bijv. 5 trainingen in plaats van 4 */
  weekGoals?: Record<string, number>
  /** Moment van de laatste export, voor de backup-herinnering */
  lastBackupAt?: number
}

export type Equipment = 'barbell' | 'dumbbell' | 'machine' | 'kabel' | 'lichaamsgewicht' | 'kettlebell' | 'overig'
export type MuscleGroup =
  | 'borst'
  | 'rug'
  | 'schouders'
  | 'biceps'
  | 'triceps'
  | 'onderarmen'
  | 'buik'
  | 'quadriceps'
  | 'hamstrings'
  | 'billen'
  | 'kuiten'
  | 'adductoren'
  | 'abductoren'
  | 'onderrug'
  | 'trapezius'
  | 'cardio'
  | 'volledig-lichaam'

export interface Exercise {
  id: string
  name: string
  primary: MuscleGroup
  secondary: MuscleGroup[]
  equipment: Equipment
  custom: boolean
}

export interface RoutineExercise {
  exerciseId: string
  sets: number
  targetReps: string // bv. "8-12"
  restSec: number
}

export interface Routine {
  id: string
  name: string
  exercises: RoutineExercise[]
  notes?: string
  createdAt: number
  updatedAt: number
}

/** Een schema: routines gekoppeld aan weekdagen (1 = maandag … 7 = zondag) */
export interface Program {
  id: string
  name: string
  days: { weekday: number; routineId: string }[]
  createdAt: number
}

export type SetType = 'warmup' | 'normaal' | 'drop' | 'falen'

export interface WorkoutSet {
  type: SetType
  weightKg: number | null
  reps: number | null
  done: boolean
}

export interface WorkoutExercise {
  exerciseId: string
  sets: WorkoutSet[]
  restSec: number
  notes?: string
}

/** Afgeronde training */
export interface Workout {
  id: string
  name: string
  routineId?: string
  startedAt: number
  finishedAt: number
  exercises: WorkoutExercise[]
  /** Afgeleid van exercises; geïndexeerd voor de "vorige keer"-lookup */
  exerciseIds: string[]
  notes?: string
}

/** De lopende training (één rij met id 'current'), doorlopend opgeslagen */
export interface ActiveWorkout extends Omit<Workout, 'finishedAt' | 'id' | 'exerciseIds'> {
  id: 'current'
  restEndsAt?: number
}

export interface Nutrients {
  kcal: number
  protein: number
  carbs: number
  sugars?: number
  fat: number
  saturatedFat?: number
  fiber?: number
  salt?: number
}

export type FoodSource = 'off' | 'eigen'

/** Product (uit Open Food Facts of zelf aangemaakt). Waarden per 100 g. */
export interface Food {
  id: string // 'off:<barcode>' of 'eigen:<uuid>'
  source: FoodSource
  name: string
  brand?: string
  barcode?: string
  imageUrl?: string
  /** Eigen foto (verkleinde JPEG als data-URL); gaat voor de foto van Open Food Facts */
  photo?: string
  per100: Nutrients
  servingG?: number
  servingLabel?: string
  favorite: 0 | 1 // getal zodat het indexeerbaar is
  lastUsedAt?: number
  updatedAt: number
}

export type MealSlot = 'ontbijt' | 'lunch' | 'diner' | 'snacks'

/** Eigen maaltijd of recept */
export interface RecipeItem {
  foodId: string
  name: string
  brand?: string
  grams: number
  /** Momentopname van de waarden per 100 g, zodat het recept blijft kloppen */
  per100: Nutrients
}

export interface Recipe {
  id: string
  name: string
  items: RecipeItem[]
  portions: number
  photo?: string
  favorite: 0 | 1
  lastUsedAt?: number
  updatedAt: number
}

/** Een gelogd item in het voedingsdagboek */
export interface FoodLog {
  id: string
  day: string // YYYY-MM-DD
  slot: MealSlot
  kind: 'food' | 'recipe' | 'quick'
  refId?: string // food.id of recipe.id
  name: string
  brand?: string
  grams?: number // bij food
  portions?: number // bij recipe
  /** Momentopname van de voedingswaarden van dit item, zodat de log klopt als het product later wijzigt */
  nutrients: Nutrients
  createdAt: number
}

export interface BodyWeight {
  id: string
  day: string
  weightKg: number
}
