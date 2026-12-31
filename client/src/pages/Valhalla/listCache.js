// The signed-in reader's manga list, kept in memory for the tab's lifetime
// and shared by the Dashboard, My List and the Info page. A visit shows the
// last copy straight away and refreshes it in the background; adds, edits
// and deletes made through the entry form update it in place. Keyed by
// user, so a different sign-in never sees someone else's list.
//
// Offline: when the server can't be reached the app answers from the copy
// kept on this device (`offline` is then true). Entries added or changed
// offline carry `pendingSync` (and new ones an `offline-…` id) until the
// outbox is sent; then the list reloads quietly so they get their real ids.
import { useEffect, useState, useSyncExternalStore } from 'react'
import axios from 'axios'
import { deviceList, isOfflineId, flushOutbox } from '../../utils/offline'

const API = '/api/media/manga'

// loadedAt: when the server last sent it (0: this device's copy, until it has)
let cache    = { key: null, entries: null, offline: false, loadedAt: 0 }
const FRESH  = 30_000 // a copy this young isn't fetched again for a new page
let inflight = null
let lastUser = null
let changes  = 0 // a request sent before a change made here is out of date
let newest   = 0 // the latest request wins
const listeners = new Set()

function userKey(user) {
  if (!user) return null
  return String(user._id ?? user.id ?? user.email ?? user.username ?? 'me')
}

function store(key, entries, { offline = cache.key === key ? cache.offline : false, loadedAt = cache.key === key ? cache.loadedAt : 0 } = {}) {
  cache = { key, entries, offline, loadedAt }
  listeners.forEach(fn => fn())
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const getSnapshot = () => cache

/**
 * Fetches the list and caches it. A request already on its way is shared,
 * unless `fresh`: something changed on the server just now.
 */
export function refreshMangaList(user, { fresh = false } = {}) {
  const key = userKey(user)
  if (!key) return Promise.resolve([])
  lastUser = user
  if (!fresh && inflight?.key === key && inflight.changes === changes) return inflight.promise
  // This device's copy stands in until the server has answered
  let kept = null
  if (cache.key !== key || !cache.entries) {
    kept = deviceList('manga').then(list => { if (list && userKey(lastUser) === key && !(cache.key === key && cache.entries)) store(key, list) })
  }
  const id = ++newest
  const startedAt = changes
  const promise = axios.get(API)
    .then(r => {
      if (!Array.isArray(r.data)) throw new Error('Not a list')
      const list = r.data
      if (id !== newest) return inflight?.key === key ? inflight.promise : list
      if (startedAt !== changes) return refreshMangaList(user)
      store(key, list, { offline: !!r.fromOfflineCopy, loadedAt: Date.now() })
      return list
    })
    .finally(() => { if (inflight?.promise === promise) inflight = null })
  inflight = { key, promise, changes }
  // No answer, and only this device's copy to show: say so
  promise.catch(async () => { await kept; if (id === newest && cache.key === key && cache.entries && !cache.loadedAt) store(key, cache.entries, { offline: true }) })
  return promise
}

// Quiet reloads: after the offline outbox is sent (entries made offline
// get their real ids), when the connection returns while the list on
// screen is the offline copy, and when another part of the app changes the
// manga list (`ygg:list-changed` with realm 'manga').
function reloadQuietly() {
  if (!lastUser || userKey(lastUser) !== cache.key) return
  refreshMangaList(lastUser, { fresh: true }).catch(() => {})
}
if (typeof window !== 'undefined') {
  window.addEventListener('ygg:offline-synced', e => {
    const types = e.detail?.types
    if (!Array.isArray(types) || !types.length || types.includes('manga')) reloadQuietly()
  })
  window.addEventListener('online', () => { if (cache.offline) setTimeout(reloadQuietly, 2500) })
  // Something outside the realm (Oracle, the picker) added to the manga list
  window.addEventListener('ygg:list-changed', e => {
    if (e.detail?.realm === 'manga') reloadQuietly()
  })
}

/**
 * The id to send a change to. An entry added offline has a stand-in id
 * until the outbox is sent: offline, changes to it are queued under that
 * id (which works); back online, the outbox is sent first and the entry's
 * real id is looked up, so the change reaches the right entry.
 */
export async function resolveEntryId(entry) {
  const id = entry?._id
  if (!isOfflineId(id)) return id
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return id
  try {
    await flushOutbox()
    if (lastUser) await refreshMangaList(lastUser, { fresh: true })
  } catch { /* fall back to the stand-in id */ }
  const list = cache.entries || []
  const real = list.find(m => !isOfflineId(m._id) && (
    (entry.anilistId != null && String(m.anilistId) === String(entry.anilistId))
    || (entry.anilistId == null && m.title === entry.title)
  ))
  return real?._id || id
}

/** The current copy of an entry (an older snapshot may be out of date). */
export function liveCachedEntry(entry) {
  return (cache.entries || []).find(m => m._id === entry?._id) || entry
}

/** A saved entry (add or edit) replaces its old copy, or joins the list. */
export function upsertCachedEntry(entry) {
  changes++
  if (!entry?._id || !cache.entries) return
  const has = cache.entries.some(m => m._id === entry._id)
  store(cache.key, has
    ? cache.entries.map(m => (m._id === entry._id ? entry : m))
    : [entry, ...cache.entries])
}

export function removeCachedEntry(id) {
  changes++
  if (!id || !cache.entries) return
  store(cache.key, cache.entries.filter(m => m._id !== id))
}

/** How many changes were made here so far (to tell whether an answer is out of date). */
export const changeCount = () => changes

/**
 * What the server just said about one title (its entry, or null) goes into
 * the cached list, unless something changed here since it was asked.
 */
export function syncCachedEntry(user, anilistId, entry, since) {
  if (since !== changes || !cache.entries || cache.key !== userKey(user)) return
  const mine = m => Number(m.anilistId) === Number(anilistId)
  const old = cache.entries.find(mine)
  if (!old && !entry) return
  if (old && entry && old._id === entry._id && old.updatedAt === entry.updatedAt) return
  store(cache.key, old
    ? cache.entries.flatMap(m => (!mine(m) ? [m] : entry && m === old ? [entry] : []))
    : [entry, ...cache.entries])
}

/** The cached list for `user`, or null until it has loaded. */
export function useCachedList(user) {
  const key = userKey(user)
  return useSyncExternalStore(subscribe, () => (key && cache.key === key ? cache.entries : null))
}

/** True when the list on screen came from this device's offline copy. */
export function useListIsOfflineCopy(user) {
  const snap = useSyncExternalStore(subscribe, getSnapshot)
  const key = userKey(user)
  return !!(key && snap.key === key && snap.entries && snap.offline)
}

/**
 * The reader's list for a page: `{ manga, loading, error, retry }`. Shows
 * the cached copy at once (no "—" flash) and refreshes it behind the scenes;
 * an error only shows when there is nothing cached to fall back on.
 * Signed out, the list is empty.
 */
export function useMangaList(user, authLoading) {
  const key     = userKey(user)
  const entries = useCachedList(user)
  const loaded  = useSyncExternalStore(subscribe, () => cache.key === key && cache.loadedAt > 0)
  const [attempt, setAttempt] = useState(0)
  const [failed,  setFailed]  = useState({ key: null, attempt: -1 })

  useEffect(() => {
    if (authLoading || !key) return
    if (!attempt && cache.key === key && cache.entries && !cache.offline && Date.now() - cache.loadedAt < FRESH) return
    let cancelled = false
    refreshMangaList(user).catch(err => {
      console.error(err)
      if (!cancelled) setFailed({ key, attempt })
    })
    return () => { cancelled = true }
  }, [user, key, authLoading, attempt])

  if (!key) return { manga: [], loading: !!authLoading, error: false, standIn: false, retry: () => {} }
  const error = !entries && failed.key === key && failed.attempt === attempt
  return {
    manga:   entries || [],
    loading: !entries && !error,
    error,
    // Not the server's word yet: another device may have changed it
    standIn: !!entries && !loaded,
    retry:   () => setAttempt(a => a + 1),
  }
}
