import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const net = vi.hoisted(() => ({ tv: vi.fn(), get: vi.fn() }))
vi.mock('../../../utils/tmdbSearch', async real => ({ ...(await real()), fetchTvSlim: net.tv, safeFetch: net.get }))
import { fetchEpisodes, followedIds } from '../dashboard/airingEpisodes'

const NOW = new Date(2026, 11, 29, 15).getTime()
const ep = (n, air_date, season_number = 1) => ({ episode_number: n, air_date, season_number })
const seasons = [{ season_number: 1 }]

describe('a series’ next episodes', () => {
  beforeEach(() => { vi.useFakeTimers({ now: NOW }); net.tv.mockReset(); net.get.mockReset() })
  afterEach(() => vi.useRealTimers())

  it('are all of this week’s, not only the next', async () => {
    net.tv.mockResolvedValue({ seasons, last_episode_to_air: ep(7, '2026-12-29'), next_episode_to_air: ep(8, '2026-12-30') })
    net.get.mockResolvedValue({ episodes: [ep(5, '2026-12-27'), ep(6, '2026-12-28'), ep(7, '2026-12-29'), ep(8, '2026-12-30'), ep(9, '2027-01-03'), ep(10, null)] })
    expect((await fetchEpisodes(1)).map(e => e.ep)).toEqual([6, 7, 8, 9])
  })
  it('need no season when nothing is out this week, and do without one that can’t be read', async () => {
    net.tv.mockResolvedValue({ seasons, last_episode_to_air: ep(7, '2026-12-01'), next_episode_to_air: ep(8, '2027-02-01') })
    expect((await fetchEpisodes(2)).map(e => e.ep)).toEqual([8])
    expect(net.get).not.toHaveBeenCalled()
    net.tv.mockResolvedValue({ seasons, last_episode_to_air: null, next_episode_to_air: ep(1, '2026-12-31') })
    net.get.mockRejectedValue(new Error('down'))
    expect((await fetchEpisodes(3)).map(e => e.ep)).toEqual([1])
  })
  it('are asked for what you watch first, then what you planned last; never a film', () => {
    const e = (tmdbId, status, createdAt, tmdbKind = 'tv') => ({ tmdbId, status, createdAt, tmdbKind })
    expect(followedIds([e(1, 'Plan to Watch', '2026-01-01'), e(2, 'Plan to Watch', '2026-05-01'), e(3, 'Watching', '2025-01-01'), e(4, 'Completed', '2026-06-01'), e(5, 'Watching', '2026-01-01', 'movie')])).toEqual(['3', '2', '1'])
  })
})
