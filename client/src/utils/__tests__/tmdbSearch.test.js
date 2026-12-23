import { describe, it, expect, vi, afterEach } from 'vitest'
import { normalizeSearchQuery, safeFetch } from '../tmdbSearch'
import { detectDramaType, BLOCKED_GENRES } from '../tmdbRules'

describe('detectDramaType', () => {
  it('classifies by origin country', () => {
    expect(detectDramaType({ origin_country: ['KR'] })).toBe('Kdrama')
    expect(detectDramaType({ origin_country: ['TW'] })).toBe('Cdrama')
    expect(detectDramaType({ origin_country: ['JP'] })).toBe('Jdrama')
  })

  it('falls back to original language', () => {
    expect(detectDramaType({ origin_country: ['SG'], original_language: 'zh' })).toBe('Cdrama')
    expect(detectDramaType({ origin_country: [], original_language: 'ko' })).toBe('Kdrama')
  })

  it('prefers original language over origin country for co-productions', () => {
    expect(detectDramaType({ origin_country: ['CN', 'KR'], original_language: 'ko' })).toBe('Kdrama')
    expect(detectDramaType({ origin_country: ['KR'], original_language: 'zh' })).toBe('Cdrama')
    expect(detectDramaType({ origin_country: ['CN'], original_language: 'cn' })).toBe('Cdrama')
    expect(detectDramaType({ origin_country: ['KR'], original_language: 'ja' })).toBe('Jdrama')
  })

  it('returns Drama when nothing matches', () => {
    expect(detectDramaType({ origin_country: ['US'], original_language: 'en' })).toBe('Drama')
  })
})

describe('BLOCKED_GENRES', () => {
  it('blocks non-drama genres but not Soap (10766)', () => {
    expect(BLOCKED_GENRES.has(10764)).toBe(true)
    expect(BLOCKED_GENRES.has(10766)).toBe(false)
  })
})

describe('normalizeSearchQuery', () => {
  it('trims, collapses whitespace and lowercases', () => {
    expect(normalizeSearchQuery('Goblin')).toBe('goblin')
    expect(normalizeSearchQuery('  goblin ')).toBe('goblin')
    expect(normalizeSearchQuery('Crash   Landing\tOn  You')).toBe('crash landing on you')
  })

  it('handles empty input', () => {
    expect(normalizeSearchQuery('   ')).toBe('')
    expect(normalizeSearchQuery(null)).toBe('')
  })
})

describe('safeFetch', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('resolves the JSON body', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => ({ id: 7 }) })))
    await expect(safeFetch('/x')).resolves.toEqual({ id: 7 })
  })

  it('rejects on an HTTP error', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 502, json: async () => ({}) })))
    await expect(safeFetch('/x')).rejects.toThrow('HTTP 502')
  })

  it('times out a stalled request', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('fetch', vi.fn((url, { signal }) => new Promise((_, reject) => {
      signal.addEventListener('abort', () => {
        const err = new Error('aborted')
        err.name = 'AbortError'
        reject(err)
      })
    })))
    const pending = expect(safeFetch('/x', 8000)).rejects.toThrow('Request timed out')
    await vi.advanceTimersByTimeAsync(8000)
    await pending
  })
})
