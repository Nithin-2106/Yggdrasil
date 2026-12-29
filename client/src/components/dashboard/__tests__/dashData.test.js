import { describe, it, expect } from 'vitest'
import { lastAdded, laterOn, likedSeeds, nextNote, onTheGo, placeOf, premiere, shareOut, slidesOf, toCome, weekDays } from '../dashData'

const at = (day, hour = 0, minute = 0) => new Date(2026, 11, day, hour, minute).getTime()
const now = at(28, 12) // a Monday

describe('slidesOf', () => {
  const m = (id, isCover = false) => ({ id, art: { src: 'x', isCover } })
  const ids = lists => lists.map(l => l.map(x => x.id))
  it('takes the first five with a wide picture, and leaves the others to Trending', () => {
    expect(ids(slidesOf([m(1), m(2, true), m(3), m(4), m(5), m(6), m(7), m(8, true)]))).toEqual([[1, 3, 4, 5, 6], [2, 7, 8]])
  })
  it('shows them all twice when they are few, and covers when none has a picture', () => {
    expect(ids(slidesOf([m(1), m(2)]))).toEqual([[1, 2], [1, 2]])
    expect(ids(slidesOf([1, 2, 3, 4, 5, 6, 7].map(n => m(n, true))))).toEqual([[1, 2, 3, 4, 5], [6, 7]])
    expect(slidesOf([])).toEqual([[], []])
  })
})

describe('nextNote', () => {
  it('names the hour today when it is known, and the day otherwise', () => {
    const today = nextNote({ ep: 5, at: at(28, 18, 30), timed: true }, now)
    expect(today).toMatchObject({ soon: true })
    expect(today.text).toMatch(/^Ep 5 at .*30/)
    expect(nextNote({ ep: 5, at: at(28), timed: false }, now)).toEqual({ text: 'Ep 5 today', soon: true })
    expect(nextNote({ ep: 6, at: at(29, 1), timed: true }, now).text).toBe('Ep 6 tomorrow')
    expect(nextNote({ ep: 1, season: 3, at: at(31), timed: false }, now).text).toBe('S3 Ep 1 on Thursday')
    expect(nextNote({ ep: 7, at: new Date(2027, 0, 9).getTime() }, now).text).toBe('Ep 7 on 9 Jan')
  })
  it('says when a day is only worked out', () => {
    expect(nextNote({ ep: 8, at: at(31), guess: true }, now, 'Ch').text).toBe('Ch 8 expected Thursday')
    expect(nextNote({ ep: 8, at: at(28), guess: true }, now, 'Ch')).toEqual({ text: 'Ch 8 expected today', soon: true })
  })
  it('says nothing without an episode, or when it is past or far off', () => {
    expect(nextNote(undefined, now)).toBeNull()
    expect(nextNote({ ep: 1, at: at(27) }, now)).toBeNull()
    expect(nextNote({ ep: 1, at: new Date(2027, 2, 1).getTime() }, now)).toBeNull()
  })
})

describe('weekDays', () => {
  it('groups the next seven days, yours before the planned ones, and leaves the rest out', () => {
    const days = weekDays([
      { ep: 9, at: new Date(2027, 0, 4).getTime() }, // a week from today
      { ep: 2, at: at(30), planned: true }, { ep: 3, at: at(30) },
      { ep: 1, at: at(28, 9), timed: true }, { ep: 4, at: at(27) },
    ], now)
    expect(days.map(d => [d.name, d.date, d.items.map(i => i.ep)])).toEqual([['Today', '28 Dec', [1]], ['Wednesday', '30 Dec', [3, 2]]])
    expect(days[0]).toMatchObject({ today: true })
    expect(days[0].items[0].time).toBe('out now')
    expect(days[1].items[0].time).toBe('')
  })
  it('puts a title’s episodes of one day on one line', () => {
    const a = { _id: 'a' }, b = { _id: 'b' }
    const days = weekDays([...[9, 10, 11].map(ep => ({ ep, at: at(30), entry: a, season: 1 })), { ep: 12, at: at(31), entry: a, season: 1 }, { ep: 10, at: at(30), entry: b, season: 1 }], now)
    expect(days.map(d => d.items.map(i => [i.entry._id, i.ep, i.to]))).toEqual([[['a', 9, 11], ['b', 10, undefined]], [['a', 12, undefined]]])
  })
  it('goes on with each title’s next one after the week, for titles with none in it', () => {
    const e = id => ({ _id: id }), jan = d => new Date(2027, 0, d).getTime()
    const all = [{ ep: 1, at: at(30), entry: e('a') }, { ep: 2, at: jan(6), entry: e('a') }, { ep: 5, at: jan(9), entry: e('b'), guess: true }, { ep: 6, at: jan(16), entry: e('b') }, { ep: 1, at: jan(5), entry: e('c') }]
    expect(laterOn(all, now, 5)).toMatchObject({ key: 'later', items: [{ ep: 1, time: '5 Jan' }, { ep: 5, time: 'expected 9 Jan' }] })
    expect(laterOn(all, now, 1).items).toHaveLength(1)
    expect(laterOn(all.slice(0, 2), now, 5)).toBeNull()
  })
})

describe('upcoming titles', () => {
  it('come soonest first, a bare year after the ones with a month, and none already out', () => {
    const m = (id, year, month, day) => ({ id, start: { year, month, day } })
    const list = [m('year', 2026), m('jan', 2027, 1, 9), m('out', 2026, 12, 27), m('dec', 2026, 12), m('today', 2026, 12, 28), { id: 'unknown', start: null }]
    expect(toCome(list, { year: 2026, month: 12, day: 28 }).map(x => x.id)).toEqual(['today', 'dec', 'jan', 'year', 'unknown'])
  })
  it('say the day only once', () => {
    const p = premiere({ year: 2031 })
    expect(p.when).toBeTruthy()
    expect(p.day).not.toBe(p.when)
  })
})

describe('your list', () => {
  const e = (title, over) => ({ _id: title, title, status: 'Watching', updatedAt: '2026-12-01', createdAt: '2026-12-01', ...over })
  it('puts what you touched last first', () => {
    const list = [e('old'), e('new', { updatedAt: '2026-12-20' }), e('done', { status: 'Completed' })]
    expect(onTheGo(list, 'Watching').map(x => x.title)).toEqual(['new', 'old'])
    // one noted when the page opened keeps its place after a +
    expect(onTheGo([{ ...e('old'), _id: 'o' }, { ...e('new', { updatedAt: '2026-12-20' }), _id: 'n' }], 'Watching', { o: 2, n: 1 }).map(x => x.title)).toEqual(['old', 'new'])
    expect(lastAdded([e('a', { createdAt: '2026-01-01' }), e('b')], 1).map(x => x.title)).toEqual(['b'])
  })
  it('tells your place', () => {
    expect(placeOf('anime', e('x', { format: 'Series', episodes: { current: 4, total: 16 } }))).toBe('Ep 4 of 16')
    expect(placeOf('manga', e('x', { status: 'Reading', chapters: { current: 30, total: null } }))).toBe('Ch 30')
    expect(placeOf('drama', e('x', { format: 'Series', episodes: { current: 1, total: 8 }, season: { current: 2, total: 3 } }))).toBe('S2 · Ep 1 of 8')
    expect(placeOf('screen', e('x', { tmdbKind: 'movie' }))).toBe('Movie')
  })
})

describe('because you liked', () => {
  it('starts from the three rated highest, 7 or more', () => {
    const e = (id, rating) => ({ anilistId: id, rating, updatedAt: '2026-12-01' })
    expect(likedSeeds([e(1, 7), e(2, 6.5), e(3, 9), e(4, 10), e(5, 8), e(null, 10)], 'anilistId').map(x => x.anilistId)).toEqual([4, 3, 5])
  })
  it('shows nothing twice, nothing you have, and drops a group left empty', () => {
    const m = key => ({ key })
    const groups = shareOut(['A', 'B', 'C'], [[m(1), m(2), m(9)], [m(1), m(3), m(4), m(5), m(6)], [m(9)]], x => x.key === 9)
    expect(groups.map(g => [g.seed, g.items.map(x => x.key)])).toEqual([['A', [1, 2]], ['B', [3, 4, 5, 6]]])
  })
})
