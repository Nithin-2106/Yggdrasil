// What makes Jotunheim its own realm: which titles belong to it, and that the
// shared pages and helpers treat its key like the others'.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { jotunheim } from '../realm'
import { midgard } from '../../Midgard/realm'
import { ASIAN, ENGLISH, inRealm, isRealmItem, itemKey } from '../../../utils/tmdbRules'
import { quickAddPayload } from '../../TmdbRealm/entryShared'
import { REALM_KEYS, REALM_META, entryHref } from '../../../components/featureTheme'
import { compareToken, parseCompareIds } from '../../../utils/compare'
import { previewTarget } from '../../../utils/preview'
import { parseBackup } from '../../../utils/importers'
import { describeEvent } from '../../../utils/history'
import { ageFrom } from '../../TmdbRealm/tmdb'
import { creditKey, formatOf, genreHref, lengthBand } from '../../Oracle/tasteModel'

const series = { id: 1396, name: 'Breaking Bad', original_language: 'en', origin_country: ['US'], genre_ids: [18], poster_path: '/a.jpg' }
const movie = { id: 157336, title: 'Interstellar', original_language: 'en', genre_ids: [12, 18], poster_path: '/b.jpg' }

describe('what belongs in Jotunheim', () => {
  it('takes English titles, animation included', () => {
    expect(isRealmItem(ENGLISH, series)).toBe(true)
    expect(isRealmItem(ENGLISH, movie)).toBe(true)
    expect(inRealm(ENGLISH, { ...series, genre_ids: [16] })).toBe(true)
  })
  it('leaves out other languages, reality, talk, news, wrestling and adult titles', () => {
    expect(inRealm(ENGLISH, { ...series, original_language: 'ko' })).toBe(false)
    for (const g of [10764, 10767, 10763]) expect(inRealm(ENGLISH, { ...series, genre_ids: [g] })).toBe(false)
    expect(inRealm(ENGLISH, { ...series, name: 'WWE Raw' })).toBe(false)
    expect(inRealm(ENGLISH, { ...movie, adult: true })).toBe(false)
  })
  it('never shares a title with Midgard', () => {
    for (const item of [series, movie, { ...series, original_language: 'ko', origin_country: ['KR'] }]) {
      expect(inRealm(ENGLISH, item) && inRealm(ASIAN, item)).toBe(false)
    }
  })
  it('types a title by its format', () => {
    expect(ENGLISH.typeOf(series)).toBe('Series')
    expect(ENGLISH.typeOf(movie)).toBe('Movie')
    expect(ENGLISH.typeOf({ ...movie, genre_ids: [10770] })).toBe('Special')
  })
  it('adds a title without an origin type', () => {
    const body = quickAddPayload(movie, 'movie', 'Plan to Watch', ENGLISH)
    expect(body).toMatchObject({ title: 'Interstellar', tmdbId: 157336, tmdbKind: 'movie', format: 'Movie', status: 'Plan to Watch' })
    expect(body.type).toBeUndefined()
  })
})

describe('the Archive', () => {
  const view = (type, extra) => ({ tab: 'popular', type, genre: null, year: null, ...extra })
  it('asks TMDB for English titles and keeps animation', () => {
    const p = jotunheim.source.params('tv', view('all'), 1)
    expect(p.with_original_language).toBe('en')
    expect(p.without_genres.split(',')).not.toContain('16')
    expect(midgard.source.params('tv', view('all'), 1).without_genres.split(',')).toContain('16')
  })
  it('tells movies from made-for-TV ones', () => {
    expect(jotunheim.source.params('movie', view('films'), 1).without_genres).toContain('10770')
    expect(String(jotunheim.source.params('movie', view('specials'), 1).with_genres)).toBe('10770')
  })
  it('offers Animation and Western here only', () => {
    const names = realm => realm.source.genresFor('all').map(g => g.value)
    expect(names(jotunheim)).toEqual(expect.arrayContaining(['Animation', 'Western', 'Drama']))
    expect(names(midgard)).not.toContain('Animation')
    expect(names(midgard)).not.toContain('Western')
  })
})

describe('the shared helpers', () => {
  afterEach(() => vi.unstubAllGlobals())
  it('knows the realm by its key', () => {
    expect(REALM_KEYS).toEqual(['anime', 'manga', 'drama', 'screen'])
    expect(REALM_META.screen.name).toBe('Jotunheim')
    expect(entryHref('screen', { tmdbId: 5, tmdbKind: 'movie' })).toBe('/jotunheim?page=Info&id=5&kind=movie')
  })
  it('keeps series and movies apart in Compare and previews', () => {
    expect(compareToken('screen', 603, 'movie')).toBe('movie:603')
    expect(parseCompareIds('screen', 'tv:1,movie:1')).toEqual([{ kind: 'tv', id: '1' }, { kind: 'movie', id: '1' }])
    vi.stubGlobal('window', { location: { origin: 'http://localhost' } })
    const link = { getAttribute: name => (name === 'href' ? '/jotunheim?page=Info&id=603&kind=movie' : null) }
    expect(previewTarget(link)).toEqual({ realm: 'screen', id: '603', kind: 'movie' })
  })
  it('tells a series and a movie with the same number apart', () => {
    expect(itemKey({ id: 5, name: 'A' })).not.toBe(itemKey({ id: 5, title: 'B' }))
  })
  it('describes a movie as watched, not as an episode', () => {
    expect(describeEvent({ realm: 'screen', tmdbKind: 'movie', kind: 'progress', from: 0, to: 1 })).toBe('Watched it')
    expect(describeEvent({ realm: 'screen', tmdbKind: 'tv', kind: 'progress', from: 0, to: 1 })).toBe('Watched episode 1')
  })
  it('counts an age by calendar day', () => {
    expect(ageFrom('1940-05-10', '2020-05-10')).toBe(80)
    expect(ageFrom('1940-05-10', '2020-05-09')).toBe(79)
  })
  it('reads its list from a backup, and copes with one made before it existed', () => {
    const file = data => JSON.stringify({ app: 'Yggdrasil', ...data })
    expect(parseBackup(file({ screen: [{ _id: 'x', title: 'Heat' }] })).screen).toEqual([{ title: 'Heat' }])
    expect(parseBackup(file({ anime: [] })).screen).toEqual([])
  })
  it('counts in the Oracle', () => {
    const e = { __type: 'screen', tmdbId: 7, tmdbKind: 'tv', format: 'Series', status: 'Completed', episodes: { current: 8, total: 8 } }
    expect(creditKey(e)).toBe('screen:tv:7')
    expect(lengthBand(e).label).toContain('up to 10')
    expect(formatOf({ ...e, tmdbKind: 'movie', format: 'Movie' }).key).toBe('screen:movie')
    expect(genreHref('screen', 'Animation')).toBe('/jotunheim?page=Archive&genre=Animation')
    expect(genreHref('drama', 'Animation')).toBe(null)
  })
})
