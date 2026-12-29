import { describe, it, expect } from 'vitest'
import { compareByChain } from '../../../hooks/useSortChain'
import { createListModel, defaultDir, dirLabel, emptyReason, formatDate, progressOf, sortValue, tableMinWidth, tieBreak } from '../listModel'
import { midgard } from '../../../pages/Midgard/realm'
import { jotunheim } from '../../../pages/Jotunheim/realm'
import { behindOf } from '../../../pages/Valhalla/chaptersBehind'

const keys = cols => cols.map(c => c.key)

describe('My List columns', () => {
  it('has one order, with the origin after the title where a realm has one', () => {
    const plain = ['index', 'title', 'year', 'createdAt', 'dateCompleted', 'format', 'rewatchCount', 'rating', 'progress', 'edit']
    expect(keys(jotunheim.list.model.COLUMNS)).toEqual(plain)
    expect(keys(midgard.list.model.COLUMNS)).toEqual(['index', 'title', 'country', ...plain.slice(2)])
  })
  it('drops three columns on narrow desktops and keeps the title readable', () => {
    const { COLUMNS, NARROW_COLUMNS, SORT_KEYS } = createListModel({ repeat: { key: 'rereadCount', label: 'Rereads' } })
    expect(NARROW_COLUMNS.length).toBe(COLUMNS.length - 3)
    expect(SORT_KEYS.has('rereadCount')).toBe(true)
    expect(SORT_KEYS.has('country')).toBe(false)
    expect(tableMinWidth([{ width: 48 }, { width: 'auto' }])).toBe(278)
    // Every column fits a 1280px laptop and, narrowed, a 1024px one
    expect(tableMinWidth(midgard.list.model.COLUMNS)).toBeLessThan(1192)
    expect(tableMinWidth(midgard.list.model.NARROW_COLUMNS)).toBeLessThan(960)
  })
})

describe('My List sorting', () => {
  it('starts words A→Z and numbers and dates with the most or newest', () => {
    expect(['title', 'country', 'type', 'format'].map(defaultDir)).toEqual(Array(4).fill('asc'))
    expect(['rating', 'createdAt', 'behind'].map(defaultDir)).toEqual(Array(3).fill('desc'))
    expect(dirLabel('title', 'asc')).toBe('A → Z')
    expect(dirLabel('updatedAt', 'asc')).toBe('oldest first')
    expect(dirLabel('rating', 'desc')).toBe('highest first')
    expect(dirLabel('behind', 'desc')).toBe('most first')
  })
  it('reads the value each order uses, null when there is none', () => {
    const e = { title: ' Signal ', rating: '8.5', rewatchCount: 2, year: '2016', createdAt: '2024-01-02T00:00:00Z', format: 'Series', episodes: { current: 8 } }
    expect(sortValue(e, 'title')).toBe('Signal')
    expect(sortValue(e, 'rating')).toBe(8.5)
    expect(sortValue(e, 'year')).toBe(2016)
    expect(sortValue(e, 'progress')).toBe(8)
    expect(sortValue({ chapters: { current: 0 } }, 'progress')).toBe(0)
    expect(sortValue(e, 'updatedAt')).toBe(Date.UTC(2024, 0, 2)) // never updated: when added
    expect(sortValue({ tmdbKind: 'movie' }, 'format')).toBe('Movie')
    for (const k of ['title', 'rating', 'year', 'progress', 'dateCompleted', 'format', 'status']) expect(sortValue({ title: ' ', rating: 0, status: 'Completed' }, k)).toBeNull()
    expect(sortValue({ createdAt: 'not a date' }, 'createdAt')).toBeNull()
    // Watched twice more is three times; what is only planned has none
    expect(sortValue(e, 'rewatchCount')).toBe(3)
    expect(sortValue({ status: 'Completed' }, 'rewatchCount')).toBe(1)
    expect(sortValue({ status: 'Plan to Watch' }, 'rewatchCount')).toBeNull()
  })
  it("asks the realm for its own orders", () => {
    const { ownSort } = midgard.list
    expect(sortValue({ type: 'Kdrama' }, 'country', ownSort)).toBe('Korean')
    expect(sortValue({ type: 'Drama' }, 'country', ownSort)).toBeNull()
    const reading = { status: 'Reading', anilistId: 7, chapters: { current: 40 } }
    expect(behindOf(reading, { 7: { latest: 45 } })).toBe(5)
    expect(behindOf({ ...reading, status: 'Completed' }, { 7: { latest: 45 } })).toBeNull()
  })
  it('breaks ties by title, then newest added, and puts blanks last', () => {
    const list = [{ title: 'b', createdAt: '2026-01-01' }, { title: 'A', createdAt: '2026-01-01' }, { title: 'a', createdAt: '2026-02-01' }]
    expect([...list].sort(tieBreak).map(d => `${d.title}${d.createdAt.slice(5, 7)}`)).toEqual(['a02', 'A01', 'b01'])
    const scored = [{ title: 'x', rating: null }, { title: 'y', rating: 7 }, { title: 'z', rating: 9 }]
    expect(scored.sort(compareByChain([{ key: 'rating', dir: 'asc' }], sortValue, tieBreak)).map(d => d.title)).toEqual(['y', 'z', 'x'])
  })
})

describe('My List wording', () => {
  it('writes progress', () => {
    expect(progressOf({ episodes: { current: 3, total: 12 } })).toEqual({ text: '3 / 12', pct: 25 })
    expect(progressOf({ chapters: { current: 45.5 } })).toEqual({ text: '45.5 / ?', pct: null })
    expect(progressOf({ chapters: { current: 130, total: 120 } }).pct).toBe(100)
    expect(progressOf({ episodes: { current: 0 } })).toBeNull()
    // a film has no episodes to count
    expect(progressOf({ tmdbKind: 'movie', episodes: { current: 0, total: 1 } })).toBeNull()
    expect(progressOf({ format: 'Movie', episodes: { current: 0, total: 1 } })).toBeNull()
  })
  it('names the season being watched when there are several', () => {
    expect(progressOf({ episodes: { current: 3, total: 12 }, season: { current: 2, total: 3 } }).text).toBe('S2 · 3 / 12')
    expect(progressOf({ episodes: { current: 3, total: 12 }, season: { current: 1, total: 1 } }).text).toBe('3 / 12')
  })
  it('formats dates in UTC', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate('2024-03-05T00:00:00Z')).toBe('05 Mar 2024')
  })
  it('says why nothing shows and what to undo', () => {
    const base = { total: 9, status: 'All', search: '', tag: '', smart: '', typesNarrowed: false, week: false }
    const does = more => emptyReason({ ...base, ...more }).action.does
    expect(does({ total: 0 })).toBe('archive')
    expect(does({ search: 'xyz', tag: 'cosy' })).toBe('search')
    expect(does({ tag: 'cosy' })).toBe('tag')
    expect(does({ smart: 'Short ones' })).toBe('smart')
    expect(does({ typesNarrowed: true })).toBe('types')
    expect(does({ week: true, doing: 'Watching' })).toBe('status')
    expect(emptyReason({ ...base, week: true, doing: 'Reading' }).text).toContain('you’re reading or plan to read')
    expect(emptyReason({ ...base, status: 'On Hold' }).title).toBe('Nothing under On Hold')
  })
})
