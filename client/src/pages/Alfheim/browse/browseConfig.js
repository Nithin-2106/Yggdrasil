// client/src/pages/Alfheim/browse/browseConfig.js
// Browse's sort modes and filters, the AniList query they build, and the
// checks that keep URL values to known ones (no React here)
import { C, FORMAT_COLOR } from '../theme'

// Browse pages are kept in memory for 15 minutes, so flipping between sort
// tabs and filters doesn't spend AniList's ~30-a-minute budget again. Page 1
// of each view is also kept on the device, so Browse shows something offline.
export const BROWSE_TTL = 15 * 60 * 1000

export const PER_PAGE  = 30
export const RADIUS    = 12
// Flicking through tabs: a view only starts loading once it has been open
// this long, so tabs passed on the way don't spend requests
export const TAB_SETTLE_MS = 220
// A page can come back with nothing new (all duplicates or no covers):
// look at most this many pages ahead for something to show
export const MAX_SKIP = 3

export const EASE = 'cubic-bezier(.16,1,.3,1)'

// Runes: Wunjo (joy, now showing), Tiwaz (glory), Thurisaz (force of the
// crowd), Naudiz (the waiting need).
export const SORT_MODES = [
  { key: 'airing',     label: 'Currently Airing', short: 'Airing',    rune: 'ᚹ', sort: 'POPULARITY_DESC', status: 'RELEASING' },
  { key: 'toprated',   label: 'Top Rated',        short: 'Top Rated', rune: 'ᛏ', sort: 'SCORE_DESC',      statusNot: 'NOT_YET_RELEASED' },
  { key: 'popularity', label: 'Most Popular',     short: 'Popular',   rune: 'ᚦ', sort: 'POPULARITY_DESC', statusNot: 'NOT_YET_RELEASED' },
  { key: 'upcoming',   label: 'Upcoming',         short: 'Upcoming',  rune: 'ᚾ', sort: 'POPULARITY_DESC', status: 'NOT_YET_RELEASED' },
]

export const FORMAT_FILTERS = [
  { key: 'all',     label: 'All',     color: C.silver,               formats: null },
  { key: 'tv',      label: 'Series',  color: FORMAT_COLOR.Series,    formats: ['TV', 'TV_SHORT', 'ONA'] },
  { key: 'movie',   label: 'Movie',   color: FORMAT_COLOR.Movie,     formats: ['MOVIE'] },
  { key: 'ova',     label: 'OVA',     color: FORMAT_COLOR.OVA,       formats: ['OVA'] },
  { key: 'special', label: 'Special', color: FORMAT_COLOR.Special,   formats: ['SPECIAL'] },
]

// AniList's genre list (adult-only genres left out)
export const GENRES = [
  'Action', 'Adventure', 'Comedy', 'Drama', 'Ecchi', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha',
  'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller',
]

// Year filter: a single year ("2024") or a decade ("1990s"), by start date
export const THIS_YEAR = new Date().getFullYear()
export const FIRST_YEAR = 1960
export const DECADES = []
for (let d = Math.floor(THIS_YEAR / 10) * 10; d >= FIRST_YEAR; d -= 10) DECADES.push(`${d}s`)
export const YEARS = []
for (let y = THIS_YEAR + 1; y >= FIRST_YEAR; y--) YEARS.push(String(y))

export function yearRange(value) {
  if (!value) return null
  const decade = /^(\d{4})s$/.exec(value)
  if (decade) return [Number(decade[1]), Number(decade[1]) + 9]
  if (/^\d{4}$/.test(value)) return [Number(value), Number(value)]
  return null
}

export const MEDIA_FIELDS = `
  id
  title { english romaji native }
  coverImage { medium large }
  format
  status
  averageScore
  popularity
  episodes
  genres
  startDate { year }
`

export function buildQuery({ sort: sortKey, format: formatKey, genre, year }, page) {
  const mode    = SORT_MODES.find(m => m.key === sortKey)
  const filter  = FORMAT_FILTERS.find(f => f.key === formatKey)
  const sort    = mode?.sort || 'POPULARITY_DESC'
  const formats = filter?.formats || null
  const decl = ['$page: Int']
  const args = []
  const variables = { page }
  if (mode?.status)         args.push(`status: ${mode.status}`)
  else if (mode?.statusNot) args.push(`status_not: ${mode.statusNot}`)
  if (formats) args.push(`format_in: [${formats.join(',')}]`)
  if (genre) {
    decl.push('$genre: String')
    args.push('genre: $genre')
    variables.genre = genre
  }
  const range = yearRange(year)
  if (range) {
    // FuzzyDate ints (YYYYMMDD); a year-only date is YYYY0000, so the range
    // runs from just after the previous year to just before the next one
    decl.push('$from: FuzzyDateInt', '$to: FuzzyDateInt')
    args.push('startDate_greater: $from', 'startDate_lesser: $to')
    variables.from = (range[0] - 1) * 10000 + 9999
    variables.to   = (range[1] + 1) * 10000
  }

  // ID as the last sort key keeps the order stable between pages, so ties
  // (same score / popularity) can't move across a page boundary and repeat
  // or vanish
  return {
    query: `
      query (${decl.join(', ')}) {
        Page(page: $page, perPage: ${PER_PAGE}) {
          pageInfo { hasNextPage }
          media(
            type: ANIME
            format_not_in: [MUSIC]
            sort: [${sort}, ID]
            isAdult: false
            ${args.join('\n            ')}
          ) { ${MEDIA_FIELDS} }
        }
      }
    `,
    variables,
  }
}

export function getTitle(item) {
  return item.title?.english || item.title?.romaji || item.title?.native || ''
}

export function formatScore(score) {
  if (!score) return null
  return (score / 10).toFixed(1)
}

export const validSort   = v => (SORT_MODES.some(m => m.key === v) ? v : 'airing')
export const validFormat = v => (FORMAT_FILTERS.some(f => f.key === v) ? v : 'all')
export const validGenre  = v => (GENRES.includes(v) ? v : '')
export const validYear   = v => (yearRange(v) ? v : '')
