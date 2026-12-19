import { describe, it, expect } from 'vitest'
import { formatDate, anilistDateToString, relationPath, ledgerDate, typeColor } from '../info/infoUtils'
import { C, TYPE_COLOR } from '../theme'

describe('Info page helpers', () => {
  it('formats stored dates in UTC, and nothing as null', () => {
    expect(formatDate('')).toBeNull()
    expect(formatDate('2023-12-31T00:00:00.000Z')).toBe('31 Dec 2023')
  })

  it('turns AniList fuzzy dates into text', () => {
    expect(anilistDateToString(null)).toBeNull()
    expect(anilistDateToString({ year: 2019 })).toBe('2019')
    expect(anilistDateToString({ year: 2019, month: 4, day: 7 })).toBe('07 Apr 2019')
    expect(anilistDateToString({ year: 2019, month: 4 })).toBe('Apr 2019')
  })

  it('links manga to Valhalla and anime to Alfheim', () => {
    expect(relationPath({ id: 5, type: 'MANGA' })).toBe('/valhalla?page=Info&id=5')
    expect(relationPath({ id: 9, type: 'ANIME' })).toBe('/alfheim?page=Info&id=9')
    expect(relationPath({ id: 9, type: 'NOVEL' })).toBeNull()
    expect(relationPath({ type: 'MANGA' })).toBeNull()
  })

  it('reads MangaUpdates release dates', () => {
    expect(ledgerDate('')).toBeNull()
    expect(ledgerDate('not a date')).toBeNull()
    expect(ledgerDate('2024-06-09 12:00:00')).toBe('09 Jun 2024')
  })

  it('colours by type, with the ember as fallback', () => {
    expect(typeColor('Manhwa')).toBe(TYPE_COLOR.Manhwa)
    expect(typeColor('Unknown')).toBe(C.primary)
  })
})
