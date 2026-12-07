import { useNavigate } from 'react-router-dom'
import { useSettings } from '@/db/repo'
import type { Routine } from '@/db/types'
import { startWorkout, useActiveWorkout } from './store'

/** Start een training; vraagt eerst of een lopende training weg mag */
export function useStartWorkout() {
  const nav = useNavigate()
  const settings = useSettings()
  const active = useActiveWorkout()
  return async (routine?: Routine) => {
    if (active) {
      if (!confirm(`Je hebt nog een training bezig ("${active.name}"). Die stoppen en een nieuwe starten?`)) {
        nav('/training/actief')
        return
      }
    }
    await startWorkout({ routine, defaultRestSec: settings.defaultRestSec })
    nav('/training/actief')
  }
}

