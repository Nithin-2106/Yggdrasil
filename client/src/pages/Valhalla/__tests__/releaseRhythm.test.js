import { describe, expect, it } from 'vitest'
import { releasesOf, rhythmOf } from '../releaseRhythm'

const rel = (chapter, date) => ({ chapter, date })
const at = day => new Date(2026, 11, day, 15).getTime()
const told = list => list.map(({ ep, at: t, ...rest }) => [ep, new Date(t).getDate(), ...Object.keys(rest)])

describe('rhythmOf', () => {
  it('finds the usual gap, counting each chapter from its first translation', () => {
    expect(rhythmOf([rel('12', '2026-12-24'), rel('12', '2026-12-26'), rel('11', '2026-12-17'), rel('10', '2026-12-03'), rel('9', '2026-11-26')])).toEqual({ last: '2026-12-24', gap: 7 })
    // several at once are one day
    expect(rhythmOf([rel('5', '2026-12-20'), rel('4', '2026-12-20'), rel('3', '2026-12-13')])).toEqual({ last: '2026-12-20', gap: 7 })
  })
  it('is not misled by groups at different chapters', () => {
    expect(rhythmOf([rel('316', '2026-12-23'), rel('321', '2026-12-22'), rel('315', '2026-12-16'), rel('320', '2026-12-15')])).toEqual({ last: '2026-12-22', gap: 7 })
  })
  it('has nothing to go by with one day, no dates, or a chapter every few months', () => {
    for (const r of [null, [], [rel('1', '2026-12-01')], [rel('2', null), rel('1', '')], [rel('2', '2026-12-01'), rel('1', '2026-06-01')]]) expect(rhythmOf(r)).toEqual({})
  })
})

describe('releasesOf', () => {
  const weekly = { latest: 12, last: '2026-12-10', gap: 7 }
  it('is due one gap after the last, and moves on when a day is missed', () => {
    expect(told(releasesOf(weekly, at(14)))).toEqual([[13, 17, 'guess']])
    expect(told(releasesOf(weekly, at(17)))).toEqual([[13, 17, 'guess']])
    expect(told(releasesOf(weekly, at(18)))).toEqual([[13, 24, 'guess']])
  })
  it('also tells what came out this week', () => {
    expect(told(releasesOf(weekly, at(12)))).toEqual([[12, 10, 'out'], [13, 17, 'guess']])
    expect(told(releasesOf({ ...weekly, latest: 12.5 }, at(10)))).toEqual([[12.5, 10, 'out'], [13, 17, 'guess']])
  })
  it('goes on to Sunday for one with several a week', () => {
    expect(told(releasesOf({ latest: 40, last: '2026-12-15', gap: 2 }, at(16)))).toEqual([[40, 15, 'out'], [41, 17, 'guess'], [42, 19, 'guess']])
  })
  it('expects nothing of a title on a break, or an unknown one', () => {
    expect(releasesOf({ ...weekly, last: '2026-12-01' }, at(31))).toEqual([])
    expect(releasesOf({ latest: 12 }, at(1))).toEqual([])
    expect(releasesOf({ latest: null, last: '2026-12-10', gap: 7 }, at(12))).toEqual([])
  })
})
