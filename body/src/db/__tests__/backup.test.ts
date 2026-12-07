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

  it('weigert vreemde bestanden', () => {
    expect(() => validateBackup({ foo: 1 })).toThrow()
  })
})
