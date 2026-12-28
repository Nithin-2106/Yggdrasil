import { describe, it, expect } from 'vitest'
import { amountText, companions, daysOf, monthsOf, onThisDay, totals, yearDays } from '../chronicleModel'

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

  it('counts a title added as completed, and one finished twice once', () => {
    const added = ev(0, 'added', null, 'Completed')
    const again = ev(0, 'status', 'Watching', 'Completed')
    expect(totals([again, ev(0, 'status', 'Completed', 'Watching'), added]).finished).toBe(1)
    expect(companions([added])[0]).toMatchObject({ title: 'A', done: added.at, days: 0 })
    expect(totals([ev(0, 'added', null, 'Plan to Watch')]).finished).toBe(0)
  })

  it('leaves out a finish taken back the same day, and one from long before', () => {
    const slip = [ev(0, 'status', 'Completed', 'Watching', { status: 'Watching' }), ev(0, 'status', 'Watching', 'Completed'), ev(0, 'progress', 0, 1)]
    expect(totals(slip).finished).toBe(0)
    expect(companions(slip)[0]).toMatchObject({ done: null, status: 'Watching' })
    expect(totals([ev(0, 'status', 'Completed', 'Watching'), ev(9, 'status', 'Watching', 'Completed')]).finished).toBe(1) // watched again
    expect(totals([ev(0, 'added', null, 'Completed', { past: true })]).finished).toBe(0)
  })

  it('counts an anime film as a movie', () => {
    const film = ev(0, 'progress', 0, 1, { film: true })
    expect(totals([film])).toMatchObject({ episodes: 0, movies: 1 })
    expect(companions([film])[0].film).toBe(true)
  })

  it('draws a whole calendar year, split by realm, leaving out other years', () => {
    const days = yearDays([ev(0, 'progress', 1, 4), ev(0, 'progress', 0, 10, manga), ev(1, 'rating', null, 9), ev(365, 'progress', 0, 5)], 2026, now)
    expect(days).toHaveLength(365)
    expect([days[0].key, days.at(-1).key]).toEqual(['2026-01-01', '2026-12-31'])
    expect(days.filter(d => d.ahead).map(d => d.key)[0]).toBe('2026-12-24')
    const today = days.findIndex(d => d.key === '2026-12-23')
    expect(days[today]).toMatchObject({ key: '2026-12-23', anime: 3, manga: 10, units: 13, episodes: 3, chapters: 10, events: 2 })
    expect(days[today - 1]).toMatchObject({ units: 0, events: 1 })
    expect(days.reduce((n, d) => n + d.events, 0)).toBe(3)
    const leap = yearDays([], 2024, now)
    expect(leap).toHaveLength(366)
    expect(leap.some(d => d.ahead)).toBe(false)
  })

  const story = [ev(0, 'rating', null, 9), ev(0, 'status', 'Watching', 'Completed'), ev(0, 'progress', 2, 3), ev(0, 'progress', 0, 5, manga), ev(0, 'progress', 1, 2), ev(3, 'progress', 0, 1), ev(40, 'progress', 0, 7, { entryId: 'b', title: 'B' })]

  it('groups the story by day and title', () => {
    const days = daysOf(story)
    expect(days.map(d => d.key)).toEqual(['2026-12-23', '2026-12-20', '2026-11-13'])
    const [a, m] = days[0].titles
    expect(a).toMatchObject({ title: 'A', finished: true })
    expect(a.events.map(e => [e.kind, e.from, e.to])).toEqual([['rating', null, 9], ['status', 'Watching', 'Completed'], ['progress', 1, 3]])
    expect(m.finished).toBe(false)
  })

  it('adds up every month of the year, the empty ones too', () => {
    const months = monthsOf(story, 2026)
    expect(months).toHaveLength(12)
    expect(months[11]).toMatchObject({ n: 11, days: 2, episodes: 3, chapters: 5, finished: 1 })
    expect(months[10]).toMatchObject({ days: 1, episodes: 7, finished: 0 })
    expect(months[0]).toMatchObject({ days: 0, events: [], ...totals([]) })
  })

  it('puts the titles you spent most days with first', () => {
    const list = companions([ev(0, 'added', null, 'Plan to Watch', { entryId: 'c', title: 'C' }), ...story])
    expect(list.map(t => t.title)).toEqual(['A', 'B', 'M']) // C was only planned
    expect(list[0]).toMatchObject({ days: 2, units: 3, rating: 9, first: story[5].at, last: story[0].at, done: story[1].at })
    expect(list[1]).toMatchObject({ days: 1, units: 7, done: null, rating: undefined })
    expect(list.map(t => t.status)).toEqual(['Completed', '', ''])
  })

  it('remembers this date in earlier years only', () => {
    const past = onThisDay([ev(0, 'progress', 0, 1), ev(0, 'progress', 0, 1, { at: new Date(2024, 11, 23, 9).toISOString() }), ev(0, 'progress', 0, 1, { at: new Date(2025, 11, 22, 9).toISOString() })], now)
    expect(past.map(t => t.years)).toEqual([2])
  })
})
