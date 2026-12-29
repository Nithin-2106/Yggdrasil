import { describe, it, expect, vi, beforeEach } from 'vitest'
vi.mock('../../../utils/anilistClient', async load => ({ ...(await load()), anilistFetchCached: vi.fn() }))
import { anilistFetchCached } from '../../../utils/anilistClient'
import { TABS, readView, withView, viewKey, archiveHref, currentPage, yearRange, yearGroups, loadBatch } from '../archiveModel'
import { anilistVariables, createAnilistSource } from '../anilistSource'
import { mergeQueues, archiveGenre, isLongRunningShow } from '../../../pages/TmdbRealm/archiveSource'
import { EROTIC } from '../../../utils/tmdbRules'
import { isoDay } from '../../../pages/TmdbRealm/tmdb'
import { midgard } from '../../../pages/Midgard/realm'

const tmdbSource = midgard.source

const params = q => new URLSearchParams(q)
const view = v => ({ tab: 'airing', type: 'all', genre: '', year: '', ...v })
const year = new Date().getFullYear()

describe('the Archive’s tabs and URL', () => {
  it('has the six tabs in order', () => {
    expect(TABS.map(t => t.label)).toEqual(['Currently Airing', 'Trending', 'Most Popular', 'Top Rated', 'Recently Released', 'Upcoming'])
  })
  it('opens old Browse and Rankings links', () => {
    expect(['Browse', 'Rankings', 'Search', null].map(currentPage)).toEqual(['Archive', 'Archive', 'Search', null])
  })
  it('reads a view and drops what the page doesn’t offer', () => {
    expect(readView(params('tab=toprated&type=korean-films&genre=Romance&year=1990s'), tmdbSource))
      .toEqual({ tab: 'toprated', type: 'korean-films', genre: 'Romance', year: '1990s' })
    expect(readView(params('tab=x&type=x&genre=18&year=20'), tmdbSource)).toEqual(view())
    // Romance is a films-only genre
    expect(readView(params('type=series&genre=Romance'), tmdbSource).genre).toBe('')
    // Upcoming looks ahead only
    expect(readView(params('tab=upcoming&year=1990s'), tmdbSource).year).toBe('')
    expect(readView(params(`tab=upcoming&year=${year + 1}`), tmdbSource).year).toBe(String(year + 1))
  })
  it('leaves defaults out of links', () => {
    expect(archiveHref('manga', { tab: 'recent', type: 'manhwa' })).toBe('/valhalla?page=Archive&tab=recent&type=manhwa')
    expect(String(withView(params('page=Archive&tab=recent&type=ova'), { tab: 'airing', type: 'all' }))).toBe('page=Archive')
    expect(viewKey(view({ genre: 'Drama' }))).toBe('airing|all|Drama|')
  })
  it('reads years and decades', () => {
    expect([yearRange('1990s'), yearRange('2024'), yearRange('1995s'), yearRange('')]).toEqual([[1990, 1999], [2024, 2024], null, null])
    expect(yearGroups('popular', 2026).map(g => g.options.length)).toEqual([9, 77])
    expect(yearGroups('upcoming', 2026)[0].options.map(o => o.value)).toEqual(['', '2026', '2027', '2028'])
  })
})

describe('loading a batch', () => {
  const items = (...ids) => ids.map(key => ({ key }))
  it('reads on past pages with nothing new and stops at the end', async () => {
    const pages = [items('a'), items('a', 'b'), []]
    const source = { loadPage: vi.fn(async (_v, c) => ({ items: pages[c || 0], cursor: (c || 0) + 1, done: (c || 0) === 2 })) }
    const res = await loadBatch(source, view(), { items: [], cursor: null })
    expect(res.items.map(i => i.key)).toEqual(['a', 'b'])
    expect(res).toMatchObject({ added: 2, done: true, cursor: 3 })
  })
  it('stops at as many as were asked for', async () => {
    const source = { loadPage: vi.fn(async () => ({ items: items('a', 'b'), cursor: 2, done: false })) }
    expect(await loadBatch(source, view(), { items: [], cursor: null }, undefined, 2)).toMatchObject({ added: 2, cursor: 2 })
    expect(source.loadPage).toHaveBeenCalledTimes(1)
  })
  it('keeps what loaded when a later page fails', async () => {
    const source = { loadPage: vi.fn().mockResolvedValueOnce({ items: items('a'), cursor: 2, done: false }).mockRejectedValue(new Error('down')) }
    expect(await loadBatch(source, view(), { items: [], cursor: null })).toMatchObject({ added: 1, cursor: 2, done: false })
    await expect(loadBatch(source, view(), { items: [], cursor: null })).rejects.toThrow('down')
  })
})

describe('AniList', () => {
  beforeEach(() => anilistFetchCached.mockReset())
  it('asks for each tab', () => {
    const v = (tab, extra) => anilistVariables('ANIME', view({ tab, ...extra }), undefined, 1)
    expect(TABS.map(t => v(t.key).sort[0])).toEqual(['POPULARITY_DESC', 'TRENDING_DESC', 'POPULARITY_DESC', 'SCORE_DESC', 'START_DATE_DESC', 'POPULARITY_DESC'])
    expect(v('airing')).toMatchObject({ status: 'RELEASING', formatsNot: ['MUSIC'] })
    expect(v('upcoming').status).toBe('NOT_YET_RELEASED')
    expect(v('toprated')).toMatchObject({ statusNot: 'NOT_YET_RELEASED' })
    // No season or year on Top Rated: it is all-time
    expect(v('toprated').after).toBeUndefined()
    expect(v('popular', { year: '1990s', genre: 'Drama' })).toMatchObject({ after: 19891231, before: 20000000, genre: 'Drama' })
    expect(anilistVariables('MANGA', view(), { country: 'KR' }, 2)).toMatchObject({ type: 'MANGA', country: 'KR', page: 2, formatsNot: ['NOVEL'] })
  })
  it('leaves erotic titles out unless their genre is chosen', () => {
    const v = genre => anilistVariables('ANIME', view({ genre }), undefined, 1).genresNot
    expect(v('')).toEqual(['Ecchi', 'Hentai'])
    expect(v('Drama')).toEqual(['Ecchi', 'Hentai'])
    expect(v('Ecchi')).toBeUndefined()
  })
  it('makes cards, and fails when AniList is unreachable', async () => {
    const source = createAnilistSource({ mediaType: 'MANGA', types: [{ value: 'all', label: 'All' }], typeOf: () => 'Manhwa', hrefOf: id => `/i/${id}` })
    anilistFetchCached.mockResolvedValueOnce({ Page: { pageInfo: { hasNextPage: true }, media: [
      { id: 1, title: { romaji: 'R', english: 'E' }, coverImage: { large: 'x' }, averageScore: 87, chapters: 12, genres: ['Action'], format: 'MANGA', countryOfOrigin: 'KR', startDate: { year: 2020 } },
      { id: 2, title: { romaji: 'No cover' }, coverImage: {} },
    ] } })
    const page = await source.loadPage(view(), null)
    expect(page).toMatchObject({ cursor: 2, done: false })
    expect(page.items).toEqual([{
      key: '1', id: 1, title: 'E', cover: { large: 'x' }, type: 'Manhwa', year: 2020, score: '8.7', detail: '12 ch', to: '/i/1',
      following: 0,
      part: { realm: 'manga', id: 1, item: { id: 1, title: 'E', cover: 'x', format: 'MANGA', chapters: 12, year: 2020, genres: ['Action'], countryOfOrigin: 'KR' } },
    }])
    anilistFetchCached.mockResolvedValueOnce(null)
    await expect(source.loadPage(view(), null)).rejects.toThrow()
  })
})

describe('TMDB', () => {
  it('asks for each tab', () => {
    const today = isoDay()
    const p = (kind, v) => tmdbSource.params(kind, view(v), 1)
    expect(p('tv', {})).toMatchObject({ with_original_language: 'ko|zh|cn|ja', sort_by: 'popularity.desc', 'air_date.gte': isoDay(-7), 'first_air_date.lte': today })
    expect(p('movie', {})).toMatchObject({ 'primary_release_date.gte': isoDay(-60), 'primary_release_date.lte': today })
    // Trending: the past year's titles, unless a year is chosen
    expect(p('tv', { tab: 'trending' })).toMatchObject({ 'first_air_date.gte': isoDay(-365), with_type: '2|4' })
    expect(p('tv', { tab: 'trending', year: '2016' })['first_air_date.gte']).toBe('2016-01-01')
    expect(p('tv', { tab: 'popular' }).sort_by).toBe('vote_count.desc')
    expect(p('tv', { tab: 'popular', since: 365 })['first_air_date.gte']).toBe(isoDay(-365))
    expect(p('movie', { tab: 'toprated' })).toMatchObject({ sort_by: 'vote_average.desc', 'vote_count.gte': 150 })
    expect(p('movie', { tab: 'recent', type: 'japanese' })).toMatchObject({ sort_by: 'primary_release_date.desc', with_original_language: 'ja' })
    expect(p('tv', { tab: 'upcoming' })).toMatchObject({ 'first_air_date.gte': today })
    expect(p('tv', { tab: 'upcoming' })['first_air_date.lte']).toBeUndefined()
    expect(p('tv', { tab: 'popular', year: '1990s', genre: 'Sci-Fi' })).toMatchObject({ 'first_air_date.gte': '1990-01-01', 'first_air_date.lte': '1999-12-31', with_genres: 10765 })
    // This year still ends today
    expect(p('tv', { tab: 'recent', year: String(year) })['first_air_date.lte']).toBe(today)
  })
  it('leaves out wrestling, erotic titles and long-running variety shows', () => {
    expect(tmdbSource.params('tv', view({}), 1).without_keywords).toBe(['367574,221524,191498', ...EROTIC].join())
    expect(tmdbSource.params('movie', view({}), 1).without_keywords).toBe(EROTIC.join())
    const show = (first_air_date, genre_ids) => isLongRunningShow({ first_air_date, genre_ids })
    expect([show('2014-04-23', [35]), show('1995-04-15', []), show('2002-04-09', [10762])]).toEqual([true, true, true])
    // Long-running dramas, and new series TMDB hasn't given a genre yet, stay
    expect([show('2002-06-03', [18, 80]), show(isoDay(-5), []), show(isoDay(-400), [35]), show('', [])]).toEqual([false, false, false, false])
  })
  it('names genres for each type', () => {
    const names = type => tmdbSource.genresFor(type).map(g => g.value)
    expect(names('series')).not.toContain('Romance')
    expect(names('korean-films')).not.toContain('Soap')
    expect(tmdbSource.genresFor('all').find(g => g.value === 'Romance').hint).toBe('Films only')
    expect([archiveGenre('War & Politics'), archiveGenre('Science Fiction'), archiveGenre('Western'), archiveGenre(undefined)]).toEqual(['War', 'Sci-Fi', null, null])
  })
  it('merges series and films in order, waiting for a list that ran out', () => {
    const q = (kind, ranks, done) => ({ kind, next: 2, done, items: ranks.map(rank => ({ rank, item: `${kind}${rank}` })) })
    const open = mergeQueues([q('tv', [9, 5, 1], false), q('movie', [7, 6], false)])
    expect(open.out).toEqual(['tv9', 'movie7', 'movie6'])
    expect(open.left[0].items.map(i => i.item)).toEqual(['tv5', 'tv1'])
    expect(mergeQueues([q('tv', [9, 5], true), q('movie', [7], true)]).out).toEqual(['tv9', 'movie7', 'tv5'])
  })
})
