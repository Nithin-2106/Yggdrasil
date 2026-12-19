// client/src/pages/Alfheim/search/useAnimeSearch.js
// Runs the search for ?q= (and "Load more"), and remembers finished
// searches so Back finds the same results
import { useState, useEffect, useRef } from 'react'
import { useNavigationType } from 'react-router-dom'
import { searchAnimePage } from '../../../utils/anilistAnimeSearch'
import { recall, remember } from './searchUtil'

export function useAnimeSearch(initialQuery, recents) {
  // Back/Forward to a search seen earlier picks up where it was left
  const navType = useNavigationType()
  const [restored] = useState(() => (navType === 'POP' ? recall(initialQuery) : null))
  const [query, setQuery]               = useState(initialQuery || '')
  const [prevInitial, setPrevInitial]   = useState(initialQuery)
  const [results, setResults]           = useState(() => restored?.results ?? [])
  const [loading, setLoading]           = useState(false)
  const [searched, setSearched]         = useState(!!restored)
  const [failed, setFailed]             = useState(false)
  const [activeFilter, setActiveFilter] = useState(() => restored?.activeFilter ?? 'All')
  // Further pages of the same search ("Load more")
  const [more, setMore] = useState(() => (restored
    ? { query: restored.query, page: restored.page, hasNext: restored.hasNext, loading: false, failed: false }
    : { query: '', page: 1, hasNext: false, loading: false, failed: false }))
  const requestId = useRef(0)
  // The ?q= last searched (or restored), so it isn't searched again
  const lastSearched = useRef(restored ? initialQuery : null)

  const runSearch = async (q) => {
    if (!q.trim()) return
    recents?.remember(q.trim())
    const id = ++requestId.current
    setLoading(true)
    setSearched(true)
    setFailed(false)
    setActiveFilter('All')
    setMore({ query: q, page: 1, hasNext: false, loading: false, failed: false })
    try {
      const res = await searchAnimePage(q, 1)
      if (id !== requestId.current) return
      setResults(res.items)
      setMore(m => ({ ...m, hasNext: res.hasNextPage }))
    } catch {
      // AniList couldn't be reached: an error with Retry, not "No results"
      if (id !== requestId.current) return
      setResults([])
      setFailed(true)
    } finally {
      if (id === requestId.current) setLoading(false)
    }
  }

  // Next page of the current search, appended (a new search drops it)
  const loadMore = async () => {
    if (more.loading || !more.hasNext) return
    const id = requestId.current
    const nextPage = more.page + 1
    setMore(m => ({ ...m, loading: true, failed: false }))
    try {
      const res = await searchAnimePage(more.query, nextPage)
      if (id !== requestId.current) return
      setResults(prev => {
        const seen = new Set(prev.map(i => i.id))
        return [...prev, ...res.items.filter(i => !seen.has(i.id))]
      })
      setMore(m => ({ ...m, page: nextPage, hasNext: res.hasNextPage, loading: false }))
    } catch {
      if (id !== requestId.current) return
      setMore(m => ({ ...m, loading: false, failed: true }))
    }
  }

  // Keep the input in sync when ?q= changes (navbar search, Back/Forward)
  if (initialQuery !== prevInitial) {
    setPrevInitial(initialQuery)
    if (initialQuery) setQuery(initialQuery)
  }

  // The URL (?q=) is the source of truth — search whenever it changes
  useEffect(() => {
    if (!initialQuery || initialQuery === lastSearched.current) return
    lastSearched.current = initialQuery
    runSearch(initialQuery)
  }, [initialQuery])

  // Keep the finished search (all pages loaded, and the filter) for Back
  useEffect(() => {
    if (loading || failed || more.loading || !more.query || !results.length) return
    remember({ query: more.query, results, page: more.page, hasNext: more.hasNext, activeFilter })
  }, [loading, failed, results, more, activeFilter])

  return { query, setQuery, results, loading, searched, failed, activeFilter, setActiveFilter, more, runSearch, loadMore }
}
