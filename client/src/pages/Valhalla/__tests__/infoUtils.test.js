import { describe, it, expect } from 'vitest'
import { formatDate, anilistDateToString, relationTo, relatedTitles, anilistTags, orderCharacters, progressOf } from '../../../components/info/infoFormat'
import { ledgerDate } from '../info/infoUtils'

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
    expect(relationTo({ id: 5, type: 'MANGA' })).toBe('/valhalla?page=Info&id=5')
    expect(relationTo({ id: 9, type: 'ANIME' })).toBe('/alfheim?page=Info&id=9')
    expect(relationTo({ id: 9, type: 'NOVEL' })).toBeNull()
    expect(relationTo({ type: 'MANGA' })).toBeNull()
  })

  it('reads MangaUpdates release dates', () => {
    expect(ledgerDate('')).toBeNull()
    expect(ledgerDate('not a date')).toBeNull()
    expect(ledgerDate('2024-06-09 12:00:00')).toBe('09 Jun 2024')
  })

  it('names related titles, tags and characters the same way in both realms', () => {
    const [r] = relatedTitles({ relations: { edges: [{ relationType: 'SIDE_STORY', node: { id: 3, type: 'MANGA', format: 'ONE_SHOT', title: { romaji: 'X' } } }, { node: null }] } })
    expect(r).toMatchObject({ to: '/valhalla?page=Info&id=3', title: 'X', badge: 'side story', meta: 'One shot · manga' })
    expect(anilistTags({ tags: [{ name: 'a', rank: 10 }, { name: 'b', rank: 90, isMediaSpoiler: true }, { name: 'c' }] })).toEqual([{ name: 'b', spoiler: true }, { name: 'a', spoiler: false }, { name: 'c', spoiler: false }])
    expect(orderCharacters({ characters: { edges: [{ role: 'BACKGROUND' }, { role: 'MAIN' }, { role: 'SUPPORTING' }] } }).map(e => e.role)).toEqual(['MAIN', 'SUPPORTING', 'BACKGROUND'])
    expect([progressOf({ current: 5, total: 10 }), progressOf({ current: 5 }), progressOf({})]).toEqual([{ text: '5/10', pct: 50 }, { text: '5 / ?', pct: null }, null])
  })
})
