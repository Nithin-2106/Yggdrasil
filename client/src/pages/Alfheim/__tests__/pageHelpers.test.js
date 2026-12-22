import { describe, it, expect } from 'vitest'
import {
  dirLabel, sortValue, tieBreak, tableMinWidth, formatDate, progressText, COLUMNS, NARROW_COLUMNS,
} from '../mylist/listConfig'
import { anilistDateToString, formatRuntime, relationTo, pickStaff, orderCharacters, sortTags } from '../info/infoUtil'
import { memoryKey, recall, remember, formatCounts } from '../search/searchUtil'
import { buildForm, applyStatus, formFieldError } from '../entry/entryForm'

describe('My List sorting', () => {
  it('describes each direction in words', () => {
    expect(dirLabel('title', 'asc')).toBe('A → Z')
    expect(dirLabel('createdAt', 'desc')).toBe('newest first')
    expect(dirLabel('rating', 'asc')).toBe('low → high')
  })
  it('gives null for missing values so they sort last', () => {
    expect(sortValue({ title: '  ' }, 'title')).toBeNull()
    expect(sortValue({ rating: 0 }, 'rating')).toBeNull()
    // Status is a tab, not a sort
    expect(sortValue({ status: 'Completed' }, 'status')).toBeNull()
    expect(sortValue({ episodes: { current: 0 } }, 'progress')).toBe(0)
    expect(sortValue({ createdAt: 'not a date' }, 'createdAt')).toBeNull()
    expect(sortValue({ createdAt: '2024-01-02T00:00:00Z' }, 'createdAt')).toBe(Date.UTC(2024, 0, 2))
  })
  it('breaks ties by title, then newest added', () => {
    const a = { title: 'Mob Psycho 2', createdAt: '2024-01-01' }
    const b = { title: 'mob psycho 10', createdAt: '2024-01-01' }
    expect(tieBreak(a, b)).toBeLessThan(0) // numeric: 2 before 10
    const older = { title: 'X', createdAt: '2023-01-01' }
    const newer = { title: 'X', createdAt: '2024-01-01' }
    expect(tieBreak(newer, older)).toBeLessThan(0)
  })
  it('sizes the table and formats cells', () => {
    expect(tableMinWidth([{ width: 48 }, { width: 'auto' }])).toBe(278)
    expect(NARROW_COLUMNS.length).toBe(COLUMNS.length - 3)
    expect(formatDate(null)).toBe('—')
    expect(formatDate('2024-03-05T00:00:00Z')).toBe('05 Mar 2024')
    expect(progressText({ current: 3, total: 12 })).toEqual({ text: '3 / 12', pct: 25 })
    expect(progressText({ current: 3 })).toEqual({ text: '3 / ?', pct: null })
    expect(progressText({ current: 0 })).toBeNull()
  })
})

describe('Info page helpers', () => {
  it('formats AniList dates and runtime', () => {
    expect(anilistDateToString(null)).toBeNull()
    expect(anilistDateToString({ year: 2019 })).toBe('2019')
    expect(formatRuntime(24, 'Series')).toBe('24m/ep')
    expect(formatRuntime(110, 'Movie')).toBe('110m')
    expect(formatRuntime(0, 'Movie')).toBeNull()
  })
  it('opens anime relations here and manga in Valhalla', () => {
    expect(relationTo({ id: 5, type: 'ANIME' })).toBe('/alfheim?page=Info&id=5')
    expect(relationTo({ id: 7, type: 'MANGA' })).toBe('/valhalla?page=Info&id=7')
    expect(relationTo({ id: 7, type: 'NOVEL' })).toBeNull()
    expect(relationTo(null)).toBeNull()
  })
  it('picks staff by base role, orders characters and tags', () => {
    const staff = pickStaff({ staff: { edges: [{ role: 'Script (eps 1-3)' }, { role: 'Key Animation' }, { role: 'Director' }] } })
    expect(staff.map(e => e.role)).toEqual(['Script (eps 1-3)', 'Director'])
    const chars = orderCharacters({ characters: { edges: [{ role: 'BACKGROUND' }, { role: 'MAIN' }, { role: 'SUPPORTING' }] } })
    expect(chars.map(e => e.role)).toEqual(['MAIN', 'SUPPORTING', 'BACKGROUND'])
    expect(sortTags({ tags: [{ name: 'a', rank: 10 }, { name: 'b', rank: 90 }, { name: 'c' }] }).map(t => t.name)).toEqual(['b', 'a', 'c'])
    expect(pickStaff({})).toEqual([])
  })
})

describe('Search helpers', () => {
  it('remembers recent searches by normalised query, oldest dropped first', () => {
    expect(memoryKey('  Attack   on Titan ')).toBe('attack on titan')
    expect(recall('')).toBeNull()
    for (let i = 0; i < 7; i++) remember({ query: `q${i}`, results: [i] })
    expect(recall('q0')).toBeNull() // only the last six are kept
    expect(recall(' Q6 ').results).toEqual([6])
  })
  it('counts results per format', () => {
    expect(formatCounts([{ format: 'TV' }, { format: 'MOVIE' }, { format: 'ONA' }])).toEqual({ All: 3, Series: 2, Movie: 1 })
  })
})

describe('Entry form rules', () => {
  const fallback = { title: 'T', cover: 'c.jpg', format: 'Series', year: 2020 }
  it('starts a new entry as Plan to Watch with AniList totals', () => {
    const f = buildForm(null, { id: 9, episodes: 12, genres: ['Drama'] }, fallback)
    expect(f).toMatchObject({ anilistId: 9, title: 'T', status: 'Plan to Watch', episodes: { current: 0, total: 12 }, genres: ['Drama'] })
  })
  it('refreshes a stale total unless already past it, and cleans tags', () => {
    const entry = { episodes: { current: 3, total: null }, customTags: ['Cosy ', ''] }
    const f = buildForm(entry, { episodes: 24 }, fallback)
    expect(f.episodes).toEqual({ current: 3, total: 24 })
    expect(f.customTags).toEqual(['cosy'])
    const past = buildForm({ episodes: { current: 30, total: 20 } }, { episodes: 24 }, fallback)
    expect(past.episodes.total).toBe(20)
  })
  it('fills dates on Completed and takes its own dates back out', () => {
    const auto = {}
    const form = { status: 'Plan to Watch', episodes: { current: 2, total: 12 }, dateStarted: null, dateCompleted: null }
    const done = applyStatus(form, 'Completed', auto, '2024-05-01')
    expect(done).toMatchObject({ episodes: { current: 12, total: 12 }, dateStarted: '2024-05-01', dateCompleted: '2024-05-01' })
    const back = applyStatus(done, 'On Hold', auto, '2024-05-01')
    expect(back.dateStarted).toBeNull()
    expect(back.dateCompleted).toBeNull()
    expect(back.episodes.current).toBe(2)
    // A date the user typed stays
    const typed = applyStatus({ ...form, dateStarted: '2024-01-01' }, 'Watching', {}, '2024-05-01')
    expect(typed.dateStarted).toBe('2024-01-01')
  })
  it('checks title, episodes and dates', () => {
    expect(formFieldError({ title: ' ' })).toBe('Title is required')
    expect(formFieldError({ title: 'T', episodes: { current: 5, total: 3 } })).toMatch(/more than the total/)
    expect(formFieldError({ title: 'T', dateStarted: '2024-05-02', dateCompleted: '2024-05-01T00:00:00Z' })).toMatch(/before the start/)
    expect(formFieldError({ title: 'T', episodes: { current: 3, total: 3 } })).toBe('')
  })
})
