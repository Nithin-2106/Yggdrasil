import { describe, it, expect } from 'vitest'
import { pagesToRestore, appendNew, countByType, MAX_RESTORE_PAGES } from '../search/searchModel'

describe('Search helpers', () => {
  it('reopens between 1 and MAX_RESTORE_PAGES pages', () => {
    expect(pagesToRestore(new URLSearchParams(''))).toBe(1)
    expect(pagesToRestore(new URLSearchParams('pages=3'))).toBe(3)
    expect(pagesToRestore(new URLSearchParams('pages=-4'))).toBe(1)
    expect(pagesToRestore(new URLSearchParams('pages=999'))).toBe(MAX_RESTORE_PAGES)
  })

  it('appends only titles not already shown', () => {
    expect(appendNew([{ id: 1 }, { id: 2 }], [{ id: 2 }, { id: 3 }]).map(i => i.id)).toEqual([1, 2, 3])
  })

  it('counts results per type', () => {
    const results = [{ t: 'Manga' }, { t: 'Manhwa' }, { t: 'Manga' }]
    expect(countByType(results, i => i.t)).toEqual({ All: 3, Manga: 2, Manhwa: 1 })
  })
})
