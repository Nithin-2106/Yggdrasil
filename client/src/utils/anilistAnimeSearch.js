import { withCache, Uncached } from './apiCache'
import { anilistFetch } from './anilistClient'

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

// Covers saved with list / Top 10 entries are AniList's extraLarge. On
// AniList's CDN the sizes differ only by folder (extraLarge lives in
// /cover/large/, large in /cover/medium/, medium in /cover/small/), so a card
// can ask for a smaller file. Anything else (a custom cover) is left as is.
const ANILIST_COVER = /^(https:\/\/s4\.anilist\.co\/file\/anilistcdn\/media\/(?:anime|manga)\/cover\/)large\//
function smallStoredCover(url, size = 'card') {
  if (!url || !ANILIST_COVER.test(url)) return url || ''
  return url.replace(ANILIST_COVER, `$1${size === 'thumb' ? 'small' : 'medium'}/`)
}

// <img> props for a stored cover: the smaller file, falling back to the
// stored one if the smaller file can't be loaded.
export function storedCoverProps(url, size = 'card') {
  const src = smallStoredCover(url, size)
  return {
    src,
    onError: src !== url
      ? e => { if (e.currentTarget.src !== url) e.currentTarget.src = url }
      : undefined,
  }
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
// they share one cache entry and one request.
export function normaliseSearchQuery(query) {
  return (query || '').trim().replace(/\s+/g, ' ').toLowerCase()
}

// One page of matches: { items, hasNextPage }. Rejects when AniList couldn't
// be reached.
export async function searchAnimePage(query, page = 1) {
  const q = normaliseSearchQuery(query)
  if (!q) return { items: [], hasNextPage: false }

  return withCache(`anilist:anime:search:${q}:p${page}`, TTL_SEARCH, async () => {
    const qGql = `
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
          }
        }
      }
    `
    const data = await anilistFetch(qGql, { search: q, page })
    // A failed request rejects (never cached), so callers can tell "AniList
    // couldn't be reached" apart from "nothing matched".
    if (!data) throw new Error('AniList search failed')
    return {
      items: data?.Page?.media || [],
      hasNextPage: !!data?.Page?.pageInfo?.hasNextPage,
    }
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
const EXPLORE_SORTS  = ['POPULARITY_DESC', 'SCORE_DESC', 'TRENDING_DESC', 'FAVOURITES_DESC']

const withCover = list => (list || []).filter(item => getCover(item) !== '')

export async function fetchAnimeDashboard() {
  const { year, season } = getCurrentSeason()
  return withCache(`anilist:anime:dashboard:${season}:${year}`, TTL_DASHBOARD, async () => {
    // Explore pulls a random page (1–5) of each sort, as before; the choice
    // is fixed for as long as the bundle is cached.
    const pages = EXPLORE_SORTS.map(() => Math.floor(Math.random() * 5) + 1)
    const explore = EXPLORE_SORTS.map((sort, i) => `
        explore${i}: Page(page: $p${i}, perPage: 50) {
          media(type: ANIME, format_not_in: [MUSIC], sort: [${sort}], isAdult: false) { ${MEDIA_FIELDS} }
        }`).join('')
    const q = `
      query ($year: Int, $season: MediaSeason, $p0: Int, $p1: Int, $p2: Int, $p3: Int) {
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
    const data = await anilistFetch(q, { year, season, p0: pages[0], p1: pages[1], p2: pages[2], p3: pages[3] })
    if (!data) throw new Uncached(null)

    const seen = new Set()
    const explorePool = EXPLORE_SORTS
      .flatMap((_, i) => withCover(data[`explore${i}`]?.media))
      .filter(item => !seen.has(item.id) && seen.add(item.id))

    return {
      trending: withCover(data.trending?.media),
      seasonal: withCover(data.seasonal?.media),
      explore:  explorePool,
    }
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