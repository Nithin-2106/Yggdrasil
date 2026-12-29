import { describe, it, expect } from 'vitest'
import { readTypes, toggleTypeParam, weekListPath, isWeekParam } from '../listFilters'

const ALL = ['Manga', 'Manhwa', 'Manhua']

describe('My List’s URL filters', () => {
  it('reads types, dropping unknown ones', () => {
    expect([readTypes(null, ALL), readTypes('Manhua,x,Manga', ALL), readTypes('none', ALL)]).toEqual([ALL, ['Manga', 'Manhua'], []])
  })
  it('switches a type on and off', () => {
    expect(toggleTypeParam('Manga', ALL, ALL)).toBe('Manhwa,Manhua')
    expect(toggleTypeParam('Manga', ['Manga'], ALL)).toBe('none')
    expect(toggleTypeParam('Manga', ['Manhwa', 'Manhua'], ALL)).toBeNull()
  })
  it('links This Week to both of its statuses', () => {
    const q = new URL(weekListPath('drama'), 'http://x').searchParams
    expect([q.get('page'), isWeekParam(q.get('status'), 'drama'), isWeekParam('Watching', 'drama')]).toEqual(['My List', true, false])
  })
})
