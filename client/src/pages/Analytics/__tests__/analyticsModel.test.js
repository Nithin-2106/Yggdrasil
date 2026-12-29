import { describe, expect, it } from 'vitest'
import { backlogOf, buildStones, decadeColumns, eventMinutes, groupBy, genresOf, kindOf, overview, rangeStart, rhythmOf, scoreColumns, statusCounts, stoneColumns } from '../analyticsModel'

const now = new Date(2026, 11, 24, 12)
const at = (y, m, d) => new Date(y, m, d, 12).toISOString()
const progress = (realm, from, to, when, extra) => ({ kind: 'progress', realm, from, to, at: when, entryId: 'x', ...extra })
const entries = [
  { _id: 'a', __type: 'anime', status: 'Completed', rating: 9, year: 2013, genres: ['Action'], episodes: { current: 25, total: 25 }, dateStarted: '2026-10-01', dateCompleted: '2026-10-05' },
  { _id: 'm', __type: 'manga', status: 'Reading', rating: 7, year: 1998, genres: ['Action', 'Drama'], chapters: { current: 10, total: 100 }, updatedAt: at(2026, 9, 1) },
  { _id: 'f', __type: 'screen', status: 'Plan to Watch', format: 'Movie', tmdbKind: 'movie', year: 2014, genres: ['Drama'], episodes: { current: 0, total: 1 } },
  { _id: 'o', __type: 'drama', status: 'Completed', type: 'Kdrama', episodes: { current: 16, total: 16 }, dateCompleted: '2024-02-10' },
]

describe('analytics model', () => {
  it('starts ranges on whole months', () => {
    expect(rangeStart('12m', now)).toEqual(new Date(2026, 0, 1))
    expect(rangeStart('12m', new Date(2026, 4, 31))).toEqual(new Date(2025, 5, 1))
    expect(rangeStart('all', now)).toBeNull()
  })

  it('raises a stone per month, with hours and finished titles by realm', () => {
    const stones = buildStones({ entries, events: [progress('anime', 0, 5, at(2026, 9, 2))], range: '12m', now })
    expect(stones).toHaveLength(12)
    expect(stones[9].finished.map(e => e._id)).toEqual(['a'])
    expect(stoneColumns(stones, 'hours')[9].value).toBeCloseTo(2)
    expect(stoneColumns(stones, 'finished')[9].value).toBe(1)
    expect(stoneColumns(stones, 'finished')[8].value).toBe(0)
  })

  it('raises a stone per year for all time, gaps included', () => {
    const stones = buildStones({ entries, events: [], range: 'all', now })
    expect(stones.map(s => s.label)).toEqual(['2024', '2025', '2026'])
    expect(buildStones({ entries: [], events: [], range: 'all', now })).toEqual([])
  })

  it('counts a film as a film, not one episode', () => {
    const minutes = eventMinutes(entries)
    expect(minutes(progress('screen', 0, 1, at(2026, 1, 1), { entryId: 'f' }))).toBe(110)
    expect(minutes(progress('anime', 0, 2, at(2026, 1, 1)))).toBe(48)
  })

  it('keeps the headline to the range', () => {
    const events = [progress('anime', 0, 5, at(2026, 9, 2)), progress('manga', 0, 4, at(2025, 9, 2))]
    const year = overview({ entries, events, range: 'year', now })
    expect(year).toMatchObject({ finished: 1, episodes: 5, chapters: 0, activeDays: 1, mean: 8, median: 8, averageDays: 5 })
    expect(overview({ entries, events, range: 'all', now })).toMatchObject({ finished: 2, chapters: 4 })
    // the lists know more than the history does
    expect(overview({ entries, events: [], range: 'all', now }).hours).toBeGreaterThan(0)
    // no history is "unknown", not zero hours
    expect(overview({ entries, events: [], range: 'year', now }).hours).toBeNull()
  })

  it('lays the last 53 weeks out day by day', () => {
    const events = [
      progress('anime', 0, 10, at(2026, 11, 19)), progress('anime', 10, 11, at(2026, 11, 12)), progress('screen', 0, 1, at(2026, 11, 14), { entryId: 'f' }),
      { ...progress('anime', null, 9, at(2026, 11, 15)), kind: 'rating' }, progress('anime', 0, 5, at(2024, 1, 1)),
    ]
    const r = rhythmOf({ entries, events, now })
    expect(r.weeks).toHaveLength(53)
    expect(r.weeks.at(-1).at(-1).key).toBe('2026-12-24')
    expect(r.units).toBe(12) // not the one from 2024
    expect(r.weekdays.map(d => d.value)).toEqual([1, 0, 0, 0, 0, 2, 0]) // Monday first; a score alone is no episode
    expect(r.busiest.map(d => [d.key, d.minutes])).toEqual([['2026-12-19', 240], ['2026-12-14', 110], ['2026-12-12', 24]])
    const level = key => r.weeks.flat().find(d => d.key === key).level
    expect([level('2026-12-12'), level('2026-12-15'), level('2026-12-16')]).toEqual([1, 1, 0])
    expect(level('2026-12-19')).toBeGreaterThan(level('2026-12-14'))
    expect(rhythmOf({ entries, events: [], now })).toMatchObject({ units: 0, busiest: [] })
  })

  it('groups, scores and sorts what is on the lists', () => {
    expect(groupBy(entries, genresOf)).toEqual([
      { label: 'Action', value: 2, rated: 2, score: 8 },
      { label: 'Drama', value: 2, rated: 1, score: 7 },
    ])
    expect(statusCounts(entries).map(s => s.n)).toEqual([1, 2, 0, 0, 1, 0, 0])
    expect(scoreColumns(entries)[8].value).toBe(1)
    expect(decadeColumns(entries, now).map(d => [d.label, d.value])).toEqual([['1990s', 1], ['2000s', 0], ['2010s', 2]])
    expect(entries.map(e => kindOf(e)[0])).toEqual(['Anime series', 'Manga', 'English movies', 'Kdramas'])
  })

  it('measures the backlog and what has been left lying', () => {
    const b = backlogOf({ entries, events: [], now: now.getTime() })
    expect(b.planned).toBe(1)
    expect(b.hours).toBeCloseTo(110 / 60)
    expect(b.weeks).toBeNull()
    expect(b.stalled.map(s => s.e._id)).toEqual(['m'])
    // Your pace is over the weeks there has been a history for: two hours in two of them
    const recent = [progress('anime', 0, 5, new Date(now.getTime() - 14 * 86400000))]
    expect(backlogOf({ entries, events: recent, now: now.getTime() }).weeks).toBe(Math.ceil(110 / 60))
  })
})
