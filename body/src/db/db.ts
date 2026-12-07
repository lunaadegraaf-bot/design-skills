import Dexie, { type EntityTable } from 'dexie'
import type {
  ActiveWorkout,
  BodyWeight,
  Exercise,
  Food,
  FoodLog,
  Profile,
  Program,
  Recipe,
  Routine,
  Settings,
  Workout,
} from './types'

export class BodyDB extends Dexie {
  profile!: EntityTable<Profile, 'id'>
  settings!: EntityTable<Settings, 'id'>
  exercises!: EntityTable<Exercise, 'id'>
  routines!: EntityTable<Routine, 'id'>
  programs!: EntityTable<Program, 'id'>
  workouts!: EntityTable<Workout, 'id'>
  activeWorkout!: EntityTable<ActiveWorkout, 'id'>
  foods!: EntityTable<Food, 'id'>
  recipes!: EntityTable<Recipe, 'id'>
  foodLogs!: EntityTable<FoodLog, 'id'>
  bodyWeights!: EntityTable<BodyWeight, 'id'>

  constructor(name = 'body') {
    super(name)
    // Alleen geïndexeerde velden staan hier; de rest wordt gewoon mee opgeslagen.
    this.version(1).stores({
      profile: 'id',
      settings: 'id',
      exercises: 'id, name, primary, equipment, custom',
      routines: 'id, name, updatedAt',
      programs: 'id, name',
      workouts: 'id, startedAt, finishedAt, routineId, *exerciseIds',
      activeWorkout: 'id',
      foods: 'id, source, barcode, name, favorite, lastUsedAt',
      recipes: 'id, name, favorite, lastUsedAt',
      foodLogs: 'id, day, [day+slot], refId, createdAt',
      bodyWeights: 'id, &day',
    })
  }
}

export const db = new BodyDB()

/** Alle tabellen, in een vaste volgorde (voor export/import en wissen) */
export const ALL_TABLES = [
  'profile',
  'settings',
  'exercises',
  'routines',
  'programs',
  'workouts',
  'activeWorkout',
  'foods',
  'recipes',
  'foodLogs',
  'bodyWeights',
] as const
