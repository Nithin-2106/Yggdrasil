import { describe, it, expect } from 'vitest'
import { detectDramaType } from '../tmdbSearch'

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

  it('returns Drama when nothing matches', () => {
    expect(detectDramaType({ origin_country: ['US'], original_language: 'en' })).toBe('Drama')
  })
})
