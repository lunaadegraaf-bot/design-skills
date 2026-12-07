import type { ActivityLevel, Experience, NutritionGoal, Sex, TrainingGoal } from '@/db/types'

export const SEX_LABEL: Record<Sex, string> = { man: 'Man', vrouw: 'Vrouw' }

export const NUTRITION_GOAL: Record<NutritionGoal, { label: string; text: string }> = {
  afvallen: { label: 'Afvallen', text: 'Rustig vet verliezen, spieren behouden' },
  onderhouden: { label: 'Op gewicht blijven', text: 'Energie en herstel in balans' },
  aankomen: { label: 'Aankomen', text: 'Gecontroleerd bouwen met een klein overschot' },
}

export const TRAINING_GOAL: Record<TrainingGoal, { label: string; text: string }> = {
  spiermassa: { label: 'Spiermassa opbouwen', text: 'Meer volume, 8–12 herhalingen' },
  kracht: { label: 'Sterker worden', text: 'Zwaarder tillen, minder herhalingen' },
  conditie: { label: 'Conditie', text: 'Uithoudingsvermogen en hart-longen' },
  fit: { label: 'Algemeen fit', text: 'Gezond, sterk en energiek' },
}

export const EXPERIENCE: Record<Experience, { label: string; text: string }> = {
  beginner: { label: 'Beginner', text: 'Minder dan een jaar regelmatig trainen' },
  gemiddeld: { label: 'Gemiddeld', text: '1 tot 3 jaar ervaring' },
  gevorderd: { label: 'Gevorderd', text: 'Meer dan 3 jaar serieus trainen' },
}

export const ACTIVITY: Record<ActivityLevel, { label: string; text: string }> = {
  zittend: { label: 'Zittend', text: 'Bureauwerk, weinig lopen' },
  licht: { label: 'Licht actief', text: 'Regelmatig lopen of fietsen' },
  actief: { label: 'Actief', text: 'Veel op de been, staand werk' },
  'zeer-actief': { label: 'Zeer actief', text: 'Fysiek zwaar werk' },
}

export const RATES = [0.25, 0.5, 0.75, 1] as const
