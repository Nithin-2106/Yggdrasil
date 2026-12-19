// client/src/pages/Valhalla/browse/useBrowseView.js
import { useState, useEffect, useRef } from 'react'
import { SETTLE_MS, openedViews, loadMore } from './browseQuery'
import { startView, saveView } from './browseStore'

/**
 * The view for `key`: its cards and loading state, "Show more", and a
 * retry for a failed first page. New cards from Show more take focus
 * (inside the grid `gridRef` is attached to).
 */
export function useBrowseView(key) {
  const gridRef    = useRef(null)
  const focusFrom  = useRef(null)
  // The loaded cards for the view on screen. A new view starts from what
  // this tab loaded for it before (Back, reload), or from nothing.
  const [view, setView] = useState(() => startView(key))
  if (view.key !== key) setView(startView(key))
  const current = view.key === key ? view : null

  // ── First page of a view ──
  const needsFirst = !!current && current.status === 'loading'
  useEffect(() => {
    if (!needsFirst) return
    let cancelled = false
    const timer = setTimeout(() => {
      openedViews.add(key)
      loadMore(key, { items: [], nextPage: 1 }, () => cancelled).then(res => {
        if (!res) return
        setView(v => (v.key !== key || v.status !== 'loading' || v.items.length) ? v : {
          ...v, items: res.items, nextPage: res.nextPage, ended: res.ended,
          status: res.error ? 'error' : 'idle',
        })
      })
    }, openedViews.has(key) ? 0 : SETTLE_MS)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [key, needsFirst])

  // ── "Show more": the next page, appended. Only one at a time; an answer
  // for a view that's no longer on screen is dropped. ──
  const showMore = () => {
    if (!current || (current.status !== 'idle' && current.status !== 'moreError') || current.ended) return
    const snap = current
    setView(v => (v === snap ? { ...v, status: 'more' } : v))
    loadMore(snap.key, snap, () => false).then(res => {
      setView(v => (v.key !== snap.key || v.status !== 'more' || v.items !== snap.items) ? v : {
        ...v, items: res.items, nextPage: res.nextPage, ended: res.ended,
        status: res.error ? 'moreError' : 'idle',
      })
      if (!res.error && res.items.length > snap.items.length) focusFrom.current = { key: snap.key, index: snap.items.length }
    })
  }
  const retryFirst = () => setView(v => (v.key === key && v.status === 'error' ? { ...v, status: 'loading' } : v))

  // Keyboard and screen-reader users land on the first new card
  useEffect(() => {
    const f = focusFrom.current
    if (!f || !current || f.key !== current.key || current.status !== 'idle') return
    focusFrom.current = null
    gridRef.current?.querySelectorAll('a.val-card')[f.index]?.focus({ preventScroll: true })
  }, [current])

  // Remember what's loaded, for Back and reloads
  useEffect(() => {
    if (current && current.status === 'idle' && current.items.length) saveView(current.key, current)
  }, [current])

  return { view, current, showMore, retryFirst, gridRef }
}
