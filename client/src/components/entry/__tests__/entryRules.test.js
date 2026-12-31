import { describe, it, expect } from 'vitest'
import { anilistForm, applyStatus, formError, keepEdits } from '../entryRules'
import { applySeason } from '../../../pages/TmdbRealm/entry/entryForm'

const TODAY = '2026-12-19'
const base = { title: 'X', status: 'Plan to Watch', episodes: { current: 3, total: 16 }, dateStarted: null, dateCompleted: null }

describe('applyStatus', () => {
  it('ignores the current status', () => {
    expect(applyStatus(base, 'Plan to Watch', {}, TODAY)).toBe(base)
  })

  it('fills in Completed, and puts the old values back when left', () => {
    const auto = {}
    const done = applyStatus(base, 'Completed', auto, TODAY)
    expect(done).toMatchObject({ status: 'Completed', episodes: { current: 16, total: 16 }, dateCompleted: TODAY, dateStarted: TODAY })
    const back = applyStatus(done, 'Watching', auto, TODAY)
    // The restored start date is empty again, so Watching fills it
    expect(back).toMatchObject({ status: 'Watching', episodes: { current: 3, total: 16 }, dateCompleted: null, dateStarted: TODAY })
    // ...and trying Watching on leaves no start date behind
    expect(applyStatus(back, 'On Hold', auto, TODAY).dateStarted).toBeNull()
  })

  it('keeps what was edited after choosing Completed', () => {
    const auto = {}
    const done = applyStatus({ ...base, dateStarted: '2026-01-01' }, 'Completed', auto, TODAY)
    const edited = { ...done, dateCompleted: '2026-06-01', episodes: { current: 16, total: 20 } }
    expect(applyStatus(edited, 'On Hold', auto, TODAY)).toMatchObject({ dateCompleted: '2026-06-01', dateStarted: '2026-01-01', episodes: { current: 3, total: 20 } })
  })

  it('leaves nothing watched of a season picked while Completed', () => {
    const auto = {}
    const seasons = [{ season_number: 1, episode_count: 16 }, { season_number: 2, episode_count: 10 }]
    const done = applyStatus({ ...base, season: { current: 1 } }, 'Completed', auto, TODAY)
    const other = applySeason(done, 2, seasons, 26, false)
    expect(applyStatus(other, 'Watching', auto, TODAY).episodes).toEqual({ current: 0, total: 10 })
  })

  it('counts chapters the same way', () => {
    const auto = {}, start = { status: 'Reading', chapters: { current: 5.5, total: 40 }, dateStarted: '2024-01-01', dateCompleted: null }
    const done = applyStatus(start, 'Completed', auto, TODAY, 'chapters')
    expect(done).toMatchObject({ chapters: { current: 40, total: 40 }, dateStarted: '2024-01-01', dateCompleted: TODAY })
    expect(applyStatus(done, 'Reading', auto, TODAY, 'chapters')).toEqual(start)
    expect(applyStatus({ ...start, status: 'Plan to Read', dateStarted: null }, 'Reading', {}, TODAY, 'chapters').dateStarted).toBe(TODAY)
  })
})

describe('keepEdits', () => {
  it('puts only what was changed on top of the stored entry', () => {
    const stored = { ...base, _id: '1', rating: 6, review: 'old' }
    const kept = keepEdits({ ...base, review: 'new' }, base, stored)
    expect(kept).toEqual({ form: { ...stored, review: 'new' }, any: true })
    expect(keepEdits(base, base, stored)).toEqual({ form: stored, any: false })
  })

  it('never puts one season’s count on another season', () => {
    const from = { ...base, season: { current: 1, total: 3 } }
    const stored = { ...from, season: { current: 2, total: 3 }, episodes: { current: 3, total: 10 } }
    const done = { ...from, status: 'Completed', episodes: { current: 16, total: 16 } }
    expect(keepEdits(done, from, stored).form).toMatchObject({ status: 'Completed', season: { current: 1 }, episodes: { current: 16, total: 16 } })
    expect(keepEdits({ ...from, review: 'new' }, from, stored).form).toMatchObject({ season: { current: 2 }, episodes: { current: 3, total: 10 } })
  })
})

describe('formError', () => {
  it('checks the form before saving', () => {
    expect(formError({ ...base, title: ' ' })).toBe('Title is required')
    expect(formError({ ...base, episodes: { current: 17, total: 16 } })).toMatch(/more than the total/)
    expect(formError({ ...base, dateStarted: '2026-02-02', dateCompleted: '2026-02-01T00:00:00Z' })).toMatch(/before the start/)
    expect(formError(base, { platName: ' ', platUrl: 'https://x' })).toMatch(/platform a name/)
    expect(formError(base, { platName: 'Netflix' })).toBe('')
  })

  it('takes half chapters, but not half episodes', () => {
    const read = (current, total) => formError({ title: 'Solo', chapters: { current, total } }, { count: 'chapters' })
    expect(read(45.5, 60)).toBe('')
    expect(read(45.25, 60)).toMatch(/whole or half/)
    expect(read(-1, 60)).toMatch(/whole or half/)
    expect(read(1, 2.5)).toMatch(/Total chapters/)
    expect(read(30, 20)).toMatch(/Chapters read can’t be more/)
    expect(formError({ ...base, episodes: { current: 1.5, total: 16 } })).toMatch(/whole numbers/)
  })

  it('takes a total of 0 as not known', () => {
    expect(formError({ ...base, episodes: { current: 4, total: 0 } })).toBe('')
  })
})

describe('anilistForm', () => {
  const facts = { title: 'T', cover: 'https://s4.anilist.co/new.jpg', year: 2020, format: 'Series' }

  it('starts a new entry on the plan, with AniList’s total', () => {
    const anime = anilistForm(null, { id: 9, episodes: 12, genres: ['Drama'] }, facts, 'episodes')
    expect(anime).toMatchObject({ anilistId: 9, title: 'T', status: 'Plan to Watch', episodes: { current: 0, total: 12 }, genres: ['Drama'], rewatchCount: 0 })
    expect(anime).not.toHaveProperty('type')
    expect(anilistForm(null, { id: 9, chapters: 120 }, { ...facts, type: 'Manhwa' }, 'chapters')).toMatchObject({ status: 'Plan to Read', type: 'Manhwa', chapters: { current: 0, total: 120 }, rereadCount: 0 })
    expect(anilistForm(null, null, facts, 'chapters').anilistId).toBeNull()
  })

  it('refreshes a total unless already past it, and cleans tags', () => {
    const f = anilistForm({ episodes: { current: 3, total: null }, customTags: ['Cosy ', ''] }, { episodes: 24 }, facts, 'episodes')
    expect(f.episodes).toEqual({ current: 3, total: 24 })
    expect(f.customTags).toEqual(['cosy'])
    expect(anilistForm({ episodes: { current: 30, total: 20 } }, { episodes: 24 }, facts, 'episodes').episodes.total).toBe(20)
    expect(anilistForm({ chapters: { current: 210, total: null } }, { chapters: 200 }, facts, 'chapters').chapters.total).toBeNull()
  })

  it('refreshes AniList’s cover, never your own', () => {
    const cover = (coverImage, media = {}) => anilistForm({ coverImage }, media, facts, 'chapters').coverImage
    expect(cover('https://s4.anilist.co/old.jpg')).toBe(facts.cover)
    expect(cover('')).toBe(facts.cover)
    expect(cover('https://example.com/mine.jpg')).toBe('https://example.com/mine.jpg')
    expect(cover('https://s4.anilist.co/old.jpg', null)).toBe('https://s4.anilist.co/old.jpg')
  })
})
