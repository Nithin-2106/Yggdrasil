import { describe, it, expect, vi, afterEach } from 'vitest'
import { rankLikely } from '../../../utils/searchRank'
import { countFilters, EPISODES, NO_FILTERS, openingView, passes, readSearch, sortItems, splitYear, spanOfYear, withSearch, yearChoices, yearOfSpan, yearSpan, yearWords } from '../searchModel'
import { discoverVariables } from '../anilistFinder'
import { finder as anime } from '../../../pages/Alfheim/catalogue'
import { createTmdbFinder, discoverParams } from '../../../pages/TmdbRealm/finder'
import { createTmdbSource } from '../../../pages/TmdbRealm/archiveSource'
import { ENGLISH, EROTIC } from '../../../utils/tmdbRules'

afterEach(() => vi.unstubAllGlobals())
const source = { typeGroups: [{ options: [{ value: 'all' }, { value: 'movie' }] }], genresFor: () => [{ value: 'Drama' }, { value: 'Comedy' }], isType: (i, v) => i.type === v, length: EPISODES }

describe('the years', () => {
  it('come as decades and single years, to two years ahead', () => {
    const [decades, years] = yearChoices(2026).map(g => g.options.map(o => o.value))
    expect(decades.slice(0, 3)).toEqual(['', '2020s', '2010s'])
    expect(years.slice(0, 3)).toEqual(['2028', '2027', '2026'])
    for (const y of [...decades, ...years]) expect(yearOfSpan(spanOfYear(y))).toBe(y)
    // An older link's span is none of them
    expect(yearOfSpan({ from: '2000', to: '2015' })).toBe('')
  })
  it('say what is chosen', () => {
    const say = (from, to) => yearWords({ from, to })
    expect([say('', ''), say('2000', ''), say('', '2015'), say('2000', '2015'), say('2020', '2020'), say('1990', '1999')]).toEqual(['Any year', '2000 and later', 'Up to 2015', '2000 to 2015', '2020', '1990s'])
  })
})

describe('the search address', () => {
  it('reads what is offered and drops the rest', () => {
    const v = readSearch(new URLSearchParams('q= dune &type=MOVIE&genre=Drama,Nope&status=running&from=1990&to=20x&score=7&length=13-26&mine=new&sort=az'), source)
    expect(v).toMatchObject({ q: 'dune', type: 'movie', genres: ['Drama'], status: 'running', from: '1990', to: '', score: '7', length: '13-26', mine: 'new', sort: 'az' })
    expect(countFilters(v)).toBe(7)
  })
  it('writes only what was chosen, and clears it all', () => {
    const p = withSearch(new URLSearchParams('page=Search&q=x&kind=movie'), { type: 'movie', genres: ['Drama', 'Comedy'], status: '' })
    expect(p.toString()).toBe('page=Search&q=x&type=movie&genre=Drama%2CComedy')
    expect(withSearch(p, NO_FILTERS).toString()).toBe('page=Search&q=x')
    const adult = readSearch(new URLSearchParams('adult=only'), source)
    expect([adult.adult, countFilters(adult), readSearch(new URLSearchParams('adult=no'), source).adult]).toEqual(['only', 1, ''])
  })
  it('knows a year typed after the title', () => {
    expect(splitYear('dune 2021', 2026)).toEqual({ text: 'dune', year: 2021 })
    expect(splitYear('blade runner 2049', 2026)).toEqual({ text: 'blade runner 2049', year: null })
    expect(yearSpan({ from: '2020', to: '2010' })).toEqual([2010, 2020])
  })
})

describe('the advanced choices', () => {
  const item = { type: 'movie', genres: ['Drama'], year: 2015, rating: 7.8, count: 16 }
  const ctx = { source, statusOf: () => null, runOf: () => 'finished', countOf: i => i.count }
  const ok = v => passes(item, { ...NO_FILTERS, ...v }, ctx)
  it('must all fit', () => {
    expect(ok({})).toBe(true)
    expect(ok({ type: 'movie', genres: ['Drama'], status: 'finished', from: '2010', to: '2016', score: '7', length: '13-26', mine: 'new' })).toBe(true)
    for (const v of [{ genres: ['Drama', 'Comedy'] }, { status: 'running' }, { from: '2016' }, { to: '2014' }, { score: '8' }, { length: '1-12' }, { length: '101-' }, { mine: 'mine' }]) expect(ok(v), JSON.stringify(v)).toBe(false)
  })
  it('leaves out what has no count when a length is asked for', () => {
    expect(passes({ ...item, count: null }, { ...NO_FILTERS, length: '1-12' }, ctx)).toBe(false)
  })
  it('sorts, with barely rated titles last', () => {
    const items = [{ title: 'B', rating: 9.9, trusted: false, fame: 1, date: '2001-01-01' }, { title: 'A', rating: 8, trusted: true, fame: 9, date: '1999-01-01' }]
    expect(sortItems(items, 'rated')[0].title).toBe('A')
    expect(sortItems(items, 'newest')[0].title).toBe('B')
    expect(sortItems(items, '')).toBe(items)
  })
})

describe('what was most likely meant', () => {
  const t = (name, fame, extra) => ({ names: [name], altNames: [], fame, place: 0.5, ...extra })
  const first = (q, items, o) => rankLikely(q, items, o)[0].item.names[0]
  it('lets a famous title pass an obscure one with a closer name', () => {
    expect(first('attack', [t('Attack!', 40), t('Attack on Titan', 900000)])).toBe('Attack on Titan')
  })
  it('still puts the exact name first among equals, and the typed year', () => {
    expect(first('naruto', [t('Boruto: Naruto Next Generations', 400000), t('Naruto', 450000)])).toBe('Naruto')
    expect(first('dune', [t('Dune', 9000, { year: 1984 }), t('Dune ', 8000, { year: 2021 })], { year: 2021 })).toBe('Dune ')
  })
  it('reads a year that is part of the name', () => {
    expect(first('wonder woman 1984', [t('Wonder Woman', 9000, { year: 2017 }), t('Wonder Woman 1984', 8000, { year: 2020 })], { year: 1984 })).toBe('Wonder Woman 1984')
  })
  it('opens on people only when a person was clearly meant', () => {
    const base = { titles: [1], characters: [], people: [1] }
    expect(openingView({ ...base, bestTitle: 300, bestPerson: { score: 1000, view: 'people' } })).toBe('people')
    expect(openingView({ ...base, bestTitle: 900, bestPerson: { score: 1000, view: 'people' } })).toBe('titles')
    expect(openingView({ ...base, titles: [], bestTitle: 0, bestPerson: { score: 0 } })).toBe('people')
  })
})

describe('AniList finder', () => {
  const m = id => ({ id, title: { english: `Zed ${id}` }, coverImage: { large: 'c' }, format: 'TV', popularity: 10, genres: [] })
  function mock() {
    const calls = []
    vi.stubGlobal('fetch', vi.fn(async (_url, init) => {
      const { variables: v } = JSON.parse(init.body)
      calls.push(v)
      const people = v.people && {
        c: { characters: [{ id: 1, name: { full: 'Seen' }, image: { large: 'x/1.jpg' }, media: { nodes: [{ title: {} }] } }, { id: 2, name: { full: 'Faceless' }, image: { large: 'x/default.jpg' }, media: { nodes: [{ title: {} }] } }] },
        s: { staff: [{ id: 3, name: { full: 'No picture' }, image: null, staffMedia: { nodes: [] } }] },
      }
      return { status: 200, ok: true, headers: { get: () => null }, json: async () => ({ data: { m: { pageInfo: { hasNextPage: v.page < 3 }, media: [m(v.page * 10), m(v.page * 10 + 1)] }, ...people } }) }
    }))
    return calls
  }
  it('reads every page, and leaves out people without a picture', async () => {
    const calls = mock()
    const r = await anime.find('zed every page')
    expect(calls.map(c => c.page)).toEqual([1, 2, 3])
    expect(r.items).toHaveLength(6)
    expect(r.characters.map(c => c.name)).toEqual(['Seen'])
    expect(r.people).toEqual([])
  })
  it('asks once for a picker', async () => {
    const calls = mock()
    const r = await anime.find('zed quick one', { quick: true })
    expect(calls).toHaveLength(2) // two titles found: one looser try, never more pages
    expect(calls.every(c => c.page === 1 && !c.people)).toBe(true)
    expect(r.characters).toEqual([])
  })
  it('turns the choices into AniList’s own', () => {
    const v = discoverVariables({ mediaType: 'ANIME' }, { ...NO_FILTERS, genres: ['Drama'], status: 'finished', from: '2000', to: '2010', score: '8', sort: 'rated' }, 3, 'no')
    expect(v).toMatchObject({ genres: ['Drama'], after: 19991231, before: 20110000, score: 79, p0: 3, p1: 4, adult: false })
  })
  it('asks for a length by episodes or chapters, without films', () => {
    expect(discoverVariables({ mediaType: 'ANIME' }, { ...NO_FILTERS, length: '13-26' }, 1, 'no')).toMatchObject({ epOver: 12, epUnder: 27, not: ['MUSIC', 'MOVIE'] })
    const long = discoverVariables({ mediaType: 'MANGA' }, { ...NO_FILTERS, length: '201-' }, 1, 'only')
    expect(long.chOver).toBe(200)
    expect(long).not.toHaveProperty('chUnder')
    expect(long.adult).toBe(true)
    expect(discoverVariables({ mediaType: 'MANGA' }, NO_FILTERS, 1, 'with')).not.toHaveProperty('adult')
  })
})

describe('TMDB finder', () => {
  const votes = { trusted: 100 }
  const src = createTmdbSource(ENGLISH, { path: '/jotunheim', typeLabel: t => t })
  it('reads series and films together, and leaves out people without a picture', async () => {
    const calls = []
    vi.stubGlobal('fetch', vi.fn(async url => {
      const p = new URL(url, 'http://x').searchParams, path = p.get('path')
      calls.push(`${path}:${p.get('page')}`)
      const film = path === 'search/movie', n = Number(p.get('page'))
      const results = path === 'search/person'
        ? [{ id: 1, name: 'Seen', profile_path: '/a.jpg', known_for: [] }, { id: 2, name: 'Unseen', profile_path: null, known_for: [] }]
        : [{ id: n, [film ? 'title' : 'name']: `Quill ${n}`, original_language: 'en', origin_country: ['US'], genre_ids: [18], poster_path: '/p.jpg', vote_count: 10 }]
      return { ok: true, json: async () => ({ results: n > 3 ? [] : results, total_pages: path === 'search/person' ? 1 : 3 }) }
    }))
    const r = await createTmdbFinder(ENGLISH, src, { votes }).find('quill')
    expect(r.items).toHaveLength(6)
    expect(new Set(r.items.map(i => i.kind))).toEqual(new Set(['tv', 'movie']))
    expect(r.people.map(p => p.name)).toEqual(['Seen'])
    expect(r.next).toBeNull()
  })
  it('tells 18+ titles by TMDB’s mark and by their keywords', async () => {
    const film = (id, x) => ({ id, title: `Raven ${id}`, original_language: 'en', genre_ids: [18], vote_count: 10, ...x })
    vi.stubGlobal('fetch', vi.fn(async url => {
      const p = new URL(url, 'http://x').searchParams, path = p.get('path')
      const body = path === 'search/movie' ? { results: [film(1), film(2, { adult: true }), film(3), film(4)].filter(f => !f.adult || p.get('include_adult') === 'true'), total_pages: 1 }
        : path === 'discover/movie' && p.get('page') === '1' ? { results: [film(3)] }
        : path.endsWith('/keywords') ? { keywords: path === 'movie/4/keywords' ? [{ id: EROTIC[0] }] : [] } : { results: [], total_pages: 1 }
      return { ok: true, json: async () => body }
    }))
    const finder = createTmdbFinder(ENGLISH, src, { votes }), ids = async adult => (await finder.find('raven', { adult })).items.map(i => i.id)
    expect(await ids('with')).toEqual([1, 2, 3, 4])
    expect(await ids('no')).toEqual([1, 4])
    expect(await ids('only')).toEqual([2, 3, 4])
    expect(discoverParams(src, votes, 'movie', NO_FILTERS, 'only')).toMatchObject({ include_adult: 'true', with_keywords: EROTIC.join('|') })
    expect(discoverParams(src, votes, 'tv', NO_FILTERS, 'no').without_keywords).toContain(EROTIC.join())
  })
  it('asks for no films when only running series fit', () => {
    expect(discoverParams(src, votes, 'movie', { ...NO_FILTERS, status: 'running' })).toBeNull()
    expect(discoverParams(src, votes, 'movie', { ...NO_FILTERS, length: '1-12' })).toBeNull()
    expect(discoverParams(src, votes, 'tv', { ...NO_FILTERS, status: 'finished', from: '2010', sort: 'rated' })).toMatchObject({ with_status: '3|4', 'first_air_date.gte': '2010-01-01', sort_by: 'vote_average.desc', 'vote_count.gte': 100 })
  })
})
