import { describe, it, expect } from 'vitest'
import READY from '../titles.json'
import { listFor, listName, regionOf } from '../../../utils/legends'
import { slimPerson } from '../people'
import { titlesFor } from '../epithets'
import { about, birthday, faces, fresh, journeyOf, nextFor, together } from '../model'
import { firsts, gone, month, monthsOf, seatsOf, story, withNow } from '../rankings'
import { isoDay } from '../../../utils/releaseDates'

const tv = (id, more) => ({ media_type: 'tv', id, name: `Show ${id}`, original_language: 'ko', origin_country: ['KR'], genre_ids: [18], first_air_date: '2020-01-01', poster_path: '/a.jpg', character: 'Lead', episode_count: 16, vote_average: 8, vote_count: 100, popularity: 5, ...more })
const film = (id, more) => ({ ...tv(id), media_type: 'movie', name: undefined, title: `Film ${id}`, first_air_date: undefined, release_date: '2021-01-01', episode_count: undefined, order: 1, ...more })
const person = (cast, more) => slimPerson({ id: 1, name: 'A', gender: 1, birthday: '1992-10-19', profile_path: '/p.jpg', combined_credits: { cast }, ...more })
const keys = list => list.map(t => t.k)

describe('people', () => {
  it('belong where most of their best known work is', () => {
    expect(regionOf(['ko', 'en', 'ko'])).toBe('Korean')
    expect(regionOf(['cn', 'zh', 'ja'])).toBe('Chinese')
    expect(regionOf([])).toBe('English')
    expect(listFor(1, ['ja'])).toBe('Japanese-f')
    expect(listName('English-m')).toBe('English actors')
  })
  it('keep only what they acted in', () => {
    const p = person([tv(1), tv(2, { character: 'Self - Guest' }), tv(3, { genre_ids: [10764] }), tv(4, { episode_count: 1 }), tv(5, { genre_ids: [16], episode_count: 2 }), film(6, { adult: true }), film(7), film(8, { order: 40 }), tv(1)])
    expect(keys(p.titles).sort()).toEqual(['movie:7', 'tv:1'])
    expect(p.titles.find(t => t.id === 1).ep).toBe(32) // two roles in one series
  })
})

describe('one person and your lists', () => {
  const p = person([tv(1), tv(2, { vote_average: 9 }), film(3), tv(4, { first_air_date: isoDay(20) }), tv(5, { original_language: 'fr', origin_country: ['FR'] })])
  const mine = new Map([['tv:1', { status: 'Completed', rating: 7, realm: 'drama' }], ['movie:3', { status: 'Completed', rating: 0, realm: 'drama' }]])
  it('averages only what you scored', () => {
    const a = about(p, mine)
    expect(a.done).toHaveLength(2)
    expect([a.scored, a.avg]).toEqual([1, 7])
    expect(about(undefined, mine).done).toEqual([])
  })
  it('offers what is out, not yet yours, and in one of your realms', () => {
    expect(keys(nextFor(p, mine, new Set()))).toEqual(['tv:2'])
    const planned = new Map([...mine, ['tv:2', { status: 'Plan to Watch' }]])
    expect(nextFor(p, planned, new Set())).toEqual([])
    expect(keys(nextFor(p, planned, new Set(['tv:2'])))).toEqual(['tv:2'])
  })
  it('walks their journey by date', () => {
    const days = journeyOf(p, mine).map(t => t.d)
    expect(days).toEqual([...days].sort())
    expect(days).toHaveLength(5)
  })
  it('finds shared titles and what is new', () => {
    const q = person([tv(1), tv(9, { first_air_date: isoDay(-10) })], { id: 2 }), get = i => about(i === 1 ? p : q, mine)
    expect(together([1, 2], get).map(t => [t.k, t.who])).toEqual([['tv:1', [1, 2]]])
    expect(fresh([1, 2], get).map(t => [t.k, t.soon])).toEqual([['tv:4', true], ['tv:9', false]])
  })
  it('counts faces in what you scored, for one region', () => {
    const entries = [{ __type: 'drama', type: 'Kdrama', tmdbId: 1, tmdbKind: 'tv', rating: 9 }, { __type: 'drama', type: 'Cdrama', tmdbId: 2, tmdbKind: 'tv', rating: 9 }, { __type: 'drama', type: 'Kdrama', tmdbId: 3, tmdbKind: 'tv', rating: null }]
    const credits = { 'drama:tv:1': { cast: [{ id: 5 }, { id: 6 }] }, 'drama:tv:2': { cast: [{ id: 7 }] }, 'drama:tv:3': { cast: [{ id: 8 }] } }
    expect(faces(entries, credits, 'Korean', new Set([6]))).toEqual([5])
  })
})

describe('birthday', () => {
  const now = new Date(2026, 11, 30)
  it('counts to the next one', () => {
    expect(birthday({ born: '1997-12-30' }, now)).toMatchObject({ days: 0, turns: 29, age: 29 })
    expect(birthday({ born: '1996-01-03' }, now)).toMatchObject({ days: 4, turns: 31, age: 30 })
  })
  it('is left out once they have died or when it is unknown', () => {
    expect(birthday({ born: '1996-01-03', died: '2020-01-01' }, now)).toBeNull()
    expect(birthday({ born: '' }, now)).toBeNull()
  })
})

describe('titles', () => {
  it('has three short ones, all different, for everyone written by hand', () => {
    const all = Object.values(READY).flatMap(list => { expect(list).toHaveLength(3); return list.map(([t]) => t) })
    expect(all.filter(t => t.length > 36)).toEqual([])
    expect(new Set(all).size).toBe(all.length)
  })
  it('makes them for anyone else, the same ones each time', () => {
    const p = person([tv(1), film(2, { genre_ids: [80] }), tv(3, { genre_ids: [35] }), tv(4)]), made = titlesFor(999999999, p.titles)
    expect(made).toHaveLength(3)
    expect(titlesFor(999999999, p.titles)).toEqual(made)
    expect(titlesFor(999999999, [])).toEqual([])
  })
})

describe('past rankings', () => {
  const today = '2027-02-10', name = i => `P${i}`
  const past = [{ d: '2026-12-30', ids: [1, 2, 3] }, { d: '2027-01-10', ids: [2, 1, null, 4] }, { d: '2027-02-01', ids: [2, 4] }]
  it('has every month, over the turn of a year', () => expect(monthsOf(past, today)).toEqual(['2026-12', '2027-01', '2027-02']))
  it('tells what changed in one', () => {
    expect(month(past, '2026-12', name)).toEqual({ ids: [1, 2, 3], news: ['Your first list was saved'] })
    expect(month(past, '2027-01', name).news).toEqual(['P2 took the first seat from P1', 'P4 joined at No. 4', 'P3 left the list', 'P1 moved from No. 1 to No. 2'])
  })
  it('follows one person', () => {
    expect(story(past, 1, today).map(s => [s.place, s.days, s.now])).toEqual([[1, 11, false], [2, 22, false], [0, 9, true]])
    expect(firsts(past, today).map(f => [f.id, f.days, f.now])).toEqual([[2, 31, true], [1, 11, false]])
    expect(gone(past, today).map(g => [g.id, g.best, g.last])).toEqual([[1, 1, '2027-02-01'], [3, 3, '2027-01-10']])
  })
  it('ends with the seats as they are now', () => {
    const now = seatsOf([{ position: 1, tmdbId: 2 }, { position: 3, tmdbId: 9 }])
    expect(now).toEqual([2, null, 9])
    expect(withNow(past, [2, 4], today)).toBe(past)
    expect(withNow(past, now, today).at(-1)).toEqual({ d: today, ids: now })
    expect(withNow([], [], today)).toEqual([])
  })
})
