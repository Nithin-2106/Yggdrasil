// AniList lookups for the Dashboard's personal sections: the airing schedule
// of titles in the user's list, and "Because you liked…" recommendations.
// Each is ONE request through the shared, rate-limited AniList client
// (several Page/Media blocks under aliases in a single query), cached in
// memory only: the id lists come from a personal list, so nothing is
// written to localStorage.
import { anilistFetchCached } from '../../utils/anilistClient'

const CARD_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large extraLarge }
  format
  status
  averageScore
  episodes
  genres
  startDate { year month day }
`

const CHUNK = 50
const TTL_AIRING = 15 * 60 * 1000
const TTL_RECS   = 60 * 60 * 1000

/**
 * Next episodes for the given AniList ids. Resolves to a Map of
 * id → { id, title, coverImage, format, episodes, next: {episode, airingAt}, upcoming: [{episode, airingAt}] }
 * (airingAt in ms). Titles with nothing scheduled are left out. Rejects
 * when AniList can't be reached.
 */
export async function fetchAiring(ids) {
  const unique = [...new Set(ids.map(Number).filter(n => n > 0))].sort((a, b) => a - b)
  if (!unique.length) return new Map()
  const chunks = []
  for (let i = 0; i < unique.length; i += CHUNK) chunks.push(unique.slice(i, i + CHUNK))

  const vars = chunks.map((_, i) => `$c${i}: [Int]`).join(', ')
  const blocks = chunks.map((_, i) => `
    c${i}: Page(page: 1, perPage: ${CHUNK}) {
      media(id_in: $c${i}, type: ANIME) {
        id
        title { english romaji native }
        coverImage { medium large }
        format
        episodes
        nextAiringEpisode { episode airingAt timeUntilAiring }
        airingSchedule(notYetAired: true, perPage: 8) { nodes { episode airingAt } }
      }
    }`).join('')
  const variables = Object.fromEntries(chunks.map((c, i) => [`c${i}`, c]))

  const data = await anilistFetchCached(`query (${vars}) {${blocks}\n}`, variables, { ttl: TTL_AIRING })
  if (!data) throw new Error('AniList could not be reached')
  const out = new Map()
  chunks.forEach((_, i) => {
    (data?.[`c${i}`]?.media || []).forEach(m => {
      const nodes = (m.airingSchedule?.nodes || [])
        .filter(n => n?.airingAt)
        .map(n => ({ episode: n.episode, airingAt: n.airingAt * 1000 }))
      const nx = m.nextAiringEpisode
      const next = nx?.airingAt ? { episode: nx.episode, airingAt: nx.airingAt * 1000 } : nodes[0] || null
      if (!next) return
      const upcoming = nodes.length ? nodes : [next]
      out.set(m.id, { id: m.id, title: m.title, coverImage: m.coverImage, format: m.format, episodes: m.episodes, next, upcoming })
    })
  })
  return out
}

/**
 * Recommendations for up to three seed titles, in one request. Resolves to
 * [{ seedId, items: [media…] }] in seed order, best-rated recommendations
 * first. Rejects when AniList can't be reached.
 */
export async function fetchRecommendations(seedIds) {
  const seeds = seedIds.slice(0, 3).map(Number)
  if (!seeds.length) return []
  // id_in (not one Media block per seed) so a title AniList has removed
  // can't fail the whole query
  const q = `
    query ($ids: [Int]) {
      Page(page: 1, perPage: 3) {
        media(id_in: $ids, type: ANIME) {
          id
          recommendations(sort: RATING_DESC, perPage: 16) {
            nodes { rating mediaRecommendation { ${CARD_FIELDS} isAdult } }
          }
        }
      }
    }`
  const data = await anilistFetchCached(q, { ids: seeds }, { ttl: TTL_RECS })
  if (!data) throw new Error('AniList could not be reached')
  const byId = new Map((data.Page?.media || []).map(m => [m.id, m]))
  return seeds.map(seedId => ({
    seedId,
    items: (byId.get(seedId)?.recommendations?.nodes || [])
      .filter(n => n?.mediaRecommendation && !n.mediaRecommendation.isAdult && (n.rating ?? 0) > 0)
      .map(n => n.mediaRecommendation),
  }))
}
