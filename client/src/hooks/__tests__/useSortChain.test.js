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

// Regression: clicking one column header again and again must keep flipping
// it. The URL behind the chain updates in a router transition, so the screen
// can show an older write while a newer one is already in the address bar;
// the third click used to build on the screen's (older) chain and re-write
// the second click's direction, so the column "stopped" reversing.
describe('clicking one column repeatedly', () => {
  const DEFAULT = [{ key: 'createdAt', dir: 'desc' }]
  const opts = { defaultChain: DEFAULT, defaultDir: k => (k === 'title' ? 'asc' : 'desc') }

  // A tiny router: `url` updates at once (history.replaceState), the
  // rendered chain only when `commit(text)` says so
  function makePage() {
    const page = { url: null, rendered: DEFAULT, pending: null }
    page.click = key => {
      const next = toggleChain(chainToBuildOn(page.rendered, page.pending, page.url), key, opts)
      const text = formatSortChain(next) === formatSortChain(DEFAULT) ? null : formatSortChain(next)
      page.pending = { next, text }
      page.url = text
    }
    page.commit = (text = page.url) => { page.rendered = text ? parseSortChain(text, KEYS_ALL) : DEFAULT }
    return page
  }
  const KEYS_ALL = new Set(['createdAt', 'title', 'year'])

  it('flips asc ↔ desc on every click, forever', () => {
    let chain = DEFAULT
    const seen = []
    for (let i = 0; i < 8; i++) {
      chain = toggleChain(chain, 'title', opts)
      seen.push(formatSortChain(chain))
    }
    expect(seen).toEqual(['title.asc', 'title.desc', 'title.asc', 'title.desc', 'title.asc', 'title.desc', 'title.asc', 'title.desc'])
  })

  it('the third quick click still reverses, even when the screen shows an older write', () => {
    const page = makePage()
    page.click('title')           // → title.asc
    page.click('title')           // → title.desc (before the screen caught up)
    page.commit('title.asc')      // the transition commits the first write only
    page.click('title')           // must flip title.desc → title.asc
    expect(page.url).toBe('title.asc')
    page.commit()
    page.click('title')
    expect(page.url).toBe('title.desc')
  })

  it('slow clicks, with the screen up to date each time', () => {
    const page = makePage()
    const urls = []
    for (let i = 0; i < 5; i++) { page.click('year'); page.commit(); urls.push(page.url) }
    expect(urls).toEqual(['year.desc', 'year.asc', 'year.desc', 'year.asc', 'year.desc'])
  })

  it('the default column flips through the default and back', () => {
    const page = makePage()
    const urls = []
    for (let i = 0; i < 4; i++) { page.click('createdAt'); urls.push(page.url) }
    expect(urls).toEqual(['createdAt.asc', null, 'createdAt.asc', null])
  })

  it('a URL changed by someone else (Back, a link) wins over the last write', () => {
    const page = makePage()
    page.click('title')
    page.url = null; page.commit()  // navigated back to the default order
    page.click('year')
    expect(page.url).toBe('year.desc')
  })
})
