// client/src/pages/Midgard/browse/useBrowseLoader.js
// Loads a view's titles (first page(s), then "Show more"), drops responses
// meant for a view the user has left, and keeps the list and scroll
// position for Back.
import { useState, useEffect, useLayoutEffect, useRef, useCallback, useMemo } from 'react'
import { useNavigationType } from 'react-router-dom'
import { EMPTY_VIEW, SWITCH_DELAY } from './browseConfig'
import { loadBatch, isAbort } from './browseFetch'
import { readSnapshot, writeSnapshot, clearSnapshot } from './snapshot'

export function useBrowseLoader({ kind, typeFilter, sortMode, genre, year }) {
  const navType = useNavigationType()
  const view = useMemo(() => ({ kind, realm: typeFilter, sort: sortMode, genre, year }), [kind, typeFilter, sortMode, genre, year])
  const viewKey = `${kind}|${typeFilter}|${sortMode}|${genre ?? ''}|${year ?? ''}`

  // A first load that failed is retried by bumping `attempt`
  const [attempt, setAttempt] = useState(0)
  // What's loaded, for one view (key + attempt). A view that doesn't match
  // the current one renders as loading, so a filter change never shows the
  // previous view's titles under the new heading.
  const [state, setState] = useState(() => {
    const snap = readSnapshot(viewKey)
    return snap
      ? { key: viewKey, attempt: 0, items: snap.items, cursors: snap.cursors || {}, status: 'ready', more: 'idle', scrollY: snap.scrollY }
      : EMPTY_VIEW
  })
  const current = state.key === viewKey && state.attempt === attempt ? state : EMPTY_VIEW
  const { items, status, more } = current

  // Bumped whenever a load starts or the view changes: a response that
  // arrives for an older run is dropped instead of landing in the new view
  const runRef = useRef(0)
  const abortRef = useRef(null)
  const stateRef = useRef(state)
  const scrollRef = useRef(0)
  const startedRef = useRef(false)
  const [announce, setAnnounce] = useState('')
  useLayoutEffect(() => { stateRef.current = state }, [state])

  // ── First page(s) of a view ────────────────────────────────────────────────
  useEffect(() => {
    const s = stateRef.current
    // "Show more" for this view uses this controller; leaving the view or
    // the page cancels whatever it has in flight
    const controller = new AbortController()
    abortRef.current = controller
    // Already loaded (restored for Back, or flicked away and back before
    // the other view loaded): nothing to fetch
    if (s.key === viewKey && s.attempt === attempt && s.status !== 'loading') return () => controller.abort()
    const run = ++runRef.current
    let cancelled = false
    const start = async () => {
      startedRef.current = true
      try {
        const res = await loadBatch(view, { items: [], cursors: {} }, controller.signal)
        if (cancelled || run !== runRef.current) return
        const failedEmpty = res.failed && !res.items.length
        setState({
          key: viewKey, attempt, items: res.items, cursors: res.cursors,
          status: failedEmpty ? 'error' : 'ready', more: res.failed && !failedEmpty ? 'error' : 'idle',
        })
      } catch (err) {
        if (isAbort(err) || cancelled || run !== runRef.current) return
        console.error('Browse load error:', err)
        setState({ key: viewKey, attempt, items: [], cursors: {}, status: 'error', more: 'idle' })
      }
    }
    // The first load waits only a tick (React's dev double-mount cancels the
    // throwaway one before it sends anything); a filter change waits a
    // moment so tabs flicked past never fetch.
    const timer = setTimeout(start, startedRef.current ? SWITCH_DELAY : 0)
    return () => {
      cancelled = true
      clearTimeout(timer)
      controller.abort()
    }
  }, [view, viewKey, attempt])

  // ── Show more ──────────────────────────────────────────────────────────────
  const busyRef = useRef(false)
  const showMore = useCallback(async () => {
    const s = stateRef.current
    if (busyRef.current || s.key !== viewKey || s.status !== 'ready') return
    busyRef.current = true
    const signal = abortRef.current?.signal || new AbortController().signal
    // Results only land on the exact list they extend: never on another
    // view, a retried load or a list that has changed meanwhile
    const update = fn => setState(p => (p.key === s.key && p.attempt === s.attempt && p.items === s.items ? fn(p) : p))
    update(p => ({ ...p, more: 'loading' }))
    try {
      const res = await loadBatch(view, s, signal)
      update(p => ({ ...p, items: res.items, cursors: res.cursors, more: res.failed ? 'error' : 'idle' }))
      if (!signal.aborted) setAnnounce(res.added ? `Loaded ${res.added} more. Showing ${res.items.length}.` : res.failed ? '' : 'No more titles.')
    } catch (err) {
      if (!isAbort(err)) console.error('Browse show-more error:', err)
      update(p => ({ ...p, more: isAbort(err) ? 'idle' : 'error' }))
    } finally {
      busyRef.current = false
    }
  }, [view, viewKey])

  const retryLoad = () => {
    clearSnapshot()
    setAttempt(a => a + 1)
  }

  // ── Back restore: remember the list and where the page was scrolled ───────
  useEffect(() => {
    const onScroll = () => { scrollRef.current = window.scrollY }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  useLayoutEffect(() => () => {
    const s = stateRef.current
    if (s.status !== 'ready' || !s.items.length) return
    writeSnapshot({ key: s.key, at: Date.now(), items: s.items, cursors: s.cursors, scrollY: scrollRef.current })
  }, [])
  // Back to a restored list: put the scroll where it was (the realm's own
  // scroll memory does this too while it remembers the entry; this covers a
  // reload in between)
  const restoredScroll = useRef(state.status === 'ready' ? state.scrollY : null)
  useLayoutEffect(() => {
    const y = restoredScroll.current
    restoredScroll.current = null
    if (navType === 'POP' && y > 0) window.scrollTo({ top: y, behavior: 'instant' })
  }, [navType])

  return { current, items, status, more, showMore, retryLoad, announce }
}
