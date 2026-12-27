import { describe, it, expect } from 'vitest'
import { calendarDate } from '../display'
import { untilText } from '../../pages/Alfheim/extrasUtil'
import { shortDate, startsText } from '../releaseDates'
import { roleGroup } from '../../pages/Valhalla/extraUtil'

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

describe('roles', () => {
  it('only original story credits count as story', () => {
    expect(roleGroup('Original Creator')).toBe('Story')
    expect(roleGroup('Original Character Design')).toBe('Other')
    expect(roleGroup('Story & Art')).toBe('Story and art')
  })
})

describe('release dates', () => {
  const now = new Date(2026, 11, 1)
  it('writes what is known of a date', () => {
    expect([{ year: 2000, month: 12, day: 5 }, { year: 2000, month: 12 }, { year: 2000 }, { month: 12, day: 5 }, {}, null].map(shortDate)).toEqual(['5 Dec 2000', 'Dec 2000', '2000', '5 Dec', '', ''])
  })
  it('says when a title starts', () => {
    const says = (year, month, day, season) => startsText({ year, month, day }, season, now)
    expect([says(2026, 12, 1), says(2026, 12, 2), says(2026, 12, 13), says(2027, 3, 9), says(2026, 12), says(2027, 3)]).toEqual(['today', 'tomorrow', 'in 12 days', 'Mar 2027', 'this month', 'Mar 2027'])
    expect([says(2026, 5), says(2026, 11, 20), says(2025), says(2025, null, null, 'Fall 2025')]).toEqual(['soon', 'soon', 'soon', 'soon']) // late, and still not out
    expect([says(2027, null, null, 'Spring 2027'), says(2027), startsText(null)]).toEqual(['Spring 2027', '2027', 'TBA'])
  })
})
