import { describe, it, expect } from 'vitest'
import {
  clampYear, readFilters, viewKey, keyToFilters, variablesFor, keepNew, getTitle, getCover, formatScore, YEAR_MAX,
} from '../browse/browseQuery'

const params = q => new URLSearchParams(q)

describe('Browse views', () => {
  it('accepts only years in range', () => {
    expect(clampYear('1999')).toBe(1999)
    expect(clampYear('1900')).toBeNull()
    expect(clampYear(String(YEAR_MAX + 1))).toBeNull()
    expect(clampYear('abc')).toBeNull()
  })

  it('reads the view from the URL, dropping anything unknown', () => {
    expect(readFilters(params(''))).toEqual({ sort: 'trending', type: 'all', genres: [], from: null, to: null })
    const f = readFilters(params('sort=toprated&type=manhwa&genres=Romance,Bogus,Action,Romance&from=2020&to=2010'))
    expect(f).toEqual({ sort: 'toprated', type: 'manhwa', genres: ['Action', 'Romance'], from: 2010, to: 2020 })
    expect(readFilters(params('sort=nope&type=nope')).sort).toBe('trending')
  })

  it('round-trips a view through its key', () => {
    const f = { sort: 'recent', type: 'manga', genres: ['Drama'], from: 2001, to: null }
    expect(keyToFilters(viewKey(f))).toEqual(f)
  })

  it('builds AniList variables, leaving unset filters out', () => {
    expect(variablesFor({ sort: 'trending', type: 'all', genres: [], from: null, to: null }, 1))
      .toEqual({ page: 1, sort: ['TRENDING_DESC', 'ID_DESC'], statusNot: 'NOT_YET_RELEASED' })
    expect(variablesFor({ sort: 'popular', type: 'manhwa', genres: ['Action'], from: 2010, to: 2012 }, 3))
      .toEqual({ page: 3, sort: ['POPULARITY_DESC', 'ID_DESC'], statusNot: 'NOT_YET_RELEASED', country: 'KR', genres: ['Action'], after: 20091231, before: 20130000 })
    // Recently Released always has a floor, so undated titles don't lead
    expect(variablesFor({ sort: 'recent', type: 'all', genres: [], from: null, to: null }, 1).after).toBe(10000101)
    // Upcoming asks only for titles not released yet
    const up = variablesFor({ sort: 'upcoming', type: 'all', genres: [], from: null, to: null }, 1)
    expect(up.status).toBe('NOT_YET_RELEASED')
    expect(up.statusNot).toBeUndefined()
  })

  it('keeps only new titles with a cover (and a date, for Recent)', () => {
    const seen = new Set([1])
    const media = [
      { id: 1, coverImage: { large: 'a' } },
      { id: 2, coverImage: {} },
      { id: 3, coverImage: { large: 'c' } },
      { id: 4, coverImage: { large: 'd' }, startDate: { year: 2020 } },
      { id: 3, coverImage: { large: 'c' } },
    ]
    expect(keepNew(media, seen, 'trending').map(i => i.id)).toEqual([3, 4])
    expect(keepNew(media, new Set(), 'recent').map(i => i.id)).toEqual([4])
  })

  it('picks title, cover and score for a card', () => {
    expect(getTitle({ title: { romaji: 'R', native: 'N' } })).toBe('R')
    expect(getCover({ coverImage: { large: 'L', extraLarge: 'XL' } })).toBe('L')
    expect(formatScore(87)).toBe('8.7')
    expect(formatScore(0)).toBeNull()
  })
})
