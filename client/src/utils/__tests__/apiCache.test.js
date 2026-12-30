import { describe, it, expect, vi } from 'vitest'
import { withCache, Uncached } from '../apiCache'

describe('withCache', () => {
  it('refetches for a second caller when the shared request was cancelled', async () => {
    const abort = Object.assign(new Error('canceled'), { name: 'CanceledError' })
    const first = vi.fn().mockRejectedValue(abort)
    const second = vi.fn().mockResolvedValue('fresh')
    const a = withCache('t:abort', 60_000, first)
    const b = withCache('t:abort', 60_000, second)
    await expect(a).rejects.toThrow('canceled')
    expect(await b).toBe('fresh')
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('returns the cached value without calling fn again', async () => {
    const fn = vi.fn().mockResolvedValue('first')
    expect(await withCache('t:hit', 60_000, fn)).toBe('first')
    expect(await withCache('t:hit', 60_000, fn)).toBe('first')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('dedupes concurrent calls for the same key', async () => {
    let resolve
    const fn = vi.fn(() => new Promise(r => { resolve = r }))
    const a = withCache('t:dedupe', 60_000, fn)
    const b = withCache('t:dedupe', 60_000, fn)
    resolve('v')
    expect(await a).toBe('v')
    expect(await b).toBe('v')
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('expires entries after the TTL', async () => {
    vi.useFakeTimers()
    try {
      const fn = vi.fn().mockResolvedValueOnce('old').mockResolvedValueOnce('new')
      expect(await withCache('t:ttl', 1000, fn)).toBe('old')
      vi.advanceTimersByTime(1001)
      expect(await withCache('t:ttl', 1000, fn)).toBe('new')
    } finally {
      vi.useRealTimers()
    }
  })

  it('returns an Uncached value without caching it', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Uncached([]))
      .mockResolvedValueOnce(['result'])
    expect(await withCache('t:uncached', 60_000, fn)).toEqual([])
    expect(await withCache('t:uncached', 60_000, fn)).toEqual(['result'])
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('does not cache real errors', async () => {
    const fn = vi.fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce('ok')
    await expect(withCache('t:error', 60_000, fn)).rejects.toThrow('boom')
    expect(await withCache('t:error', 60_000, fn)).toBe('ok')
  })
})

describe('withCache({ persist: true })', () => {
  function fakeStorage() {
    const map = new Map()
    return {
      get length() { return map.size },
      key: i => [...map.keys()][i] ?? null,
      getItem: k => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => { map.set(k, String(v)) },
      removeItem: k => { map.delete(k) },
      map,
    }
  }

  it('reads a value saved by an earlier page load', async () => {
    const store = fakeStorage()
    vi.stubGlobal('window', { localStorage: store })
    try {
      store.setItem('ygg:cache:v1:t:persist-read', JSON.stringify({ value: ['saved'], expiresAt: Date.now() + 60_000 }))
      const fn = vi.fn().mockResolvedValue(['network'])
      expect(await withCache('t:persist-read', 60_000, fn, { persist: true })).toEqual(['saved'])
      expect(fn).not.toHaveBeenCalled()
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('hands out one that ran out lately, and fetches the new one for next time', async () => {
    const store = fakeStorage()
    vi.stubGlobal('window', { localStorage: store })
    try {
      store.setItem('ygg:cache:v1:t:persist-late', JSON.stringify({ value: ['late'], expiresAt: Date.now() - 1 }))
      const fn = vi.fn().mockResolvedValue(['fresh'])
      expect(await withCache('t:persist-late', 60_000, fn, { persist: true, early: true })).toEqual(['late'])
      await vi.waitFor(() => expect(JSON.parse(store.getItem('ygg:cache:v1:t:persist-late')).value).toEqual(['fresh']))
      expect(await withCache('t:persist-late', 60_000, fn, { persist: true, early: true })).toEqual(['fresh'])
      expect(fn).toHaveBeenCalledTimes(1)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('saves fresh results and waits for them when the old ones are over a day late', async () => {
    const store = fakeStorage()
    vi.stubGlobal('window', { localStorage: store })
    try {
      store.setItem('ygg:cache:v1:t:persist-old', JSON.stringify({ value: ['stale'], expiresAt: Date.now() - 25 * 60 * 60 * 1000 }))
      const fn = vi.fn().mockResolvedValue(['fresh'])
      expect(await withCache('t:persist-old', 60_000, fn, { persist: true, early: true })).toEqual(['fresh'])
      expect(JSON.parse(store.getItem('ygg:cache:v1:t:persist-old')).value).toEqual(['fresh'])
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('never saves Uncached failures, and skips storage without persist', async () => {
    const store = fakeStorage()
    vi.stubGlobal('window', { localStorage: store })
    try {
      await withCache('t:persist-fail', 60_000, () => Promise.reject(new Uncached([])), { persist: true })
      await withCache('t:not-persisted', 60_000, () => Promise.resolve('x'))
      expect(store.map.size).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  it('keeps working when storage throws', async () => {
    vi.stubGlobal('window', { localStorage: { get length() { return 0 }, key: () => null, getItem: () => { throw new Error('denied') }, setItem: () => { throw new Error('full') }, removeItem: () => {} } })
    try {
      expect(await withCache('t:persist-broken', 60_000, () => Promise.resolve('ok'), { persist: true })).toBe('ok')
    } finally {
      vi.unstubAllGlobals()
    }
  })
})
