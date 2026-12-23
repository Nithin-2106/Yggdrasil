// client/src/pages/Alfheim/mylist/listConfig.js
// My List's tabs, sort options, table columns and the pure helpers behind
// them (no React here, so they can be tested on their own).
import { C, STATUS_COLOR } from '../theme'
import { clickable } from '../a11y'
import { episodeProgress } from '../entryShared'
import { ratingColor } from '../../../utils/display'

// List (table / cards) or cover grid, remembered on this device
export const VIEW_KEY = 'ygg:alfheim:listView'
export const readView = () => { try { return localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'list' } catch { return 'list' } }

export const FORMATS = ['Series', 'Movie', 'OVA', 'Special']
// The Sort & filter sheet's types
export const TYPE_FILTERS = [
  { type: 'Series',  label: 'Series',  color: C.primary },
  { type: 'Movie',   label: 'Movie',   color: C.gold },
  { type: 'OVA',     label: 'OVA',     color: C.crystal },
  { type: 'Special', label: 'Special', color: C.aurora },
]

export const STATUS_TABS = ['All', 'Watching', 'Completed', 'Plan to Watch', 'On Hold', 'Dropped']

// Same runes as the Info page's status chips. On Hold uses Isa (ice).
export const STATUS_CONFIG = {
  'All':           { color: C.text,                         rune: 'ᚨ' },
  'Watching':      { color: STATUS_COLOR.Watching,          rune: 'ᚹ' },
  'Completed':     { color: STATUS_COLOR.Completed,         rune: 'ᚲ' },
  'Plan to Watch': { color: STATUS_COLOR['Plan to Watch'],  rune: 'ᛈ' },
  'On Hold':       { color: STATUS_COLOR['On Hold'],        rune: 'ᛁ' },
  'Dropped':       { color: STATUS_COLOR.Dropped,           rune: 'ᛞ' },
}

// Title and format read A→Z; everything else
// (dates, year, score, progress, rewatches) starts with the newest / highest
export const defaultDir = key => (key === 'title' || key === 'format' ? 'asc' : 'desc')

// Same order in every realm; the realm's own come last
export const SORT_OPTIONS = [
  { key: 'createdAt',     label: 'Date Added' },
  { key: 'title',         label: 'Title' },
  { key: 'rating',        label: 'My Score' },
  { key: 'progress',      label: 'Progress' },
  { key: 'year',          label: 'Year' },
  { key: 'format',        label: 'Format' },
  { key: 'dateCompleted', label: 'Date Completed' },
  { key: 'rewatchCount',  label: 'Rewatches' },
  { key: 'updatedAt',     label: 'Last Updated' },
]
export const SORT_KEYS   = new Set(SORT_OPTIONS.map(o => o.key))
export const DEFAULT_CHAIN = [{ key: 'createdAt', dir: 'desc' }]

// What each direction means, in words ("Title A → Z", "My Score high → low")
export function dirLabel(key, dir) {
  const asc = dir === 'asc'
  switch (key) {
    case 'title':
    case 'format':        return asc ? 'A → Z' : 'Z → A'
    case 'year':
    case 'createdAt':
    case 'updatedAt':
    case 'dateCompleted': return asc ? 'oldest first' : 'newest first'
    case 'progress':
    case 'rewatchCount':  return asc ? 'fewest first' : 'most first'
    default:              return asc ? 'low → high' : 'high → low'
  }
}

const timeOf = iso => {
  const t = iso ? new Date(iso).getTime() : NaN
  return Number.isNaN(t) ? null : t
}
// The value sorted on, or null when there is none (unrated, no date, never
// rewatched…): those always go last, whichever way the sort runs
export function sortValue(a, key) {
  switch (key) {
    case 'title':         return (a.title || '').trim() || null
    case 'format':        return a.format || null
    case 'year':          return Number(a.year) || null
    case 'rating':        return Number(a.rating) || null
    case 'rewatchCount':  return Number(a.rewatchCount) || null
    case 'progress': {
      const n = Number(a.episodes?.current ?? NaN)
      return Number.isFinite(n) ? n : null
    }
    case 'updatedAt':     return timeOf(a.updatedAt || a.createdAt)
    case 'createdAt':
    case 'dateCompleted': return timeOf(a[key])
    default:              return null
  }
}
// Equal on every level: by title, then newest added, so the order never
// shuffles between renders
const titleCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
export const tieBreak = (a, b) =>
  titleCollator.compare(a.title || '', b.title || '') || (timeOf(b.createdAt) || 0) - (timeOf(a.createdAt) || 0)

// The poster thumbnail sits inside the Title cell. Every realm's table has
// the same order: #, Title, Progress, (realm column), Year, Added,
// Completed, Format, Rewatches, My Score, Actions.
export const COLUMNS = [
  { key: 'index',         label: '#',         sortable: false, width: 48,   align: 'center' },
  { key: 'title',         label: 'Title',     sortable: true,  width: 'auto', align: 'left' },
  { key: 'progress',      label: 'Progress',  sortable: true,  width: 124,  align: 'center' },
  { key: 'year',          label: 'Year',      sortable: true,  width: 72,   align: 'center' },
  { key: 'createdAt',     label: 'Added',     sortable: true,  width: 124,  align: 'left'   },
  { key: 'dateCompleted', label: 'Completed', sortable: true,  width: 124,  align: 'left'   },
  { key: 'format',        label: 'Format',    sortable: true,  width: 104,  align: 'center' },
  { key: 'rewatchCount',  label: 'Rewatches', sortable: true,  width: 108,  align: 'center' },
  { key: 'rating',        label: 'My Score',  sortable: true,  width: 136,  align: 'center' },
  { key: 'edit',          label: 'Actions',   sortable: false, width: 72,   align: 'center' },
]
// Narrower desktops (below 1340px) drop the lowest-value columns so the
// table fits without sideways scrolling; their sorts stay in the Sort & filter sheet.
const NARROW_HIDDEN = new Set(['dateCompleted', 'format', 'rewatchCount'])
export const NARROW_QUERY  = '(max-width: 1339px)'
export const NARROW_COLUMNS = COLUMNS.filter(c => !NARROW_HIDDEN.has(c.key))
// The table never squeezes the title below 230px
export const tableMinWidth = cols => cols.reduce((sum, c) => sum + (typeof c.width === 'number' ? c.width : 230), 0)

export function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// The app-wide rating scale (utils/display)
export const scoreColor = r => ratingColor(r) || C.textDim

export const glass = {
  position: 'relative', borderRadius: 16,
  background: 'linear-gradient(180deg, rgba(21,32,57,0.72), rgba(14,21,38,0.6))',
  border: '1px solid rgba(255,255,255,0.07)',
  boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.05), 0 18px 50px rgba(0,0,0,0.35)',
}

// Episodes watched: "12 / 25", "12 / ?" when the total is unknown, else "—"
export function progressText(episodes) {
  const ep = episodeProgress(episodes)
  if (!ep) return null
  return { text: `${ep.current} / ${ep.total ?? '?'}`, pct: ep.pct }
}

// A whole row/card that opens the editor. Enter/Space only count when the
// row itself has focus: on a button inside it (a tag) they do that button's
// job, not open the editor.
export function editTarget(onEdit, title) {
  const props = clickable(onEdit, true, { role: 'button' })
  return {
    ...props,
    onKeyDown: e => { if (e.target === e.currentTarget) props.onKeyDown(e) },
    'aria-label': `Edit ${title}`,
  }
}
