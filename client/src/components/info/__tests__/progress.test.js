import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { placeAt, placeIn, placePatch, seasonAt, stepTo, watchedIn } from '../progress'
import { howMany, serviceRows, votes } from '../infoFormat'
import { today } from '../../story/storyModel'

const SHOW = { counter: 'episodes', active: 'Watching', total: 36, ongoing: false, seasons: [{ n: 1, count: 10, out: true }, { n: 2, count: 26, out: true }] }
const SEASONS = SHOW.seasons
const watching = (current, season, more) => ({ status: 'Watching', episodes: { current, total: null }, ...(season && { season: { current: season, total: 2 } }), ...more })

beforeEach(() => { vi.useFakeTimers({ now: new Date('2026-03-05T12:00:00') }) })
afterEach(() => { vi.useRealTimers() })

describe('your place in a title', () => {
  it('counts the season you follow, and the whole show otherwise', () => {
    expect(placeIn(SHOW, watching(8, 2))).toMatchObject({ current: 8, total: 26, season: 2, pct: 50 })
    expect(placeIn(SHOW, watching(18))).toMatchObject({ current: 18, total: 36, season: null, pct: 50 })
    expect(placeIn({ counter: 'chapters', total: null }, { chapters: { current: 45.5 } })).toMatchObject({ current: 45.5, total: null, pct: null })
  })

  it('steps on into the next season and back into the one before', () => {
    expect(stepTo(SHOW, watching(10, 1), 1)).toEqual({ season: 2, at: 1 })
    expect(stepTo(SHOW, watching(0, 2), -1)).toEqual({ season: 1, at: 10 })
    expect(stepTo(SHOW, watching(26, 2), 1)).toBeNull()
    expect(stepTo(SHOW, watching(0), -1)).toBeNull()
  })

  it('steps to whole chapters from a half', () => {
    const manga = { counter: 'chapters', active: 'Reading', total: null }
    expect(stepTo(manga, { chapters: { current: 45.5 } }, 1).at).toBe(46)
    expect(stepTo(manga, { chapters: { current: 45.5 } }, -1).at).toBe(45)
  })
})

describe('what a new place changes', () => {
  it('starts a planned title and finishes one at its last episode', () => {
    expect(placePatch(SHOW, { status: 'Plan to Watch', episodes: { current: 0 } }, { season: 0, at: 1 })).toEqual({ episodes: { current: 1, total: 36 }, status: 'Watching', dateStarted: today() })
    expect(placePatch(SHOW, watching(25, 2, { dateStarted: '2026-01-01' }), { season: 2, at: 26 })).toMatchObject({ status: 'Completed', dateStarted: '2026-01-01', dateCompleted: today(), season: { current: 2, total: 2 } })
  })

  it('does not finish a show at an earlier season, or one still airing', () => {
    expect(placePatch(SHOW, watching(9, 1), { season: 1, at: 10 }).status).toBeUndefined()
    expect(placePatch({ ...SHOW, ongoing: true }, watching(25, 2), { season: 2, at: 26 }).status).toBeUndefined()
  })

  it('reopens a finished title when you go back, and never passes the end', () => {
    const done = { status: 'Completed', episodes: { current: 36, total: 36 }, dateStarted: '2026-01-01', dateCompleted: '2026-02-01' }
    expect(placePatch(SHOW, done, { season: 0, at: 35 })).toEqual({ episodes: { current: 35, total: 36 }, status: 'Watching', dateCompleted: null })
    expect(placePatch(SHOW, watching(3), { season: 0, at: 99 }).episodes.current).toBe(36)
  })
})

describe('episodes by season', () => {
  it('knows which are watched', () => {
    expect([1, 2].map(n => watchedIn(n, watching(4, 2), SEASONS))).toEqual([Infinity, 4])
    expect([1, 2, 0].map(n => watchedIn(n, watching(14), SEASONS))).toEqual([14, 4, 0])
    // A season that came out after you finished isn't watched
    expect([1, 2].map(n => watchedIn(n, { status: 'Completed', season: { current: 1, total: 1 } }, SEASONS))).toEqual([Infinity, 0])
    expect(watchedIn(1, null, SEASONS)).toBe(0)
  })

  it('marks one the way your entry already counts', () => {
    expect(placeAt(2, 5, watching(4, 2), SEASONS)).toEqual({ season: 2, at: 5 })
    expect(placeAt(2, 5, watching(14), SEASONS)).toEqual({ season: 0, at: 15 })
    expect(placeAt(2, 5, watching(0), SEASONS)).toEqual({ season: 2, at: 5 })
  })

  it('opens at the season your next episode is in', () => {
    expect(seasonAt(null, SEASONS)).toBe(1)
    expect(seasonAt(watching(10, 1), SEASONS)).toBe(2)
    expect(seasonAt(watching(12), SEASONS)).toBe(2)
    expect(seasonAt(watching(26, 2), SEASONS)).toBe(2)
  })
})

describe('Info page wording', () => {
  it('lists a service once, the ones that open the title first', () => {
    const rows = serviceRows([{ label: 'Stream', items: [{ name: 'Hulu', logo: 'h' }, { name: 'Crunchyroll', logo: 'c' }] }, { label: 'Buy', items: [{ name: 'Hulu', logo: 'h' }] }], 'https://tmdb.example', [{ name: 'Crunchyroll', url: 'https://cr.example' }])
    expect(rows.map(r => [r.name, r.how, r.url])).toEqual([['Crunchyroll', 'Stream', 'https://cr.example'], ['Hulu', 'Stream, buy', 'https://tmdb.example']])
  })

  it('counts titles and votes', () => {
    expect([howMany(1, 'episode'), howMany(1100, 'episode'), howMany(null, 'episode')]).toEqual(['1 episode', '1,100 episodes', false])
    expect(votes(120, 'reader').corner).toBe('+120')
  })
})
