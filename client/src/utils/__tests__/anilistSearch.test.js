import { describe, it, expect } from 'vitest'
import { detectMangaType, normaliseSearchQuery } from '../anilistSearch'

describe('detectMangaType', () => {
  it('classifies by country of origin', () => {
    expect(detectMangaType({ countryOfOrigin: 'JP' })).toBe('Manga')
    expect(detectMangaType({ countryOfOrigin: 'KR' })).toBe('Manhwa')
    expect(detectMangaType({ countryOfOrigin: 'CN' })).toBe('Manhua')
  })

  it('treats Taiwan and Hong Kong as manhua', () => {
    expect(detectMangaType({ countryOfOrigin: 'TW' })).toBe('Manhua')
    expect(detectMangaType({ countryOfOrigin: 'HK' })).toBe('Manhua')
  })

  it('falls back to Manga', () => {
    expect(detectMangaType({})).toBe('Manga')
    expect(detectMangaType({ countryOfOrigin: 'US' })).toBe('Manga')
  })
})

describe('normaliseSearchQuery', () => {
  it('trims, collapses spaces and lowercases', () => {
    expect(normaliseSearchQuery('  SOLO   Leveling ')).toBe('solo leveling')
    expect(normaliseSearchQuery(null)).toBe('')
  })
})
