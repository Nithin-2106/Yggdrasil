import { describe, it, expect } from 'vitest'
import { compareByChain } from '../../../hooks/useSortChain'
import {
  dirLabel, sortValue, tieBreak, emptyMessage, formatDate, getCountry, tableMinWidth,
  defaultDir, COLUMNS, NARROW_COLUMNS,
} from '../mylist/listConfig'

describe('My List sort values', () => {
  it('reads each column, null when the entry has none', () => {
    const d = {
      title: '  Signal ', type: 'Kdrama', status: 'Completed', rating: 9, rewatchCount: 2, year: 2016,
      createdAt: '2026-01-02T00:00:00Z', format: 'Series', episodes: { current: 8, total: 16 },
    }
    expect(sortValue(d, 'title')).toBe('Signal')
    expect(sortValue(d, 'country')).toBe('Korea')
    expect(sortValue(d, 'status')).toBe(2) // its place in the tabs
    expect(sortValue(d, 'rating')).toBe(9)
    expect(sortValue(d, 'progress')).toBe(0.5)
    expect(sortValue(d, 'updatedAt')).toBe(new Date('2026-01-02T00:00:00Z').getTime())
    expect(sortValue({}, 'title')).toBeNull()
    expect(sortValue({ type: 'Drama' }, 'country')).toBeNull()
    expect(sortValue({ rewatchCount: 0 }, 'rewatchCount')).toBe(0)
    expect(sortValue({}, 'rewatchCount')).toBeNull()
  })

  it('treats films as Movie format with no episode progress', () => {
    const film = { tmdbKind: 'movie', episodes: { current: 1, total: 1 } }
    expect(sortValue(film, 'format')).toBe('Movie')
    expect(sortValue(film, 'progress')).toBeNull()
  })

  it('breaks ties by title, then the most recently added', () => {
    const list = [
      { title: 'b', createdAt: '2026-01-01' },
      { title: 'A', createdAt: '2026-01-01' },
      { title: 'a', createdAt: '2026-02-01' },
    ]
    expect([...list].sort(tieBreak).map(d => `${d.title}${d.createdAt.slice(5, 7)}`)).toEqual(['a02', 'A01', 'b01'])
  })

  it('sorts a chain with blanks last', () => {
    const list = [{ title: 'x', rating: null }, { title: 'y', rating: 7 }, { title: 'z', rating: 9 }]
    const sorted = [...list].sort(compareByChain([{ key: 'rating', dir: 'asc' }], sortValue, tieBreak))
    expect(sorted.map(d => d.title)).toEqual(['y', 'z', 'x'])
  })
})

describe('My List labels', () => {
  it('describes sort directions', () => {
    expect(dirLabel('title', 'asc')).toBe('A → Z')
    expect(dirLabel('status', 'desc')).toBe('Dropped first')
    expect(dirLabel('createdAt', 'desc')).toBe('newest first')
    expect(defaultDir('title')).toBe('asc')
    expect(defaultDir('rating')).toBe('desc')
  })

  it('words empty results', () => {
    expect(emptyMessage('All', 'xyz')).toBe('No results for "xyz"')
    expect(emptyMessage('All', 'xyz', true)).toBe('No results for "xyz" in the selected countries')
    expect(emptyMessage('Dropped', '', true)).toBe('Nothing under "Dropped" in the selected countries')
    expect(emptyMessage('All', '')).toBe('No entries yet in this realm')
    expect(emptyMessage('On Hold', '')).toBe('Nothing under "On Hold" yet')
  })

  it('formats dates in UTC and countries by type', () => {
    expect(formatDate('2026-03-05T00:00:00Z')).toBe('05 Mar 2026')
    expect(formatDate(null)).toBe('—')
    expect(getCountry({ type: 'Jdrama' })).toBe('Japan')
    expect(getCountry({ type: 'Drama' })).toBe('—')
  })

  it('sizes the table from its columns', () => {
    expect(tableMinWidth([{ width: 48 }, { width: 'auto' }])).toBe(278)
    expect(NARROW_COLUMNS.length).toBe(COLUMNS.length - 3)
  })
})
