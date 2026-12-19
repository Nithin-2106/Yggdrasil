import { withCache, Uncached } from './apiCache'
import { anilistFetch } from './anilistClient'
import { rankResults, fallbackTerms, anilistTitles, keepRelevant, cleanSearchTerm, ANILIST_RANK } from './searchRank'

const TTL_SEARCH = 5 * 60 * 1000
const TTL_DETAIL = 10 * 60 * 1000
// client/src/utils/anilistAnimeSearch.js
// AniList GraphQL API utility for Alfheim (Anime)
// Replaces the retired Jikan/MyAnimeList integration — no MAL calls remain.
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
  season
  seasonYear
  averageScore
  popularity
  trending
  episodes
  duration
  genres
  startDate { year month day }
  endDate { year month day }
`

// ── Type helpers ──────────────────────────────────────────────────────────────

// Derive display format (Series / Movie / OVA / Special) from AniList's format enum
export function detectAnimeFormat(item) {
  const f = (item.format || '').toUpperCase()
  if (f === 'MOVIE')   return 'Movie'
  if (f === 'OVA')     return 'OVA'
  if (f === 'SPECIAL') return 'Special'
  return 'Series' // TV, TV_SHORT, ONA, MUSIC or anything else
}

// AniList score is 0–100; convert to 1 decimal /10
// score == null (not !score) so a real 0 score isn't swallowed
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

// Get best cover image: the biggest one, for the Info hero (and for what
// gets stored with a list entry, so later views can pick their own size)
export function getCover(item) {
  return item.coverImage?.extraLarge || item.coverImage?.large || ''
}

// Cover for poster cards and rails (~230px wide): AniList's `large`
export function getCardCover(item) {
  return item?.coverImage?.large || item?.coverImage?.extraLarge || item?.coverImage?.medium || ''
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

// Human-readable source material
export function formatSource(source) {
  if (!source) return null
  const map = {
    ORIGINAL:            'Original',
    MANGA:                'Manga',
    LIGHT_NOVEL:          'Light Novel',
    VISUAL_NOVEL:         'Visual Novel',
    VIDEO_GAME:           'Video Game',
    OTHER:                'Other',
    NOVEL:                'Novel',
    DOUJINSHI:            'Doujinshi',
    ANIME:                'Anime',
    WEB_NOVEL:            'Web Novel',
    LIVE_ACTION:          'Live Action',
    GAME:                 'Game',
    COMIC:                'Comic',
    MULTIMEDIA_PROJECT:   'Multimedia Project',
    PICTURE_BOOK:         'Picture Book',
  }
  return map[source] || source
}

// Current AniList season + year, used for "Recently Released" (this season airing)
function getCurrentSeason() {
  const m = new Date().getMonth()
  const y = new Date().getFullYear()
  const season = m < 3 ? 'WINTER' : m < 6 ? 'SPRING' : m < 9 ? 'SUMMER' : 'FALL'
  return { year: y, season }
}

// ── Search ────────────────────────────────────────────────────────────────────
const SEARCH_PER_PAGE = 24

// "  Naruto " and "naruto" are the same search (AniList ignores case), so
// they share one cache entry and one request; accents are dropped too
// ("Pokémon" finds far more on AniList as "pokemon").
export function normaliseSearchQuery(query) {
  return cleanSearchTerm(query)
}

const ANIME_SEARCH_GQL = `
  query ($search: String, $page: Int) {
    Page(page: $page, perPage: ${SEARCH_PER_PAGE}) {
      pageInfo { hasNextPage }
      media(
        search: $search
        type: ANIME
        format_not_in: [MUSIC]
        sort: [SEARCH_MATCH, POPULARITY_DESC]
        isAdult: false
      ) {
        ${MEDIA_FIELDS}
        synonyms
      }
    }
  }
`

// One AniList request for `term`; rejects when AniList couldn't be reached.
async function fetchAnimeSearch(term, page) {
  const data = await anilistFetch(ANIME_SEARCH_GQL, { search: term, page })
  if (!data) throw new Error('AniList search failed')
  return {
    items: (data.Page?.media || []).filter(m => m && !m.isAdult),
    hasNextPage: !!data.Page?.pageInfo?.hasNextPage,
  }
}

// The term that actually found something for a typed query (the query
// itself, or a looser fallback), so "Load more" asks for the same list.
const animeTermFor = new Map()

// One page of matches: { items, hasNextPage, term }, re-ranked by how well
// every title (English, romaji, native, synonyms) matches what was typed.
// When page 1 finds nothing, it retries once or twice with looser forms of
// the query ("re:zero!" → "re zero", "jujutsu kaisn" → "jujutsu"): at most
// three requests. Rejects when AniList couldn't be reached, so callers can
// tell "couldn't search" apart from "nothing matched" (never cached).
export async function searchAnimePage(query, page = 1) {
  const q = normaliseSearchQuery(query)
  if (!q) return { items: [], hasNextPage: false, term: '' }

  if (page > 1) {
    const term = animeTermFor.get(q) || (await searchAnimePage(q, 1)).term || q
    return withCache(`anilist:anime:search:${q}:p${page}`, TTL_SEARCH, async () => {
      const res = await fetchAnimeSearch(term, page)
      const items = rankResults(q, res.items, ANILIST_RANK)
      return { items: term === q ? items : keepRelevant(q, items, anilistTitles), hasNextPage: res.hasNextPage, term }
    })
  }

  return withCache(`anilist:anime:search:${q}:p1`, TTL_SEARCH, async () => {
    for (const term of [q, ...fallbackTerms(q)]) {
      const res = await fetchAnimeSearch(term, 1)
      if (!res.items.length) continue
      animeTermFor.set(q, term)
      const items = rankResults(q, res.items, ANILIST_RANK)
      return { items: term === q ? items : keepRelevant(q, items, anilistTitles), hasNextPage: res.hasNextPage, term }
    }
    animeTermFor.set(q, q)
    return { items: [], hasNextPage: false, term: q }
  })
}

// First page of matches ([] when nothing matched); rejects when AniList
// couldn't be reached.
export async function searchAnime(query) {
  const { items } = await searchAnimePage(query, 1)
  return items
}

// ── Dashboard bundle ──────────────────────────────────────────────────────────
// Trending, this season's airing shows and the Explore pool in ONE request.
// AniList allows ~30 requests a minute per IP and supports several `Page`
// blocks in a single GraphQL query, so the Dashboard costs 1 request instead
// of 6. The lists barely move, so the result is kept in the browser for a
// few hours and survives a reload.
const TTL_DASHBOARD  = 3 * 60 * 60 * 1000
const RAIL_COUNT     = 45

// Explore draws from five differently made slices, so the pool is broad but
// every title in it is a decent pick: well-known, critically liked, fan
// favourites, one random genre and one random era. A random page of each
// is read, and the choice is fixed for as long as the bundle is cached.
// Every slice: no adult titles, no music videos or recap specials, nothing
// unreleased and nothing rated below 62.
export const EXPLORE_SLICES = [
  { sort: 'POPULARITY_DESC', pages: 10 },
  { sort: 'SCORE_DESC',      pages: 5, extra: 'popularity_greater: 15000' },
  { sort: 'FAVOURITES_DESC', pages: 6 },
  { sort: 'SCORE_DESC',      pages: 3, extra: 'genre: $genre, popularity_greater: 8000' },
  { sort: 'POPULARITY_DESC', pages: 3, extra: 'startDate_greater: $from, startDate_lesser: $to, popularity_greater: 5000' },
]
const EXPLORE_PER_PAGE = 40
const EXPLORE_GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Horror', 'Mecha', 'Music', 'Mystery',
  'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]
// [from, to] as AniList fuzzy dates (YYYYMMDD)
const EXPLORE_ERAS = [
  [19800000, 19999999], [20000000, 20099999], [20100000, 20159999], [20160000, 20199999], [20200000, 29991231],
]
const EXPLORE_BASE = 'type: ANIME, isAdult: false, format_in: [TV, TV_SHORT, MOVIE, ONA, OVA], status_not: NOT_YET_RELEASED, genre_not_in: ["Hentai"], averageScore_greater: 62'

const randomOf = list => list[Math.floor(Math.random() * list.length)]
const withCover = list => (list || []).filter(item => getCover(item) !== '')

export async function fetchAnimeDashboard() {
  const { year, season } = getCurrentSeason()
  return withCache(`anilist:anime:dashboard:v2:${season}:${year}`, TTL_DASHBOARD, async () => {
    const vars = { year, season, genre: randomOf(EXPLORE_GENRES) }
    ;[vars.from, vars.to] = randomOf(EXPLORE_ERAS)
    EXPLORE_SLICES.forEach((s, i) => { vars[`p${i}`] = Math.floor(Math.random() * s.pages) + 1 })
    const explore = EXPLORE_SLICES.map((s, i) => `
        explore${i}: Page(page: $p${i}, perPage: ${EXPLORE_PER_PAGE}) {
          media(${EXPLORE_BASE}${s.extra ? `, ${s.extra}` : ''}, sort: [${s.sort}]) { ${MEDIA_FIELDS} isAdult }
        }`).join('')
    const q = `
      query ($year: Int, $season: MediaSeason, $genre: String, $from: FuzzyDateInt, $to: FuzzyDateInt, ${EXPLORE_SLICES.map((_, i) => `$p${i}: Int`).join(', ')}) {
        trending: Page(page: 1, perPage: ${RAIL_COUNT}) {
          media(
            type: ANIME
            format_not_in: [MUSIC]
            sort: [TRENDING_DESC]
            status_not: NOT_YET_RELEASED
            isAdult: false
          ) { ${MEDIA_FIELDS} }
        }
        seasonal: Page(page: 1, perPage: ${RAIL_COUNT}) {
          media(
            type: ANIME
            format_not_in: [MUSIC]
            season: $season
            seasonYear: $year
            sort: [POPULARITY_DESC]
            status_not: NOT_YET_RELEASED
            isAdult: false
          ) { ${MEDIA_FIELDS} }
        }${explore}
      }
    `
    const data = await anilistFetch(q, vars)
    if (!data) throw new Uncached(null)

    const trending = withCover(data.trending?.media)
    const seasonal = withCover(data.seasonal?.media)
    // Explore leaves out what the rails above it already show
    const seen = new Set([...trending, ...seasonal].map(item => item.id))
    const explorePool = EXPLORE_SLICES
      .flatMap((_, i) => withCover(data[`explore${i}`]?.media))
      .filter(item => !item.isAdult && !seen.has(item.id) && seen.add(item.id))

    return { trending, seasonal, explore: explorePool }
  }, { persist: true })
}

export async function fetchAnimeDetail(id) {
  return withCache(`anilist:anime:detail:${id}`, TTL_DETAIL, async () => {
    const q = `
      query ($id: Int) {
        Media(id: $id, type: ANIME) {
          id
          title { english romaji native }
          coverImage { medium large extraLarge }
          bannerImage
          format
          status
          season
          seasonYear
          source
          countryOfOrigin
          averageScore
          popularity
          favourites
          episodes
          duration
          genres
          tags { name rank isMediaSpoiler }
          startDate { year month day }
          endDate { year month day }
          description(asHtml: false)
          trailer { id site thumbnail }
          studios(sort: [FAVOURITES_DESC]) {
            edges {
              isMain
              node { id name }
            }
          }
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
              voiceActors(language: JAPANESE, sort: [RELEVANCE]) {
                name { full }
              }
              node {
                id
                name { full }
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
                coverImage { medium large }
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