import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { db } from '../db'
import { exportAll, importAll, validateBackup, wipeAll } from '../repo'

describe('backup', () => {
  it('export → wissen → import geeft dezelfde data terug', async () => {
    await db.bodyWeights.put({ id: 'w1', day: '2026-12-01', weightKg: 70.4 })
    await db.settings.put({ id: 'app', defaultRestSec: 120 })
    const backup = JSON.parse(JSON.stringify(await exportAll()))
    await wipeAll()
    expect(await db.bodyWeights.count()).toBe(0)
    await importAll(backup)
    expect(await db.bodyWeights.get('w1')).toEqual({ id: 'w1', day: '2026-12-01', weightKg: 70.4 })
    expect((await db.settings.get('app'))?.defaultRestSec).toBe(120)
  })

  it('weigert vreemde bestanden en backups uit een nieuwere versie', () => {
    expect(() => validateBackup({ foo: 1 })).toThrow()
    expect(() => validateBackup({ format: 'body-backup', version: 99, tables: {} })).toThrow(/nieuwere versie/)
  })

  it('import vervangt alles, ook tabellen die niet in de backup staan', async () => {
    await db.foodLogs.put({ id: 'x', day: '2026-12-01', slot: 'lunch', kind: 'quick', name: 'oud', nutrients: { kcal: 1, protein: 0, carbs: 0, fat: 0 }, createdAt: 0 })
    await importAll({ format: 'body-backup', version: 1, exportedAt: '', tables: { settings: [{ id: 'app', defaultRestSec: 60, lastBackupAt: 5 }] } })
    expect(await db.foodLogs.count()).toBe(0)
    expect((await db.settings.get('app'))?.lastBackupAt).toBe(5)
  })
})
