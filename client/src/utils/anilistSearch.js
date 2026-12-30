import { withCache, Uncached } from './apiCache'
import { readAdult } from './adultPref'
import { anilistFetch, NOT_FOUND, NOT_OFFERED } from './anilistClient'
import { tellFirst } from './explorePick'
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
  chapters
  genres
  startDate { year month day }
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

// ── Search (the Top 10 picker's; the Search page has its own finder) ──────────
const MANGA_SEARCH_GQL = `
  query ($search: String, $adult: Boolean) {
    Page(perPage: 24) {
      media(
        search: $search
        type: MANGA
        format_not_in: [NOVEL, MUSIC]
        sort: [SEARCH_MATCH, POPULARITY_DESC]
        isAdult: $adult
      ) {
        ${MEDIA_FIELDS}
        synonyms
      }
    }
  }
`

// The first matches, re-ranked by how well every title (English, romaji,
// native, synonyms) matches what was typed; [] when nothing did, `null` when
// AniList couldn't be reached. With no match it retries once or twice with
// looser forms of the query ("solo levling" → "solo"): at most three
// requests.
export async function searchManga(query) {
  const q = cleanSearchTerm(query)
  if (!q) return []
  // (AniList gives 18+ titles too when nothing is said of them)
  const only = readAdult() === 'no' ? { adult: false } : {}
  return withCache(`anilist:search:${JSON.stringify(only)}${q}`, TTL_SEARCH, async () => {
    for (const term of [q, ...fallbackTerms(q)]) {
      const data = await anilistFetch(MANGA_SEARCH_GQL, { search: term, ...only })
      if (!data) throw new Uncached(null)
      const media = rankResults(q, (data.Page?.media || []).filter(Boolean), ANILIST_RANK)
      if (media.length) return term === q ? media : keepRelevant(q, media, anilistTitles)
    }
    return []
  })
}

// ── Dashboard bundle ──────────────────────────────────────────────────────────
// Trending, the best known of the last half year, what's announced and the
// Explore pool in ONE request (AniList allows ~30 requests a minute per IP,
// and one GraphQL query can hold several `Page` blocks).
// Kept in the browser for a few hours, so a reload costs nothing.
const TTL_DASHBOARD = 3 * 60 * 60 * 1000
const RAIL_COUNT    = 45

// Explore draws from five differently made slices, so the pool is broad but
// every title in it is a decent pick: well-known, critically liked, fan
// favourites, one random genre and one random country (manga, manhwa or
// manhua). A random page of each is read, and the choice is fixed for as
// long as the bundle is cached. Every slice: no adult titles, no novels,
// nothing unreleased and nothing rated below 62.
const EXPLORE_SLICES = [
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
const EXPLORE_BASE = `type: MANGA, isAdult: false, format_in: [MANGA, ONE_SHOT], status_not: NOT_YET_RELEASED, genre_not_in: ${NOT_OFFERED}, averageScore_greater: 62`

const randomOf = list => list[Math.floor(Math.random() * list.length)]
const withCover = list => (list || []).filter(item => getCover(item) !== '')

export async function fetchMangaDashboard() {
  return withCache('anilist:manga:dashboard:v6', TTL_DASHBOARD, async () => {
    const vars = { genre: randomOf(EXPLORE_GENRES), country: randomOf(EXPLORE_COUNTRIES) }
    EXPLORE_SLICES.forEach((s, i) => { vars[`p${i}`] = Math.floor(Math.random() * s.pages) + 1 })
    const since = new Date()
    since.setMonth(since.getMonth() - 6)
    vars.since = since.getFullYear() * 10000 + (since.getMonth() + 1) * 100 + since.getDate()
    const rail = `type: MANGA, format_not_in: [NOVEL, MUSIC], isAdult: false, genre_not_in: ${NOT_OFFERED}`
    const explore = EXPLORE_SLICES.map((s, i) => `
        explore${i}: Page(page: $p${i}, perPage: ${EXPLORE_PER_PAGE}) {
          media(${EXPLORE_BASE}${s.extra ? `, ${s.extra}` : ''}, sort: [${s.sort}]) { ${MEDIA_FIELDS} isAdult }
        }`).join('')
    const q = `
      query ($genre: String, $country: CountryCode, $since: FuzzyDateInt, ${EXPLORE_SLICES.map((_, i) => `$p${i}: Int`).join(', ')}) {
        trending: Page(page: 1, perPage: ${RAIL_COUNT}) {
          media(${rail}, status_not: NOT_YET_RELEASED, sort: [TRENDING_DESC]) { ${MEDIA_FIELDS} bannerImage description(asHtml: false) }
        }
        recent: Page(page: 1, perPage: ${RAIL_COUNT}) {
          media(${rail}, status_not: NOT_YET_RELEASED, startDate_greater: $since, sort: [POPULARITY_DESC]) { ${MEDIA_FIELDS} bannerImage description(asHtml: false) }
        }
        soon: Page(page: 1, perPage: 24) {
          media(${rail}, status: NOT_YET_RELEASED, sort: [POPULARITY_DESC]) { ${MEDIA_FIELDS} }
        }${explore}
      }
    `
    const data = await anilistFetch(q, vars)
    if (!data) throw new Uncached(null)

    const trending = tellFirst(withCover(data.trending?.media))
    // (a re-listed older title can slip through AniList's date filter)
    const recent = tellFirst(withCover(data.recent?.media).filter(m => (m.startDate?.year || 0) >= since.getFullYear()))

    // Explore leaves out what the rails above it already show
    const seen = new Set([...trending, ...recent].map(item => item.id))
    const explorePool = EXPLORE_SLICES
      .flatMap((_, i) => withCover(data[`explore${i}`]?.media))
      .filter(item => !item.isAdult && !seen.has(item.id) && seen.add(item.id))

    return { trending, recent, soon: withCover(data.soon?.media).filter(m => !/to be announced/i.test(getTitle(m))), explore: explorePool }
  }, { persist: true, early: true })
}

/** Resolves the title; null when AniList didn't answer, false when it has no such title. */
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
            isDisabled
          }
        }
      }
    `
    const data = await anilistFetch(q, { id })
    if (!data) throw new Uncached(null)
    if (data === NOT_FOUND) throw new Uncached(false)
    return data?.Media || null
  })
}