// client/src/pages/Valhalla/browse/browseQuery.js
// What Browse can show (sort modes, realms, genres, years), how a view is
// read from the URL, and how its pages are asked of AniList.
import { anilistFetchCached } from '../../../utils/anilistClient'
import { detectMangaType as detectType } from '../../../utils/anilistSearch'
import { C, TYPE_COLOR } from '../theme'
import { pick } from '../urlState'

// Pages are kept in memory for 15 minutes (page 1 also on this device,
// so Browse still shows something offline), so flipping between tabs
// doesn't spend AniList's budget again.
export const BROWSE_TTL = 15 * 60 * 1000

// A view not opened yet this visit waits this long before asking AniList,
// so flicking through tabs doesn't queue requests for ones the reader
// skips (and React's dev-mode double mount sends nothing twice).
export const SETTLE_MS = 250
export const openedViews = new Set()

export const PER_PAGE  = 25
// A page whose titles all drop out (no cover, already shown) is followed
// by at most one more, one after the other — never a burst.
export const MIN_NEW   = 10
export const MAX_CHAIN = 2
export const RADIUS    = 12

// Runes: Thurisaz (the force of the crowd), Tiwaz (glory), Fehu (wealth of
// readers), Naudiz (the newest need).
export const SORT_MODES = [
  { key: 'trending', label: 'Trending',          short: 'Trending',  rune: 'ᚦ', sort: 'TRENDING_DESC'   },
  { key: 'toprated', label: 'Top Rated',         short: 'Top Rated', rune: 'ᛏ', sort: 'SCORE_DESC'      },
  { key: 'popular',  label: 'Most Popular',      short: 'Popular',   rune: 'ᚠ', sort: 'POPULARITY_DESC' },
  { key: 'recent',   label: 'Recently Released', short: 'Recent',    rune: 'ᚾ', sort: 'START_DATE_DESC' },
  // Not out yet, most anticipated first (the dashboard's Coming soon "See all")
  { key: 'upcoming', label: 'Upcoming',          short: 'Upcoming',  rune: 'ᛃ', sort: 'POPULARITY_DESC', status: 'NOT_YET_RELEASED' },
]

export const TYPE_FILTERS = [
  { key: 'all',    label: 'All',    color: C.silver,          country: null },
  { key: 'manhwa', label: 'Manhwa', color: TYPE_COLOR.Manhwa, country: 'KR' },
  { key: 'manga',  label: 'Manga',  color: TYPE_COLOR.Manga,  country: 'JP' },
  { key: 'manhua', label: 'Manhua', color: TYPE_COLOR.Manhua, country: 'CN' },
]

// AniList's genres (the adult-only one left out: Browse is all-ages)
export const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]
export const YEAR_MIN = 1950
export const YEAR_MAX = new Date().getFullYear() + 1
export const YEARS = Array.from({ length: YEAR_MAX - YEAR_MIN + 1 }, (_, i) => YEAR_MAX - i)

const SORT_KEYS = SORT_MODES.map(m => m.key)
const TYPE_KEYS = TYPE_FILTERS.map(f => f.key)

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
  startDate { year }
`

// One query for every view; filters that aren't set are left out of the
// variables, and AniList then doesn't apply them. ID breaks ties, so a
// title can't slip between pages (or show on two) when scores are equal.
const BROWSE_QUERY = `
  query ($page: Int, $sort: [MediaSort], $status: MediaStatus, $statusNot: MediaStatus, $country: CountryCode, $genres: [String], $after: FuzzyDateInt, $before: FuzzyDateInt) {
    Page(page: $page, perPage: ${PER_PAGE}) {
      pageInfo { hasNextPage }
      media(
        type: MANGA
        format_not_in: [NOVEL]
        sort: $sort
        status: $status
        status_not: $statusNot
        isAdult: false
        countryOfOrigin: $country
        genre_in: $genres
        startDate_greater: $after
        startDate_lesser: $before
      ) { ${MEDIA_FIELDS} }
    }
  }
`

export const clampYear = v => {
  const n = parseInt(v, 10)
  return Number.isInteger(n) && n >= YEAR_MIN && n <= YEAR_MAX ? n : null
}

/** The view the URL asks for. */
export function readFilters(params) {
  const genres = (params.get('genres') || '').split(',').filter(g => GENRES.includes(g))
  let from = clampYear(params.get('from'))
  let to   = clampYear(params.get('to'))
  if (from && to && from > to) [from, to] = [to, from]
  return {
    sort:   pick(params, 'sort', SORT_KEYS, 'trending'),
    type:   pick(params, 'type', TYPE_KEYS, 'all'),
    genres: [...new Set(genres)].sort(),
    from, to,
  }
}
export const viewKey = f => JSON.stringify([f.sort, f.type, f.genres, f.from, f.to])
export const keyToFilters = key => {
  const [sort, type, genres, from, to] = JSON.parse(key)
  return { sort, type, genres, from, to }
}

export function variablesFor(f, page) {
  const mode    = SORT_MODES.find(m => m.key === f.sort) || SORT_MODES[0]
  const country = TYPE_FILTERS.find(t => t.key === f.type)?.country
  // Recently Released only makes sense for titles with a start date
  // (undated ones would otherwise sort first), so it always has a floor.
  let after = f.from ? (f.from - 1) * 10000 + 1231 : null
  if (!after && f.sort === 'recent') after = 10000101
  const vars = { page, sort: [mode.sort, 'ID_DESC'] }
  // Every view but Upcoming leaves out titles not released yet
  if (mode.status) vars.status = mode.status
  else vars.statusNot = 'NOT_YET_RELEASED'
  if (country) vars.country = country
  if (f.genres.length) vars.genres = f.genres
  if (after) vars.after = after
  if (f.to) vars.before = (f.to + 1) * 10000
  return vars
}

function fetchBrowsePage(filters, page) {
  return anilistFetchCached(BROWSE_QUERY, variablesFor(filters, page), { ttl: BROWSE_TTL, persist: page === 1 })
}

// Keeps titles worth a card: with a cover, not shown already, and dated
// when the view is Recently Released.
export function keepNew(media, seen, sortKey) {
  const out = []
  for (const i of media) {
    if (!i?.id || seen.has(i.id)) continue
    if (!getCover(i)) continue
    if (sortKey === 'recent' && !i.startDate?.year) continue
    seen.add(i.id)
    out.push(i)
  }
  return out
}

/**
 * Loads the next page of a view (and, if it brought fewer than MIN_NEW new
 * cards, one more after it). Resolves `{ items, nextPage, ended, error }`,
 * or null when `isCancelled()` turns true meanwhile.
 */
export async function loadMore(key, base, isCancelled) {
  const filters = keyToFilters(key)
  const seen = new Set(base.items.map(i => i.id))
  let items = base.items
  let page = base.nextPage
  let added = 0
  for (let n = 0; n < MAX_CHAIN; n++) {
    const data = await fetchBrowsePage(filters, page)
    if (isCancelled()) return null
    if (!data?.Page) return { items, nextPage: page, ended: false, error: added === 0 }
    const media = data.Page.media || []
    const fresh = keepNew(media, seen, filters.sort)
    items = fresh.length ? [...items, ...fresh] : items
    added += fresh.length
    page += 1
    // AniList can promise a next page and then send an empty one: that's the end
    if (!media.length || !data.Page.pageInfo?.hasNextPage) return { items, nextPage: page, ended: true, error: false }
    if (added >= MIN_NEW) break
  }
  return { items, nextPage: page, ended: false, error: false }
}

export function typeColor(item) {
  return TYPE_COLOR[detectType(item)] || C.primary
}

export function getTitle(item) {
  return item.title?.english || item.title?.romaji || item.title?.native || ''
}

// Grid posters are 100–200px wide, so AniList's `large` cover (~230px) is
// the default; the srcset only fetches extraLarge on high-density screens.
export function getCover(item) {
  return item.coverImage?.large || item.coverImage?.extraLarge || ''
}

export function formatScore(score) {
  if (!score) return null
  return (score / 10).toFixed(1)
}
