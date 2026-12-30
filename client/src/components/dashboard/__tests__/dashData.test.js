import { describe, it, expect } from 'vitest'
import { lastAdded, likedSeeds, nextNote, nextOf, onTheGo, placeOf, premiere, shareOut, slidesOf, toCome, toldOf, weekDays } from '../dashData'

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

  it('tells five on the big display, those with a wide picture first, and never twice', () => {
    expect(ids(toldOf([m(1, true), m(2), m(3), m(4, true), m(5, true), m(6, true), m(7)]))).toEqual([[2, 3, 7, 1, 4], [5, 6]])
    expect(ids(toldOf([m(1), m(2)]))).toEqual([[1, 2], []])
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
  const wed = at(30, 12), names = days => days.map(d => d.name.slice(0, 3)).join(' ')
  it('run from Monday to Sunday, whatever day it is, without the empty days or another week', () => {
    for (const day of [28, 30, 34]) { // 34: Sunday 3 January
      const days = weekDays([{ ep: 1, at: at(27, 23) }, { ep: 2, at: at(28) }, { ep: 3, at: at(34, 23), timed: true }, { ep: 4, at: at(35) }], at(day, 23, 59))
      expect(names(days)).toBe('Mon Sun')
      expect(days.map(d => d.items.map(i => i.ep))).toEqual([[2], [3]])
      expect(days.map(d => d.today)).toEqual([day === 28, day === 34])
    }
  })
  it('say what is out already, yours before the planned ones', () => {
    const days = weekDays([
      { ep: 1, at: at(29) }, { ep: 2, at: at(30, 9), timed: true }, { ep: 3, at: at(30, 18), timed: true },
      { ep: 5, at: at(31), planned: true }, { ep: 4, at: at(31) }, { ep: 6, at: at(28), out: true }, { ep: 7, at: at(32), guess: true }, { ep: 8, at: at(30) },
    ], wed)
    expect(days.map(d => d.items.map(i => [i.ep, i.aired]))).toEqual([[[6, true]], [[1, true]], [[8, false], [2, true], [3, false]], [[4, false], [5, false]], [[7, false]]])
    expect(days[4].items[0].time).toBe('expected')
    expect(days[1].items[0].time).toBe('')
  })
  it('puts a title’s episodes of one day on one line', () => {
    const a = { _id: 'a' }, b = { _id: 'b' }
    const days = weekDays([...[9, 10, 11].map(ep => ({ ep, at: at(30), entry: a, season: 1 })), { ep: 12, at: at(31), entry: a, season: 1 }, { ep: 10, at: at(30), entry: b, season: 1 }], now)
    expect(days.map(d => d.items.map(i => [i.entry._id, i.ep, i.to]))).toEqual([[['a', 9, 11], ['b', 10, undefined]], [['a', 12, undefined]]])
  })
  it('keeps an episode that is out apart from one later that day', () => {
    const a = { _id: 'a' }, both = [{ ep: 5, at: at(30, 18), timed: true, entry: a, season: 1 }, { ep: 6, at: at(30, 19), timed: true, entry: a, season: 1 }]
    const said = when => weekDays(both, when)[0].items.map(i => [i.ep, i.to, i.aired])
    expect(said(at(30, 18, 30))).toEqual([[5, undefined, true], [6, undefined, false]])
    expect(said(at(30, 20))).toEqual([[5, 6, true]])
  })
  it('the next episode is never one that is out', () => {
    expect(nextOf([{ ep: 1, at: at(29) }, { ep: 2, at: at(30) }], wed).ep).toBe(2)
    expect(nextOf([{ ep: 1, at: at(30, 9), timed: true }, { ep: 2, at: at(30, 18), timed: true }], wed).ep).toBe(2)
    expect(nextOf([{ ep: 1, at: at(30), out: true }], wed)).toBeUndefined()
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
