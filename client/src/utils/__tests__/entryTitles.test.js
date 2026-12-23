import { describe, it, expect } from 'vitest'
import { entryMatchesQuery } from '../entryTitles'

describe('entryMatchesQuery', () => {
  const aot = { title: 'Attack on Titan' }
  it('matches word order, typos, initials and accents', () => {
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
