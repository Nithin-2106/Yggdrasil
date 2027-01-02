import { describe, it, expect } from 'vitest'
import {
  bayes, fmtScore, entriesFor, creditKey, rankGroups, overview, creatorRanks, crowdSentence, crowdLean,
  lengthBand, eraOf, originOf, formatOf, sweetSpots, comfortModel, genreHref,
  blindSpots, headline, personHref,
} from '../tasteModel'
import { VIEWS, crowdModel, forYou, siteLeanings } from '../siteScores'
import { cleanRole, fromAniList, fromTmdb, pickTmdb } from '../tasteCredits'

const a = (id, rating, extra = {}) => ({ __type: 'anime', anilistId: id, title: `A${id}`, rating, status: 'Completed', ...extra })
const d = (id, rating, extra = {}) => ({ __type: 'drama', tmdbId: id, tmdbKind: 'tv', title: `D${id}`, rating, status: 'Completed', ...extra })

const headlineText = parts => parts.map(p => p.text ?? p.em).join('')

describe('basics', () => {
  it('weights an average toward the prior', () => {
    // two 10s with a prior of 7 and weight 2: (20 + 14) / 4
    expect(bayes(20, 2, 7)).toBe(8.5)
    expect(bayes(0, 0, 7)).toBe(7)
  })
  it('formats scores and lists', () => {
    expect(fmtScore(8)).toBe('8')
    expect(fmtScore(8.25)).toBe('8.3')
    expect(fmtScore(7.96)).toBe('8')
  })
  it('tags entries with their realm and builds credit keys', () => {
    const all = entriesFor({ anime: [{ anilistId: 1 }], manga: [{ anilistId: 2 }], drama: [{ tmdbId: 3, tmdbKind: 'movie' }] }, 'all')
    expect(all.map(creditKey)).toEqual(['anime:1', 'manga:2', 'drama:movie:3'])
    expect(entriesFor({ anime: null }, 'anime')).toEqual([])
    expect(creditKey({ __type: 'drama' })).toBe(null)
  })
  it('needs three rated titles', () => {
    expect(overview([a(1, 8), a(2, null), a(3, 6)]).enough).toBe(false)
    const ov = overview([a(1, 8), a(2, 7), a(3, 6)])
    expect(ov.enough).toBe(true)
    expect(ov.mean).toBe(7)
  })
})

describe('rankGroups', () => {
  it('drops groups under the minimum and ranks by weighted score', () => {
    const es = [a(1, 10, { g: ['x'] }), a(2, 10, { g: ['x'] }), a(3, 9, { g: ['y'] }), a(4, 9, { g: ['y'] }), a(5, 9, { g: ['y'] }), a(6, 9, { g: ['y'] }), a(7, 4, { g: ['z'] })]
    const rows = rankGroups(es, e => e.g.map(k => ({ key: k, label: k })), { prior: 7 })
    // z has one title; x: (20 + 14) / 4 = 8.5 beats y: (36 + 14) / 6 = 8.33
    expect(rows.map(r => r.key)).toEqual(['x', 'y'])
    const x = rows.find(r => r.key === 'x'), y = rows.find(r => r.key === 'y')
    expect(x.weighted).toBeCloseTo(8.5)
    expect(y.weighted).toBeCloseTo(50 / 6)
  })
  it('counts an entry once per group and ignores unrated', () => {
    const es = [a(1, 8, { g: ['x', 'x'] }), a(2, null, { g: ['x'] }), a(3, 6, { g: ['x'] })]
    const [row] = rankGroups(es, e => e.g.map(k => ({ key: k, label: k })), { prior: 7 })
    expect(row.n).toBe(2)
    expect(row.avg).toBe(7)
  })
})

describe('creators', () => {
  const credits = {
    'anime:1': { studios: [{ id: 4, name: 'Bones' }], people: [{ id: 9, name: 'Ito', role: 'Director' }], cast: [] },
    'anime:2': { studios: [{ id: 4, name: 'Bones' }], people: [{ id: 9, name: 'Ito', role: 'Director' }], cast: [] },
    'anime:3': { studios: [{ id: 5, name: 'Madhouse' }], people: [], cast: [] },
    'manga:7': { studios: [], people: [{ id: 9, name: 'Ito', role: 'Story & Art' }], cast: [] },
    'drama:tv:10': { studios: [], people: [{ id: 50, name: 'Kim', role: 'Director' }], cast: [{ id: 70, name: 'Lee', role: 'as Hero' }] },
    'drama:tv:11': { studios: [], people: [{ id: 50, name: 'Kim', role: 'Director' }], cast: [{ id: 70, name: 'Lee', role: 'as Hero' }] },
  }
  const es = [a(1, 9), a(2, 8), a(3, 10), { __type: 'manga', anilistId: 7, rating: 9, title: 'M7' }, d(10, 9), d(11, 7)]
  it('ranks studios, makers and cast with links to people', () => {
    const r = creatorRanks(es, credits, { prior: 8 })
    expect(r.studios.map(s => s.label)).toEqual(['Bones'])
    const ito = r.makers.find(m => m.label === 'Ito')
    expect(ito.n).toBe(3) // same AniList staff across anime and manga
    expect(ito.role).toBe('Director')
    expect(ito.href).toBe('/alfheim?page=Person&id=9')
    expect(r.cast[0]).toMatchObject({ label: 'Lee', n: 2, href: '/midgard?page=Person&id=70' })
  })
  it('person links per realm', () => {
    expect(personHref('manga', 3)).toBe('/valhalla?page=Person&id=3')
    expect(personHref('nope', 3)).toBe(null)
  })
})

describe('crowd', () => {
  const credits = { 'anime:1': { crowd: 8 }, 'anime:2': { crowd: 7 }, 'anime:3': { crowd: 8.5 }, 'anime:4': { crowd: 6 } }
  it('is not ready under three pairs', () => {
    expect(crowdModel([a(1, 9), a(2, 7)], credits).ready).toBe(false)
  })
  it('finds the offset and where you part', () => {
    const c = crowdModel([a(1, 9, { genres: ['Drama'] }), a(2, 7, { genres: ['Drama'] }), a(3, 6, { genres: ['Drama'] }), a(4, 8)], credits)
    expect(c.ready).toBe(true)
    expect(c.offset).toBeCloseTo((1 + 0 - 2.5 + 2) / 4)
    const seen = key => c.rows.filter(VIEWS.find(v => v.key === key).only).sort(VIEWS.find(v => v.key === key).order).map(r => r.e.anilistId)
    expect(seen('more')).toEqual([4, 1])
    expect(seen('less')).toEqual([3])
    expect(seen('split')).toEqual([])
    expect(c.agree).toBeCloseTo(0.5)
  })
  it('sets every site beside your scores, the closest to your taste first', () => {
    const tmdb = { 'drama:tv:1': { crowd: 8 }, 'drama:tv:2': { crowd: 8 }, 'drama:tv:3': { crowd: 8 }, 'screen:tv:1': { crowd: 9 } }
    const mdl = { 'tv:1': { score: 9 }, 'tv:2': { score: 8 }, 'tv:3': { score: 6.5 } }, imdb = { 'tv:1': 8.5, 'tv:2': 7.5 }
    const es = [d(1, 9), d(2, 7.5), d(3, 6.5), { ...d(1, 9), __type: 'screen' }]
    const c = crowdModel(es, tmdb, { imdb, mdl })
    expect(c.rows[0].scores).toEqual({ tmdb: 8, imdb: 8.5, mdl: 9 })
    expect(c.rows[0].crowd).toBeCloseTo(8.5)
    expect(c.rows[3].scores).toEqual({ tmdb: 9, imdb: 8.5 }) // MyDramaList is Midgard's only
    expect(c.sites.map(s => s.site)).toEqual(['mdl', 'imdb', 'tmdb'])
    expect(c.sites[0]).toMatchObject({ n: 3, near: 1 })
    expect(c.from).toEqual(['tmdb', 'imdb', 'mdl'])
    // (IMDb has too few in one realm to go by)
    expect(siteLeanings(es.slice(0, 2), tmdb, { imdb, mdl })).toEqual([])
  })
  it('turns a rating into yours', () => {
    expect(forYou(8.5, 0.4)).toBe(8.1)
    expect(forYou(9.8, -0.6)).toBe(10)
  })
  it('says how you compare', () => {
    expect(crowdSentence(0.1)).toMatch(/in step/)
    expect(crowdSentence(-0.24)).toMatch(/in step/)
    expect(crowdLean(-0.38)).toBe('harder') // shown as 0.4: says so
    expect(crowdLean(0.26)).toBe('kinder')
    expect(crowdSentence(0.6)).toBe('You score 0.6 higher than the crowd on average: generous with your praise.')
    expect(crowdSentence(-1)).toMatch(/^You score 1 lower/)
  })
})

describe('sweet spot', () => {
  it('bands lengths per realm and skips films', () => {
    expect(lengthBand(a(1, 8, { episodes: { total: 12 } })).label).toMatch(/^short anime/)
    expect(lengthBand(a(1, 8, { episodes: { total: 24 } })).label).toMatch(/^two-cour/)
    expect(lengthBand({ __type: 'manga', chapters: { total: null, current: 500 }, status: 'Completed' }).label).toMatch(/^marathon reads/)
    expect(lengthBand({ __type: 'manga', chapters: { total: null, current: 50 }, status: 'Reading' })).toBe(null)
    expect(lengthBand(d(1, 8, { tmdbKind: 'movie' }))).toBe(null)
  })
  it('reads era, format and origin', () => {
    expect(eraOf({ year: 1998 }).label).toBe('1990s')
    expect(eraOf({ year: 3000 })).toBe(null)
    expect(formatOf(a(1, 8, { format: 'Movie' })).label).toBe('anime films')
    expect(formatOf(d(1, 8, { tmdbKind: 'movie' })).label).toBe('live-action films')
    expect(originOf({ __type: 'manga', type: 'Manhwa' }).label).toBe('Korea')
    expect(originOf(d(1, 8, { type: 'Cdrama' })).label).toBe('China')
    expect(originOf(a(1, 8))).toBe(null)
  })
  it('names the best group only when there is something to compare', () => {
    const es = [
      a(1, 9, { episodes: { total: 12 }, year: 2015 }), a(2, 9, { episodes: { total: 12 }, year: 2016 }),
      a(3, 6, { episodes: { total: 24 }, year: 2017 }), a(4, 6, { episodes: { total: 24 }, year: 2018 }),
    ]
    const spots = sweetSpots(es)
    const len = spots.find(s => s.key === 'length')
    expect(len.best.label).toMatch(/^short anime/)
    expect(spots.find(s => s.key === 'era').best).toBe(null) // one decade only
  })
})

describe('comfort and blind spots', () => {
  it('lists repeat visits and moods above your average', () => {
    const es = [
      a(1, 9, { rewatchCount: 2, customTags: ['Cosy'] }), a(2, 8, { rewatchCount: 1, customTags: ['cosy '] }),
      a(3, 5, { customTags: ['grim'] }), a(4, 5, { customTags: ['grim'] }), { __type: 'manga', rating: 7, rereadCount: 3, title: 'M' },
    ]
    const c = comfortModel(es)
    expect(c.rewatched.map(e => e.title)).toEqual(['M', 'A1', 'A2'])
    expect(c.tags.map(t => t.label)).toEqual(['cosy'])
  })
  it('links the Archive by genre per realm', () => {
    expect(genreHref('anime', 'Slice of Life')).toBe('/alfheim?page=Archive&genre=Slice+of+Life')
    expect(genreHref('manga', 'Romance')).toBe('/valhalla?page=Archive&genre=Romance')
    // Drama lists carry TMDB's genre names
    expect(genreHref('drama', 'Mystery')).toBe('/midgard?page=Archive&genre=Mystery')
    expect(genreHref('drama', 'Action & Adventure')).toBe('/midgard?page=Archive&genre=Action')
    expect(genreHref('drama', 'Science Fiction')).toBe('/midgard?page=Archive&genre=Sci-Fi')
    expect(genreHref('drama', 'Western')).toBe(null)
    expect(genreHref('anime', 'Hentai')).toBe(null)
  })
  it('finds barely-tried genres you rate highly', () => {
    const es = []
    for (let i = 0; i < 20; i++) es.push(a(i, 7, { genres: ['Action'] }))
    es.push(a(100, 9.5, { genres: ['Mystery'] }))
    es.push(a(101, 6, { genres: ['Horror'] }))
    const b = blindSpots(es)
    expect(b.map(x => x.genre)).toEqual(['Mystery'])
    expect(b[0].href).toBe('/alfheim?page=Archive&genre=Mystery')
  })
})

describe('headline', () => {
  const es = [
    a(1, 9, { genres: ['Fantasy'] }), a(2, 9, { genres: ['Fantasy'] }), a(3, 5, { genres: ['Sports'] }), a(4, 5, { genres: ['Sports'] }),
  ]
  it('is null under three rated titles', () => {
    expect(headline({ entries: es.slice(0, 2) })).toBe(null)
  })
  it('names loved genres, the trusted creator and the crowd', () => {
    const creators = { studios: [{ label: 'Bones', avg: 9, weighted: 8 }], makers: [] }
    const crowd = { ready: true, offset: -0.7 }
    expect(headlineText(headline({ entries: es, creators, crowd }))).toBe(
      "You are drawn to Fantasy, trust Bones above all, and rate harder than most.",
    )
    expect(headlineText(headline({ entries: es, crowd: { ready: false } }))).toBe('You are drawn to Fantasy.')
  })
  it('falls back to your average when nothing stands out', () => {
    const flat = [a(1, 7), a(2, 7), a(3, 7)]
    expect(headlineText(headline({ entries: flat }))).toBe('You average 7 across 3 rated titles.')
  })
})

describe('credit records', () => {
  it('keeps key staff roles only', () => {
    expect(cleanRole('Director')).toBe('Director')
    expect(cleanRole('Story & Art')).toBe('Story & Art')
    expect(cleanRole('Original Creator (eps 1-3)')).toBe('Original Creator')
    expect(cleanRole('Assistant Director')).toBe(null)
    expect(cleanRole('Theme Song Performance')).toBe(null)
  })
  it('reads AniList media', () => {
    const r = fromAniList({
      id: 1, averageScore: 84,
      studios: { nodes: [{ id: 4, name: 'Bones' }] },
      staff: { edges: [{ role: 'Director', node: { id: 9, name: { full: 'Ito' } } }, { role: 'Key Animation', node: { id: 10, name: { full: 'X' } } }] },
    })
    expect(r).toEqual({ crowd: 8.4, studios: [{ id: 4, name: 'Bones' }], people: [{ id: 9, name: 'Ito', role: 'Director' }], cast: [] })
    expect(fromAniList({ id: 2 }).crowd).toBe(null)
    // An anime's original creator is the manga's author: kept for manga only
    const edge = { role: 'Original Creator', node: { id: 7, name: { full: 'Author' } } }
    expect(fromAniList({ id: 3, type: 'ANIME', staff: { edges: [edge] } }).people).toEqual([])
    expect(fromAniList({ id: 4, type: 'MANGA', staff: { edges: [edge] } }).people).toHaveLength(1)
  })
  it('reads TMDB details with credits', () => {
    const r = fromTmdb({
      vote_average: 8.2, vote_count: 300, created_by: [{ id: 1, name: 'Writer A' }],
      credits: {
        crew: [{ id: 2, name: 'Dir', job: 'Director' }, { id: 1, name: 'Writer A', job: 'Screenplay' }],
        cast: [{ id: 5, name: 'Second', order: 1, character: 'B' }, { id: 4, name: 'Lead', order: 0, character: 'A' }],
      },
    })
    expect(r.crowd).toBe(8.2)
    expect(r.people.map(p => [p.name, p.role])).toEqual([['Writer A', 'Creator'], ['Dir', 'Director']])
    expect(r.cast.map(c => c.name)).toEqual(['Lead', 'Second'])
    expect(fromTmdb({ vote_average: 9, vote_count: 3 }).crowd).toBe(null)
  })
  it('picks the highest and lowest rated dramas to look up', () => {
    const es = Array.from({ length: 12 }, (_, i) => d(i + 1, (i % 10) + 1))
    const picked = pickTmdb(es, () => false, 10)
    expect(picked).toHaveLength(10)
    expect(picked.slice(0, 7).map(e => e.rating)).toEqual([10, 9, 8, 7, 6, 5, 4])
    expect(picked.slice(7).map(e => e.rating)).toEqual([2, 1, 1])
    expect(pickTmdb(es, k => k === 'drama:tv:1', 50)).toHaveLength(11)
  })
})
