// Search's look, and the snapshot Back restores
import { normalizeSearchQuery } from '../../../utils/tmdbSearch'

export const RADIUS = 12
export const POSTER_RATIO = '164 / 236' // same proportions as the Dashboard posters
export const EASE = 'cubic-bezier(.16,1,.3,1)'

// The last search's results (with any "Load more" pages) and filter,
// keyed by the normalised query, so Back from a title's Info page restores
// the same list (and the scroll position, which needs the same rows).
const SNAPSHOT_TTL = 15 * 60 * 1000
let searchSnapshot = null

// `realm` keeps Midgard's and Jotunheim's searches apart
export const snapKey = (realm, term, kind) => `${realm}:${kind}:${normalizeSearchQuery(term)}`

export function readSnapshot(realm, term, kind) {
  const snap = searchSnapshot
  if (!term || !snap) return null
  if (snap.key !== snapKey(realm, term, kind) || Date.now() - snap.at > SNAPSHOT_TTL) return null
  return snap
}

// Remembers what's on screen for the next visit to this query
export function writeSnapshot(snap) {
  searchSnapshot = snap
}

