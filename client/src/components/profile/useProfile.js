// Loads a character's or a person's page, and the lists on it that come a
// page at a time. The realm's page is remounted for every id.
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

/** first: { items, hasNext } from the profile; fetchPage(n) resolves the same for page n. */
export function usePages(first, fetchPage, keyOf) {
  const [rest, setRest] = useState({ items: [], page: 1, hasNext: null, loading: false, failed: false })
  const items = useMemo(() => joinPages([...(first?.items || []), ...rest.items], keyOf), [first, rest.items, keyOf])
  const more = () => {
    if (rest.loading) return
    const page = rest.page + 1
    setRest(r => ({ ...r, loading: true, failed: false }))
    fetchPage(page)
      .then(res => setRest(r => ({ items: [...r.items, ...res.items], page, hasNext: res.hasNext, loading: false, failed: false })))
      .catch(() => setRest(r => ({ ...r, loading: false, failed: true })))
  }
  return { items, hasNext: rest.hasNext ?? !!first?.hasNext, loading: rest.loading, failed: rest.failed, more }
}
