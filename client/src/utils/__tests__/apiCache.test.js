import { describe, it, expect, vi } from 'vitest'
import { withCache, Uncached } from '../apiCache'

describe('withCache', () => {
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
