// Search's state: the field, the results (with "Load more" pages), the
// filter and the series / films switch. RealmApp keys the page on the
// URL query (?q=), so a new query starts this hook afresh.
import { useState, useEffect, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'
import { searchTmdbWithMeta, searchTmdbPage } from '../../../utils/tmdbSearch'
import { readSnapshot, writeSnapshot, snapKey } from './searchShared'
import { paramsNow } from '../../../utils/urlNow'
import { useRealm } from '../realmContext'

export function useDramaSearch({ initialQuery, onSearch, recent }) {
  const { key: realm, rules, filters } = useRealm()
  const initialTerm = (initialQuery || '').trim()
  // Series or films (?kind=movie), kept in the URL so Back restores it
  const [searchParams, setSearchParams] = useSearchParams()
  const kind = searchParams.get('kind') === 'movie' ? 'movie' : 'tv'
  // Back to this query: start from what was on screen instead of refetching
  const [restored]                      = useState(() => readSnapshot(realm, initialTerm, kind))
  const [query, setQuery]               = useState(initialQuery || '')
  const [results, setResults]           = useState(restored?.results ?? [])
  // Seeded from the URL query so the mount search needs no synchronous setState
  const [loading, setLoading]           = useState(!!initialTerm && !restored)
  const [searched, setSearched]         = useState(initialTerm) // last searched term ('' = none yet)
  const [failed, setFailed]             = useState(false) // last search errored (vs. genuinely empty)
  const [activeFilter, setActiveFilter] = useState(restored?.activeFilter ?? 'All')
  // "Load more": the next TMDB page to fetch (null = no more), its state
  const [nextPage, setNextPage]         = useState(restored?.nextPage ?? null)
  const [moreLoading, setMoreLoading]   = useState(false)
  const [moreFailed, setMoreFailed]     = useState(false)
  const searchReq = useRef(0)

  // Async part of a search; responses from superseded requests are ignored.
  const fetchResults = async (q, k = kind) => {
    const reqId = ++searchReq.current
    try {
      const res = await searchTmdbWithMeta(q, k, rules)
      if (reqId === searchReq.current) { setResults(res.results); setNextPage(res.nextPage); setFailed(false) }
    } catch {
      if (reqId === searchReq.current) { setResults([]); setNextPage(null); setFailed(true) }
    } finally {
      if (reqId === searchReq.current) setLoading(false)
    }
  }

  const runSearch = (q, k = kind) => {
    if (!q.trim()) return
    recent?.remember(q.trim())
    setLoading(true)
    setSearched(q.trim())
    setFailed(false)
    setNextPage(null)
    setMoreFailed(false)
    // A "Load more" still in flight belongs to the old search: never leave
    // the button stuck disabled
    setMoreLoading(false)
    setActiveFilter('All')
    fetchResults(q, k)
  }

  // Series ⇄ Films: same term, the other catalogue
  const shownKind = useRef(kind)
  const setKind = k => {
    if (k === kind) return
    shownKind.current = k
    setSearchParams(prev => {
      const next = paramsNow(prev)
      if (k === 'movie') next.set('kind', 'movie')
      else next.delete('kind')
      return next
    }, { replace: true })
    if (searched) runSearch(searched, k)
  }

  // Back or Forward to the same words in the other catalogue: search again,
  // or the cards would open series as films
  useEffect(() => {
    if (shownKind.current === kind) return
    shownKind.current = kind
    if (searched) runSearch(searched, kind)
  }, [kind]) // eslint-disable-line react-hooks/exhaustive-deps

  // Appends the next TMDB page (ranked within itself, after what's shown).
  // A page with none of the realm's titles moves straight on to the next one.
  const loadMore = async () => {
    if (!nextPage || moreLoading) return
    const reqId = searchReq.current
    const term = searched
    setMoreLoading(true)
    setMoreFailed(false)
    try {
      let page = nextPage, added = []
      let res
      for (let tries = 0; tries < 3 && page; tries++) {
        res = await searchTmdbPage(term, page, kind, rules)
        if (reqId !== searchReq.current) return
        added = res.results
        page = res.nextPage
        if (added.length) break
      }
      setResults(prev => {
        const seen = new Set(prev.map(i => i.id))
        return [...prev, ...added.filter(i => !seen.has(i.id))]
      })
      setNextPage(page)
    } catch {
      if (reqId === searchReq.current) setMoreFailed(true)
    } finally {
      if (reqId === searchReq.current) setMoreLoading(false)
    }
  }

  // Run the search for the URL query (navbar or in-page submit) on mount;
  // loading/searched state is already seeded from it above.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (initialTerm && !restored) fetchResults(initialQuery) }, [])

  // Keep the snapshot Back restores in step with what's on screen
  useEffect(() => {
    if (loading || failed || !searched || !results.length) return
    writeSnapshot({ key: snapKey(realm, searched, kind), at: Date.now(), results, nextPage, activeFilter })
  }, [loading, failed, searched, results, nextPage, activeFilter, kind, realm])

  const filtered = useMemo(() => (
    activeFilter === 'All'
      ? results
      : results.filter(item => filters.of(item) === activeFilter)
  ), [results, activeFilter, filters])

  // Counts for the filter pill chips
  const counts = useMemo(() => {
    const out = { All: results.length }
    for (const item of results) {
      const t = filters.of(item)
      out[t] = (out[t] || 0) + 1
    }
    return out
  }, [results, filters])

  // Push the term into the URL (?q=) so Back/refresh and the page header stay
  // in sync; re-submitting the current term just re-runs the search.
  const submitSearch = (term = query) => {
    const q = term.trim()
    if (!q) return
    if (onSearch && q !== (initialQuery || '').trim()) onSearch(q)
    else runSearch(q)
  }

  return {
    kind, setKind, query, setQuery, submitSearch, runSearch,
    results, filtered, counts, loading, searched, failed, activeFilter, setActiveFilter,
    nextPage, moreLoading, moreFailed, loadMore,
  }
}
