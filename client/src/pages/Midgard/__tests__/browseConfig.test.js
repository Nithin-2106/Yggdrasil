import { describe, it, expect } from 'vitest'
import { isValidItem, getSortParam, getExtraParams, discoverUrl, sortPool, typeLabel, getDramaType, isoDay } from '../browse/browseConfig'

const item = (over = {}) => ({ id: 1, poster_path: '/p.jpg', original_language: 'ko', genre_ids: [18], vote_count: 50, ...over })

describe('Browse filters', () => {
  it('keeps only usable titles of the chosen realm', () => {
    expect(isValidItem(item(), 'Kdrama', 'popularity')).toBe(true)
    expect(isValidItem(item({ poster_path: null }), 'Kdrama', 'popularity')).toBe(false)
    expect(isValidItem(item(), 'Jdrama', 'popularity')).toBe(false)
    expect(isValidItem(item({ genre_ids: [16] }), 'Kdrama', 'popularity')).toBe(false) // animation
    expect(isValidItem(item({ original_language: 'en', origin_country: ['US'] }), null, 'popularity')).toBe(false)
    // Recently Released keeps brand-new titles with few votes
    expect(isValidItem(item({ vote_count: 2 }), 'Kdrama', 'popularity')).toBe(false)
    expect(isValidItem(item({ vote_count: 2 }), 'Kdrama', 'recent')).toBe(true)
  })

  it('names realms', () => {
    expect(typeLabel('Cdrama')).toBe('Chinese')
    expect(getDramaType(item({ original_language: 'ja' }))).toBe('Jdrama')
    expect(getDramaType({ original_language: 'en' })).toBeNull()
  })
})

describe('Browse discover requests', () => {
  it('maps sorts to TMDB fields for series and films', () => {
    expect(getSortParam('toprated', 'tv')).toBe('vote_average.desc')
    expect(getSortParam('recent', 'movie')).toBe('primary_release_date.desc')
    expect(getSortParam('recent', 'tv')).toBe('first_air_date.desc')
    expect(getSortParam('mostwatched', 'tv')).toBe('vote_count.desc')
    expect(getSortParam('popularity', 'tv')).toBe('popularity.desc')
  })

  it('sets vote minimums, or a date window for Recently Released', () => {
    expect(getExtraParams('toprated', 'tv')).toEqual({ 'vote_count.gte': 50 })
    expect(getExtraParams('popularity', 'tv')).toEqual({ 'vote_count.gte': 10 })
    const recent = getExtraParams('recent', 'movie', null)
    expect(Object.keys(recent).sort()).toEqual(['primary_release_date.gte', 'primary_release_date.lte'])
    expect(Object.keys(getExtraParams('recent', 'tv', 2020))).toEqual(['first_air_date.lte'])
  })

  it('builds the proxy URL', () => {
    const url = new URL(discoverUrl({ country: 'HK', sortMode: 'popularity', page: 3, kind: 'movie', genre: 18, year: 2001 }), 'http://x')
    const p = url.searchParams
    expect(url.pathname).toBe('/api/tmdb')
    expect(p.get('path')).toBe('discover/movie')
    expect(p.get('with_origin_country')).toBe('HK')
    expect(p.get('with_original_language')).toBe('cn')
    expect(p.get('with_genres')).toBe('18')
    expect(p.get('primary_release_year')).toBe('2001')
    expect(p.get('page')).toBe('3')
    expect(p.get('include_adult')).toBe('false')
    const tv = new URL(discoverUrl({ country: 'KR', sortMode: 'toprated', page: 1, kind: 'tv' }), 'http://x').searchParams
    expect(tv.get('with_original_language')).toBeNull()
    expect(tv.get('with_genres')).toBeNull()
  })
})

describe('Browse ranking', () => {
  const a = { id: 'a', vote_average: 8, vote_count: 10, popularity: 1, first_air_date: '2020-01-01' }
  const b = { id: 'b', vote_average: 8, vote_count: 99, popularity: 3, first_air_date: '2022-01-01' }
  const c = { id: 'c', vote_average: 9, vote_count: 5, popularity: 2, release_date: '2021-01-01' }
  const ids = list => list.map(i => i.id)

  it('orders each sort mode without changing the input', () => {
    const input = [a, b, c]
    expect(ids(sortPool(input, 'toprated'))).toEqual(['c', 'b', 'a'])
    expect(ids(sortPool(input, 'recent'))).toEqual(['b', 'c', 'a'])
    expect(ids(sortPool(input, 'popularity'))).toEqual(['b', 'c', 'a'])
    expect(ids(sortPool(input, 'mostwatched'))).toEqual(['b', 'a', 'c'])
    expect(ids(input)).toEqual(['a', 'b', 'c'])
  })
})

describe('Upcoming view', () => {
  const day = n => { const d = new Date(); d.setDate(d.getDate() + n); return isoDay(d) }
  it('keeps dramas premiering today or later, with no vote minimum', () => {
    const base = { id: 9, poster_path: '/p.jpg', original_language: 'ko', origin_country: ['KR'], genre_ids: [18], vote_count: 0 }
    expect(isValidItem({ ...base, first_air_date: day(5) }, 'Kdrama', 'upcoming')).toBe(true)
    expect(isValidItem({ ...base, first_air_date: day(0) }, 'Kdrama', 'upcoming')).toBe(true)
    expect(isValidItem({ ...base, first_air_date: day(-1) }, 'Kdrama', 'upcoming')).toBe(false)
    expect(isValidItem({ ...base, first_air_date: '' }, 'Kdrama', 'upcoming')).toBe(false)
  })
  it('asks TMDB for premieres from today, most anticipated first, and keeps that order', () => {
    expect(getExtraParams('upcoming', 'tv', null)).toEqual({ 'first_air_date.gte': day(0) })
    expect(getExtraParams('upcoming', 'movie', null)).toEqual({ 'primary_release_date.gte': day(0) })
    expect(getSortParam('upcoming', 'tv')).toBe('popularity.desc')
    const quiet = { first_air_date: day(3), popularity: 1 }
    const hyped = { first_air_date: day(30), popularity: 99 }
    expect(sortPool([quiet, hyped], 'upcoming')).toEqual([hyped, quiet])
  })
})
