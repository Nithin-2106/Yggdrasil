// Loads a character's or a person's page, and the rest of what they are in.
// The realm's page is remounted for every id.
import { useEffect, useMemo, useState } from 'react'

/** load(id) resolves what the page needs, or null when the site knows no such id. Keep it stable. */
export function useProfile(id, load) {
  const valid = /^[1-9]\d{0,9}$/.test(String(id ?? ''))
  const [state, setState] = useState({ status: valid ? 'loading' : 'missing', data: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!valid) return undefined
    let live = true
    load(id)
      .then(data => { if (live) setState({ status: data ? 'ready' : 'missing', data }) })
      .catch(() => { if (live) setState({ status: 'error', data: null }) })
    return () => { live = false }
  }, [id, valid, load, attempt])

  const retry = () => { setState({ status: 'loading', data: null }); setAttempt(a => a + 1) }
  return { ...state, retry }
}

/** One of each, in order. One listed twice (its roles can be split over two pages) keeps every role. */
export function joinPages(items, keyOf) {
  const byKey = new Map()
  for (const item of items) {
    const key = keyOf(item), had = byKey.get(key)
    if (!had) byKey.set(key, item)
    else if (had.roles && item.roles) byKey.set(key, { ...had, roles: [...new Set([...had.roles, ...item.roles])] })
  }
  return [...byKey.values()]
}

/**
 * first: { items, next } from the profile; next is the page that follows, or
 * null. fetchMore(id, page) resolves the same for the pages from there on (a
 * few at a time). The first of those are asked for at once, so the tables are
 * whole for nearly everyone; after that it is up to the reader.
 */
export function usePages(id, first, fetchMore, keyOf) {
  const [rest, setRest] = useState({ items: [], next: undefined, state: 'waiting' })
  const next = rest.next === undefined ? first?.next ?? null : rest.next
  const load = from => fetchMore(id, from).then(
    page => setRest(r => ({ items: [...r.items, ...page.items], next: page.next, state: 'idle' })),
    () => setRest(r => ({ ...r, state: 'failed' })))

  const start = first?.next
  useEffect(() => {
    if (!start) return undefined
    let live = true
    fetchMore(id, start).then(
      page => { if (live) setRest({ items: page.items, next: page.next, state: 'idle' }) },
      () => { if (live) setRest(r => ({ ...r, state: 'failed' })) })
    return () => { live = false }
  }, [id, start, fetchMore])

  const items = useMemo(() => joinPages([...(first?.items || []), ...rest.items], keyOf), [first, rest.items, keyOf])
  return {
    items, next,
    loading: !!next && (rest.state === 'waiting' || rest.state === 'loading'),
    failed: rest.state === 'failed',
    more: () => { setRest(r => ({ ...r, state: 'loading' })); load(next) },
  }
}

/** Several lists of pages as one "load more". */
export function together(...lists) {
  const open = lists.filter(l => l.next)
  return {
    hasMore: open.length > 0,
    loading: open.some(l => l.loading),
    failed: open.some(l => l.failed),
    more: () => open.filter(l => !l.loading).forEach(l => l.more()),
  }
}
