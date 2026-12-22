// The signed-in user's drama list, fetched once for the whole realm and
// shared by every Midgard page (Dashboard, Archive, Search, My List, Info):
// "in my list" badges, quick status changes, quick adds and Undo all read
// and update this one copy. Midgard.jsx owns it (useMyListState) and hands
// it down through MyListContext; pages read it with useMyList().
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { useUndoToast } from '../../components/UndoToast'
import { API, kindOf, listKey, quickAddPayload, restorable, statusPatch } from './entryShared'
import { isOfflineId } from '../../utils/offline'

export const MyListContext = createContext(null)

const noop = () => {}
const rejectSignedOut = () => Promise.reject(new Error('Not signed in'))
// Outside the provider (never in practice): an empty, signed-out list
const FALLBACK = {
  entries: [], status: 'signedOut', signedIn: false, ready: false, loading: false, error: false, offlineCopy: false,
  find: () => null, resolve: e => e, retry: noop, reload: () => Promise.resolve(), upsert: noop, removeLocal: noop,
  setStatus: rejectSignedOut, add: rejectSignedOut, announceRemoval: noop, showMessage: noop, showUndo: noop,
  undoProps: { toast: null, onClose: noop, duration: 0 },
}

export function useMyList() {
  return useContext(MyListContext) || FALLBACK
}

const isList = data => Array.isArray(data)
const EMPTY = []

export function useMyListState() {
  const { user, loading: authLoading } = useAuth()
  // The last load: whose list, which attempt, and how it went. The status
  // shown is derived: 'pending' (auth resolving) | 'signedOut' | 'loading'
  // (no load for this user + attempt yet) | 'ready' | 'error'.
  // `offline`: the list came from this device's offline copy, not the server
  const [state, setState] = useState({ entries: [], status: 'idle', user: null, attempt: -1, offline: false })
  const [attempt, setAttempt] = useState(0)
  const undo = useUndoToast(7000)
  const { show: showToast } = undo
  // Bumped on every user change, so a late response for a previous user is dropped
  const generation = useRef(0)

  useEffect(() => {
    const gen = ++generation.current
    if (authLoading || !user) return
    axios.get(API)
      .then(r => {
        if (gen !== generation.current) return
        // Anything but a list (an HTML error page, a proxy reply) is a failed load
        if (isList(r.data)) setState({ entries: r.data, status: 'ready', user, attempt, offline: !!r.fromOfflineCopy })
        else setState({ entries: [], status: 'error', user, attempt, offline: false })
      })
      .catch(err => {
        if (gen !== generation.current) return
        console.error('Midgard list load error:', err)
        setState({ entries: [], status: 'error', user, attempt, offline: false })
      })
  }, [user, authLoading, attempt])


  const retry = useCallback(() => setAttempt(a => a + 1), [])

  // Quiet refetch: keeps what's on screen until the fresh list arrives
  const reload = useCallback(async () => {
    const gen = generation.current
    try {
      const r = await axios.get(API)
      if (gen === generation.current && isList(r.data)) setState(s => ({ ...s, entries: r.data, status: 'ready', offline: !!r.fromOfflineCopy }))
    } catch (err) {
      console.error('Midgard list reload error:', err)
    }
  }, [])

  // Changes made offline have just been sent: reload quietly so entries
  // added offline get their real ids (and anything the server refused goes).
  // Back online with a list read from the device copy: refresh it too.
  const isCurrent = !authLoading && !!user && state.user === user && state.attempt === attempt
  const showingOfflineCopy = isCurrent && state.offline
  useEffect(() => {
    if (authLoading || !user) return undefined
    const onSynced = e => {
      const types = e?.detail?.types
      if (!Array.isArray(types) || !types.length || types.includes('drama')) reload()
    }
    // A drama added or changed outside the realm (command bar, For You, Pick
    // for me): reload quietly so every Midgard page shows it.
    const onListChanged = e => { if (e?.detail?.realm === 'drama') reload() }
    let timer = 0
    const onOnline = () => {
      if (!showingOfflineCopy) return
      clearTimeout(timer)
      // A moment for the outbox to go first (it reloads again when done)
      timer = setTimeout(reload, 2500)
    }
    window.addEventListener('ygg:offline-synced', onSynced)
    window.addEventListener('ygg:list-changed', onListChanged)
    window.addEventListener('online', onOnline)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('ygg:offline-synced', onSynced)
      window.removeEventListener('ygg:list-changed', onListChanged)
      window.removeEventListener('online', onOnline)
    }
  }, [user, authLoading, reload, showingOfflineCopy])

  const upsert = useCallback(saved => {
    if (!saved?._id) return
    setState(s => {
      const has = s.entries.some(e => e._id === saved._id)
      return { ...s, entries: has ? s.entries.map(e => (e._id === saved._id ? saved : e)) : [...s.entries, saved] }
    })
  }, [])

  const removeLocal = useCallback(id => {
    setState(s => ({ ...s, entries: s.entries.filter(e => e._id !== id) }))
  }, [])

  const entries = isCurrent ? state.entries : EMPTY
  const status = authLoading ? 'pending' : !user ? 'signedOut' : isCurrent ? state.status : 'loading'

  const byKey = useMemo(() => {
    const map = new Map()
    for (const e of entries) if (e.tmdbId != null) map.set(listKey(kindOf(e), e.tmdbId), e)
    return map
  }, [entries])
  const find = useCallback((kind, id) => (id == null ? null : byKey.get(listKey(kind, id)) || null), [byKey])

  // The list's current copy of an entry a page is holding on to (an editor
  // left open). An entry added offline is matched by its TMDB id once the
  // sync has given it its real id, so saving it doesn't hit the old one.
  const resolve = useCallback(entry => {
    if (!entry?._id) return entry
    const same = entries.find(e => e._id === entry._id)
    if (same) return same
    if (isOfflineId(entry._id) && entry.tmdbId != null) return byKey.get(listKey(kindOf(entry), entry.tmdbId)) || entry
    return entry
  }, [entries, byKey])

  // Immediate status change with an optimistic update; reverts and rejects
  // when the server refuses.
  const setStatus = useCallback(async (entry, status) => {
    if (!entry?._id || entry.status === status) return entry
    const patch = statusPatch(entry, status)
    const optimistic = { ...entry, ...patch }
    upsert(optimistic)
    try {
      const { data } = await axios.put(`${API}/${entry._id}`, patch)
      if (data?._id) upsert(data)
      return data?._id ? data : optimistic
    } catch (err) {
      upsert(entry)
      throw err
    }
  }, [upsert])

  // Quick add from a TMDB list item. Already in the list (409, e.g. added in
  // another tab): the list is refreshed and the stored entry returned.
  const add = useCallback(async (item, kind, status) => {
    try {
      const { data } = await axios.post(API, quickAddPayload(item, kind, status))
      if (data?._id) upsert(data)
      else await reload()
      return data
    } catch (err) {
      if (err.response?.status === 409) { await reload(); return null }
      throw err
    }
  }, [upsert, reload])

  // "Removed “X” — Undo": Undo posts the entry again
  const announceRemoval = useCallback(entry => {
    if (!entry) return
    showToast(`Removed “${entry.title || 'entry'}”`, async () => {
      try {
        const { data } = await axios.post(API, restorable(entry))
        if (data?._id) upsert(data)
        else await reload()
      } catch (err) {
        // Back already (another tab): nothing left to undo
        if (err.response?.status === 409) { await reload(); return }
        throw err
      }
    })
  }, [showToast, upsert, reload])

  const showMessage = useCallback(message => showToast(message, null), [showToast])

  const { toast, onClose: closeToast, duration } = undo.props
  const undoProps = useMemo(() => ({ toast, onClose: closeToast, duration }), [toast, closeToast, duration])

  return useMemo(() => ({
    entries, status,
    signedIn: !!user,
    ready: status === 'ready',
    loading: status === 'loading' || status === 'pending',
    error: status === 'error',
    offlineCopy: showingOfflineCopy,
    find, resolve, retry, reload, upsert, removeLocal, setStatus, add, announceRemoval, showMessage,
    showUndo: showToast,
    undoProps,
  }), [entries, status, user, showingOfflineCopy, find, resolve, retry, reload, upsert, removeLocal, setStatus, add, announceRemoval, showMessage, showToast, undoProps])
}
