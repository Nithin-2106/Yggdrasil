import { describe, it, expect } from 'vitest'
import { formError, withStatus, buildInitialForm, buildDefaultForm, isWholeOrHalf, todayYMD } from '../entry/entryForm'

const ok = { title: 'Solo', chapters: { current: 10, total: 20 } }

describe('Entry form rules', () => {
  it('accepts whole and half chapters only', () => {
    expect(isWholeOrHalf(45)).toBe(true)
    expect(isWholeOrHalf(45.5)).toBe(true)
    expect(isWholeOrHalf(45.25)).toBe(false)
    expect(isWholeOrHalf(-1)).toBe(false)
  })

  it('says what stops a save', () => {
    expect(formError(ok)).toBe('')
    expect(formError({ ...ok, title: ' ' })).toBe('Title is required')
    expect(formError({ ...ok, chapters: { current: 1.3 } })).toMatch(/whole or half/)
    expect(formError({ ...ok, chapters: { current: 1, total: 2.5 } })).toMatch(/Total chapters/)
    expect(formError({ ...ok, chapters: { current: 30, total: 20 } })).toMatch(/more than the total/)
    expect(formError({ ...ok, dateStarted: '2024-05-02', dateCompleted: '2024-05-01T00:00:00Z' })).toMatch(/before the start/)
  })

  it('fills in progress and dates for Completed and Reading, keeping dates already set', () => {
    const f = { status: 'Plan to Read', chapters: { current: 3, total: 50 }, dateStarted: '2024-01-01', dateCompleted: null }
    expect(withStatus(f, 'Completed', '2024-06-01')).toMatchObject({
      status: 'Completed', chapters: { current: 50, total: 50 }, dateStarted: '2024-01-01', dateCompleted: '2024-06-01',
    })
    expect(withStatus({ ...f, dateStarted: null }, 'Reading', '2024-06-01').dateStarted).toBe('2024-06-01')
    expect(withStatus(f, 'Dropped', '2024-06-01')).toEqual({ ...f, status: 'Dropped' })
    // Trying Completed on and going back leaves nothing behind
    const start = { status: 'Reading', chapters: { current: 5, total: 40 }, dateStarted: '2024-01-01', dateCompleted: null }
    const auto = {}
    const done = withStatus(start, 'Completed', '2024-06-01', auto)
    expect(done.chapters.current).toBe(40)
    expect(withStatus(done, 'Reading', '2024-06-01', auto)).toEqual(start)
    expect(todayYMD()).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it('starts a new entry as Plan to Read', () => {
    const d = buildDefaultForm({ id: 9, chapters: 120, genres: ['Action'] }, { title: 'T', cover: 'c', type: 'Manhwa', format: 'Series', year: 2020 })
    expect(d).toMatchObject({ anilistId: 9, title: 'T', status: 'Plan to Read', chapters: { current: 0, total: 120 }, genres: ['Action'] })
    expect(buildInitialForm(null, null, { title: 'T' }).anilistId).toBeNull()
  })

  it('refreshes an existing entry’s total and AniList cover, never a custom one', () => {
    const fresh = { chapters: 200, coverImage: { extraLarge: 'https://s4.anilist.co/new.jpg' } }
    const stored = { title: 'S', chapters: { current: 150, total: 180 }, coverImage: 'https://s4.anilist.co/old.jpg' }
    expect(buildInitialForm(stored, fresh, {})).toMatchObject({ chapters: { current: 150, total: 200 }, coverImage: 'https://s4.anilist.co/new.jpg' })
    // Already past AniList's total: the stored one stays
    expect(buildInitialForm({ ...stored, chapters: { current: 210, total: null } }, fresh, {}).chapters.total).toBeNull()
    const custom = { ...stored, coverImage: 'https://example.com/mine.jpg' }
    expect(buildInitialForm(custom, fresh, {}).coverImage).toBe('https://example.com/mine.jpg')
  })
})
