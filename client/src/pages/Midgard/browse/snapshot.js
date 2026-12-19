// client/src/pages/Midgard/browse/snapshot.js
import { SNAPSHOT_KEY, SNAPSHOT_TTL } from './browseConfig'

// ── Back restore (this tab only; public TMDB data, nothing personal) ──────────
export const SLIM_FIELDS = [
  'id', 'name', 'title', 'original_name', 'original_title', 'poster_path', 'first_air_date', 'release_date',
  'vote_average', 'vote_count', 'popularity', 'genre_ids', 'origin_country', 'original_language',
]
export const slim = item => Object.fromEntries(SLIM_FIELDS.filter(k => item[k] !== undefined).map(k => [k, item[k]]))

let memorySnapshot = null
export function readSnapshot(key) {
  let snap = memorySnapshot
  if (!snap) {
    try { snap = JSON.parse(sessionStorage.getItem(SNAPSHOT_KEY) || 'null') } catch { snap = null }
  }
  if (!snap || snap.key !== key || Date.now() - snap.at > SNAPSHOT_TTL || !Array.isArray(snap.items) || !snap.items.length) return null
  return snap
}
export function writeSnapshot(snap) {
  memorySnapshot = snap
  try {
    sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify({ ...snap, items: snap.items.map(slim) }))
  } catch { /* storage full or blocked: the in-memory copy still works */ }
}
// Retry starts from TMDB again, not from what Back would restore
export function clearSnapshot() {
  memorySnapshot = null
  try { sessionStorage.removeItem(SNAPSHOT_KEY) } catch { /* ignore */ }
}
