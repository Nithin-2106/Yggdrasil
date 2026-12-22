import { describe, it, expect } from 'vitest'
import { calendarDate } from '../display'
import { untilText } from '../../pages/Alfheim/extrasUtil'
import { roleGroup } from '../../pages/Valhalla/extraUtil'
import { parseBackup } from '../importers'

describe('dates', () => {
  it('a date-only value is the same calendar day in every time zone', () => {
    const d = calendarDate('2024-01-01T00:00:00.000Z')
    expect([d.getFullYear(), d.getMonth(), d.getDate()]).toEqual([2024, 0, 1])
    expect(calendarDate('')).toBeNull()
    expect(calendarDate('nonsense')).toBeNull()
  })

  it('counts days to an episode by the calendar, not in 24-hour blocks', () => {
    const at = (day, h) => new Date(2026, 5, day, h).getTime()
    expect(untilText(at(3, 2), at(1, 22))).toBe('in 2 days') // 28 hours
    expect(untilText(at(2, 14), at(1, 1))).toBe('tomorrow') // 37 hours
    expect(untilText(at(1, 20), at(1, 15))).toBe('in 5h')
  })
})

describe('imports and roles', () => {
  it('a backup keeps when each title was added', () => {
    const text = JSON.stringify({ app: 'Yggdrasil', anime: [{ title: 'A', status: 'Watching', createdAt: '2023-02-03T00:00:00.000Z' }] })
    expect(JSON.stringify(parseBackup(text))).toContain('2023-02-03')
  })

  it('only original story credits count as story', () => {
    expect(roleGroup('Original Creator')).toBe('Story')
    expect(roleGroup('Original Character Design')).toBe('Other')
    expect(roleGroup('Story & Art')).toBe('Story & Art')
  })
})
