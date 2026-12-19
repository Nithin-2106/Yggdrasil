import { withCache, Uncached } from './apiCache'
import { anilistFetch } from './anilistClient'
import { rankResults, fallbackTerms, anilistTitles, keepRelevant, cleanSearchTerm, ANILIST_RANK } from './searchRank'

const TTL_SEARCH = 5 * 60 * 1000
const TTL_DETAIL = 10 * 60 * 1000
// client/src/utils/anilistSearch.js
// AniList GraphQL API utility for Valhalla (Manga / Manhwa / Manhua)
//
// anilistFetch now comes from the shared anilistClient — AniList enforces
// one rate-limit budget across the whole app (Alfheim + Valhalla both draw
// from it), so every call here goes through that shared, throttled,
// retrying queue instead of hitting graphql.anilist.co directly.

// ── Shared field fragment ─────────────────────────────────────────────────────
const MEDIA_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large extraLarge }
  format
  status
  countryOfOrigin
  averageScore
  popularity
  trending
  chapters
  volumes
  genres
  startDate { year month day }
  endDate { year month day }
`

// ── Type helpers ──────────────────────────────────────────────────────────────

// Derive Manga / Manhwa / Manhua from countryOfOrigin
export function detectMangaType(item) {
  const country = item.countryOfOrigin || ''
  if (country === 'KR') return 'Manhwa'
  // Taiwan and Hong Kong publish manhua too
  if (country === 'CN' || country === 'TW' || country === 'HK') return 'Manhua'
  return 'Manga' // JP or anything else
}

// Derive display format from AniList format field
export function detectMangaFormat(item) {
  const f = (item.format || '').toUpperCase()
  if (f === 'ONE_SHOT') return 'Special'
  return 'Series'
}

// AniList score is 0–100; convert to 1 decimal /10
// FIX: use score == null instead of !score so a real 0 score isn't swallowed
export function formatScore(score) {
  if (score == null) return null
  return (score / 10).toFixed(1)
}

// Get best available title
export function getTitle(item) {
  return item.title?.english || item.title?.romaji || item.title?.native || ''
}

// Get year from startDate
export function getYear(item) {
  return item.startDate?.year || null
}

// Get best cover image
export function getCover(item) {
  return item.coverImage?.extraLarge || item.coverImage?.large || ''
}

// Human-readable publication status
export function formatStatus(status) {
  if (!status) return ''
  const map = {
    FINISHED:         'Finished',
    RELEASING:        'Releasing',
    NOT_YET_RELEASED: 'Upcoming',
    CANCELLED:        'Cancelled',
    HIATUS:           'On Hiatus',
  }
  return map[status] || status
}

// ── Search ────────────────────────────────────────────────────────────────────
const SEARCH_PER_PAGE = 24

// "Solo", " solo " and "SOLO  leveling" are one search as far as AniList is
// concerned, so they share one cache entry (and one request).
export function normaliseSearchQuery(query) {
  return cleanSearchTerm(query)
}

// One page of results: `{ media, hasNextPage }`, or `null` when AniList
// couldn't be reached (so callers can tell "no results" from "search
// failed"). Adult titles are left out unless `includeAdult` is set.
//
// Results are re-ranked by how well every title (English, romaji, native,
// synonyms) matches what was typed. When page 1 finds nothing, it retries
// once or twice with looser forms of the query ("solo levling" → "solo"):
// at most three requests. Novels are left out.
const mangaSearchGql = includeAdult => `
  query ($search: String, $page: Int) {
    Page(page: $page, perPage: ${SEARCH_PER_PAGE}) {
      pageInfo { hasNextPage }
      media(
        search: $search
        type: MANGA
        format_not_in: [NOVEL, MUSIC]
        sort: [SEARCH_MATCH, POPULARITY_DESC]
        ${includeAdult ? '' : 'isAdult: false'}
      ) {
        ${MEDIA_FIELDS}
        synonyms
        isAdult
      }
    }
  }
`

// One AniList request for `term`; null when AniList couldn't be reached.
async function fetchMangaSearch(term, page, includeAdult) {
  const data = await anilistFetch(mangaSearchGql(includeAdult), { search: term, page })
  if (!data) return null
  return {
    media: (data.Page?.media || []).filter(m => m && (includeAdult || !m.isAdult)),
    hasNextPage: !!data.Page?.pageInfo?.hasNextPage,
  }
}

// The term that actually found something for a typed query, so "Load
// more" pages through the same list.
const mangaTermFor = new Map()

export async function searchMangaPage(query, { includeAdult = false, page = 1 } = {}) {
  const q = normaliseSearchQuery(query)
  if (!q) return { media: [], hasNextPage: false, term: '' }
  const adultKey = includeAdult ? 'adult:' : ''
  const ranked = (term, res) => {
    const media = rankResults(q, res.media, ANILIST_RANK)
    return { media: term === q ? media : keepRelevant(q, media, anilistTitles), hasNextPage: res.hasNextPage, term }
  }

  if (page > 1) {
    let term = mangaTermFor.get(adultKey + q)
    if (!term) {
      const first = await searchMangaPage(q, { includeAdult, page: 1 })
      if (!first) return null
      term = first.term || q
    }
    return withCache(`anilist:search:${adultKey}p${page}:${q}`, TTL_SEARCH, async () => {
      const res = await fetchMangaSearch(term, page, includeAdult)
      if (!res) throw new Uncached(null)
      return ranked(term, res)
    })
  }

  return withCache(`anilist:search:${adultKey}p1:${q}`, TTL_SEARCH, async () => {
    for (const term of [q, ...fallbackTerms(q)]) {
      const res = await fetchMangaSearch(term, 1, includeAdult)
      if (!res) throw new Uncached(null)
      if (!res.media.length) continue
      mangaTermFor.set(adultKey + q, term)
      return ranked(term, res)
    }
    mangaTermFor.set(adultKey + q, q)
    return { media: [], hasNextPage: false, term: q }
  })
}

// First page only, as a plain list (or `null` when AniList is unreachable).
export async function searchManga(query, opts = {}) {
  const res = await searchMangaPage(query, { ...opts, page: 1 })
  return res ? res.media : null
}

// ── Dashboard bundle ──────────────────────────────────────────────────────────
// Trending, Recently Released and the Explore pool in ONE request (AniList
// allows ~30 requests a minute per IP, and one GraphQL query can hold several
// `Page` blocks). This replaces up to 16 requests: Trending and Recently
// Released used to page through results 50 at a time and filter in the
// browser; now the country filter runs on AniList's side.
// Kept in the browser for a few hours, so a reload costs nothing.
const TTL_DASHBOARD = 3 * 60 * 60 * 1000
const RAIL_COUNT    = 45

// Explore draws from five differently made slices, so the pool is broad but
// every title in it is a decent pick: well-known, critically liked, fan
// favourites, one random genre and one random country (manga, manhwa or
// manhua). A random page of each is read, and the choice is fixed for as
// long as the bundle is cached. Every slice: no adult titles, no novels,
// nothing unreleased and nothing rated below 62.
export const EXPLORE_SLICES = [
  { sort: 'POPULARITY_DESC', pages: 10 },
  { sort: 'SCORE_DESC',      pages: 5, extra: 'popularity_greater: 8000' },
  { sort: 'FAVOURITES_DESC', pages: 6 },
  { sort: 'SCORE_DESC',      pages: 3, extra: 'genre: $genre, popularity_greater: 4000' },
  { sort: 'POPULARITY_DESC', pages: 4, extra: 'countryOfOrigin: $country' },
]
const EXPLORE_PER_PAGE = 40
const EXPLORE_GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Horror', 'Mystery', 'Psychological',
  'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]
const EXPLORE_COUNTRIES = ['JP', 'KR', 'CN']
const EXPLORE_BASE = 'type: MANGA, isAdult: false, format_in: [MANGA, ONE_SHOT], status_not: NOT_YET_RELEASED, genre_not_in: ["Hentai"], averageScore_greater: 62'

const randomOf = list => list[Math.floor(Math.random() * list.length)]
const withCover = list => (list || []).filter(item => getCover(item) !== '')

export async function fetchMangaDashboard() {
  return withCache('anilist:manga:dashboard:v2', TTL_DASHBOARD, async () => {
    const vars = { genre: randomOf(EXPLORE_GENRES), country: randomOf(EXPLORE_COUNTRIES) }
    EXPLORE_SLICES.forEach((s, i) => { vars[`p${i}`] = Math.floor(Math.random() * s.pages) + 1 })
    const rail = `type: MANGA, format_not_in: [NOVEL, MUSIC], status_not: NOT_YET_RELEASED, isAdult: false`
    const explore = EXPLORE_SLICES.map((s, i) => `
        explore${i}: Page(page: $p${i}, perPage: ${EXPLORE_PER_PAGE}) {
          media(${EXPLORE_BASE}${s.extra ? `, ${s.extra}` : ''}, sort: [${s.sort}]) { ${MEDIA_FIELDS} isAdult }
        }`).join('')
    const q = `
      query ($genre: String, $country: CountryCode, ${EXPLORE_SLICES.map((_, i) => `$p${i}: Int`).join(', ')}) {
        trendingKR: Page(page: 1, perPage: 50) {
          media(${rail}, countryOfOrigin: "KR", sort: [TRENDING_DESC]) { ${MEDIA_FIELDS} }
        }
        trendingCN: Page(page: 1, perPage: 50) {
          media(${rail}, countryOfOrigin: "CN", sort: [TRENDING_DESC]) { ${MEDIA_FIELDS} }
        }
        recent: Page(page: 1, perPage: 50) {
          media(${rail}, countryOfOrigin: "KR", startDate_greater: 10000101, sort: [START_DATE_DESC]) { ${MEDIA_FIELDS} }
        }${explore}
      }
    `
    const data = await anilistFetch(q, vars)
    if (!data) throw new Uncached(null)

    // Manhwa and manhua merged back into one trending order.
    const trending = withCover([...(data.trendingKR?.media || []), ...(data.trendingCN?.media || [])])
      .sort((a, b) => (b.trending || 0) - (a.trending || 0))
      .slice(0, RAIL_COUNT)
    const recent = withCover(data.recent?.media)
      .filter(item => item.startDate?.year)
      .slice(0, RAIL_COUNT)

    // Explore leaves out what the rails above it already show
    const seen = new Set([...trending, ...recent].map(item => item.id))
    const explorePool = EXPLORE_SLICES
      .flatMap((_, i) => withCover(data[`explore${i}`]?.media))
      .filter(item => !item.isAdult && !seen.has(item.id) && seen.add(item.id))

    return { trending, recent, explore: explorePool }
  }, { persist: true })
}

export async function fetchMangaDetail(id) {
  return withCache(`anilist:detail:${id}`, TTL_DETAIL, async () => {
    const q = `
      query ($id: Int) {
        Media(id: $id, type: MANGA) {
          id
          title { english romaji native }
          coverImage { large extraLarge }
          bannerImage
          format
          status
          countryOfOrigin
          averageScore
          popularity
          favourites
          chapters
          volumes
          genres
          tags { name rank isMediaSpoiler }
          startDate { year month day }
          endDate { year month day }
          description(asHtml: false)
          staff(sort: [RELEVANCE]) {
            edges {
              role
              node {
                id
                name { full }
                image { large }
              }
            }
          }
          characters(sort: [ROLE, RELEVANCE], perPage: 24) {
            edges {
              role
              node {
                id
                name { full native }
                image { large }
              }
            }
          }
          relations {
            edges {
              relationType
              node {
                id
                title { english romaji }
                coverImage { large }
                type
                format
                status
              }
            }
          }
          externalLinks {
            url
            site
            type
          }
        }
      }
    `
    const data = await anilistFetch(q, { id })
    if (!data) throw new Uncached(null)
    return data?.Media || null
  })
}