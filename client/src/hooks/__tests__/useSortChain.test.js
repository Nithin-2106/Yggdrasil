import { describe, it, expect } from 'vitest'
import { parseSortChain, formatSortChain, compareByChain, toggleChain, chainToBuildOn } from '../useSortChain'

const KEYS = new Set(['country', 'rating', 'title', 'year'])

describe('sort chains', () => {
  it('parses and formats the URL form', () => {
    const chain = parseSortChain('country.asc,rating.desc,bogus.asc,country.desc', KEYS)
    expect(chain).toEqual([{ key: 'country', dir: 'asc' }, { key: 'rating', dir: 'desc' }])
    expect(formatSortChain(chain)).toBe('country.asc,rating.desc')
  })

  it('sorts by country, then best score within each country', () => {
    const rows = [
      { title: 'B', country: 'Korea', rating: 7 },
      { title: 'A', country: 'China', rating: 9 },
      { title: 'C', country: 'Korea', rating: 9 },
      { title: 'D', country: 'China', rating: null },
      { title: 'E', country: 'China', rating: 6 },
    ]
    const cmp = compareByChain([{ key: 'country', dir: 'asc' }, { key: 'rating', dir: 'desc' }], (e, k) => e[k], (a, b) => a.title.localeCompare(b.title))
    expect(rows.sort(cmp).map(r => r.title)).toEqual(['A', 'E', 'D', 'C', 'B'])
  })

  it('keeps empty values last in either direction', () => {
    const rows = [{ t: 'x', y: null }, { t: 'a', y: 2001 }, { t: 'b', y: 1999 }]
    const asc = compareByChain([{ key: 'y', dir: 'asc' }], (e, k) => e[k])
    const desc = compareByChain([{ key: 'y', dir: 'desc' }], (e, k) => e[k])
    expect(rows.slice().sort(asc).map(r => r.t)).toEqual(['b', 'a', 'x'])
    expect(rows.slice().sort(desc).map(r => r.t)).toEqual(['a', 'b', 'x'])
  })
})

// A column cycles: sorted, reversed, not sorted. The URL behind the chain
// updates in a router transition, so the screen can show an older write
// while a newer one is already in the address bar; quick clicks must still
// each count.
describe('clicking one column repeatedly', () => {
  const KEYS_ALL = new Set(['createdAt', 'title', 'year'])
  const defaultDir = k => (k === 'title' ? 'asc' : 'desc')

  // A tiny router: `url` updates at once (history.replaceState), the
  // rendered chain only when `commit(text)` says so
  function makePage() {
    const page = { url: null, rendered: [], pending: null }
    page.click = key => {
      const next = toggleChain(chainToBuildOn(page.rendered, page.pending, page.url), key, defaultDir)
      const text = formatSortChain(next) || null
      page.pending = { next, text }
      page.url = text
    }
    page.commit = (text = page.url) => { page.rendered = parseSortChain(text, KEYS_ALL) }
    return page
  }
  const clicks = (page, key, n, settle = true) => Array.from({ length: n }, () => {
    page.click(key)
    if (settle) page.commit()
    return page.url
  })

  it('sorts, reverses, then stops sorting', () => {
    expect(clicks(makePage(), 'title', 4)).toEqual(['title.asc', 'title.desc', null, 'title.asc'])
    expect(clicks(makePage(), 'year', 4)).toEqual(['year.desc', 'year.asc', null, 'year.desc'])
  })

  it('works the same for the column the default order uses', () => {
    expect(clicks(makePage(), 'createdAt', 3)).toEqual(['createdAt.desc', 'createdAt.asc', null])
  })

  it('counts quick clicks the screen has not caught up with', () => {
    expect(clicks(makePage(), 'title', 3, false)).toEqual(['title.asc', 'title.desc', null])
    const page = makePage()
    page.click('title')
    page.click('title')
    page.commit('title.asc') // the transition commits the first write only
    page.click('title')
    expect(page.url).toBe(null)
  })

  it('takes only that column out of a longer sort', () => {
    const page = makePage()
    page.click('title'); page.click('year')
    expect(page.url).toBe('title.asc,year.desc')
    page.click('title')
    expect(page.url).toBe('title.desc,year.desc')
    page.click('title')
    expect(page.url).toBe('year.desc')
  })

  it('keeps the first column and drops the oldest tie-breaker past three', () => {
    const chain = ['a', 'b', 'c', 'd'].reduce((now, k) => toggleChain(now, k), [])
    expect(formatSortChain(chain)).toBe('a.desc,c.desc,d.desc')
  })

  it('a URL changed by someone else (Back, a link) wins over the last write', () => {
    const page = makePage()
    page.click('title')
    page.url = null; page.commit()  // navigated back to the default order
    page.click('year')
    expect(page.url).toBe('year.desc')
  })
})
