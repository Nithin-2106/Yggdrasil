import { describe, expect, it } from 'vitest'
import { filmStory, hasStory, seasonStory } from '../tmdbStory'

const show = {
  id: 7, name: 'Signal', poster_path: '/p.jpg', episode_run_time: [60], next_episode_to_air: { season_number: 2, episode_number: 4 },
  seasons: [{ season_number: 0, episode_count: 3, name: 'Specials' }, { season_number: 1, episode_count: 16, name: 'Season 1', air_date: '2016-01-22' }, { season_number: 2, episode_count: 8, name: 'Season 2', air_date: '2026-01-05' }, { season_number: 3, episode_count: 0, name: 'Season 3', air_date: null }],
}

describe('stories from TMDB', () => {
  it('maps a show’s seasons, leaving out the specials', () => {
    const s = seasonStory(show, 'drama', '2026-01-20')
    expect(s.parts.map(([p]) => [p.season, p.out, p.ongoing, p.avail])).toEqual([[1, true, false, null], [2, true, true, 3], [3, false, false, null]])
  })
  it('maps a collection’s films in release order', () => {
    const s = filmStory({ name: 'Harry Potter Collection', parts: [
      { id: 2, title: 'Harry Potter and the Chamber of Secrets', release_date: '2002-11-13' },
      { id: 1, title: "Harry Potter and the Philosopher's Stone", release_date: '2001-11-16' },
      { id: 3, title: 'Harry Potter Again', release_date: '' },
    ] }, 'screen', 'Movie', { 2: 161 }, '2026-01-20')
    expect(s.name).toBe('Harry Potter')
    expect(s.parts.map(([p]) => [p.id, p.label, p.out])).toEqual([[1, "Philosopher's Stone", true], [2, 'Chamber of Secrets', true], [3, 'Again', false]])
    expect(s.parts[1][0].meta).toBe('Movie · 2002 · 2h 41m')
  })
  it('knows whether there is a story to map', () => {
    expect(hasStory(show, 'tv')).toBe(true)
    expect(hasStory({ seasons: show.seasons.slice(0, 2) }, 'tv')).toBe(false)
    expect(hasStory({ belongs_to_collection: { id: 1 } }, 'movie')).toBe(true)
  })
})
