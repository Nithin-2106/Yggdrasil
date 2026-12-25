import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('axios', () => ({ default: { get: vi.fn() } }))
const axios = (await import('axios')).default
const { refreshMangaList, syncCachedEntry, changeCount, upsertCachedEntry, removeCachedEntry, liveCachedEntry } = await import('../listCache')

const user = { id: 'u' }
const entry = (id, more) => ({ _id: `e${id}`, anilistId: id, title: `T${id}`, updatedAt: 1, ...more })
const cached = id => liveCachedEntry({ _id: `e${id}`, missing: true })

describe('what the server says about one title', () => {
  beforeEach(async () => {
    axios.get.mockResolvedValue({ data: [entry(1), entry(2)] })
    await refreshMangaList(user, { fresh: true })
  })

  it('updates, adds and removes it in the shared list', () => {
    syncCachedEntry(user, 1, entry(1, { status: 'Reading', updatedAt: 2 }), changeCount())
    expect(cached(1).status).toBe('Reading')
    syncCachedEntry(user, 3, entry(3), changeCount())
    expect(cached(3).missing).toBeUndefined()
    syncCachedEntry(user, 2, null, changeCount())
    expect(cached(2).missing).toBe(true)
  })

  it('is dropped when the list changed since it was asked', () => {
    const since = changeCount()
    removeCachedEntry('e1')
    syncCachedEntry(user, 1, entry(1), since)
    expect(cached(1).missing).toBe(true)
    upsertCachedEntry(entry(1))
    syncCachedEntry({ id: 'someone else' }, 1, null, changeCount())
    expect(cached(1).missing).toBeUndefined()
  })
})
