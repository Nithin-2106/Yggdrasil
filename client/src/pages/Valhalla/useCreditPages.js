// Loads a character's or person's profile with the first page of their
// manga credits, then further pages on "Show more" (one at a time).
import { useEffect, useRef, useState } from 'react'

/**
 * `fetcher(id, page)` resolves the profile; `pick(profile)` returns its
 * credits connection ({ pageInfo, edges }). Keep both stable.
 */
export function useCreditPages(fetcher, id, pick) {
  const [state, setState] = useState({ status: 'loading', info: null, edges: [], page: 1, hasNext: false })
  const [attempt, setAttempt] = useState(0)
  // The id the shown pages belong to, so a "more" still in flight when the
  // id changes can't append the previous profile's credits.
  const idRef = useRef(id)
  useEffect(() => { idRef.current = id }, [id])

  useEffect(() => {
    if (!id) return undefined
    let live = true
    fetcher(id, 1)
      .then(info => {
        if (!live) return
        if (!info) { setState(s => ({ ...s, status: 'error' })); return }
        const conn = pick(info)
        setState({ status: 'idle', info, edges: conn?.edges || [], page: 1, hasNext: !!conn?.pageInfo?.hasNextPage })
      })
      .catch(() => { if (live) setState(s => ({ ...s, status: 'error' })) })
    return () => { live = false }
  }, [fetcher, id, pick, attempt])

  const more = () => {
    if (state.status !== 'idle' && state.status !== 'moreError') return
    const next = state.page + 1
    const forId = id
    setState(s => ({ ...s, status: 'more' }))
    fetcher(id, next)
      .then(res => {
        if (idRef.current !== forId) return
        const conn = pick(res)
        if (!conn) throw new Error('no page')
        setState(s => ({ ...s, status: 'idle', edges: [...s.edges, ...(conn.edges || [])], page: next, hasNext: !!conn.pageInfo?.hasNextPage }))
      })
      .catch(() => { if (idRef.current === forId) setState(s => ({ ...s, status: 'moreError' })) })
  }
  const retry = () => { setState(s => ({ ...s, status: 'loading' })); setAttempt(a => a + 1) }
  return { ...state, more, retry }
}

