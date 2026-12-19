// The realm searches (AniList anime + manga, TMDB dramas) with fetch mocked:
// re-ranking, looser retries when nothing matched, the request budget, and
// "couldn't reach the service" kept apart from "no results".
import { describe, it, expect, vi, afterEach } from 'vitest'
import { searchAnimePage, searchAnime } from '../anilistAnimeSearch'
import { searchMangaPage } from '../anilistSearch'
import { searchDramasWithMeta, searchDramasPage } from '../tmdbSearch'
import { fallbackTerms, keepRelevant, rankResults, cleanSearchTerm, anilistTitles, ANILIST_RANK, MATCH_MIN, matchScore } from '../searchRank'

afterEach(() => vi.unstubAllGlobals())

// ── AniList ──────────────────────────────────────────────────────────────────
const media = (id, english, romaji, popularity = 100, synonyms = []) =>
  ({ id, title: { english, romaji, native: null }, synonyms, popularity, coverImage: { large: `c${id}` } })

// `pages(search, page)` gives the media for one request; records every call
function mockAniList(pages) {
  const calls = []
  vi.stubGlobal('fetch', vi.fn(async (url, init) => {
    const body = JSON.parse(init.body)
    calls.push({ query: body.query, ...body.variables })
    const res = pages(body.variables.search, body.variables.page)
    if (res === 'fail') return { status: 500, ok: false, headers: { get: () => null }, json: async () => ({}) }
    return {
      status: 200, ok: true, headers: { get: () => null },
      json: async () => ({ data: { Page: { pageInfo: { hasNextPage: !!res.next }, media: res.media } } }),
    }
  }))
  return calls
}

describe('AniList anime search', () => {
  it('asks for synonyms and puts the best title match first', async () => {
    const calls = mockAniList(() => ({
      media: [
        media(1, 'Onigiri', 'Onigiri', 9000, ['Demon Slayer']),
        media(2, 'Demon Slayer: Kimetsu no Yaiba', 'Kimetsu no Yaiba', 1000000),
        media(3, 'Demon Slayer: Kimetsu no Yaiba Mugen Train Arc', 'Kimetsu no Yaiba: Mugen Ressha-hen', 370000),
      ],
    }))
    const res = await searchAnimePage('  Demon   SLAYER ')
    expect(calls).toHaveLength(1)
    expect(calls[0].query).toContain('synonyms')
    expect(calls[0].query).toContain('isAdult: false')
    expect(calls[0].search).toBe('demon slayer')
    expect(res.items[0].id).toBe(2)
    expect(res.items.map(m => m.id).indexOf(1)).toBeGreaterThan(0)
  })

  it('sends accents folded away', async () => {
    const calls = mockAniList(() => ({ media: [media(5, 'Pokémon', 'Pocket Monsters')] }))
    await searchAnime('Pokémon')
    expect(calls[0].search).toBe('pokemon')
  })

  it('retries with a looser term when nothing matched, and pages through that term', async () => {
    const calls = mockAniList((search, page) => {
      if (search === 'jujutsu' && page === 1) return { media: [media(10, 'Jujutsu Kaisen 0', 'Jujutsu Kaisen 0', 200), media(11, 'JUJUTSU KAISEN', 'Jujutsu Kaisen', 1000)], next: true }
      if (search === 'jujutsu' && page === 2) return { media: [media(12, 'Jujutsu Kaisen Season 2', 'Jujutsu Kaisen 2nd Season', 500)] }
      return { media: [] }
    })
    const res = await searchAnimePage('jujutsu kaisn')
    expect(calls.map(c => c.search)).toEqual(['jujutsu kaisn', 'jujutsu'])
    expect(res.term).toBe('jujutsu')
    expect(res.items[0].id).toBe(11)
    expect(res.hasNextPage).toBe(true)
    const more = await searchAnimePage('jujutsu kaisn', 2)
    expect(calls.at(-1)).toMatchObject({ search: 'jujutsu', page: 2 })
    expect(more.items.map(m => m.id)).toEqual([12])
  })

  it('gives up after two looser tries (three requests at most)', async () => {
    const calls = mockAniList(() => ({ media: [] }))
    const res = await searchAnimePage('qwxzv plorth snarfle')
    expect(calls.length).toBeLessThanOrEqual(3)
    expect(res.items).toEqual([])
  })

  it('rejects when AniList cannot be reached (an error, not "no results")', async () => {
    mockAniList(() => 'fail')
    await expect(searchAnimePage('offline anime query')).rejects.toThrow()
  })
})

describe('AniList manga search', () => {
  it('leaves novels out, ranks, and falls back word by word', async () => {
    const calls = mockAniList(search => (search === 'solo'
      ? { media: [media(20, 'Kotaro Lives Alone', 'Kotarou wa Hitorigurashi', 50000), media(21, 'Solo Leveling', 'Na Honjaman Level Up', 290000), media(22, 'Solo Camping for Two', 'Futari Solo Camp', 20000)] }
      : { media: [] }))
    const res = await searchMangaPage('solo levling')
    expect(calls[0].query).toContain('format_not_in: [NOVEL, MUSIC]')
    expect(calls.map(c => c.search)).toEqual(['solo levling', 'levling', 'solo'])
    expect(res.media[0].id).toBe(21)
    // Found by a looser term: titles that don't match what was typed at all go
    expect(res.media.map(m => m.id)).not.toContain(20)
  })

  it('resolves null when AniList cannot be reached', async () => {
    mockAniList(() => 'fail')
    await expect(searchMangaPage('offline manga query')).resolves.toBeNull()
  })

  it('keeps 18+ titles out unless asked for', async () => {
    const calls = mockAniList(() => ({ media: [{ ...media(30, 'Adult one', 'Adult one'), isAdult: true }, media(31, 'Adult two', 'Adult two')] }))
    const res = await searchMangaPage('adult')
    expect(calls[0].query).toContain('isAdult: false')
    expect(res.media.map(m => m.id)).toEqual([31])
  })
})

// ── TMDB ─────────────────────────────────────────────────────────────────────
const show = (id, name, extra = {}) => ({
  id, name, original_name: name, origin_country: ['KR'], original_language: 'ko', genre_ids: [18],
  popularity: 10, vote_count: 100, poster_path: `/p${id}.jpg`, ...extra,
})

function mockTmdb(pages) {
  const calls = []
  vi.stubGlobal('fetch', vi.fn(async url => {
    const u = new URL(url, 'http://x')
    const call = { path: u.searchParams.get('path'), query: u.searchParams.get('query'), page: Number(u.searchParams.get('page')) }
    calls.push(call)
    const res = pages(call.query, call.page)
    if (res === 'fail') throw new TypeError('Failed to fetch')
    return { ok: true, json: async () => ({ results: res.results, total_pages: res.total ?? 1 }) }
  }))
  return calls
}

describe('TMDB drama search', () => {
  it('keeps Asian dramas only and ranks the title match first', async () => {
    const calls = mockTmdb(() => ({
      results: [
        show(1, 'Crash', { origin_country: ['US'], original_language: 'en', popularity: 900 }),
        show(2, 'Landing Party', { popularity: 300, vote_count: 5000 }),
        show(3, 'Crash Landing on You', { popularity: 80 }),
        show(4, 'Crash Landing: Variety Special', { genre_ids: [10764] }),
      ],
    }))
    const res = await searchDramasWithMeta('crash landing')
    expect(res.results.map(r => r.id)).toEqual([3, 2])
    // Page 1 held few Asian dramas, but there's no page 2: one request
    expect(calls).toHaveLength(1)
    expect(res.nextPage).toBeNull()
  })

  it('keeps an alternative-title match TMDB returned ("goblin")', async () => {
    mockTmdb(() => ({ results: [show(5, 'Guardian: The Lonely and Great God', { original_name: '쓸쓸하고 찬란하神-도깨비', popularity: 60 })] }))
    const res = await searchDramasWithMeta('goblin')
    expect(res.results.map(r => r.id)).toEqual([5])
  })

  it('loads page 2 when page 1 held few Asian dramas, and stays within three requests', async () => {
    const calls = mockTmdb((q, page) => (page === 1
      ? { results: [show(6, 'The Untamed', { origin_country: ['CN'], original_language: 'zh' })], total: 7 }
      : { results: [show(7, 'Untamed Love')], total: 7 }))
    const res = await searchDramasWithMeta('the untamed')
    expect(calls.map(c => c.page)).toEqual([1, 2])
    expect(res.results[0].id).toBe(6)
    expect(res.nextPage).toBe(3)
  })

  it('retries with a looser term when nothing Asian turned up', async () => {
    const calls = mockTmdb(q => (q === 'crash landing'
      ? { results: [show(3, 'Crash Landing on You')] }
      : { results: [] }))
    const res = await searchDramasWithMeta('Crash Landing on Yu!')
    expect(calls.length).toBeLessThanOrEqual(3)
    expect(calls.at(-1).query).toBe('crash landing')
    expect(res.term).toBe('crash landing')
    expect(res.results.map(r => r.id)).toEqual([3])
  })

  it('pages "Load more" through the term that found the results', async () => {
    const calls = mockTmdb((q, page) => {
      if (q === 'hospital playlist') return page === 1 ? { results: [show(8, 'Hospital Playlist')], total: 1 } : { results: [] }
      return { results: [] }
    })
    // Same request shape for a films search: page 1 of the typed term only
    const first = await searchDramasWithMeta('hospital playlist', 'movie')
    expect(calls[0].path).toBe('search/movie')
    expect(first.nextPage).toBeNull()
    const none = await searchDramasPage('hospital playlist', 600)
    expect(none.results).toEqual([])
  })

  it('rejects when TMDB cannot be reached', async () => {
    mockTmdb(() => 'fail')
    await expect(searchDramasWithMeta('offline drama query')).rejects.toThrow()
  })
})

// ── Shared helpers ───────────────────────────────────────────────────────────
describe('searchRank helpers', () => {
  it('builds at most two fallback terms, one word at a time last', () => {
    expect(fallbackTerms('solo levling')).toEqual(['levling', 'solo'])
    expect(fallbackTerms('Re:Zero')).toEqual(['zero'])
    expect(fallbackTerms('Crash Landing on Yu!')).toEqual(['crash landing yu', 'crash landing'])
    expect(fallbackTerms('naruto')).toEqual([])
  })

  it('drops non-matching results only once something matches', () => {
    const t = i => [i.n]
    expect(keepRelevant('solo levling', [{ n: 'Solo Leveling' }, { n: 'Kotaro Lives Alone' }], t)).toEqual([{ n: 'Solo Leveling' }])
    expect(keepRelevant('zzz', [{ n: 'A' }, { n: 'B' }], t)).toHaveLength(2)
  })

  it('weighs synonyms a little below real titles', () => {
    const items = [media(1, 'Onigiri', 'Onigiri', 9000, ['Demon Slayer']), media(2, 'Demon Slayer: Kimetsu no Yaiba', 'Kimetsu no Yaiba', 1000000)]
    expect(rankResults('demon slayer', items, ANILIST_RANK)[0].id).toBe(2)
    // Abbreviations only in synonyms still count
    expect(matchScore('aot', anilistTitles(media(3, 'Attack on Titan', 'Shingeki no Kyojin', 1, ['AoT'])))).toBeGreaterThanOrEqual(MATCH_MIN)
  })

  it('cleans search terms without breaking Hangul or kana', () => {
    expect(cleanSearchTerm('  Pokémon   GO ')).toBe('pokemon go')
    expect(cleanSearchTerm('도깨비')).toBe('도깨비')
    expect(cleanSearchTerm('ポケモン')).toBe('ポケモン')
  })
})
