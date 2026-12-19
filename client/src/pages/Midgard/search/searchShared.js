// client/src/pages/Midgard/search/searchShared.js
// Search's origin filters and look, the snapshot Back restores, and the
// type helpers for result cards.
import { detectDramaType, normalizeSearchQuery } from '../../../utils/tmdbSearch'
import { C, TYPE_COLOR } from '../theme'

export const FILTERS = [
  { label: 'All',    display: 'All',      color: C.primary },
  { label: 'Kdrama', display: 'Korean',   color: TYPE_COLOR.Kdrama },
  { label: 'Cdrama', display: 'Chinese',  color: TYPE_COLOR.Cdrama },
  { label: 'Jdrama', display: 'Japanese', color: TYPE_COLOR.Jdrama },
]

export const RADIUS = 12
export const POSTER_RATIO = '164 / 236' // same proportions as the Dashboard posters
export const EASE = 'cubic-bezier(.16,1,.3,1)'

// The last search's results (with any "Load more" pages) and origin filter,
// keyed by the normalised query, so Back from a drama's Info page restores
// the same list (and the scroll position, which needs the same rows).
export const SNAPSHOT_TTL = 15 * 60 * 1000
let searchSnapshot = null

export const snapKey = (term, kind) => `${kind}:${normalizeSearchQuery(term)}`

export function readSnapshot(term, kind) {
  const snap = searchSnapshot
  if (!term || !snap) return null
  if (snap.key !== snapKey(term, kind) || Date.now() - snap.at > SNAPSHOT_TTL) return null
  return snap
}

// Remembers what's on screen for the next visit to this query
export function writeSnapshot(snap) {
  searchSnapshot = snap
}

export function detectType(item) {
  const label = detectDramaType(item)
  return { label, color: TYPE_COLOR[label] || C.textMuted }
}

export function typeLabel(type) {
  if (type === 'Kdrama') return 'Korean'
  if (type === 'Cdrama') return 'Chinese'
  if (type === 'Jdrama') return 'Japanese'
  return type
}
