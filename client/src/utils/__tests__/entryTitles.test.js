import { describe, it, expect } from 'vitest'
import { entryTitles, entryMatchesQuery } from '../entryTitles'

describe('entryTitles', () => {
  it('collects every stored name once', () => {
    const e = { title: 'Shingeki no Kyojin', englishTitle: 'Attack on Titan', synonyms: ['AoT', 'Attack on Titan'], altTitles: [null, ''] }
    expect(entryTitles(e)).toEqual(['Shingeki no Kyojin', 'Attack on Titan', 'AoT'])
    expect(entryTitles(null)).toEqual([])
  })
})

describe('entryMatchesQuery', () => {
  const aot = { title: 'Shingeki no Kyojin', englishTitle: 'Attack on Titan' }
  it('matches alternative titles, word order, typos and initials', () => {
    expect(entryMatchesQuery(aot, 'titan attack')).toBe(true)
    expect(entryMatchesQuery(aot, 'atack on titan')).toBe(true)
    expect(entryMatchesQuery(aot, 'aot')).toBe(true)
    expect(entryMatchesQuery({ title: 'Pokémon' }, 'pokemon')).toBe(true)
    expect(entryMatchesQuery({ title: 'Re:Zero' }, 're zero')).toBe(true)
  })
  it('rejects unrelated titles and passes an empty query', () => {
    expect(entryMatchesQuery(aot, 'naruto')).toBe(false)
    expect(entryMatchesQuery(aot, '  ')).toBe(true)
  })
})
