// The signed-in reader's manga list, kept in memory for the tab's lifetime
// and shared by the Dashboard, My List and the Info page. A visit shows the
// last copy straight away and refreshes it in the background; adds, edits
// and deletes made through the entry form update it in place. Keyed by
// user, so a different sign-in never sees someone else's list.
import { useEffect, useState, useSyncExternalStore } from 'react'
import axios from 'axios'

const API = '/api/media/manga'

let cache    = { key: null, entries: null }
let inflight = null
const listeners = new Set()

function userKey(user) {
  if (!user) return null
  return String(user._id ?? user.id ?? user.email ?? user.username ?? 'me')
}

function store(key, entries) {
  cache = { key, entries }
  listeners.forEach(fn => fn())
}

function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const getSnapshot = () => cache

/** The cached list for this user, or null if there is none yet. */
export function readCachedList(user) {
  const key = userKey(user)
  return key && cache.key === key ? cache.entries : null
}

/** Fetches the list (one request at a time per user) and caches it. */
export function refreshMangaList(user) {
  const key = userKey(user)
  if (!key) return Promise.resolve([])
  if (inflight?.key === key) return inflight.promise
  const promise = axios.get(API)
    .then(r => {
      const list = Array.isArray(r.data) ? r.data : []
      store(key, list)
      return list
    })
    .finally(() => { if (inflight?.promise === promise) inflight = null })
  inflight = { key, promise }
  return promise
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

/** Forget the list, so the next visit downloads it again. */
export function invalidateMangaList() {
  inflight = null
  store(null, null)
}

/** Re-renders whenever the cached list changes; the list for `user` or null. */
export function useCachedList(user) {
  const snap = useSyncExternalStore(subscribe, getSnapshot)
  const key = userKey(user)
  return key && snap.key === key ? snap.entries : null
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
