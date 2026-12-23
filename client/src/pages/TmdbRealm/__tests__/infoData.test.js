import { describe, it, expect } from 'vitest'
import { formatDate, formatAirDate, normalizeMovie, filmRuntime, isValidTmdbId, playableVideos, isTrailer } from '../info/infoData'

describe('Info page helpers', () => {
  it('formats stored and TMDB dates without shifting a day', () => {
    expect(formatDate('2026-01-31T00:00:00.000Z')).toBe('31 Jan 2026')
    expect(formatDate('')).toBeNull()
    expect(formatAirDate('2024-12-01')).toBe('01 Dec 2024')
    expect(formatAirDate('not a date')).toBe('not a date')
    expect(formatAirDate(null)).toBeNull()
  })

  it('reads film runtimes', () => {
    expect(filmRuntime(134)).toBe('2h 14m')
    expect(filmRuntime(120)).toBe('2h')
    expect(filmRuntime(48)).toBe('48m')
    expect(filmRuntime(0)).toBeNull()
    expect(filmRuntime('x')).toBeNull()
  })

  it('accepts only positive integer ids', () => {
    expect(isValidTmdbId('123')).toBe(true)
    expect(isValidTmdbId(7)).toBe(true)
    expect(isValidTmdbId('0')).toBe(false)
    expect(isValidTmdbId('12a')).toBe(false)
    expect(isValidTmdbId(undefined)).toBe(false)
  })

  it('gives a film the series field names', () => {
    const m = normalizeMovie({
      title: 'Parasite', original_title: '기생충', release_date: '2019-05-30',
      production_countries: [{ iso_3166_1: 'KR' }], keywords: { keywords: [{ id: 1 }] },
      production_companies: [1, 2, 3, 4, 5],
    })
    expect(m).toMatchObject({ name: 'Parasite', original_name: '기생충', first_air_date: '2019-05-30', origin_country: ['KR'] })
    expect(m.keywords.results).toEqual([{ id: 1 }])
    expect(m.networks).toHaveLength(4)
    expect(normalizeMovie({ origin_country: ['JP'], production_countries: [{ iso_3166_1: 'US' }] }).origin_country).toEqual(['JP'])
  })

  it('puts trailers and teasers first among YouTube videos', () => {
    const vids = [
      { site: 'YouTube', key: 'a', type: 'Clip' },
      { site: 'Vimeo', key: 'b', type: 'Trailer' },
      { site: 'YouTube', key: 'c', type: 'Teaser' },
      { site: 'YouTube', type: 'Trailer' },
    ]
    expect(playableVideos(vids).map(v => v.key)).toEqual(['c', 'a'])
    expect(playableVideos(null)).toEqual([])
    expect(isTrailer({ type: 'Trailer' })).toBe(true)
  })
})
