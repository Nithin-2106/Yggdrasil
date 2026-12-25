import { describe, it, expect, vi } from 'vitest'

vi.mock('../anilistClient', () => ({ anilistFetchCached: vi.fn() }))
vi.mock('../tmdbSearch', () => ({ fetchRecommendations: vi.fn() }))

const { normaliseTag, addTag, collectTags, tagSuggestions, hasTag, MAX_TAGS } = await import('../tags')
const { matchesRules, describeRules } = await import('../smartLists')
const { describeEvent, summariseHistory, mergeRuns, groupByDay, unitsOf } = await import('../history')
const { tasteProfile, pickSeeds, recommendAniList } = await import('../recommend')
const { anilistFetchCached } = await import('../anilistClient')

describe('tags', () => {
  it('normalises, dedupes and caps', () => {
    expect(normaliseTag('  Slow   Burn ')).toBe('slow burn')
    expect(addTag(['cosy'], 'COSY')).toEqual(['cosy'])
    expect(addTag(['cosy'], '  ')).toEqual(['cosy'])
    expect(addTag(['cosy'], 'Hype')).toEqual(['cosy', 'hype'])
    const full = Array.from({ length: MAX_TAGS }, (_, i) => `t${i}`)
    expect(addTag(full, 'one more')).toHaveLength(MAX_TAGS)
  })
  it('collects your tags most-used first and suggests the rest', () => {
    const entries = [{ customTags: ['Cried', 'cosy'] }, { customTags: ['cried'] }, {}]
    expect(collectTags(entries)).toEqual(['cried', 'cosy'])
    const s = tagSuggestions(entries, ['cosy'], '')
    expect(s[0]).toBe('cried')
    expect(s).not.toContain('cosy')
    expect(tagSuggestions(entries, [], 'mind')).toEqual(['mind-bending'])
    expect(hasTag({ customTags: ['Comfort'] }, 'comfort')).toBe(true)
  })
})

describe('smart list rules', () => {
  const NOW = new Date('2026-12-19T12:00:00Z').getTime()
  const e = {
    status: 'Plan to Watch', format: 'Series', type: 'Kdrama', genres: ['Romance', 'Comedy'],
    customTags: ['cosy'], rating: null, year: 2021, episodes: { current: 0, total: 12 },
    createdAt: new Date(NOW - 3 * 86400000).toISOString(),
  }
  it('matches every rule kind', () => {
    expect(matchesRules(e, {}, NOW)).toBe(true)
    expect(matchesRules(e, { statuses: ['Plan to Watch'], maxLength: 13 }, NOW)).toBe(true)
    expect(matchesRules(e, { maxLength: 10 }, NOW)).toBe(false)
    expect(matchesRules(e, { formats: ['Kdrama'] }, NOW)).toBe(true) // type field counts too
    expect(matchesRules(e, { genres: ['romance', 'Comedy'] }, NOW)).toBe(true)
    expect(matchesRules(e, { genres: ['Romance', 'Horror'] }, NOW)).toBe(false)
    expect(matchesRules(e, { tags: ['cosy', 'cried'], tagMode: 'any' }, NOW)).toBe(true)
    expect(matchesRules(e, { tags: ['cosy', 'cried'], tagMode: 'all' }, NOW)).toBe(false)
    expect(matchesRules(e, { unrated: true }, NOW)).toBe(true)
    expect(matchesRules(e, { minRating: 8 }, NOW)).toBe(false)
    expect(matchesRules(e, { yearFrom: 2020, yearTo: 2022 }, NOW)).toBe(true)
    expect(matchesRules(e, { addedWithinDays: 2 }, NOW)).toBe(false)
    expect(matchesRules(e, { addedWithinDays: 7 }, NOW)).toBe(true)
    expect(matchesRules({ ...e, status: 'Completed' }, { unfinished: true }, NOW)).toBe(false)
  })
  it('describes rules in plain words', () => {
    expect(describeRules({})).toBe('Everything')
    expect(describeRules({ statuses: ['Plan to Watch'], minRating: 8, maxLength: 13 })).toBe('Plan to Watch · rated 8+ · ≤13 eps')
  })
})

describe('history', () => {
  const ev = (o) => ({ realm: 'anime', entryId: 'a', kind: 'progress', ...o })
  it('describes events', () => {
    expect(describeEvent(ev({ from: 2, to: 3 }))).toMatch(/episode 3/i)
    expect(describeEvent(ev({ from: 2, to: 5 }))).toMatch(/episodes 3–5/i)
    expect(describeEvent(ev({ kind: 'status', to: 'Completed' }))).toBe('Finished it')
    expect(describeEvent(ev({ kind: 'rating', to: 9 }))).toBe('Rated it 9/10')
    expect(unitsOf(ev({ from: 5, to: 3 }))).toBe(0)
  })
  it('counts units and streaks by local day', () => {
    const now = new Date(2026, 11, 19, 20)
    const at = (d, h = 12) => new Date(2026, 11, d, h).toISOString()
    const events = [
      ev({ from: 3, to: 5, at: at(19) }),
      ev({ from: 1, to: 3, at: at(18) }),
      ev({ realm: 'manga', from: 0, to: 10, at: at(17) }),
      ev({ kind: 'status', to: 'Completed', at: at(10) }),
      ev({ from: 0, to: 1, at: at(9) }),
    ]
    const s = summariseHistory(events, now)
    expect(s.current).toBe(3)
    expect(s.longest).toBe(3)
    expect(s.days.size).toBe(5)
  })
  it('merges back-to-back progress on one title and groups by day', () => {
    const at = h => new Date(2026, 11, 19, h).toISOString()
    const merged = mergeRuns([
      ev({ from: 4, to: 5, at: at(22) }),
      ev({ from: 3, to: 4, at: at(21) }),
      ev({ entryId: 'b', from: 0, to: 1, at: at(20) }),
    ])
    expect(merged).toHaveLength(2)
    expect(merged[0]).toMatchObject({ from: 3, to: 5, merged: 2 })
    expect(groupByDay(merged)).toHaveLength(1)
  })
  it('keeps a step back apart from the progress around it', () => {
    const at = h => new Date(2026, 11, 19, h).toISOString()
    const lines = [ev({ from: 5, to: 6, at: at(22) }), ev({ from: 6, to: 5, at: at(21) }), ev({ from: 5, to: 6, at: at(20) })]
    expect(mergeRuns(lines).map(describeEvent)).toEqual(['Watched episode 6', 'Went back to episode 5', 'Watched episode 6'])
  })
})

describe('recommendations', () => {
  const list = [
    { anilistId: 1, title: 'Loved', status: 'Completed', rating: 10, genres: ['Drama'] },
    { anilistId: 2, title: 'Fine', status: 'Completed', rating: 6, genres: ['Comedy'] },
    { anilistId: 3, title: 'Dropped A', status: 'Dropped', genres: ['Horror'] },
    { anilistId: 4, title: 'Dropped B', status: 'Dropped', genres: ['Horror'] },
  ]
  it('builds a taste profile and seeds from top ratings', () => {
    const p = tasteProfile(list)
    expect(p.avg).toBe(8)
    expect(p.affinity.get('Drama')).toBeGreaterThan(0)
    expect(p.affinity.get('Comedy')).toBeLessThan(0)
    expect(p.dropped.get('Horror')).toBe(2)
    expect(pickSeeds(list, 'anilistId', 5).map(s => s.entry.title)).toEqual(['Loved'])
  })
  it('ranks unseen titles, skips owned/adult/hidden ones and finds the other realm', async () => {
    const media = (id, extra = {}) => ({ id, type: 'ANIME', format: 'TV', isAdult: false, genres: [], title: { english: `T${id}` }, coverImage: {}, startDate: {}, ...extra })
    anilistFetchCached.mockResolvedValueOnce({
      Page: {
        media: [{
          id: 1, type: 'ANIME',
          recommendations: { nodes: [
            { rating: 300, mediaRecommendation: media(10, { genres: ['Drama'], averageScore: 85 }) },
            { rating: 5, mediaRecommendation: media(11, { genres: ['Horror'] }) },
            { rating: 900, mediaRecommendation: media(2) },               // already in the list
            { rating: 900, mediaRecommendation: media(12, { isAdult: true }) },
            { rating: 900, mediaRecommendation: media(13) },              // dismissed
          ] },
          relations: { edges: [{ relationType: 'SOURCE', node: media(50, { type: 'MANGA', format: 'MANGA' }) }] },
        }],
      },
    })
    const r = await recommendAniList({ anime: list, manga: [] }, new Set(['anime:13']))
    expect(r.anime.map(c => c.item.id)).toEqual([10, 11])
    expect(r.anime[0].seedTitle).toBe('Loved')
    expect(r.cross.map(c => [c.realm, c.item.id])).toEqual([['manga', 50]])
    expect(r.failed).toBe(false)
  })
})
