// The signed-in user's list, fetched once for the whole realm and
// shared by every page of it (Dashboard, Archive, Search, My List, Info):
// quick adds and Undo all read and update this one copy. RealmApp.jsx owns it (useMyListState) and hands
// it down through MyListContext; pages read it with useMyList().
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { useUndoToast } from '../../components/UndoToast'
import { kindOf, listKey, restorable } from './entryShared'
import { deviceList, isOfflineId } from '../../utils/offline'

export const MyListContext = createContext(null)

const noop = () => {}
const rejectSignedOut = () => Promise.reject(new Error('Not signed in'))
// Outside the provider (never in practice): an empty, signed-out list
const FALLBACK = {
  entries: [], status: 'signedOut', signedIn: false, ready: false, loading: false, error: false, offlineCopy: false,
  standIn: false, find: () => null, resolve: e => e, retry: noop, freshen: noop, reload: () => Promise.resolve(), upsert: noop, removeLocal: noop,
  add: rejectSignedOut, announceRemoval: noop, showUndo: noop,
  undoProps: { toast: null, onClose: noop, duration: 0 },
}

export function useMyList() {
  return useContext(MyListContext) || FALLBACK
}

const isList = data => Array.isArray(data)
const EMPTY = []

export function useMyListState({ key: realmKey, name, API, quickAddPayload }) {
  const { user: account, loading: authLoading } = useAuth()
  // By id: a renewed login or a new name is still the same person's list
  const user = account ? String(account.id ?? account._id ?? account.email) : null
  // The last load: whose list, which attempt, and how it went. The status
  // shown is derived: 'pending' (auth resolving) | 'signedOut' | 'loading'
  // (no load for this user + attempt yet) | 'ready' | 'error'.
  // `offline`: the list came from this device's offline copy, not the server
  // `standIn`: so it did, but only until the server has answered
  const [state, setState] = useState({ entries: [], status: 'idle', user: null, attempt: -1, offline: false })
  const [attempt, setAttempt] = useState(0)
  const undo = useUndoToast()
  const { show: showToast } = undo
  // Bumped on every user change, so a late response for a previous user is dropped
  const generation = useRef(0)
  const target = useRef({ user: null, attempt: -1 }) // whose list is being loaded
  const newest = useRef(0)  // the latest request wins
  const changes = useRef(0) // a request sent before a change made here is out of date
  const loadedAt = useRef(0) // when the server last sent the list

  // The server's answer, asked again if something changed meanwhile;
  // null when a newer request has taken over
  const fetchList = useCallback(async () => {
    const id = ++newest.current
    for (;;) {
      const startedAt = changes.current
      const r = await axios.get(API)
      if (id !== newest.current) return null
      if (startedAt === changes.current) { loadedAt.current = Date.now(); return r }
    }
  }, [API])

  useEffect(() => {
    const gen = ++generation.current
    target.current = { user, attempt }
    loadedAt.current = 0
    if (authLoading || !user) return
    const shown = s => s.user === user && s.attempt === attempt
    // A list that is shown already stays; the next page asks for it again
    const fail = () => { loadedAt.current = 1; setState(s => (!shown(s) ? { entries: [], status: 'error', user, attempt, offline: false } : s.standIn ? { ...s, offline: true } : s)) }
    // This device's copy stands in until the server has answered
    const kept = deviceList(realmKey).then(list => { if (list && gen === generation.current) setState(s => (shown(s) ? s : { entries: list, status: 'ready', user, attempt, offline: false, standIn: true })) })
    fetchList()
      .then(r => {
        if (!r || gen !== generation.current) return
        // Anything but a list (an HTML error page, a proxy reply) is a failed load
        if (isList(r.data)) setState({ entries: r.data, status: 'ready', user, attempt, offline: !!r.fromOfflineCopy })
        else fail()
      })
      .catch(async err => {
        await kept // a quick refusal mustn't hide it
        if (gen !== generation.current) return
        console.error(`${name} list load error:`, err)
        fail()
      })
  }, [user, authLoading, attempt, fetchList, name, realmKey])

  const retry = useCallback(() => setAttempt(a => a + 1), [])

  // Quiet refetch: keeps what's on screen until the fresh list arrives
  const reload = useCallback(async () => {
    const gen = generation.current
    try {
      const r = await fetchList()
      if (r && gen === generation.current && isList(r.data)) setState({ entries: r.data, status: 'ready', ...target.current, offline: !!r.fromOfflineCopy })
    } catch (err) {
      console.error(`${name} list reload error:`, err)
      // It took over from the first load: there's no list to keep
      const { user: who, attempt: n } = target.current
      if (gen === generation.current) setState(s => (s.user === who && s.attempt === n ? (s.standIn ? { ...s, offline: true } : s) : { entries: [], status: 'error', user: who, attempt: n, offline: false }))
    }
  }, [fetchList, name])

  // For pages that show or change your titles: a copy older than half a minute is
  // fetched again quietly, so edits from another device show up
  // (and one that failed is asked for again)
  const failed = useRef(false)
  useEffect(() => { failed.current = state.status === 'error' }, [state.status])
  const freshen = useCallback(() => {
    if (failed.current) { failed.current = false; retry(); return }
    if (!loadedAt.current || Date.now() - loadedAt.current < 30_000) return
    loadedAt.current = Date.now() // two parts of a page may both ask
    reload()
  }, [reload, retry])

  // Changes made offline have just been sent: reload quietly so entries
  // added offline get their real ids (and anything the server refused goes).
  // Back online with a list read from the device copy: refresh it too.
  const isCurrent = !authLoading && !!user && state.user === user && state.attempt === attempt
  const showingOfflineCopy = isCurrent && state.offline, standIn = isCurrent && !!state.standIn
  useEffect(() => {
    if (authLoading || !user) return undefined
    const onSynced = e => {
      const types = e?.detail?.types
      if (!Array.isArray(types) || !types.length || types.includes(realmKey)) reload()
    }
    // A title added or changed outside the realm (Oracle, Pick for me): reload quietly so every page shows it.
    const onListChanged = e => { if (e?.detail?.realm === realmKey) reload() }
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
  }, [user, authLoading, reload, showingOfflineCopy, realmKey])

  const upsert = useCallback(saved => {
    if (!saved?._id) return
    changes.current++
    setState(s => {
      const has = s.entries.some(e => e._id === saved._id)
      return { ...s, entries: has ? s.entries.map(e => (e._id === saved._id ? saved : e)) : [...s.entries, saved] }
    })
  }, [])

  const removeLocal = useCallback(id => {
    changes.current++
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
  }, [upsert, reload, API, quickAddPayload])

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
  }, [showToast, upsert, reload, API])

  const { toast, onClose: closeToast, duration } = undo.props
  const undoProps = useMemo(() => ({ toast, onClose: closeToast, duration }), [toast, closeToast, duration])

  return useMemo(() => ({
    entries, status,
    signedIn: !!user,
    ready: status === 'ready',
    loading: status === 'loading' || status === 'pending',
    error: status === 'error',
    offlineCopy: showingOfflineCopy, standIn,
    find, resolve, retry, reload, freshen, upsert, removeLocal, add, announceRemoval,
    showUndo: showToast,
    undoProps,
  }), [entries, status, user, showingOfflineCopy, standIn, find, resolve, retry, reload, freshen, upsert, removeLocal, add, announceRemoval, showToast, undoProps])
}
