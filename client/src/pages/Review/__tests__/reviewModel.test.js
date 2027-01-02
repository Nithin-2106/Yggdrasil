import { describe, it, expect } from 'vitest'
import { reviewOf, yearsOf } from '../reviewModel'

let id = 0
const entry = (title, done, more = {}) => ({ _id: `e${id++}`, title, status: done ? 'Completed' : 'Watching', dateCompleted: done, createdAt: '2026-01-05T12:00:00Z', genres: ['Drama'], episodes: { current: 12, total: 12 }, ...more })
const lists = (anime = [], rest = {}) => ({ anime, manga: [], drama: [], screen: [], ...rest })
const ev = (e, month, day, from, to) => ({ _id: `v${id++}`, realm: 'anime', entryId: e._id, title: e.title, kind: 'progress', from, to, at: new Date(2026, month, day, 12).toISOString() })

describe('year in review', () => {
  it('offers every year with something in it, and always this one', () => {
    const l = lists([entry('A', '2024-05-01', { createdAt: '2025-03-03T12:00:00Z' }), entry('Next', '2027-01-01', { createdAt: '2025-03-03T12:00:00Z' })])
    expect(yearsOf(l, null, new Date(2026, 5, 1))).toEqual([2024, 2025, 2026])
    expect(yearsOf(lists(), '2022-07-01T12:00:00Z', new Date(2026, 5, 1))).toEqual([2022, 2023, 2024, 2025, 2026])
    // A mistyped year has no page to go to
    expect(yearsOf(lists([entry('Typo', '0202-05-01')]), null, new Date(2026, 5, 1))).toEqual([2026])
  })

  it('counts what was finished that year, and only that', () => {
    const l = lists([entry('A', '2026-02-01', { rating: 8 }), entry('B', '2026-02-20', { rating: 9 }), entry('Old', '2025-02-20', { rating: 5 }), entry('Open', null, { dateCompleted: '2026-03-01' })],
      { screen: [entry('Film', '2026-12-31', { tmdbKind: 'movie', format: 'Movie', episodes: { current: 1, total: 1 } })] })
    const r = reviewOf({ lists: l, events: [], year: 2026 })
    expect(r.finished.map(e => e.title)).toEqual(['A', 'B', 'Film'])
    expect(r).toMatchObject({ films: 1, mean: 8.5, beside: { finished: 1, mean: 5 }, units: { episodes: 24, chapters: 0 } })
    expect(r.busiest.n).toBe(1)
    expect(r.months[1].titles[0].title).toBe('B') // the best of the month comes first
    expect(r.best.map(e => e.title)).toEqual(['B', 'A']) // no score, no place
    expect(r.realms.screen).toMatchObject({ finished: 1, units: 0 })
  })

  it('tells the year in the order it happened', () => {
    const a = entry('A', '2026-03-20', { dateStarted: '2026-01-10' }), b = entry('B', '2026-06-01')
    const events = [ev(a, 1, 1, 0, 1), ev(a, 1, 2, 1, 2), ev(a, 1, 3, 2, 3), ev(a, 1, 4, 3, 9), ev(b, 4, 1, 0, 2)].reverse() // newest first, as they load
    const r = reviewOf({ lists: lists([a, b]), events, year: 2026, first: '2025-06-01T12:00:00Z' })
    expect(r.moments.map(m => m.key)).toEqual(['run', 'friend', 'full', 'first', 'road', 'last'])
    expect(r.moments[0]).toMatchObject({ days: 4 })
    expect(r.moments[2]).toMatchObject({ episodes: 6, title: { title: 'A' } })
    expect(r.moments[4].days).toBe(70)
    expect(r).toMatchObject({ activeDays: 5, units: { episodes: 11 } })
  })

  it('goes by your lists while your history knows only a part of the year', () => {
    const a = entry('A', '2026-03-20')
    const units = (events, first) => reviewOf({ lists: lists([a]), events, year: 2026, first }).units.episodes
    expect(units([ev(a, 11, 20, 0, 3)], '2026-12-19T12:00:00Z')).toBe(12)
    expect(units([ev(a, 11, 20, 0, 30)], '2026-12-19T12:00:00Z')).toBe(30)
    expect(units([ev(a, 11, 20, 0, 3)], '2025-12-19T12:00:00Z')).toBe(3)
    expect(units(null, null)).toBe(12) // it couldn't be read
  })

  it('names the title that filled the fullest day, however many presses it took', () => {
    const a = entry('A', null), b = entry('B', null)
    const events = [ev(b, 4, 1, 0, 3), ...[0, 1, 2, 3].map(n => ev(a, 4, 1, n, n + 1))].reverse()
    expect(reviewOf({ lists: lists([a, b]), events, year: 2026 }).moments.find(m => m.key === 'full').title.title).toBe('A')
  })

  it('keeps a run going over a change of the clocks and a month’s end', () => {
    const a = entry('A', null)
    const events = [[2, 28], [2, 29], [2, 30], [2, 31], [3, 1]].map(([m, d], i) => ev(a, m, d, i, i + 1))
    expect(reviewOf({ lists: lists([a]), events, year: 2026 }).moments.find(m => m.key === 'run').days).toBe(5)
  })

  it('does without a history, and without anything at all', () => {
    const r = reviewOf({ lists: lists([entry('A', '2026-02-01')]), events: null, year: 2026 })
    expect(r.activeDays).toBeNull()
    expect(r.moments.map(m => m.key)).toEqual(['first'])
    expect(reviewOf({ lists: lists(), events: [], year: 2026 })).toMatchObject({ finished: [], best: [], moments: [], busiest: null, beside: null, mean: null })
  })
})
