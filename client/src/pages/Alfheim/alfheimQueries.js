// AniList lookups for the Dashboard's personal sections: the airing schedule
// of titles in the user's list, and "Because you liked…" recommendations.
// Each is ONE request through the shared, rate-limited AniList client
// (several Page/Media blocks under aliases in a single query), cached in
// memory only: the id lists come from a personal list, so nothing is
// written to localStorage.
import { anilistFetchCached, isOffered } from '../../utils/anilistClient'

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
 * Today's and the next episodes for the given AniList ids. Resolves to a Map of
 * id → { upcoming: [{episode, airingAt}] }
 * (airingAt in ms). Titles with nothing scheduled are left out. Rejects
 * when AniList can't be reached.
 */
export async function fetchAiring(ids) {
  const unique = [...new Set(ids.map(Number).filter(n => n > 0))].sort((a, b) => a - b)
  if (!unique.length) return new Map()
  const chunks = []
  for (let i = 0; i < unique.length; i += CHUNK) chunks.push(unique.slice(i, i + CHUNK))

  // The day's edges, not the hour, so the answer can be kept
  const from = new Date().setHours(0, 0, 0, 0) / 1000 - 1, to = from + 86400 + 1
  const vars = ['$from: Int, $to: Int', ...chunks.map((_, i) => `$c${i}: [Int]`)].join(', ')
  const blocks = chunks.map((_, i) => `
    c${i}: Page(page: 1, perPage: ${CHUNK}) {
      media(id_in: $c${i}, type: ANIME) {
        id
        nextAiringEpisode { episode airingAt }
        airingSchedule(notYetAired: true, perPage: 8) { nodes { episode airingAt } }
      }
    }
    t${i}: Page(page: 1, perPage: ${CHUNK}) {
      airingSchedules(mediaId_in: $c${i}, airingAt_greater: $from, airingAt_lesser: $to) { mediaId episode airingAt }
    }`).join('')
  const variables = { from, to, ...Object.fromEntries(chunks.map((c, i) => [`c${i}`, c])) }

  const data = await anilistFetchCached(`query (${vars}) {${blocks}\n}`, variables, { ttl: TTL_AIRING })
  if (!data) throw new Error('AniList could not be reached')
  const out = new Map()
  chunks.forEach((_, i) => {
    const today = (data[`t${i}`]?.airingSchedules || []).filter(Boolean)
    ;(data[`c${i}`]?.media || []).forEach(m => {
      const ahead = m.airingSchedule?.nodes || []
      // What came out earlier today is no longer ahead
      const out = today.filter(t => t.mediaId === m.id && !ahead.some(n => n?.episode === t.episode))
      const nodes = [...out, ...ahead]
        .filter(n => n?.airingAt)
        .map(n => ({ episode: n.episode, airingAt: n.airingAt * 1000 }))
      const nx = m.nextAiringEpisode
      const upcoming = nodes.length ? nodes : nx?.airingAt ? [{ episode: nx.episode, airingAt: nx.airingAt * 1000 }] : []
      if (upcoming.length) out.set(m.id, { upcoming })
    })
  })
  return out
}

/**
 * Recommendations for up to three seed titles, in one request. Resolves to
 * [[media…]] in seed order, best-rated recommendations first. Rejects when AniList can't be reached.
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
  return seeds.map(id => (byId.get(id)?.recommendations?.nodes || [])
    .filter(n => n?.mediaRecommendation && !n.mediaRecommendation.isAdult && isOffered(n.mediaRecommendation) && (n.rating ?? 0) > 0)
    .map(n => n.mediaRecommendation))
}
