import { describe, it, expect } from 'vitest'
import { formatRuntime, pickStaff } from '../info/infoUtil'
import { buildForm, applyStatus, formFieldError } from '../entry/entryForm'

describe('Info page helpers', () => {
  it('writes the running time', () => {
    expect(formatRuntime(24, 'Series')).toBe('24m/ep')
    expect(formatRuntime(110, 'Movie')).toBe('110m')
    expect(formatRuntime(0, 'Movie')).toBeNull()
  })
  it('picks staff by base role', () => {
    const staff = pickStaff({ staff: { edges: [{ role: 'Script (eps 1-3)' }, { role: 'Key Animation' }, { role: 'Director' }] } })
    expect(staff.map(e => e.role)).toEqual(['Script (eps 1-3)', 'Director'])
    expect(pickStaff({})).toEqual([])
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
