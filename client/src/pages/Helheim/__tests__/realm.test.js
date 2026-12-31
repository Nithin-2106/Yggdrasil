import { beforeEach, describe, expect, it, vi } from 'vitest'
vi.mock('../Backdrop', () => ({ default: () => null }))
import { REALM_KEYS, REALM_META, infoHref } from '../../../components/featureTheme'
import { EROTIC, TMDB_REALMS, TMDB_RULES, isTmdbRealm } from '../../../utils/tmdbRules'
import { fetchCompare } from '../../../utils/compare'
import { BARRED, BL } from '../guard'
import { helheim } from '../realm'
import { helUrl } from '../requests'

const film = (id, more) => ({ id, title: `Film ${id}`, original_title: `Film ${id}`, overview: 'A widow keeps an inn.', original_language: 'ko', genre_ids: [18], poster_path: '/p.jpg', release_date: '2020-01-01', vote_count: 50, vote_average: 6, popularity: 5, ...more })
let asked, answer
beforeEach(() => {
  asked = []
  vi.stubGlobal('fetch', vi.fn(async url => {
    const q = Object.fromEntries(new URLSearchParams(url.split('?')[1]))
    asked.push(q)
    return { ok: true, json: async () => answer(q) }
  }))
})

describe('Helheim as a realm', () => {
  it('can be looked up by its key, and is met by nobody going through the realms', () => {
    expect(REALM_META.hel.name).toBe('Helheim')
    expect(isTmdbRealm('hel')).toBe(true)
    expect(isTmdbRealm('anime')).toBe(false)
    expect(infoHref('hel', 5, 'movie')).toBe('/helheim?page=Info&id=5&kind=movie')
    for (const all of [REALM_KEYS, TMDB_REALMS, Object.keys(REALM_META), Object.keys(TMDB_RULES)]) expect(all).not.toContain('hel')
  })

  it('asks for erotic titles without the school-age ones, and drops what slips through', async () => {
    const words = { 1: [{ id: EROTIC[0], name: 'softcore' }], 7: [{ id: EROTIC[0], name: 'softcore' }, { id: 999001, name: 'teenage love' }] }
    answer = q => {
      const id = /^movie\/(\d+)\/keywords$/.exec(q.path)?.[1]
      if (id === '8') throw new Error('offline')
      return id ? { keywords: words[id] || [] } : list
    }
    const list = ({ total_pages: 1, results: [film(1), film(7), film(8), film(2, { overview: 'A high school romance.' }), film(3, { adult: true }), film(4, { overview: '' }), film(5, { original_language: 'fr' }), film(6, { genre_ids: [16] })] })
    const { items } = await helheim.source.loadPage({ tab: 'popular', type: 'films', genre: '', year: '' }, null)
    expect(items.map(i => i.id)).toEqual([1])
    const q = asked[0]
    expect(q.with_keywords.split('|').map(Number)).toEqual(EROTIC)
    for (const id of [...BARRED, ...BL]) expect(q.without_keywords.split(',').map(Number)).toContain(id)
    await helheim.source.loadPage({ tab: 'popular', type: 'films', genre: '', year: '', lang: 'zh' }, null)
    expect(asked.filter(a => a.path === 'discover/movie')[1].with_original_language).toBe('zh|cn')
    expect(q.include_adult).toBe('false')
    expect(q.with_original_language).toBe('ko|zh|cn|ja|en')
    expect(q.without_genres.split(',')).toEqual(expect.arrayContaining(['16', '10770']))
  })

  it('finds only its own titles by name', async () => {
    const words = { 30: [{ id: EROTIC[0], name: 'softcore' }], 21: [{ id: EROTIC[0], name: 'softcore' }], 22: [{ id: 1, name: 'cooking' }], 23: [{ id: EROTIC[0], name: 'softcore' }, { id: BARRED[0], name: 'x' }] }
    answer = q => {
      if (q.path.startsWith('discover/')) return { total_pages: 1, results: q.path.endsWith('movie') ? [film(30, { title: 'Winter inn' })] : [] }
      const id = /^movie\/(\d+)\/keywords$/.exec(q.path)?.[1]
      if (id) return { keywords: words[id] }
      return { total_pages: 1, results: q.path === 'search/movie' ? [21, 22, 23].map(i => film(i, { title: `Inn ${i}`, vote_count: 1 })) : [] }
    }
    // (the best-known list is whole here, so nothing would be looked up: make it longer)
    const whole = answer
    answer = q => (q.path === 'discover/movie' ? { ...whole(q), total_pages: 99 } : whole(q))
    const { items, people } = await helheim.finder.find('inn')
    expect(items.map(i => i.id).sort()).toEqual([21, 30])
    expect(people).toEqual([])
  })
})

describe('compared titles', () => {
  it('refuses one that must stay out, however it was asked for', async () => {
    const page = (id, words) => ({ ...film(id), genres: [], keywords: { keywords: words }, recommendations: { results: [] } })
    answer = q => (q.path === 'movie/41' ? page(41, [{ id: EROTIC[0], name: 'softcore' }]) : page(42, [{ id: BARRED[0], name: 'x' }]))
    const [fine, out] = await fetchCompare('hel', [{ id: 41, kind: 'movie' }, { id: 42, kind: 'movie' }])
    expect(fine.error).toBeFalsy()
    expect(out).toEqual({ id: '42', kind: 'movie', error: true })
  })
})

it('sends the shared pages’ requests to Helheim’s own address', () => {
  expect(helUrl('/api/media/hel')).toBe('/api/hel/list')
  expect(helUrl('/api/media/hel/65a?x=1')).toBe('/api/hel/65a?x=1')
  expect(helUrl('/api/media/drama')).toBe('/api/media/drama')
  expect(helUrl('/api/media/helx')).toBe('/api/media/helx')
})
