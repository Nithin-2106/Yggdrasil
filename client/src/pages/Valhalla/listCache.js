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
import { isOfflineId, flushOutbox } from '../../utils/offline'

const API = '/api/media/manga'

let cache    = { key: null, entries: null, offline: false }
let inflight = null
let lastUser = null
const listeners = new Set()

function userKey(user) {
  if (!user) return null
  return String(user._id ?? user.id ?? user.email ?? user.username ?? 'me')
}

function store(key, entries, offline = cache.key === key ? cache.offline : false) {
  cache = { key, entries, offline }
  listeners.forEach(fn => fn())
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const getSnapshot = () => cache

/** Fetches the list (one request at a time per user) and caches it. */
export function refreshMangaList(user) {
  const key = userKey(user)
  if (!key) return Promise.resolve([])
  lastUser = user
  if (inflight?.key === key) return inflight.promise
  const promise = axios.get(API)
    .then(r => {
      const list = Array.isArray(r.data) ? r.data : []
      store(key, list, !!r.fromOfflineCopy)
      return list
    })
    .finally(() => { if (inflight?.promise === promise) inflight = null })
  inflight = { key, promise }
  return promise
}

// Quiet reloads: after the offline outbox is sent (entries made offline
// get their real ids), when the connection returns while the list on
// screen is the offline copy, and when another part of the app changes the
// manga list (`ygg:list-changed` with realm 'manga').
function reloadQuietly() {
  if (!lastUser || userKey(lastUser) !== cache.key) return
  refreshMangaList(lastUser).catch(() => {})
}
if (typeof window !== 'undefined') {
  window.addEventListener('ygg:offline-synced', e => {
    const types = e.detail?.types
    if (!Array.isArray(types) || !types.length || types.includes('manga')) reloadQuietly()
  })
  window.addEventListener('online', () => { if (cache.offline) setTimeout(reloadQuietly, 2500) })
  // Something outside the realm (For You, the command bar, another realm's
  // franchise view) added to the manga list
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
    if (lastUser) await refreshMangaList(lastUser)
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
  if (!entry?._id || !cache.entries) return
  const has = cache.entries.some(m => m._id === entry._id)
  store(cache.key, has
    ? cache.entries.map(m => (m._id === entry._id ? entry : m))
    : [entry, ...cache.entries])
}

export function removeCachedEntry(id) {
  if (!id || !cache.entries) return
  store(cache.key, cache.entries.filter(m => m._id !== id))
}

/** Re-renders whenever the cached list changes; the list for `user` or null. */
export function useCachedList(user) {
  const snap = useSyncExternalStore(subscribe, getSnapshot)
  const key = userKey(user)
  return key && snap.key === key ? snap.entries : null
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
  const [attempt, setAttempt] = useState(0)
  const [failed,  setFailed]  = useState({ key: null, attempt: -1 })

  useEffect(() => {
    if (authLoading || !key) return
    let cancelled = false
    refreshMangaList(user).catch(err => {
      console.error(err)
      if (!cancelled) setFailed({ key, attempt })
    })
    return () => { cancelled = true }
  }, [user, key, authLoading, attempt])

  if (!key) return { manga: [], loading: !!authLoading, error: false, retry: () => {} }
  const error = !entries && failed.key === key && failed.attempt === attempt
  return {
    manga:   entries || [],
    loading: !entries && !error,
    error,
    retry:   () => setAttempt(a => a + 1),
  }
}
