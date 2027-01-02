// The signed-in user's anime list, fetched once and shared by every Alfheim
// page (Dashboard, My List, Archive, Search, Info, the entry form). Pages
// read it with useAnimeList(); anything that changes an entry goes through
// the helpers below so every card, badge and count updates at once.
//
// The list belongs to one user: it is dropped on sign-out and refetched for
// a different account. It is never written to localStorage.
import { useEffect, useSyncExternalStore } from 'react'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { deviceList, isOfflineId } from '../../utils/offline'

const API = '/api/media/anime'

// status: 'idle' (signed out) | 'loading' | 'ready' | 'error'
// offline: the list on screen is this device's copy (the server can't be reached)
// standIn: it is this device's copy until the server has answered
let state = { key: null, entries: [], status: 'idle', loadedAt: 0, offline: false, standIn: false }
const listeners = new Set()
let asking = null     // whose list is on its way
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

const userKeyOf = user => (user ? String(user._id || user.id || user.email || 'me') : null)

function load(key, { quiet = false } = {}) {
  const seq = ++loadSeq
  const startedAt = mutationSeq
  asking = key
  let kept = null
  if (!quiet) {
    setState({ key, entries: state.key === key ? state.entries : [], status: 'loading' })
    // This device's copy stands in until the server has answered
    kept = deviceList('anime').then(list => { if (list && seq === loadSeq && state.key === key && state.status === 'loading') setState({ entries: list, status: 'ready', standIn: true }) })
  }
  return axios.get(API)
    .then(r => {
      if (seq !== loadSeq || state.key !== key) return
      asking = null
      if (!Array.isArray(r.data)) throw new Error('Not a list')
      // A quick change made while this was in flight is newer than this answer
      if (state.status === 'ready' && startedAt !== mutationSeq) return load(key, { quiet: true })
      const offline = !!r.fromOfflineCopy
      setState({ entries: r.data, status: 'ready', loadedAt: Date.now(), offline, standIn: false })
      // Changed while the first load was out: ask again, quietly
      if (startedAt !== mutationSeq) load(key, { quiet: true })
    })
    .catch(async err => {
      await kept // a quick refusal mustn't hide it
      if (seq !== loadSeq || state.key !== key) return
      asking = null
      console.error('Alfheim list load error:', err)
      // (a list that is shown already stays)
      if (state.status === 'loading') setState({ status: 'error' })
      else if (state.standIn) setState({ offline: true })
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
    // A moment for the outbox to go first (it reloads again when done)
    if (state.offline) setTimeout(() => { if (state.offline) reloadList({ quiet: true }) }, 2500)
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

/** The current copy of an entry (an older snapshot may be out of date). */
export function liveEntry(entry) {
  return state.entries.find(e => e._id === entry?._id) || entry
}

/** The server's copy of an entry; the one given when it can't be asked. */
export const newestEntry = entry => axios.get(API, { params: { anilistId: Number(entry.anilistId) } })
  .then(r => r.data?.find?.(e => e._id === entry._id) || entry, () => entry)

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

/**
 * Save a partial change to an entry right away (optimistic), e.g. a new
 * episode total from the gap check. Throws (after putting it back) on failure.
 */
export async function updateEntry(entry, patch) {
  if (!entry?._id) return entry
  const id = resolveId(entry) // it may have synced since
  const before = { ...(state.entries.find(e => e._id === id) || entry), _id: id }
  upsertEntry({ ...before, ...patch })
  try {
    const res = await axios.put(`${API}/${id}`, patch)
    if (res?.data?._id) upsertEntry(res.data)
    return res?.data
  } catch (err) {
    upsertEntry(before)
    throw err
  }
}

// Something outside the realm (Oracle, the picker) added
// to the anime list: fetch it again quietly
if (typeof window !== 'undefined') {
  window.addEventListener('ygg:list-changed', e => {
    if (e?.detail?.realm === 'anime') reloadList({ quiet: true })
  })
}

/**
 * Adds a title. `fields`: what anilistPayload (utils/quickAdd.js) makes of it.
 * A 409 (already in the list) refreshes the list instead of failing.
 */
export async function addEntry(fields) {
  const payload = {
    rating: null, review: '', rewatchCount: 0, platforms: [], customTags: [],
    dateStarted: null, dateCompleted: null,
    ...fields,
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
// keeps its place in the "Added" order (one that never reached the server is
// simply added).
const SERVER_FIELDS = ['_id', 'userId', 'updatedAt', '__v', 'pendingSync']
function restorableFields(entry) {
  const out = { ...entry }
  SERVER_FIELDS.forEach(k => delete out[k])
  if (isOfflineId(entry._id)) delete out.createdAt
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

// Makes sure the signed-in user's list is loaded; resolves to whose it is
function useListKey(fresh = false) {
  const { user, loading: authLoading } = useAuth()
  const key = userKeyOf(user)

  useEffect(() => {
    if (authLoading) return
    if (!key) {
      if (state.key) { loadSeq++; setState({ key: null, entries: [], status: 'idle', loadedAt: 0, offline: false }) }
      return
    }
    if (state.key !== key || state.status === 'idle' || (fresh && state.status === 'error')) { load(key); return }
    if (fresh && asking !== key && state.status === 'ready' && Date.now() - state.loadedAt > 30_000) load(key, { quiet: true })
  }, [key, authLoading, fresh])
  return { key, authLoading }
}

/**
 * The shared list. Loads it once per signed-in user; `fresh` also refetches
 * quietly when the copy on hand is older than half a minute, and again after
 * a failed load (pages that show the whole list use it, so edits from
 * another device show up).
 */
export function useAnimeList({ fresh = false } = {}) {
  const { key, authLoading } = useListKey(fresh)
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot)

  const current = !!key && snap.key === key
  const entries = current ? snap.entries : EMPTY
  const byAnilistId = mapFor(entries)

  return {
    signedIn: !!key,
    status: !key ? (authLoading ? 'loading' : 'idle') : current ? snap.status : 'loading',
    // Showing this device's copy of the list (no connection)
    offline: current && snap.offline,
    // Not the server's word yet: another device may have changed it
    standIn: current && snap.standIn,
    entries,
    byAnilistId,
    reload: () => reloadList(),
  }
}
const EMPTY = []

// One AniList-id lookup per list version, shared by all who ask
let mapCache = { entries: null, map: new Map() }
function mapFor(entries) {
  if (mapCache.entries !== entries) {
    const map = new Map()
    entries.forEach(e => { if (e.anilistId != null) map.set(Number(e.anilistId), e) })
    mapCache = { entries, map }
  }
  return mapCache.map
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
