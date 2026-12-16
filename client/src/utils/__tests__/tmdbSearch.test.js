import { describe, it, expect } from 'vitest'
import { detectDramaType, BLOCKED_GENRES, normalizeSearchQuery } from '../tmdbSearch'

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
