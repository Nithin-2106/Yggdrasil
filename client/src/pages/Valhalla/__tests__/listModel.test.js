import { describe, it, expect } from 'vitest'
import {
  sortDirLabel, sortValue, tieBreak, progressParts, formatDate, sortAria, defaultDir, tableMinWidth, COLUMNS,
} from '../mylist/listModel'

describe('My List sort helpers', () => {
  it('starts text sorts A→Z and numbers/dates biggest first', () => {
    expect(defaultDir('title')).toBe('asc')
    expect(defaultDir('status')).toBe('asc')
    expect(defaultDir('rating')).toBe('desc')
    expect(defaultDir('createdAt')).toBe('desc')
  })

  it('names each direction in words', () => {
    expect(sortDirLabel('title', 'asc')).toBe('A → Z')
    expect(sortDirLabel('status', 'desc')).toBe('Dropped first')
    expect(sortDirLabel('rating', 'desc')).toBe('high → low')
    expect(sortDirLabel('updatedAt', 'asc')).toBe('oldest first')
    expect(sortDirLabel('behind', 'desc')).toBe('most first')
    expect(sortDirLabel('unknown', 'asc')).toBe('ascending')
  })

  it('gives missing values null so they sort last', () => {
    const m = { title: '  ', rating: 0, rereadCount: 0, year: '', chapters: { current: 0 }, status: 'Nope' }
    for (const key of ['title', 'rating', 'rereadCount', 'year', 'progress', 'status', 'dateCompleted', 'format']) {
      expect(sortValue(m, key, {})).toBeNull()
    }
  })

  it('reads the value each sort uses', () => {
    const m = {
      title: ' Solo ', rating: '8.5', rereadCount: 2, year: '2018', chapters: { current: 45.5 }, status: 'Completed',
      createdAt: '2024-01-02T00:00:00Z', format: 'Manhwa',
    }
    expect(sortValue(m, 'title')).toBe('Solo')
    expect(sortValue(m, 'rating')).toBe(8.5)
    expect(sortValue(m, 'rereadCount')).toBe(2)
    expect(sortValue(m, 'year')).toBe(2018)
    expect(sortValue(m, 'progress')).toBe(45.5)
    expect(sortValue(m, 'status')).toBe(2)
    expect(sortValue(m, 'createdAt')).toBe(Date.UTC(2024, 0, 2))
    // Never updated: falls back to the date added
    expect(sortValue(m, 'updatedAt')).toBe(Date.UTC(2024, 0, 2))
    expect(sortValue(m, 'format')).toBe('Manhwa')
  })

  it('counts chapters behind only for Reading entries with a known latest', () => {
    const m = { status: 'Reading', anilistId: 7, chapters: { current: 40 } }
    expect(sortValue(m, 'behind', { 7: { latest: 45 } })).toBe(5)
    expect(sortValue({ ...m, status: 'Completed' }, 'behind', { 7: { latest: 45 } })).toBeNull()
  })

  it('breaks ties by title, then newest added', () => {
    const a = { title: 'Alpha', createdAt: '2024-01-01' }
    const b = { title: 'alpha', createdAt: '2024-02-01' }
    expect(tieBreak(a, b)).toBeGreaterThan(0)
    expect(tieBreak({ title: 'Beta' }, { title: 'alpha' })).toBeGreaterThan(0)
  })

  it('says how a column is sorted for screen readers', () => {
    expect(sortAria('Title', 'title', [])).toBe('Sort by Title')
    expect(sortAria('Title', 'title', [{ key: 'title', dir: 'asc' }])).toBe('Title: sorted A → Z. Activate to reverse.')
    expect(sortAria('My Score', 'rating', [{ key: 'type', dir: 'asc' }, { key: 'rating', dir: 'desc' }]))
      .toBe('My Score: sorted high → low, level 2 of 2. Activate to reverse.')
  })
})

describe('My List display helpers', () => {
  it('splits progress into read, total and percent', () => {
    expect(progressParts({ chapters: { current: 0 } })).toBeNull()
    expect(progressParts({ chapters: { current: 12 } })).toEqual({ cur: 12, total: null, pct: null })
    expect(progressParts({ chapters: { current: 30, total: 120 } })).toEqual({ cur: 30, total: 120, pct: 25 })
    expect(progressParts({ chapters: { current: 130, total: 120 } }).pct).toBe(100)
  })

  it('formats stored dates in UTC', () => {
    expect(formatDate(null)).toBe('—')
    expect(formatDate('2024-03-05T00:00:00.000Z')).toBe('05 Mar 2024')
  })

  it('never squeezes the title column below 230px', () => {
    expect(tableMinWidth([{ width: 48 }, { width: 'auto' }])).toBe(278)
    expect(tableMinWidth(COLUMNS)).toBeGreaterThan(1000)
  })
})
