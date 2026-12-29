// My List's columns, sort orders and wording: one set for every realm, so the
// four lists can't drift apart. A realm says only what is its own (its origin
// column, what a repeat is called). No React here.
import { notStarted } from '../featureTheme'

// Everything in the table, left to right. The cover sits in the Title cell.
const columnsFor = ({ origin, repeat }) => [
  { key: 'index',         label: '#',         sortable: false, width: 42,     align: 'center' },
  { key: 'title',         label: 'Title',     sortable: true,  width: 'auto', align: 'left'   },
  ...(origin ? [{ ...origin, sortable: true, width: 98, align: 'left' }] : []),
  { key: 'year',          label: 'Year',      sortable: true,  width: 66,     align: 'center' },
  { key: 'createdAt',     label: 'Added',     sortable: true,  width: 112,    align: 'left'   },
  { key: 'dateCompleted', label: 'Completed', sortable: true,  width: 114,    align: 'left'   },
  { key: 'format',        label: 'Format',    sortable: true,  width: 82,     align: 'left'   },
  { key: repeat.key,      label: repeat.label, sortable: true,  width: 92,     align: 'center' },
  { key: 'rating',        label: 'My Score',  sortable: true,  width: 98,     align: 'center' },
  { key: 'progress',      label: 'Progress',  sortable: true,  width: 124,    align: 'center' },
  { key: 'edit',          label: 'Action',    sortable: false, width: 74,     align: 'center' },
]
// Narrower desktops drop the least useful columns, so the table fits without
// scrolling sideways; the Sort & filter window still sorts by them
export const NARROW_QUERY = '(max-width: 1279px)'
const narrowHides = repeat => new Set(['dateCompleted', 'format', repeat.key])
// The title is never squeezed below 230px
export const tableMinWidth = cols => cols.reduce((sum, c) => sum + (typeof c.width === 'number' ? c.width : 230), 0)

/**
 * origin  { key, label } of the realm's origin column (Country, Type), or null
 * repeat  { key, label, long }: how many times, 'Watched' or 'Read' over its column
 * extra   the realm's own sort orders, [{ key, label }]
 */
export function createListModel({ origin = null, repeat, extra = [] }) {
  const COLUMNS = columnsFor({ origin, repeat }), hidden = narrowHides(repeat)
  const SORT_OPTIONS = [
    { key: 'createdAt',     label: 'Date Added' },
    { key: 'title',         label: 'Title' },
    { key: 'rating',        label: 'My Score' },
    { key: 'progress',      label: 'Progress' },
    { key: 'year',          label: 'Year' },
    { key: 'format',        label: 'Format' },
    { key: 'dateCompleted', label: 'Date Completed' },
    { key: repeat.key, label: repeat.long },
    { key: 'updatedAt',     label: 'Last Updated' },
    ...(origin ? [origin] : []),
    ...extra,
  ]
  return {
    COLUMNS, SORT_OPTIONS,
    NARROW_COLUMNS: COLUMNS.filter(c => !hidden.has(c.key)),
    SORT_KEYS: new Set(SORT_OPTIONS.map(o => o.key)),
  }
}

// ── Sorting ─────────────────────────────────────────────────────────────────
export const DEFAULT_CHAIN = [{ key: 'createdAt', dir: 'desc' }]

// Words read A→Z first; dates, scores and counts start with the newest / most
const WORDS = new Set(['title', 'format', 'type', 'country'])
const DATES = new Set(['year', 'createdAt', 'updatedAt', 'dateCompleted'])
export const defaultDir = key => (WORDS.has(key) ? 'asc' : 'desc')

/** What a direction means, in words. */
export function dirLabel(key, dir) {
  const asc = dir === 'asc'
  if (WORDS.has(key)) return asc ? 'A → Z' : 'Z → A'
  if (DATES.has(key)) return asc ? 'oldest first' : 'newest first'
  if (key === 'rating') return asc ? 'lowest first' : 'highest first'
  return asc ? 'fewest first' : 'most first'
}

/** How many times you've been through it: the first, and every repeat; null before the first. */
export const timesOf = e => (notStarted(e.status) ? null : (Number(e.rewatchCount ?? e.rereadCount) || 0) + 1)

const time = v => (v ? new Date(v).getTime() || null : null)
const count = e => Number((e.chapters ?? e.episodes)?.current ?? NaN)

/**
 * What an entry sorts by, or null when it has nothing there (unrated, never
 * finished…): those go last, whichever way the sort runs. `own(entry, key)`
 * answers for a realm's own orders.
 */
export function sortValue(entry, key, own) {
  switch (key) {
    case 'title':         return (entry.title || '').trim() || null
    case 'format':        return entry.format || (entry.tmdbKind === 'movie' ? 'Movie' : null)
    case 'year':
    case 'rating':        return Number(entry[key]) || null
    case 'rewatchCount':
    case 'rereadCount':   return timesOf(entry)
    case 'progress':      return Number.isFinite(count(entry)) ? count(entry) : null
    case 'createdAt':
    case 'dateCompleted': return time(entry[key])
    case 'updatedAt':     return time(entry.updatedAt || entry.createdAt)
    default:              return own?.(entry, key) ?? null
  }
}

// Equal on every level: by title, then newest added
const byTitle = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
export const tieBreak = (a, b) =>
  byTitle.compare(a.title || '', b.title || '') || (time(b.createdAt) || 0) - (time(a.createdAt) || 0)

// ── What a row says ─────────────────────────────────────────────────────────
export function formatDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

/** A film is seen or not, which its status says. */
export const isFilm = entry => entry.tmdbKind === 'movie' || !!(entry.episodes && entry.format === 'Movie')

/** "12 / 25", "S2 · 12 / 25", "12 / ?" with no known total; null for nothing, and for films. */
export function progressOf(entry) {
  if (isFilm(entry)) return null
  const amount = entry.chapters ?? entry.episodes
  const now = Number(amount?.current) || 0, total = Number(amount?.total) || 0
  const season = Number(entry.season?.total) > 1 ? Number(entry.season.current) || 0 : 0
  if (!total && !now) return season ? { text: `S${season}`, pct: null } : null
  return { text: `${season ? `S${season} · ` : ''}${now} / ${total || '?'}`, pct: total ? Math.min(100, now / total * 100) : null }
}

/**
 * Why nothing is showing, and the one thing to do about it:
 * { title, text, action: { label, does } }, `does` naming what to undo.
 * `doing`: the realm's word for being on a title, "Watching" or "Reading".
 */
export function emptyReason({ total, status, search, tag, smart, typesNarrowed, week, doing }) {
  const q = (search || '').trim(), where = smart ? ` in “${smart}”` : status !== 'All' ? ` under ${status}` : ''
  if (!total) return { title: 'Your list is empty', text: 'Look through the Archive and add the ones that call to you.', action: { label: 'Open the Archive', does: 'archive' } }
  if (q) return { title: 'No titles match', text: `Nothing here is called “${q}”${where}.`, action: { label: 'Clear filter', does: 'search' } }
  if (tag) return { title: 'No titles match', text: `Nothing is tagged #${tag}${where}.`, action: { label: 'Clear tag', does: 'tag' } }
  if (smart) return { title: 'No titles match', text: `Nothing fits “${smart}” right now.`, action: { label: 'Clear smart list', does: 'smart' } }
  if (typesNarrowed) return { title: 'No titles match', text: `Nothing${where} is one of the types you chose.`, action: { label: 'Show all types', does: 'types' } }
  if (week) return { title: 'Nothing on the go', text: `Titles you’re ${doing.toLowerCase()} or plan to ${doing.toLowerCase().replace(/ing$/, '')} will gather here.`, action: { label: 'Show all', does: 'status' } }
  return { title: `Nothing under ${status}`, text: `Titles you mark “${status}” will gather here.`, action: { label: 'Show all', does: 'status' } }
}
