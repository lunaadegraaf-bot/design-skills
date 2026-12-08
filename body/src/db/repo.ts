import { useLiveQuery } from 'dexie-react-hooks'
import { db, ALL_TABLES } from './db'
import type { Profile, Settings } from './types'

export const DEFAULT_SETTINGS: Settings = { id: 'app', defaultRestSec: 90 }

/** undefined = nog aan het laden, null = geen profiel (onboarding nodig) */
export function useProfile(): Profile | null | undefined {
  return useLiveQuery(async () => (await db.profile.get('me')) ?? null, [])
}

/** Instellingen, of undefined zolang ze laden (voor formulieren die er hun beginwaarde uit halen) */
export function useLoadedSettings(): Settings | undefined {
  const s = useLiveQuery(async () => (await db.settings.get('app')) ?? null, [])
  return s === undefined ? undefined : (s ?? DEFAULT_SETTINGS)
}

export function useSettings(): Settings {
  const s = useLiveQuery(() => db.settings.get('app'), [])
  return s ?? DEFAULT_SETTINGS
}

export async function saveProfile(p: Profile) {
  await db.profile.put(p)
}

export async function updateProfile(patch: Partial<Omit<Profile, 'id'>>) {
  await db.profile.update('me', patch)
}

export async function updateSettings(patch: Partial<Omit<Settings, 'id'>>) {
  const cur = (await db.settings.get('app')) ?? DEFAULT_SETTINGS
  await db.settings.put({ ...cur, ...patch, id: 'app' })
}

// ---------- Backup ----------

export const BACKUP_FORMAT = 'body-backup'
export const BACKUP_VERSION = 1

export type Backup = {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  tables: Record<string, unknown[]>
}

export async function exportAll(): Promise<Backup> {
  const tables: Record<string, unknown[]> = {}
  for (const t of ALL_TABLES) tables[t] = await db.table(t).toArray()
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date().toISOString(), tables }
}

export function validateBackup(data: unknown): Backup {
  const b = data as Backup
  if (!b || b.format !== BACKUP_FORMAT || typeof b.tables !== 'object') {
    throw new Error('Dit is geen geldig body-backupbestand.')
  }
  if (b.version > BACKUP_VERSION) throw new Error('Deze backup komt uit een nieuwere versie van body.')
  return b
}

/** Vervangt alle data door de inhoud van de backup */
export async function importAll(data: unknown) {
  const b = validateBackup(data)
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) {
      await db.table(t).clear()
      const rows = b.tables[t]
      if (Array.isArray(rows) && rows.length) await db.table(t).bulkPut(rows)
    }
  })
}

export async function wipeAll() {
  await db.transaction('rw', ALL_TABLES.map((t) => db.table(t)), async () => {
    for (const t of ALL_TABLES) await db.table(t).clear()
  })
}
