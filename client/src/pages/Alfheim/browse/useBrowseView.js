// client/src/pages/Alfheim/browse/useBrowseView.js
// The items loaded for the current sort + filters: first page, Show more,
// Retry, and saving what's loaded for Back / reload
import { useState, useEffect, useRef } from 'react'
import { TAB_SETTLE_MS } from './browseConfig'
import { loadPages, saveView, initialState } from './browseLoader'

export function useBrowseView(filters) {
  const { sort: sortMode, format: formatFilter, genre, year } = filters
  const key = `${sortMode}__${formatFilter}__${genre || '-'}__${year || '-'}`
  const [st, setSt] = useState(() => initialState(key, false))
  // A new view starts from its own (possibly saved) state; switching waits a
  // moment before loading so views only passed through cost nothing
  if (st.key !== key) setSt(initialState(key, true))

  // The view on screen, for replies that arrive after the user moved on
  const activeKey = useRef(key)
  const moreSeq   = useRef(0)
  useEffect(() => { activeKey.current = key }, [key])

  // Keep what's loaded for Back / reload
  useEffect(() => {
    if (st.status === 'ready' && st.items.length) {
      saveView({ key: st.key, items: st.items, nextPage: st.nextPage, exhausted: st.exhausted })
    }
  }, [st.status, st.items, st.nextPage, st.exhausted, st.key])

  // First page of this view (also re-run by Retry). Under StrictMode the
  // effect runs twice: the first timer is cleared before it fires, so only
  // one request is sent.
  useEffect(() => {
    if (st.status !== 'loading' || st.key !== key) return
    let cancelled = false
    const timer = setTimeout(() => {
      loadPages(filters, 1, [], () => cancelled).then(res => {
        if (cancelled) return
        setSt(s => (s.key !== key || s.status !== 'loading' ? s : {
          ...s,
          items:     res.fresh,
          nextPage:  res.nextPage,
          exhausted: res.exhausted,
          status:    res.failed && !res.fresh.length ? 'error' : 'ready',
          more:      'idle',
        }))
      })
    }, st.settle ? TAB_SETTLE_MS : 0)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [st.status, st.key, st.settle, key, filters])

  const loadMore = () => {
    if (st.status !== 'ready' || st.more === 'loading' || st.exhausted) return
    const reqKey = key
    const seq = ++moreSeq.current
    const { nextPage, items } = st
    setSt(s => (s.key !== reqKey ? s : { ...s, more: 'loading' }))
    loadPages(filters, nextPage, items, () => activeKey.current !== reqKey).then(res => {
      // A reply for a view the user has left, or for an older click, is dropped
      setSt(s => {
        if (s.key !== reqKey || seq !== moreSeq.current) return s
        // The view was put back from storage meanwhile: this page may be stale
        if (s.nextPage !== nextPage) return { ...s, more: 'idle' }
        const seen = new Set(s.items.map(i => i.id))
        const add = res.fresh.filter(i => !seen.has(i.id))
        return {
          ...s,
          items:     add.length ? [...s.items, ...add] : s.items,
          nextPage:  res.nextPage,
          exhausted: res.exhausted,
          // A failure keeps what's loaded and offers Retry; it never ends the list
          more:      res.failed && !add.length ? 'error' : 'idle',
        }
      })
    })
  }

  const retryFirst = () => setSt(s => ({ ...s, status: 'loading', settle: false }))

  return { st, loadMore, retryFirst }
}
