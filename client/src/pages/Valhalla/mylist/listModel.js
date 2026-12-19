// client/src/pages/Valhalla/mylist/listModel.js
// My List's tabs, filters, columns and sort orders, and the small pure
// helpers behind them (no React here, so they can be unit tested).
import { C, STATUS_COLOR } from '../theme'
import { behindOf } from '../chaptersBehind'

export const STATUS_TABS = ['All', 'Reading', 'Completed', 'Plan to Read', 'On Hold', 'Dropped']

// Same runes as the Info page's status chips. On Hold uses Isa (ice).
export const STATUS_CONFIG = {
  'All':          { color: C.gold,                        rune: 'ᚨ' },
  'Reading':      { color: STATUS_COLOR.Reading,          rune: 'ᚹ' },
  'Completed':    { color: STATUS_COLOR.Completed,        rune: 'ᚲ' },
  'Plan to Read': { color: STATUS_COLOR['Plan to Read'],  rune: 'ᛈ' },
  'On Hold':      { color: STATUS_COLOR['On Hold'],       rune: 'ᛁ' },
  'Dropped':      { color: STATUS_COLOR.Dropped,          rune: 'ᛞ' },
}

export const TYPE_FILTERS = [
  { type: 'Manhwa', label: 'Manhwa' },
  { type: 'Manga',  label: 'Manga' },
  { type: 'Manhua', label: 'Manhua' },
]
export const ALL_TYPE_VALUES = TYPE_FILTERS.map(t => t.type)

// What a smart list's rules may pick from (a rule matches type or format)
export const SMART_STATUSES = ['Reading', 'Completed', 'Plan to Read', 'On Hold', 'Dropped']
export const SMART_FORMATS  = ['Manga', 'Manhwa', 'Manhua', 'Series', 'Special']

// Every order the list can be put in. The Sort & filter sheet offers them
// all; on desktop most are also table columns.
export const SORT_OPTIONS = [
  { key: 'createdAt',     label: 'Date Added' },
  { key: 'title',         label: 'Title' },
  { key: 'status',        label: 'Status' },
  { key: 'rating',        label: 'My Score' },
  { key: 'type',          label: 'Type' },
  { key: 'year',          label: 'Year' },
  { key: 'progress',      label: 'Chapters Read' },
  { key: 'behind',        label: 'Most behind' },
  { key: 'dateCompleted', label: 'Date Completed' },
  { key: 'updatedAt',     label: 'Last Updated' },
  { key: 'format',        label: 'Format' },
  { key: 'rereadCount',   label: 'Times Read' },
]

// The cover thumbnail sits inside the Title cell. Every realm's table has
// the same order: #, Title, Progress, (realm column), Year, Added,
// Completed, Format, Rereads, My Score, Actions.
export const COLUMNS = [
  { key: 'index',         label: '#',         sortable: false, width: 48,     align: 'center' },
  { key: 'title',         label: 'Title',     sortable: true,  width: 'auto', align: 'left'   },
  { key: 'progress',      label: 'Progress',  sortable: true,  width: 124,    align: 'center' },
  { key: 'type',          label: 'Type',      sortable: true,  width: 104,    align: 'center' },
  { key: 'year',          label: 'Year',      sortable: true,  width: 72,     align: 'center' },
  { key: 'createdAt',     label: 'Added',     sortable: true,  width: 124,    align: 'left'   },
  { key: 'dateCompleted', label: 'Completed', sortable: true,  width: 124,    align: 'left'   },
  { key: 'format',        label: 'Format',    sortable: true,  width: 104,    align: 'center' },
  { key: 'rereadCount',   label: 'Rereads',   sortable: true,  width: 108,    align: 'center' },
  { key: 'rating',        label: 'My Score',  sortable: true,  width: 136,    align: 'center' },
  { key: 'edit',          label: 'Actions',   sortable: false, width: 72,     align: 'center' },
]

// Narrower desktops (below 1340px) drop the lowest-value columns so the
// table fits without sideways scrolling; their sorts stay in the sheet.
const NARROW_HIDDEN = new Set(['dateCompleted', 'format', 'rereadCount'])
export const NARROW_QUERY  = '(max-width: 1339px)'
export const NARROW_COLUMNS = COLUMNS.filter(c => !NARROW_HIDDEN.has(c.key))
// The table never squeezes the title below 230px
export const tableMinWidth = cols => cols.reduce((sum, c) => sum + (typeof c.width === 'number' ? c.width : 230), 0)
export const SORT_KEYS = new Set([...SORT_OPTIONS.map(o => o.key), ...COLUMNS.filter(c => c.sortable).map(c => c.key)])
export const DEFAULT_CHAIN = [{ key: 'createdAt', dir: 'desc' }]

// Text sorts start A→Z (status in tab order); numbers and dates start with
// the biggest / newest (Date Added newest first, My Score highest first…).
const ASC_FIRST = ['title', 'type', 'format', 'status']
export const defaultDir = key => (ASC_FIRST.includes(key) ? 'asc' : 'desc')

// Names in the "Sorted by" strip, and what each direction means there
export const SORT_LABELS = {
  createdAt: 'Date added', title: 'Title', status: 'Status', rating: 'My score', type: 'Type', year: 'Year',
  progress: 'Chapters read', behind: 'Chapters behind', dateCompleted: 'Completed',
  updatedAt: 'Last updated', format: 'Format', rereadCount: 'Rereads',
}
export function sortDirLabel(key, dir) {
  const asc = dir === 'asc'
  switch (key) {
    case 'title': case 'type': case 'format': return asc ? 'A → Z' : 'Z → A'
    case 'status':        return asc ? 'Reading first' : 'Dropped first'
    case 'rating':        return asc ? 'low → high' : 'high → low'
    case 'year':          return asc ? 'oldest first' : 'newest first'
    case 'createdAt': case 'dateCompleted': case 'updatedAt':
      return asc ? 'oldest first' : 'newest first'
    case 'progress':      return asc ? 'fewest first' : 'most first'
    case 'behind': case 'rereadCount': return asc ? 'fewest first' : 'most first'
    default:              return asc ? 'ascending' : 'descending'
  }
}

// The value an entry sorts by, or null when it has none (no score, no year,
// never re-read, not completed…). Those always go last, in either direction.
// Text compares ignoring case and accents (compareByChain's collator).
export function sortValue(m, key, latest) {
  const time = iso => (iso ? new Date(iso).getTime() || null : null)
  switch (key) {
    case 'rating':        return Number(m.rating) > 0 ? Number(m.rating) : null
    case 'rereadCount':   return m.rereadCount > 0 ? m.rereadCount : null
    case 'year':          return Number(m.year) || null
    case 'progress':      return Number(m.chapters?.current) > 0 ? Number(m.chapters.current) : null
    case 'behind':        return behindOf(m, latest)
    case 'dateCompleted': return time(m.dateCompleted)
    case 'createdAt':     return time(m.createdAt)
    case 'updatedAt':     return time(m.updatedAt || m.createdAt)
    case 'title':         return (m.title || '').trim() || null
    case 'status': {
      const i = STATUS_TABS.indexOf(m.status)
      return i < 0 ? null : i
    }
    default: {
      const text = (m[key] ?? '').toString().trim()
      return text || null
    }
  }
}

// Last resort when every level ties: title, then newest added
const titleCollator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
export function tieBreak(a, b) {
  return titleCollator.compare(a.title || '', b.title || '')
    || (new Date(b.createdAt).getTime() || 0) - (new Date(a.createdAt).getTime() || 0)
}

// Chapters read, with a total when one is known: "CH 45 / 120", "45 / ?" or —.
// Half chapters (45.5) print as they are.
export function progressParts(manga) {
  const cur   = Number(manga.chapters?.current) || 0
  const total = Number(manga.chapters?.total) > 0 ? Number(manga.chapters.total) : null
  if (!total && cur <= 0) return null
  return { cur, total, pct: total ? Math.min(100, (cur / total) * 100) : null }
}

export function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

// What a sort button says to screen readers
export function sortAria(label, key, chain) {
  const i = chain.findIndex(s => s.key === key)
  if (i < 0) return `Sort by ${label}`
  const how = sortDirLabel(key, chain[i].dir)
  return `${label}: sorted ${how}${chain.length > 1 ? `, level ${i + 1} of ${chain.length}` : ''}. Activate to reverse.`
}

// ── Cover grid (the other way to see the list) ──────────────────────────────
const VIEW_KEY = 'ygg:valhalla:listView'
export function readListView() {
  try { return window.localStorage.getItem(VIEW_KEY) === 'grid' ? 'grid' : 'table' } catch { return 'table' }
}
export function writeListView(v) {
  try { window.localStorage.setItem(VIEW_KEY, v) } catch { /* storage blocked */ }
}
