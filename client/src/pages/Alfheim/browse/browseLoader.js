// client/src/pages/Alfheim/browse/browseLoader.js
// Loading Browse pages from AniList, and keeping what's loaded for this tab
import { anilistFetchCached } from '../../../utils/anilistClient'
import { getCardCover } from '../../../utils/anilistAnimeSearch'
import { BROWSE_TTL, MAX_SKIP, buildQuery } from './browseConfig'

// ── Loading ───────────────────────────────────────────────────────────────────

export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false

/**
 * Loads from `startPage` until something new turns up (at most MAX_SKIP
 * pages, one request at a time). Items already in `pool` and items without
 * a cover are skipped. `isStale()` stops before the next request once the
 * user has moved to another view.
 */
export async function loadPages(filters, startPage, pool, isStale = () => false) {
  const seen = new Set(pool.map(i => i.id))
  const fresh = []
  let page = startPage
  let exhausted = false
  let failed = false
  for (let i = 0; i < MAX_SKIP; i++) {
    if (isStale()) break
    const { query, variables } = buildQuery(filters, page)
    // Page 1 is kept on the device as well (public data), for offline use
    const data = await anilistFetchCached(query, variables, { ttl: BROWSE_TTL, persist: page === 1 })
    if (!data) { failed = true; break }
    const media = data.Page?.media || []
    for (const m of media) {
      if (!m || seen.has(m.id) || getCardCover(m) === '') continue
      seen.add(m.id)
      fresh.push(m)
    }
    // Advance even if every item was a duplicate, or the same page would be
    // asked for again and again
    page += 1
    // AniList can say there's a next page and then send an empty one: an
    // empty page is the end, not a reason to keep asking
    if (!media.length || !(data.Page?.pageInfo?.hasNextPage ?? false)) { exhausted = true; break }
    if (fresh.length) break
  }
  return { fresh, nextPage: page, exhausted, failed }
}

// ── What's loaded, kept for this tab (sessionStorage) ────────────────────────
// Public AniList data only (nothing about the user's own list). The last few
// views are kept for half an hour, so Back from a title or a reload finds
// the same items straight away.
export const SESSION_KEY = 'ygg:alfheim:browse:v2'
export const SESSION_TTL = 30 * 60 * 1000
export const SESSION_VIEWS = 4

export function readSession() {
  try {
    const all = JSON.parse(sessionStorage.getItem(SESSION_KEY) || '[]')
    return Array.isArray(all) ? all.filter(v => v && Date.now() - v.at < SESSION_TTL) : []
  } catch {
    return []
  }
}
export function loadSaved(key) {
  const hit = readSession().find(v => v.key === key)
  return hit && Array.isArray(hit.items) && hit.items.length ? hit : null
}
export function saveView(view) {
  let all = [{ ...view, at: Date.now() }, ...readSession().filter(v => v.key !== view.key)].slice(0, SESSION_VIEWS)
  // Storage full: keep fewer views
  while (all.length) {
    try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(all)); return } catch { all = all.slice(0, -1) }
  }
}

// status: 'loading' (first page) | 'ready' | 'error'; more: 'idle' | 'loading' | 'error'
export function initialState(key, settle) {
  const saved = loadSaved(key)
  if (saved) return { key, items: saved.items, nextPage: saved.nextPage, exhausted: !!saved.exhausted, status: 'ready', more: 'idle', settle: false }
  return { key, items: [], nextPage: 1, exhausted: false, status: 'loading', more: 'idle', settle }
}
