// The signed-in user's anime list, fetched once and shared by every Alfheim
// page (Dashboard, My List, Browse, Search, Info, the entry form). Pages
// read it with useAnimeList(); anything that changes an entry goes through
// the helpers below so every card, badge and count updates at once.
//
// The list belongs to one user: it is dropped on sign-out and refetched for
// a different account. It is never written to localStorage.
import { useEffect, useSyncExternalStore } from 'react'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { detectAnimeFormat, getCover, getTitle, getYear } from '../../utils/anilistAnimeSearch'
import { isOfflineId } from '../../utils/offline'

const API = '/api/media/anime'

// status: 'idle' (signed out) | 'loading' | 'ready' | 'error'
// offline: the list on screen is this device's copy (no connection)
let state = { key: null, entries: [], status: 'idle', loadedAt: 0, offline: false }
const listeners = new Set()
let loadSeq = 0       // the newest load wins
let mutationSeq = 0   // a load that started before a change is not applied

function setState(patch) {
  state = { ...state, ...patch }
  listeners.forEach(fn => fn())
}
function subscribe(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
const getSnapshot = () => state

// Entry changes, for pages that keep their own copy of one entry (Info)
const changeListeners = new Set()
export function subscribeEntryChanges(fn) {
  changeListeners.add(fn)
  return () => changeListeners.delete(fn)
}
const announce = change => changeListeners.forEach(fn => fn(change))

export const userKeyOf = user => (user ? String(user._id || user.id || user.email || 'me') : null)

function load(key, { quiet = false } = {}) {
  const seq = ++loadSeq
  const startedAt = mutationSeq
  if (!quiet) setState({ key, entries: state.key === key ? state.entries : [], status: 'loading' })
  return axios.get(API)
    .then(r => {
      if (seq !== loadSeq || state.key !== key) return
      if (!Array.isArray(r.data)) throw new Error('Not a list')
      // A quick change made while this was in flight is newer than this answer
      if (quiet && startedAt !== mutationSeq) return
      const offline = !!r.fromOfflineCopy
      let entries = r.data
      // The device's copy doesn't mark entries edited offline: keep the
      // "waiting to sync" marks this page already knows about
      if (offline) {
        const pending = new Set(state.entries.filter(e => e.pendingSync).map(e => e._id))
        if (pending.size) entries = entries.map(e => (pending.has(e._id) && !e.pendingSync ? { ...e, pendingSync: true } : e))
      }
      setState({ entries, status: 'ready', loadedAt: Date.now(), offline })
      // Changed while the first load was out: ask again, quietly
      if (startedAt !== mutationSeq) load(key, { quiet: true })
    })
    .catch(err => {
      if (seq !== loadSeq || state.key !== key) return
      console.error('Alfheim list load error:', err)
      if (!quiet) setState({ status: 'error' })
    })
}

// Changes saved on this device while offline have been sent: reload quietly
// so entries added offline get their real ids (and lose "waiting to sync").
// Coming back online after showing the device's copy also refreshes it.
if (typeof window !== 'undefined') {
  window.addEventListener('ygg:offline-synced', e => {
    const types = e?.detail?.types
    if (!Array.isArray(types) || types.length === 0 || types.includes('anime')) reloadList({ quiet: true })
  })
  window.addEventListener('online', () => {
    if (state.offline) reloadList({ quiet: true })
  })
}

/** Refetch the list. Quiet keeps what's shown while it loads. */
export function reloadList({ quiet = false } = {}) {
  if (!state.key) return Promise.resolve()
  return load(state.key, { quiet })
}

/**
 * The id to send for an entry. An entry added offline has a temporary
 * "offline-…" id until it syncs; if the list has since reloaded with its
 * real id (a form opened before the sync), that one is used instead.
 */
export function resolveId(entry) {
  const id = entry?._id
  if (!isOfflineId(id) || state.entries.some(e => e._id === id)) return id
  const real = entry.anilistId != null
    ? state.entries.find(e => Number(e.anilistId) === Number(entry.anilistId) && !isOfflineId(e._id))
    : null
  return real?._id || id
}

/** Add or replace an entry (matched by _id). */
/** The current copy of an entry (an older snapshot may be out of date). */
export function liveEntry(entry) {
  return state.entries.find(e => e._id === entry?._id) || entry
}

export function upsertEntry(entry) {
  if (!entry?._id) return
  // (With no list loaded, e.g. a title page opened directly, only the
  // change listeners hear about it)
  if (!state.key) { announce({ type: 'upsert', entry }); return }
  mutationSeq++
  const exists = state.entries.some(e => e._id === entry._id)
  setState({
    entries: exists
      ? state.entries.map(e => (e._id === entry._id ? { ...e, ...entry } : e))
      : [entry, ...state.entries],
  })
  announce({ type: 'upsert', entry: exists ? state.entries.find(e => e._id === entry._id) : entry })
}

/** Take an entry out of the shared list (after the server deleted it). */
export function removeEntryLocal(id) {
  const entry = state.entries.find(e => e._id === id)
  if (state.key) {
    mutationSeq++
    setState({ entries: state.entries.filter(e => e._id !== id) })
  }
  announce({ type: 'remove', id, entry })
  return entry
}

const todayString = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/**
 * Change an entry's status right away (optimistic), then save it. The same
 * rules as the entry form: Completed fills the episode count and empty
 * start/completion dates, Watching fills an empty start date. Throws (after
 * putting the entry back) when the save fails.
 */
export async function setEntryStatus(entry, status) {
  if (!entry?._id || entry.status === status) return entry
  const patch = { status }
  const today = todayString()
  if (status === 'Completed') {
    const total = Number(entry.episodes?.total) || 0
    if (total > 0) patch.episodes = { ...(entry.episodes || {}), current: total, total }
    if (!entry.dateStarted)   patch.dateStarted   = today
    if (!entry.dateCompleted) patch.dateCompleted = today
  } else if (status === 'Watching') {
    if (!entry.dateStarted) patch.dateStarted = today
  }
  const before = state.entries.find(e => e._id === entry._id) || entry
  upsertEntry({ ...before, ...patch })
  try {
    const res = await axios.put(`${API}/${resolveId(entry)}`, patch)
    if (res?.data?._id) upsertEntry(res.data)
    return res?.data
  } catch (err) {
    upsertEntry(before)
    throw err
  }
}

/**
 * Save a partial change to an entry right away (optimistic), e.g. a new
 * episode total from the gap check. Throws (after putting it back) on failure.
 */
export async function updateEntry(entry, patch) {
  if (!entry?._id) return entry
  const before = state.entries.find(e => e._id === entry._id) || entry
  upsertEntry({ ...before, ...patch })
  try {
    const res = await axios.put(`${API}/${resolveId(entry)}`, patch)
    if (res?.data?._id) upsertEntry(res.data)
    return res?.data
  } catch (err) {
    upsertEntry(before)
    throw err
  }
}

// Something outside the realm (For You, the command bar, the picker) added
// to the anime list: fetch it again quietly
if (typeof window !== 'undefined') {
  window.addEventListener('ygg:list-changed', e => {
    if (e?.detail?.realm === 'anime') reloadList({ quiet: true })
  })
}

/**
 * Add a title from AniList card data. `fields` are the entry's fields
 * (title, anilistId, coverImage, format, year, genres, episodes.total).
 * A 409 (already in the list) refreshes the list instead of failing.
 */
export async function addEntry(fields, status) {
  const today = todayString()
  const payload = {
    rating: null, review: '', rewatchCount: 0, platforms: [], customTags: [],
    dateStarted: status === 'Watching' ? today : null, dateCompleted: null,
    ...fields,
    status,
    episodes: { current: 0, total: fields.episodes?.total || null },
  }
  try {
    const res = await axios.post(API, payload)
    if (res?.data?._id) upsertEntry(res.data)
    else await reloadList({ quiet: true })
    return res?.data
  } catch (err) {
    if (err.response?.status === 409) { await reloadList({ quiet: true }); return null }
    throw err
  }
}

// Server-owned fields are left out when an entry is put back (and the
// device-only "waiting to sync" mark). createdAt goes back, so the entry
// keeps its place in the "Added" order.
const SERVER_FIELDS = ['_id', 'userId', 'updatedAt', '__v', 'pendingSync']
export function restorableFields(entry) {
  const out = { ...entry }
  SERVER_FIELDS.forEach(k => delete out[k])
  return out
}

/** Put a deleted entry back (Undo). A 409 means it's already back. */
export async function restoreEntry(entry) {
  try {
    const res = await axios.post(API, restorableFields(entry))
    if (res?.data?._id) upsertEntry(res.data)
    else await reloadList({ quiet: true })
    return res?.data
  } catch (err) {
    if (err.response?.status === 409) { await reloadList({ quiet: true }); return null }
    throw err
  }
}

/**
 * The shared list. Loads it once per signed-in user; `fresh` also refetches
 * quietly when the copy on hand is older than half a minute (pages that
 * show the whole list use it, so edits from another device show up).
 */
export function useAnimeList({ fresh = false } = {}) {
  const { user, loading: authLoading } = useAuth()
  const key = userKeyOf(user)
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  useEffect(() => {
    if (authLoading) return
    if (!key) {
      if (state.key) { loadSeq++; setState({ key: null, entries: [], status: 'idle', loadedAt: 0, offline: false }) }
      return
    }
    if (state.key !== key || state.status === 'idle') { load(key); return }
    if (fresh && state.status === 'ready' && Date.now() - state.loadedAt > 30_000) load(key, { quiet: true })
  }, [key, authLoading, fresh])

  const current = !!key && snap.key === key
  const entries = current ? snap.entries : EMPTY
  const byAnilistId = mapFor(entries)

  return {
    signedIn: !!key,
    authLoading,
    status: !key ? (authLoading ? 'loading' : 'idle') : current ? snap.status : 'loading',
    // Showing this device's copy of the list (no connection)
    offline: current && snap.offline,
    entries,
    byAnilistId,
    reload: () => reloadList(),
  }
}
const EMPTY = []

/** The status of a title in the user's list, or null (signed out, not in it, still loading). */
export function useListStatus(anilistId) {
  const { status, byAnilistId } = useAnimeList()
  if (status !== 'ready' || anilistId == null) return null
  return byAnilistId.get(Number(anilistId))?.status || null
}


// One AniList-id lookup per list version, shared by every card on the page
let mapCache = { entries: null, map: new Map() }
function mapFor(entries) {
  if (mapCache.entries !== entries) {
    const map = new Map()
    entries.forEach(e => { if (e.anilistId != null) map.set(Number(e.anilistId), e) })
    mapCache = { entries, map }
  }
  return mapCache.map
}

/**
 * The fields a new entry takes from AniList card data (search results,
 * rails, recommendations).
 */
export function fieldsFromMedia(item) {
  return {
    anilistId:  item.id,
    title:      getTitle(item),
    coverImage: getCover(item),
    format:     detectAnimeFormat(item),
    year:       getYear(item),
    genres:     item.genres || [],
    episodes:   { current: 0, total: item.episodes || null },
  }
}

// ── Undo toast, shown once for the whole realm (see RealmUndo.jsx) ──────────
const undoListeners = new Set()
export function subscribeUndo(fn) {
  undoListeners.add(fn)
  return () => undoListeners.delete(fn)
}
/** Show "message — Undo"; onUndo returns a promise (throws if it failed). */
export function showUndo(message, onUndo) {
  undoListeners.forEach(fn => fn(message, onUndo))
}
