// The pure part of "Pick something for me": which titles are in the pool for
// a realm (or every realm), a source (a status or a smart list), a length
// band, moods (your tags) and a genre. PickForMe.jsx is the UI around it.
import { REALM_META } from './featureTheme'
import { matchesRules } from '../utils/smartLists'
import { hasTag } from '../utils/tags'

export const PICK_REALMS = ['anime', 'manga', 'drama']

// Length bands per realm (episodes or chapters): `short` is the most a short
// title has, `medium` the most a medium one has; above that is long.
export const BANDS = {
  anime: { short: 13, medium: 26 },
  manga: { short: 50, medium: 200 },
  drama: { short: 12, medium: 24 },
}
export const LENGTHS = ['any', 'short', 'medium', 'long']
export const LENGTH_LABEL = { any: 'Any length', short: 'Short', medium: 'Medium', long: 'Long' }

// Status choices, as keys: 'active' and 'plan' are the realm's own names
// (Watching / Reading, Plan to Watch / Plan to Read).
export const STATUS_KEYS = ['all', 'active', 'Completed', 'On Hold', 'Dropped', 'plan']

/** The stored status a key stands for in a realm, or null for "all". */
export function statusName(key, realm) {
  if (key === 'all') return null
  if (key === 'active') return REALM_META[realm]?.active ?? null
  if (key === 'plan') return REALM_META[realm]?.plan ?? null
  return key
}

/** What a status key reads as: the realm's own name, or both when mixed. */
export function statusLabel(key, realm) {
  if (key === 'all') return 'All'
  if (realm) return statusName(key, realm)
  if (key === 'active') return 'Watching / Reading'
  if (key === 'plan') return 'Plan to Watch / Read'
  return key
}

// Dropdown values: 'status:<key>' or 'smart:<id>'.
export const DEFAULT_SOURCE = 'status:all'
export const statusValue = key => `status:${key}`
export const smartValue = id => `smart:${id}`

const isFilm = (e, realm) => realm !== 'manga' && (e?.format === 'Movie' || e?.tmdbKind === 'movie')
const totalOf = e => e?.episodes?.total ?? e?.chapters?.total ?? null

/** 'short' | 'medium' | 'long', or null when the length isn't known. Films are short. */
export function lengthBand(e, realm) {
  if (isFilm(e, realm)) return 'short'
  const total = totalOf(e)
  const b = BANDS[realm]
  if (!total || !b) return null
  return total <= b.short ? 'short' : total <= b.medium ? 'medium' : 'long'
}

function bandRange(band, realm) {
  const b = BANDS[realm]
  const u = REALM_META[realm].short
  if (band === 'short') return `up to ${b.short} ${u}`
  if (band === 'medium') return `${b.short + 1}–${b.medium} ${u}`
  return `${b.medium + 1}+ ${u}`
}

/** A very short note on what a band means in a realm's units ('' for any). */
export function lengthHint(band, realm) {
  if (!['short', 'medium', 'long'].includes(band)) return ''
  if (realm && BANDS[realm]) {
    const range = bandRange(band, realm)
    return band === 'short' && realm !== 'manga' ? `${range} or a film` : range
  }
  // Every realm: anime and dramas in episodes, manga in chapters
  return PICK_REALMS.map(r => `${REALM_META[r].sub} ${bandRange(band, r)}`).join(' · ')
}

/** "24 eps", "Film", "" */
export function lengthText(e, realm) {
  if (isFilm(e, realm)) return 'Film'
  const total = totalOf(e)
  return total ? `${total} ${REALM_META[realm]?.short || ''}`.trim() : ''
}

/**
 * True when an entry belongs to the chosen source. `smartLists` are the
 * smart lists on offer; a smart list only ever matches titles of its own
 * realm, with the same matcher My List uses for its tab.
 */
export function inSource(entry, source, smartLists = []) {
  const [kind, ...rest] = String(source || DEFAULT_SOURCE).split(':')
  const arg = rest.join(':')
  if (kind === 'smart') {
    const list = smartLists.find(l => l.id === arg)
    if (!list) return false
    return list.realm === entry._realm && matchesRules(entry, list.rules)
  }
  const name = statusName(arg || 'all', entry._realm)
  return name === null ? true : entry.status === name
}

/** The titles for the source alone (moods and genres are offered from these). */
export function sourcePool(entries, { realm = null, source = DEFAULT_SOURCE, smartLists = [] } = {}) {
  return (entries || []).filter(e => (!realm || e._realm === realm) && inSource(e, source, smartLists))
}

/** The source pool narrowed by length, moods (any of them) and genre. */
export function narrowPool(base, { length = 'any', moods = [], genre = '' } = {}) {
  return (base || []).filter(e =>
    (length === 'any' || lengthBand(e, e._realm) === length)
    && (!moods.length || moods.some(t => hasTag(e, t)))
    && (!genre || (e.genres || []).includes(genre)))
}

/** The most used genres in a set of titles. */
export function topGenres(entries, n = 30) {
  const m = new Map()
  for (const e of entries || []) for (const g of e.genres || []) m.set(g, (m.get(g) || 0) + 1)
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([g]) => g).slice(0, n)
}

/** A random title, never the previous one when there's another to choose. */
export function drawFrom(pool, prevId = null, rand = Math.random) {
  if (!pool?.length) return null
  const others = pool.length > 1 && prevId != null ? pool.filter(e => e._id !== prevId) : pool
  return others[Math.min(others.length - 1, Math.floor(rand() * others.length))]
}
