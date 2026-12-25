import { describe, it, expect } from 'vitest'
import { initialEntryForm, applyStatus, applySeason, formError, keepEdits, realSeasons, seasonCount } from '../entry/entryForm'

const TODAY = '2026-12-19'
const base = { title: 'X', status: 'Plan to Watch', episodes: { current: 3, total: 16 }, dateStarted: null, dateCompleted: null }

describe('initialEntryForm', () => {
  it('raises a stale episode total from fresher TMDB data', () => {
    const existing = { _id: '1', episodes: { current: 4, total: 8 } }
    expect(initialEntryForm({ existingEntry: existing, tmdb: { number_of_episodes: 16 } }).episodes).toEqual({ current: 4, total: 16 })
    expect(initialEntryForm({ existingEntry: existing, tmdb: { number_of_episodes: 6 } })).toBe(existing)
    const tracked = { ...existing, season: { current: 2 } }
    expect(initialEntryForm({ existingEntry: tracked, tmdb: { number_of_episodes: 40 } })).toBe(tracked)
  })

  it('starts a new multi-season show on season 1', () => {
    const tmdbSeasons = [{ season_number: 0, episode_count: 3 }, { season_number: 2, episode_count: 10 }, { season_number: 1, episode_count: 12 }]
    const f = initialEntryForm({
      existingEntry: null, tmdb: { id: 9, number_of_episodes: 22, genres: [{ name: 'Drama' }] }, tmdbSeasons,
      isFilm: false, entryKind: 'tv', title: 'T', poster: 'p', type: 'Kdrama', year: '2020',
    })
    expect(f).toMatchObject({ tmdbId: 9, season: { current: 1, total: 2 }, episodes: { current: 0, total: 12 }, year: 2020, genres: ['Drama'], format: 'Series' })
    const film = initialEntryForm({ existingEntry: null, tmdb: null, tmdbSeasons: null, isFilm: true, entryKind: 'movie', title: 'F', poster: '', type: 'Jdrama', year: null })
    expect(film).toMatchObject({ format: 'Movie', episodes: { current: 0, total: 1 }, season: { current: null, total: null }, year: null })
  })

  it('raises a tracked season to what TMDB lists now', () => {
    const existing = { _id: '1', season: { current: 2, total: 2 }, episodes: { current: 4, total: 6 } }
    const tmdbSeasons = [{ season_number: 1, episode_count: 16 }, { season_number: 2, episode_count: 10 }]
    expect(initialEntryForm({ existingEntry: existing, tmdb: { number_of_episodes: 26 }, tmdbSeasons }).episodes).toEqual({ current: 4, total: 10 })
  })

  it('counts only seasons that are out', () => {
    const seasons = [{ season_number: 0, air_date: '2020-01-01' }, { season_number: 1, air_date: '2020-01-01' }, { season_number: 2, episode_count: 8 }, { season_number: 3, air_date: '2099-01-01', episode_count: 8 }, { season_number: 4, episode_count: 0 }]
    expect(seasonCount(seasons)).toBe(2)
    expect(seasonCount(seasons, 3)).toBe(3)
  })

  it('orders real seasons', () => {
    expect(realSeasons([{ season_number: 2 }, { season_number: 0 }, { season_number: 1 }]).map(s => s.season_number)).toEqual([1, 2])
    expect(realSeasons(null)).toEqual([])
  })
})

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
})

describe('keepEdits', () => {
  it('puts only what was changed on top of the stored entry', () => {
    const stored = { ...base, _id: '1', rating: 6, review: 'old' }
    const kept = keepEdits({ ...base, review: 'new' }, base, stored)
    expect(kept).toEqual({ form: { ...stored, review: 'new' }, any: true })
    expect(keepEdits(base, base, stored)).toEqual({ form: stored, any: false })
  })
})

describe('applySeason', () => {
  const seasons = [{ season_number: 1, episode_count: 12 }, { season_number: 2, episode_count: 10 }]
  const f = { season: { current: 1, total: 2 }, episodes: { current: 5, total: 12 } }

  it('switches to a season, resetting watched unless typed', () => {
    expect(applySeason(f, 2, seasons, 22, false)).toMatchObject({ season: { current: 2, total: 2 }, episodes: { current: 0, total: 10 } })
    expect(applySeason(f, 2, seasons, 22, true).episodes.current).toBe(5)
    expect(applySeason(f, 1, seasons, 22, false)).toBe(f)
    const done = applySeason({ ...f, status: 'Completed' }, 2, seasons, 22, false)
    expect(done.episodes.current).toBe(done.episodes.total)
    // Back on the season it was saved with: its count returns
    const saved = { season: 1, current: 5 }
    const away = applySeason(f, 2, seasons, 22, false, saved)
    expect(away.episodes.current).toBe(0)
    expect(applySeason(away, 1, seasons, 22, false, saved).episodes.current).toBe(5)
  })

  it('uses the whole show total for "Whole show"', () => {
    expect(applySeason(f, null, seasons, 22, false).episodes.total).toBe(22)
    expect(applySeason(f, null, seasons, undefined, false).episodes.total).toBe(22) // summed
  })
})

describe('formError', () => {
  it('checks the form before saving', () => {
    expect(formError({ ...base, title: ' ' }, '', '')).toBe('Title is required')
    expect(formError({ ...base, episodes: { current: 17, total: 16 } }, '', '')).toMatch(/more than the total/)
    expect(formError({ ...base, dateStarted: '2026-02-02', dateCompleted: '2026-02-01T00:00:00Z' }, '', '')).toMatch(/before the start/)
    expect(formError(base, ' ', 'https://x')).toMatch(/platform a name/)
    expect(formError(base, 'Netflix', '')).toBe('')
  })
})
