import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { BodyDB, ALL_TABLES } from '../db'

describe('database-schema', () => {
  it('opent met alle tabellen', async () => {
    const db = new BodyDB('test-schema')
    await db.open()
    expect(db.tables.map((t) => t.name).sort()).toEqual([...ALL_TABLES].sort())
    db.close()
  })

  it('vindt trainingen per oefening via de multi-entry index', async () => {
    const db = new BodyDB('test-index')
    await db.workouts.bulkAdd([
      { id: 'a', name: 'Push', startedAt: 1, finishedAt: 2, exercises: [], exerciseIds: ['bench', 'ohp'] },
      { id: 'b', name: 'Pull', startedAt: 3, finishedAt: 4, exercises: [], exerciseIds: ['row'] },
    ])
    const hits = await db.workouts.where('exerciseIds').equals('bench').toArray()
    expect(hits.map((w) => w.id)).toEqual(['a'])
    db.close()
  })
})
