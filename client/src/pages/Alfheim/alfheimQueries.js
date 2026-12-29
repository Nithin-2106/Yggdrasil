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

const PER_PAGE = 50
const WEEK = 7 * 24 * 60 * 60 // seconds
const TTL_AIRING = 15 * 60 * 1000
const TTL_RECS   = 60 * 60 * 1000

const WEEK_PAGES = 4 // of fifty episodes

/**
 * When the given AniList ids air: from this morning to a week ahead, then the
 * nearest fifty after that. Resolves to a Map of id → [{ episode, airingAt }]
 * (in ms, the soonest first); titles with nothing scheduled are left out. The
 * whole list goes into one question, however long it is. Rejects when AniList
 * can't be reached.
 */
export async function fetchAiring(ids) {
  const unique = [...new Set(ids.map(Number).filter(n => n > 0))].sort((a, b) => a - b)
  const out = new Map()
  if (!unique.length) return out
  // The day's edges, not the hour, so the answer can be kept
  const morning = new Date()
  morning.setHours(0, 0, 0, 0)
  const from = morning.getTime() / 1000 - 1, to = from + WEEK + 1
  const query = (page, later) => `
    query ($ids: [Int], $from: Int, $to: Int) {
      week: Page(page: ${page}, perPage: ${PER_PAGE}) {
        pageInfo { hasNextPage }
        airingSchedules(mediaId_in: $ids, airingAt_greater: $from, airingAt_lesser: $to, sort: TIME) { mediaId episode airingAt }
      }${later ? `
      later: Page(page: 1, perPage: ${PER_PAGE}) {
        airingSchedules(mediaId_in: $ids, airingAt_greater: $to, sort: TIME) { mediaId episode airingAt }
      }` : ''}
    }`
  const week = [], later = []
  for (let page = 1, more = true; more && page <= WEEK_PAGES; page++) {
    const data = await anilistFetchCached(query(page, page === 1), { ids: unique, from, to }, { ttl: TTL_AIRING })
    if (!data?.week) throw new Error('AniList could not be reached')
    week.push(...(data.week.airingSchedules || []))
    later.push(...(data.later?.airingSchedules || []))
    more = !!data.week.pageInfo?.hasNextPage
  }
  for (const e of [...week, ...later]) {
    if (!e?.airingAt) continue
    if (!out.has(e.mediaId)) out.set(e.mediaId, [])
    out.get(e.mediaId).push({ episode: e.episode, airingAt: e.airingAt * 1000 })
  }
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
