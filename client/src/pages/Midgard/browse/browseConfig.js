// client/src/pages/Midgard/browse/browseConfig.js
// Browse's sorts, realms and genres, and the pure helpers that build TMDB
// discover requests and rank what comes back (no React or network here, so
// they can be unit-tested).
import { detectDramaType, BLOCKED_GENRES } from '../../../utils/tmdbSearch'
import { WITHOUT_BLOCKED } from '../midgardData'
import { C, TYPE_COLOR } from '../theme'
import { itemDate } from '../entryShared'

export const TMDB_BASE = '/api/tmdb'

export const MAX_TMDB_PAGES  = 500
export const RADIUS          = 12
export const PAGE_TTL        = 15 * 60 * 1000 // discover pages, in memory only
export const SNAPSHOT_TTL    = 30 * 60 * 1000 // what Back restores
export const REQUEST_TIMEOUT = 10000
// Requests in flight at once (a realm has up to three countries)
export const CONCURRENCY     = 2
// One "Show more" keeps fetching (one page per country per round) until it
// has this many new cards, or MAX_ROUNDS rounds — TMDB pages can be mostly
// filtered out (no poster, too few votes, animation…).
export const BATCH_TARGET    = 18
export const MAX_ROUNDS      = 3
// A filter change waits this long before fetching, so flicking through
// tabs doesn't fire requests for tabs the user has already left
export const SWITCH_DELAY    = 160
// "Back to top" shows after this much scrolling
export const TOP_BUTTON_AFTER = 1400
export const SNAPSHOT_KEY    = 'mid:browse:v2'

// Runes: Thurisaz (force of the crowd), Tiwaz (glory), Sowilo (the sun that
// everyone turns toward), Jera (the turning year, the new harvest).
export const SORT_MODES = [
  { key: 'mostwatched', label: 'Most Watched',      short: 'Watched',   rune: 'ᚦ' },
  { key: 'toprated',    label: 'Top Rated',         short: 'Top Rated', rune: 'ᛏ' },
  { key: 'popularity',  label: 'Popularity',        short: 'Popular',   rune: 'ᛊ' },
  { key: 'recent',      label: 'Recently Released', short: 'Recent',    rune: 'ᛃ' },
  // Not out yet, soonest first (the dashboard's Coming soon "See all")
  { key: 'upcoming',    label: 'Upcoming',          short: 'Upcoming',  rune: 'ᚾ' },
]

export const TYPE_FILTERS = [
  { key: 'Kdrama', label: 'Korean',   color: TYPE_COLOR.Kdrama, countries: ['KR'] },
  { key: 'Cdrama', label: 'Chinese',  color: TYPE_COLOR.Cdrama, countries: ['CN', 'TW', 'HK'] },
  { key: 'Jdrama', label: 'Japanese', color: TYPE_COLOR.Jdrama, countries: ['JP'] },
]

// TMDB's genre lists differ between series and films (series have no
// "Romance"; films have no "Sci-Fi & Fantasy"). Animation, Reality, Talk
// and News are left out: Browse never shows them.
export const GENRES = {
  tv: [
    { id: 10759, label: 'Action & Adventure' },
    { id: 35,    label: 'Comedy' },
    { id: 80,    label: 'Crime' },
    { id: 18,    label: 'Drama' },
    { id: 10751, label: 'Family' },
    { id: 9648,  label: 'Mystery' },
    { id: 10765, label: 'Sci-Fi & Fantasy' },
    { id: 10766, label: 'Soap' },
    { id: 10768, label: 'War & Politics' },
  ],
  movie: [
    { id: 28,    label: 'Action' },
    { id: 12,    label: 'Adventure' },
    { id: 35,    label: 'Comedy' },
    { id: 80,    label: 'Crime' },
    { id: 18,    label: 'Drama' },
    { id: 10751, label: 'Family' },
    { id: 14,    label: 'Fantasy' },
    { id: 36,    label: 'History' },
    { id: 27,    label: 'Horror' },
    { id: 10402, label: 'Music' },
    { id: 9648,  label: 'Mystery' },
    { id: 10749, label: 'Romance' },
    { id: 878,   label: 'Science Fiction' },
    { id: 53,    label: 'Thriller' },
    { id: 10752, label: 'War' },
  ],
}

export const MIN_YEAR = 1960
export const thisYear = () => new Date().getFullYear()

// ── Helpers ───────────────────────────────────────────────────────────────────
// Original language first, origin country as the fallback (co-productions)
export function getDramaType(item) {
  const type = detectDramaType(item)
  return type === 'Drama' ? null : type
}

export function typeColor(type) {
  return TYPE_COLOR[type] || C.primary
}

export function typeLabel(type) {
  if (type === 'Kdrama') return 'Korean'
  if (type === 'Cdrama') return 'Chinese'
  if (type === 'Jdrama') return 'Japanese'
  return type
}

// "Recently Released" keeps brand-new dramas that have few votes yet; the
// other sorts still skip barely-voted titles.
export function isValidItem(item, typeKey, sortMode) {
  if (!item || item.id == null || !item.poster_path) return false
  const type = getDramaType(item)
  if (!type) return false
  if (typeKey && type !== typeKey) return false
  if ((item.genre_ids || []).some(g => BLOCKED_GENRES.has(g))) return false
  // New and upcoming dramas have few votes (or none) yet
  if (sortMode !== 'recent' && sortMode !== 'upcoming' && (item.vote_count || 0) < 10) return false
  if (sortMode === 'upcoming' && !(itemDate(item) > isoDay(new Date()))) return false
  return true
}

// Films are matched on origin country AND original language (TMDB tags many
// foreign co-productions with an Asian origin country).
export const FILM_LANGUAGE = { KR: 'ko', CN: 'zh', TW: 'zh', HK: 'cn', JP: 'ja' }

export function getSortParam(sortMode, kind) {
  if (sortMode === 'toprated')    return 'vote_average.desc'
  if (sortMode === 'recent')      return kind === 'movie' ? 'primary_release_date.desc' : 'first_air_date.desc'
  if (sortMode === 'mostwatched') return 'vote_count.desc'
  // Upcoming: the most anticipated pages first; sortPool orders them by date
  return 'popularity.desc'
}

// Local dates, not UTC, so today's premieres count from local midnight
export const isoDay = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function getExtraParams(sortMode, kind, year) {
  const dateField = kind === 'movie' ? 'primary_release_date' : 'first_air_date'
  const out = {}
  if (sortMode === 'upcoming') {
    // Premiering after today; with a year chosen, that year narrows it further
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1)
    out[`${dateField}.gte`] = isoDay(tomorrow)
  } else if (sortMode === 'recent') {
    // No vote minimum here: new dramas have few votes. Upcoming ones are
    // left out. With a year chosen, that year replaces the last-3-years window.
    if (!year) out[`${dateField}.gte`] = isoDay(new Date(Date.now() - 3 * 365 * 24 * 60 * 60 * 1000))
    out[`${dateField}.lte`] = isoDay(new Date())
  } else {
    // Skip barely-voted titles that isValidItem would drop anyway, so TMDB's
    // page count ends where the usable titles do
    out['vote_count.gte'] = sortMode === 'toprated' ? 50 : 10
  }
  return out
}

export function discoverUrl({ country, sortMode, page, kind, genre, year }) {
  const film = kind === 'movie'
  const p = new URLSearchParams({ path: `discover/${film ? 'movie' : 'tv'}`, with_origin_country: country })
  if (film && FILM_LANGUAGE[country]) p.set('with_original_language', FILM_LANGUAGE[country])
  p.set('sort_by', getSortParam(sortMode, kind))
  // Animation, reality, talk and news are left out on TMDB's side (as
  // Search does), so pages aren't spent on titles the grid would drop
  p.set('without_genres', WITHOUT_BLOCKED)
  p.set('include_adult', 'false')
  for (const [k, v] of Object.entries(getExtraParams(sortMode, kind, year))) p.set(k, String(v))
  if (genre) p.set('with_genres', String(genre))
  if (year) p.set(film ? 'primary_release_year' : 'first_air_date_year', String(year))
  p.set('page', String(page))
  return `${TMDB_BASE}?${p}`
}

export function sortPool(items, sortMode) {
  if (sortMode === 'toprated') {
    return [...items].sort((a, b) => {
      const diff = (b.vote_average || 0) - (a.vote_average || 0)
      return diff !== 0 ? diff : (b.vote_count || 0) - (a.vote_count || 0)
    })
  }
  if (sortMode === 'recent') {
    return [...items].sort((a, b) => {
      const diff = itemDate(b).localeCompare(itemDate(a))
      return diff !== 0 ? diff : (b.popularity || 0) - (a.popularity || 0)
    })
  }
  if (sortMode === 'upcoming') {
    // Soonest premiere first
    return [...items].sort((a, b) => {
      const diff = itemDate(a).localeCompare(itemDate(b))
      return diff !== 0 ? diff : (b.popularity || 0) - (a.popularity || 0)
    })
  }
  if (sortMode === 'popularity') {
    return [...items].sort((a, b) => (b.popularity || 0) - (a.popularity || 0))
  }
  // mostwatched — sort by vote_count desc, tiebreak by vote_average
  return [...items].sort((a, b) => {
    const diff = (b.vote_count || 0) - (a.vote_count || 0)
    return diff !== 0 ? diff : (b.vote_average || 0) - (a.vote_average || 0)
  })
}

// Valid ?sort= and ?realm= values
export const SORT_KEYS = new Set(SORT_MODES.map(m => m.key))
export const TYPE_KEYS = new Set(TYPE_FILTERS.map(f => f.key))

// What an unloaded view renders as
export const EMPTY_VIEW = { key: '', attempt: -1, items: [], cursors: {}, status: 'loading', more: 'idle' }

export const EASE = 'cubic-bezier(.16,1,.3,1)'
