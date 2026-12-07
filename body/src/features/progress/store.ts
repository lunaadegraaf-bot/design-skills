import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '@/db/db'
import { newId } from '@/lib/id'
import { dayKey } from '@/lib/format'

/** Alle gewichtsmetingen, oudste eerst */
export const useBodyWeights = () => useLiveQuery(() => db.bodyWeights.orderBy('day').toArray(), [])

/** Eén meting per dag: een tweede meting op dezelfde dag overschrijft de eerste */
export async function saveBodyWeight(day: string, weightKg: number) {
  await db.transaction('rw', db.bodyWeights, db.profile, async () => {
    const existing = await db.bodyWeights.where('day').equals(day).first()
    await db.bodyWeights.put({ id: existing?.id ?? newId(), day, weightKg })
    // Het profielgewicht volgt de meest recente meting
    const latest = await db.bodyWeights.orderBy('day').last()
    if (latest) await db.profile.update('me', { weightKg: latest.weightKg })
  })
}

export async function deleteBodyWeight(id: string) {
  await db.transaction('rw', db.bodyWeights, db.profile, async () => {
    await db.bodyWeights.delete(id)
    const latest = await db.bodyWeights.orderBy('day').last()
    if (latest) await db.profile.update('me', { weightKg: latest.weightKg })
  })
}

/** Voedingslogs vanaf een dag (voor weekgemiddelden) */
export const useFoodLogsSince = (from: string) => useLiveQuery(() => db.foodLogs.where('day').aboveOrEqual(from).toArray(), [from])

export const todayKey = () => dayKey()
