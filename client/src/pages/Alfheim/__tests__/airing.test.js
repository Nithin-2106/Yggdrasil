import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const ask = vi.hoisted(() => vi.fn())
vi.mock('../../../utils/anilistClient', async real => ({ ...(await real()), anilistFetchCached: ask }))
import { fetchAiring } from '../alfheimQueries'

const NOW = new Date(2026, 11, 29, 15).getTime()
const on = (mediaId, episode, hours) => ({ mediaId, episode, airingAt: NOW / 1000 + hours * 3600 })

describe('fetchAiring', () => {
  beforeEach(() => { vi.useFakeTimers({ now: NOW }); ask.mockReset() })
  afterEach(() => vi.useRealTimers())

  it('gives each title its episodes, the one out this morning included', async () => {
    ask.mockResolvedValue({
      week: { pageInfo: { hasNextPage: false }, airingSchedules: [on(1, 4, -5), on(2, 9, 20), null] },
      later: { airingSchedules: [on(1, 5, 170), on(3, 1, 400)] },
    })
    const map = await fetchAiring([3, 1, 2, 2, 0, NaN])
    expect([...map].map(([id, list]) => [id, list.map(e => e.episode)])).toEqual([[1, [4, 5]], [2, [9]], [3, [1]]])
    expect(map.get(1)[0].airingAt).toBe(NOW - 5 * 3600000)
    const { ids, from, to } = ask.mock.calls[0][1]
    expect(ids).toEqual([1, 2, 3])
    expect([from, to]).toEqual([new Date(2026, 11, 29).getTime() / 1000 - 1, new Date(2027, 0, 5).getTime() / 1000])
  })
  it('asks about a long list in one question, and on for a week of more than fifty', async () => {
    ask.mockResolvedValueOnce({ week: { pageInfo: { hasNextPage: true }, airingSchedules: [on(1, 1, 1)] }, later: { airingSchedules: [] } })
      .mockResolvedValueOnce({ week: { pageInfo: { hasNextPage: false }, airingSchedules: [on(1, 2, 90)] } })
    const map = await fetchAiring(Array.from({ length: 700 }, (_, i) => i + 1))
    expect(ask).toHaveBeenCalledTimes(2)
    expect(map.get(1)).toHaveLength(2)
  })
  it('asks nothing for nothing, and says so when AniList can’t be reached', async () => {
    expect((await fetchAiring([])).size).toBe(0)
    expect(ask).not.toHaveBeenCalled()
    ask.mockResolvedValue(null)
    await expect(fetchAiring([1])).rejects.toThrow()
  })
})
