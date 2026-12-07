import { describe, expect, it } from 'vitest'
import { dayKey, formatDuration, isoWeek } from '../format'

describe('format', () => {
  it('formatDuration', () => {
    expect(formatDuration(65_000)).toBe('01:05')
    expect(formatDuration(3_725_000)).toBe('1:02:05')
  })
  it('isoWeek', () => {
    expect(isoWeek(new Date(2026, 0, 1))).toBe(1)
    expect(isoWeek(new Date(2026, 11, 7))).toBe(50)
  })
  it('dayKey', () => {
    expect(dayKey(new Date(2026, 2, 5))).toBe('2026-03-05')
  })
})
