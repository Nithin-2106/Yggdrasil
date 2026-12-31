// The titles loaded for the Archive's current view: the first batch, "Show
// more", Retry, and keeping what's loaded so Back or a reload comes back to
// the same cards at the same spot.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'
import { loadBatch, viewKey } from './archiveModel'

// A view only starts loading once it has been open this long, so tabs
// flicked past on the way don't spend requests
const SETTLE_MS = 200

// ── Kept for this browser tab (public titles only, nothing personal) ─────────
const STORE = 'ygg:archive:v1'
const SCROLL = 'ygg:archive:scroll'
const KEEP_MS = 30 * 60 * 1000
const KEEP_VIEWS = 4

function readStore() {
  try {
    const all = JSON.parse(sessionStorage.getItem(STORE) || '[]')
    return Array.isArray(all) ? all.filter(v => v && Date.now() - v.at < KEEP_MS && v.items?.length) : []
  } catch {
    return []
  }
}
function saveView({ key, items, cursor, done }) {
  const stored = readStore()
  // Coming back to a view doesn't make its titles any newer
  const at = stored.find(v => v.key === key)?.at ?? Date.now()
  let all = [{ key, items, cursor, done, at }, ...stored.filter(v => v.key !== key)].slice(0, KEEP_VIEWS)
  // Storage full: keep fewer views
  while (all.length) {
    try { sessionStorage.setItem(STORE, JSON.stringify(all)); return } catch { all = all.slice(0, -1) }
  }
}

// status: 'loading' (the first batch) | 'ready' | 'error'
// more: 'idle' | 'loading' | 'error'
function startView(key, settle) {
  const saved = readStore().find(v => v.key === key)
  return saved
    ? { key, items: saved.items, cursor: saved.cursor, done: saved.done, status: 'ready', more: 'idle', settle: false, restored: true }
    : { key, items: [], cursor: null, done: false, status: 'loading', more: 'idle', settle, restored: false }
}

export function useArchive(realm, source, view) {
  const key = `${realm}|${viewKey(view)}`
  const [st, setSt] = useState(() => startView(key, false))
  if (st.key !== key) setSt(startView(key, true))
  const { tab, type, genre, year, lang } = view

  // Cancels what the view on screen has in flight once it is left
  const leaving = useRef(null)
  useEffect(() => {
    const ctrl = new AbortController()
    leaving.current = ctrl
    return () => ctrl.abort()
  }, [key])

  // ── The first batch (also run again by Retry) ──
  const waiting = st.key === key && st.status === 'loading'
  useEffect(() => {
    if (!waiting) return undefined
    const ctrl = new AbortController()
    const timer = setTimeout(async () => {
      let next
      try {
        const res = await loadBatch(source, { tab, type, genre, year, lang }, { items: [], cursor: null }, ctrl.signal)
        next = { items: res.items, cursor: res.cursor, done: res.done, status: 'ready' }
      } catch (err) {
        if (!ctrl.signal.aborted) console.error('Archive load error:', err)
        next = { status: 'error' }
      }
      if (!ctrl.signal.aborted) setSt(s => (s.key === key && s.status === 'loading' ? { ...s, ...next } : s))
    }, st.settle ? SETTLE_MS : 0)
    return () => { clearTimeout(timer); ctrl.abort() }
  }, [waiting, st.settle, key, source, tab, type, genre, year, lang])

  const retry = () => setSt(s => ({ ...s, status: 'loading', settle: false }))

  // ── Show more ──
  const gridRef = useRef(null)
  const focusFrom = useRef(null)
  const [announce, setAnnounce] = useState('')
  const showMore = async () => {
    if (st.key !== key || st.status !== 'ready' || st.more === 'loading' || st.done) return
    const { items, cursor } = st
    const signal = leaving.current?.signal
    // Only ever added to the exact list it continues
    const update = patch => setSt(s => (s.key === key && s.items === items ? { ...s, ...patch } : s))
    update({ more: 'loading' })
    try {
      const res = await loadBatch(source, view, { items, cursor }, signal)
      if (signal?.aborted) return
      if (res.added) focusFrom.current = items.length
      update({ items: res.items, cursor: res.cursor, done: res.done, more: 'idle' })
      setAnnounce(res.added ? `Loaded ${res.added} more. Showing ${res.items.length}.` : res.done ? 'No more titles.' : '')
    } catch (err) {
      if (signal?.aborted) return
      console.error('Archive show-more error:', err)
      update({ more: 'error' })
    }
  }
  // Keyboard and screen-reader users land on the first new card
  useEffect(() => {
    if (focusFrom.current == null) return
    const at = focusFrom.current
    focusFrom.current = null
    gridRef.current?.querySelectorAll('.ar-card')[at]?.focus({ preventScroll: true })
  }, [st.items])

  // ── Back and reloads ──
  useEffect(() => {
    if (st.status === 'ready' && st.items.length) saveView(st)
  }, [st])

  // Back inside the realm is the realm's own scroll memory; this covers a
  // reload, which empties it
  const { key: entry } = useLocation()
  const navType = useNavigationType()
  const reopened = useRef(navType === 'POP' && st.restored)
  useLayoutEffect(() => {
    if (!reopened.current) return undefined
    reopened.current = false
    let saved = null
    try { saved = JSON.parse(sessionStorage.getItem(SCROLL) || 'null') } catch { /* unreadable: stay at the top */ }
    if (saved?.entry !== entry || !(saved.y > 0)) return undefined
    window.scrollTo({ top: saved.y, behavior: 'instant' })
    return undefined
  }, [entry])
  useEffect(() => {
    let timer = 0
    const save = () => {
      timer = 0
      try { sessionStorage.setItem(SCROLL, JSON.stringify({ entry, y: window.scrollY })) } catch { /* storage full or blocked */ }
    }
    const onScroll = () => { if (!timer) timer = setTimeout(save, 200) }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => { window.removeEventListener('scroll', onScroll); clearTimeout(timer) }
  }, [entry])

  return { items: st.items, status: st.status, more: st.more, done: st.done, showMore, retry, gridRef, announce }
}
