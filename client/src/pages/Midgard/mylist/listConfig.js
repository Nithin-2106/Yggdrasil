// client/src/pages/Midgard/mylist/listConfig.js
// My List's tabs, columns and sort keys, plus the pure helpers that sort and
// describe entries (no React here, so they can be unit-tested).
import { C, STATUS_COLOR } from '../theme'
import { episodeProgress, kindOf, progressLabel, myRatingColor } from '../entryShared'

// Smart-list rules match either the origin (type) or the format
export const SMART_FORMATS = ['Kdrama', 'Cdrama', 'Jdrama', 'Series', 'Movie', 'Special']

export const STATUS_TABS = ['All', 'Watching', 'Completed', 'Plan to Watch', 'On Hold', 'Dropped']

// Same runes as the Info page's status chips. On Hold uses Isa (ice).
export const STATUS_CONFIG = {
  'All':           { color: C.gold,                         rune: 'ᚨ' },
  'Watching':      { color: STATUS_COLOR.Watching,          rune: 'ᚹ' },
  'Completed':     { color: STATUS_COLOR.Completed,         rune: 'ᚲ' },
  'Plan to Watch': { color: STATUS_COLOR['Plan to Watch'],  rune: 'ᛈ' },
  'On Hold':       { color: STATUS_COLOR['On Hold'],        rune: 'ᛁ' },
  'Dropped':       { color: STATUS_COLOR.Dropped,           rune: 'ᛞ' },
}

export const TYPE_COUNTRY = { Kdrama: 'Korea', Cdrama: 'China', Jdrama: 'Japan' }

export const COUNTRY_FILTERS = [
  { type: 'Kdrama', label: 'Korean' },
  { type: 'Cdrama', label: 'Chinese' },
  { type: 'Jdrama', label: 'Japanese' },
]
export const ALL_COUNTRY_TYPES = COUNTRY_FILTERS.map(c => c.type)

// Everything the list can be sorted by (the phone sheet lists them all;
// on desktop they're the column headers plus "Date added").
export const SORT_OPTIONS = [
  { key: 'createdAt',     label: 'Date Added' },
  { key: 'title',         label: 'Title' },
  { key: 'status',        label: 'Status' },
  { key: 'country',       label: 'Country' },
  { key: 'rating',        label: 'My Score' },
  { key: 'year',          label: 'Year' },
  { key: 'dateCompleted', label: 'Date Completed' },
  { key: 'format',        label: 'Format' },
  { key: 'progress',      label: 'Progress' },
  { key: 'rewatchCount',  label: 'Rewatches' },
  { key: 'updatedAt',     label: 'Last Updated' },
]
export const SORT_LABELS = Object.fromEntries(SORT_OPTIONS.map(o => [o.key, o.label]))

// The poster thumbnail sits inside the Title cell. Every realm's table has
// the same order: #, Title, Progress, (realm column), Year, Added,
// Completed, Format, Rewatches, My Score, Actions.
export const COLUMNS = [
  { key: 'index',         label: '#',         sortable: false, width: 48,     align: 'center' },
  { key: 'title',         label: 'Title',     sortable: true,  width: 'auto', align: 'left'   },
  { key: 'progress',      label: 'Progress',  sortable: true,  width: 124,    align: 'center' },
  { key: 'country',       label: 'Country',   sortable: true,  width: 104,    align: 'center' },
  { key: 'year',          label: 'Year',      sortable: true,  width: 72,     align: 'center' },
  { key: 'createdAt',     label: 'Added',     sortable: true,  width: 124,    align: 'left'   },
  { key: 'dateCompleted', label: 'Completed', sortable: true,  width: 124,    align: 'left'   },
  { key: 'format',        label: 'Format',    sortable: true,  width: 104,    align: 'center' },
  { key: 'rewatchCount',  label: 'Rewatches', sortable: true,  width: 108,    align: 'center' },
  { key: 'rating',        label: 'My Score',  sortable: true,  width: 136,    align: 'center' },
  { key: 'edit',          label: 'Actions',   sortable: false, width: 72,     align: 'center' },
]
// Narrower desktops (below 1340px) drop the lowest-value columns so the
// table fits without sideways scrolling; their sorts stay in the Sort sheet.
export const NARROW_HIDDEN = new Set(['dateCompleted', 'format', 'rewatchCount'])
export const NARROW_QUERY  = '(max-width: 1339px)'
export const NARROW_COLUMNS = COLUMNS.filter(c => !NARROW_HIDDEN.has(c.key))
// The table never squeezes the title below 230px
export const tableMinWidth = cols => cols.reduce((sum, c) => sum + (typeof c.width === 'number' ? c.width : 230), 0)

export const SORT_KEYS = new Set([...SORT_OPTIONS.map(o => o.key), ...COLUMNS.filter(c => c.sortable).map(c => c.key)])
// Text columns read A→Z first (status in tab order); dates, scores, counts and years start with
// the newest / highest.
export const ASC_FIRST = new Set(['title', 'status', 'country', 'format'])
export const defaultDir = key => (ASC_FIRST.has(key) ? 'asc' : 'desc')
export const DEFAULT_CHAIN = [{ key: 'createdAt', dir: 'desc' }]

// How each direction reads in the "Sorted by" strip and the phone sheet
export function dirLabel(key, dir) {
  const asc = dir === 'asc'
  switch (key) {
    case 'title': case 'country': case 'format': return asc ? 'A → Z' : 'Z → A'
    case 'status':        return asc ? 'Watching first' : 'Dropped first'
    case 'rating':        return asc ? 'low → high' : 'high → low'
    case 'rewatchCount':  return asc ? 'fewest first' : 'most first'
    case 'progress':      return asc ? 'least first' : 'furthest first'
    default:              return asc ? 'oldest first' : 'newest first' // years and dates
  }
}

// The value a column sorts by; null when the entry has none (those always
// sink to the bottom, whichever way the column is sorted).
export const time = v => (v ? new Date(v).getTime() || null : null)
export function sortValue(d, key) {
  switch (key) {
    case 'title':         return (d.title || '').trim() || null
    case 'country':       return TYPE_COUNTRY[d.type] || null
    case 'status': {
      const i = STATUS_TABS.indexOf(d.status)
      return i < 0 ? null : i
    }
    case 'rating':        return Number(d.rating) || null
    case 'rewatchCount':  return d.rewatchCount == null ? null : Number(d.rewatchCount) || 0
    case 'dateCompleted': return time(d.dateCompleted)
    case 'year':          return Number(d.year) || null
    case 'createdAt':     return time(d.createdAt)
    case 'updatedAt':     return time(d.updatedAt || d.createdAt)
    case 'format':        return d.format || (kindOf(d) === 'movie' ? 'Movie' : null)
    case 'progress': {
      // Share of the episodes watched (films and unknown totals have none)
      if (kindOf(d) === 'movie') return null
      const ep = episodeProgress(d.episodes)
      return ep.hasTotal ? ep.current / ep.total : null
    }
    default:              return null
  }
}

// Ties at every level: title A→Z, then the most recently added
export const titleCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
export function tieBreak(a, b) {
  return titleCollator.compare(a.title || '', b.title || '') || (time(b.createdAt) || 0) - (time(a.createdAt) || 0)
}

export function getCountry(drama) {
  return TYPE_COUNTRY[drama.type] || '—'
}

export function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function emptyMessage(status, searchQuery, countryFiltered = false) {
  if (searchQuery) return `No results for "${searchQuery}"${countryFiltered ? ' in the selected countries' : ''}`
  if (countryFiltered) {
    return status === 'All'
      ? 'No entries match the selected countries'
      : `Nothing under "${status}" in the selected countries`
  }
  if (status === 'All') return 'No entries yet in this realm'
  return `Nothing under "${status}" yet`
}

// Empty status tabs, in plain words ("Nothing On Hold")
export const EMPTY_TAB_TITLE = {
  'Watching':      'Nothing being watched',
  'Completed':     'Nothing completed yet',
  'Plan to Watch': 'Nothing planned yet',
  'On Hold':       'Nothing On Hold',
  'Dropped':       'Nothing dropped',
}

// The user's own score: the colour scale every realm shares
export const scoreColor = myRatingColor

// Episode progress: "S2 · Ep 5/16" (a tracked season), "Ep 8/16", "Ep 8"
// (total unknown) or "—" (none, and films).
export function progressText(drama) {
  return progressLabel(drama)
}
