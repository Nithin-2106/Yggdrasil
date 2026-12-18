import { describe, it, expect, beforeAll, afterEach, vi } from 'vitest'
import { mockReqRes } from '../_lib/__tests__/testHelpers.js'

let handler, normalizeTitle, scoreHit

beforeAll(async () => {
  ;({ default: handler, normalizeTitle, scoreHit } = await import('../mangaupdates.js'))
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const json = body => ({ ok: true, status: 200, json: async () => body })

const hit = (id, title, type, year) => ({ hit_title: title, record: { series_id: id, title, type, year: String(year) } })

const SERIES = {
  series_id: 111,
  url: 'https://www.mangaupdates.com/series/abc/solo-leveling',
  title: 'Solo Leveling',
  type: 'Manhwa',
  year: '2018',
  status: '200 Chapters (Complete)  \n15 Volumes (Complete)\n\n',
  latest_chapter: 201,
  completed: true,
  licensed: true,
  anime: { start: 'Chap 0', end: 'Chap 45' },
  bayesian_rating: 8.47,
  rating_votes: 2336,
  rank: { position: { year: 8 }, lists: { reading: 10, wish: 2, complete: 5 } },
  publishers: [
    { publisher_name: 'Daum', type: 'Original', notes: null },
    { publisher_name: 'Ize Press', type: 'English', notes: null },
    { publisher_name: 'Somewhere', type: 'Other', notes: null },
  ],
  last_updated: { as_rfc3339: '2026-10-23T09:40:58-07:00' },
}

const RELEASES = {
  results: [
    { record: { chapter: '200', volume: null, release_date: '2023-05-31', groups: [{ name: 'A' }] } },
    { record: { chapter: '200', volume: null, release_date: '2023-05-31', groups: [{ name: 'B' }] } },
    { record: { chapter: '199', volume: null, release_date: '2023-05-24', groups: [{ name: 'A' }] } },
  ],
}

function stubMangaUpdates(searchResults) {
  const fetch = vi.fn(async (url, init = {}) => {
    if (url.endsWith('/series/search')) return json({ results: searchResults })
    if (url.endsWith('/releases/search')) return json(RELEASES)
    if (/\/series\/\d+$/.test(url)) return json(SERIES)
    throw new Error(`unexpected ${init.method || 'GET'} ${url}`)
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

describe('normalizeTitle / scoreHit', () => {
  it('ignores case, accents and punctuation', () => {
    expect(normalizeTitle('Solo Leveling: Ragnarök')).toBe(normalizeTitle('solo leveling ragnarok'))
  })

  it('accepts an exact title and rejects novels and spin-offs', () => {
    const want = { titles: [normalizeTitle('Solo Leveling')], year: 2018, type: 'Manhwa' }
    expect(scoreHit(hit(1, 'Solo Leveling', 'Manhwa', 2018), want)).toBeGreaterThanOrEqual(100)
    expect(scoreHit(hit(2, 'Solo Leveling', 'Novel', 2016), want)).toBe(-Infinity)
    expect(scoreHit(hit(3, 'Solo Leveling: Ragnarok', 'Manhwa', 2024), want)).toBeLessThan(90)
  })

  it('does not accept a short title that only starts a longer one', () => {
    const want = { titles: [normalizeTitle('Berserk of Gluttony')], year: 2017, type: 'Manga' }
    expect(scoreHit(hit(4, 'Berserk', 'Manga', 2017), want)).toBeLessThan(90)
  })
})

describe('GET /api/mangaupdates', () => {
  it('requires a title', async () => {
    const { req, res } = mockReqRes({ query: {} })
    await handler(req, res)
    expect(res.statusCode).toBe(400)
  })

  it('rejects other methods', async () => {
    const { req, res } = mockReqRes({ method: 'POST', query: { title: 'x' } })
    await handler(req, res)
    expect(res.statusCode).toBe(405)
  })

  it('returns a trimmed summary for a confident match', async () => {
    const fetch = stubMangaUpdates([
      hit(222, 'Solo Leveling (Novel)', 'Novel', 2016),
      hit(111, 'Solo Leveling', 'Manhwa', 2018),
    ])
    const { req, res } = mockReqRes({ query: { title: 'Solo Leveling', year: '2018', country: 'KR' } })
    await handler(req, res)

    expect(res.statusCode).toBe(200)
    const m = res._json.match
    expect(m.id).toBe(111)
    expect(m.status).toEqual(['200 Chapters (Complete)', '15 Volumes (Complete)'])
    expect(m.publishers.map(p => p.type)).toEqual(['Original', 'English'])
    // Same chapter from two groups on one day is merged into one row.
    expect(m.releases).toEqual([
      { chapter: '200', volume: null, date: '2023-05-31', groups: ['A', 'B'] },
      { chapter: '199', volume: null, date: '2023-05-24', groups: ['A'] },
    ])
    expect(res._headers['cache-control']).toContain('s-maxage')
    // Identifies the app to MangaUpdates.
    expect(fetch.mock.calls[0][1].headers['User-Agent']).toMatch(/Yggdrasil/)
  })

  it('returns no match rather than a wrong one', async () => {
    stubMangaUpdates([hit(333, 'Solo Leveling: Ragnarok', 'Manhwa', 2024)])
    const { req, res } = mockReqRes({ query: { title: 'Solo Leveling', year: '2018', country: 'KR' } })
    await handler(req, res)
    expect(res.statusCode).toBe(200)
    expect(res._json).toEqual({ match: null })
  })

  it('reports an upstream failure without caching or leaking it', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: false, status: 500, json: async () => ({ secret: 'x' }) })))
    const { req, res } = mockReqRes({ query: { title: 'Solo Leveling' } })
    await handler(req, res)
    expect(res.statusCode).toBe(502)
    expect(res._json).toEqual({ message: 'MangaUpdates is unavailable' })
    expect(res._headers['cache-control']).toBeUndefined()
  })
})
