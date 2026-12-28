// How the Dashboard's boxes load. Each is { state: 'loading' | 'error' |
// 'ready', retry } with its items or groups.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { likedSeeds, shareOut } from './dashData'

/** Loads once: { state, data, retry }. `load` must stay the same function. */
export function useLoad(load) {
  const [st, setSt] = useState({ state: 'loading', data: null })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let live = true
    load().then(
      data => { if (live) setSt(data ? { state: 'ready', data } : { state: 'error', data: null }) },
      err => {
        console.error('Dashboard load error:', err)
        if (live) setSt({ state: 'error', data: null })
      })
    return () => { live = false }
  }, [load, attempt])
  const retry = useCallback(() => { setSt({ state: 'loading', data: null }); setAttempt(a => a + 1) }, [])
  return { ...st, retry }
}

/**
 * What the catalogue recommends for the titles you rated highest.
 *   list          { state, entries }, as the Dashboard has it
 *   load(seeds)   resolves to a list of titles for each; rejects when none could be read
 *   find(title)   its entry in your list
 * null while there is nothing to show.
 */
export function useLiked({ list, idKey, load, find }) {
  const seeds = useMemo(() => (list.state === 'ready' ? likedSeeds(list.entries, idKey) : []), [list.state, list.entries, idKey])
  const key = seeds.map(e => `${e.tmdbKind || ''}:${e[idKey]}`).join()
  const [st, setSt] = useState({ key: null, groups: [], failed: false })
  const [attempt, setAttempt] = useState(0)
  // As your list is when they arrive: one planned from here keeps its place
  const now = useRef({})
  useEffect(() => { now.current = { seeds, find } })
  useEffect(() => {
    if (!key) return undefined
    let live = true
    load(now.current.seeds).then(
      lists => { if (live) setSt({ key, failed: false, groups: shareOut(now.current.seeds, lists, now.current.find) }) },
      () => { if (live) setSt({ key, failed: true, groups: [] }) })
    return () => { live = false }
  }, [key, load, attempt])
  const retry = useCallback(() => { setSt({ key: null, groups: [], failed: false }); setAttempt(a => a + 1) }, [])

  if (list.state === 'loading') return { state: 'loading' }
  if (!key) return null
  if (st.key !== key) return { state: 'loading' }
  if (st.failed) return { state: 'error', retry }
  return st.groups.length ? { state: 'ready', groups: st.groups } : null
}
