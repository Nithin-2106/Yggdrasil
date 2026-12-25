import { describe, it, expect } from 'vitest'
import { amountText, onThisDay, timeline, totals, yearDays } from '../chronicleModel'

const now = new Date(2026, 11, 23, 15)
let id = 0
const ev = (daysAgo, kind, from, to, more = {}) => ({
  _id: `e${id++}`, realm: 'anime', entryId: 'a', title: 'A', kind, from, to,
  at: new Date(2026, 11, 23 - daysAgo, 12).toISOString(), ...more,
})
const manga = { realm: 'manga', entryId: 'm', title: 'M' }

describe('chronicle', () => {
  it('says amounts in words', () => {
    expect(amountText({ episodes: 1, chapters: 0 })).toBe('1 episode')
    expect(amountText({ episodes: 2, chapters: 3 })).toBe('2 episodes and 3 chapters')
    expect(amountText({ episodes: 2, movies: 1, chapters: 3 })).toBe('2 episodes, 1 movie and 3 chapters')
    expect(amountText({})).toBe('')
  })

  it('counts a movie as a movie, not an episode', () => {
    const film = { kind: 'progress', realm: 'screen', tmdbKind: 'movie', from: 0, to: 1 }
    expect(totals([film, { ...film, tmdbKind: 'tv', to: 4 }])).toMatchObject({ episodes: 4, movies: 1 })
  })

  it('draws a whole calendar year, split by realm, leaving out other years', () => {
    const days = yearDays([ev(0, 'progress', 1, 4), ev(0, 'progress', 0, 10, manga), ev(1, 'rating', null, 9), ev(365, 'progress', 0, 5)], 2026, now)
    expect(days).toHaveLength(365)
    expect([days[0].key, days.at(-1).key]).toEqual(['2026-01-01', '2026-12-31'])
    expect(days.filter(d => d.ahead).map(d => d.key)[0]).toBe('2026-12-24')
    const today = days.findIndex(d => d.key === '2026-12-23')
    expect(days[today]).toMatchObject({ key: '2026-12-23', anime: 3, manga: 10, units: 13, episodes: 3, chapters: 10, events: 2 })
    expect(days[today].titles).toHaveLength(2)
    expect(days[today - 1]).toMatchObject({ units: 0, events: 1 })
    expect(days.reduce((n, d) => n + d.events, 0)).toBe(3)
    const leap = yearDays([], 2024, now)
    expect(leap).toHaveLength(366)
    expect(leap.some(d => d.ahead)).toBe(false)
  })

  it('groups the story by month, day and title, and totals whole months', () => {
    const events = [ev(0, 'status', 'Watching', 'Completed'), ev(0, 'progress', 2, 3), ev(0, 'progress', 0, 5, manga), ev(0, 'progress', 1, 2), ev(3, 'progress', 0, 1), ev(40, 'progress', 0, 7)]
    const all = timeline(events, 99)
    expect(all.months.map(m => m.key)).toEqual(['2026-12', '2026-11'])
    expect(all.months[0]).toMatchObject({ episodes: 3, chapters: 5, finished: 1 })
    const [a, m] = all.months[0].days[0].titles
    expect(a).toMatchObject({ title: 'A', finished: true })
    expect(a.events.map(e => [e.kind, e.from, e.to])).toEqual([['status', 'Watching', 'Completed'], ['progress', 1, 3]])
    expect(m.finished).toBe(false)
    // Only the newest day is listed, but the month still counts the rest
    const short = timeline(events, 1)
    expect(short.months).toHaveLength(1)
    expect(short.months[0].days).toHaveLength(1)
    expect(short.months[0].episodes).toBe(3)
    expect(short.dayCount).toBe(3)
    expect(short.dayIndex('2026-12-20')).toBe(1)
    expect(totals([])).toEqual({ episodes: 0, movies: 0, chapters: 0, finished: 0 })
  })

  it('remembers this date in earlier years only', () => {
    const past = onThisDay([ev(0, 'progress', 0, 1), ev(0, 'progress', 0, 1, { at: new Date(2024, 11, 23, 9).toISOString() }), ev(0, 'progress', 0, 1, { at: new Date(2025, 11, 22, 9).toISOString() })], now)
    expect(past.map(t => t.years)).toEqual([2])
  })
})
