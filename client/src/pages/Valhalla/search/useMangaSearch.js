// client/src/pages/Valhalla/search/useMangaSearch.js
import { useState, useEffect, useRef, useMemo } from 'react'
import { searchMangaPage, detectMangaType } from '../../../utils/anilistSearch'
import { readAdultPref, writeAdultPref } from '../adultPref'
import { useUrlParams, pick } from '../urlState'
import { FILTERS, pagesToRestore, appendNew, countByType } from './searchModel'

/**
 * The search itself: results and their pages, the type filter, the 18+
 * choice, and the URL's ?type=&pages= (so Info → Back reopens the same grid).
 */
export function useMangaSearch({ initialQuery, onSearch, recentSearches }) {
  const [results, setResults]           = useState([])
  const [failed, setFailed]             = useState(false)
  const [loading, setLoading]           = useState(false)
  // Further pages ("Load more"): the last page loaded and whether AniList
  // has another one.
  const [page, setPage]                 = useState(1)
  const [hasNext, setHasNext]           = useState(false)
  const [loadingMore, setLoadingMore]   = useState(false)
  const [moreFailed, setMoreFailed]     = useState(false)
  const [includeAdult, setIncludeAdult] = useState(readAdultPref)
  const adultRef = useRef(includeAdult)
  const [searched, setSearched]         = useState(false)
  const [searchedTerm, setSearchedTerm] = useState('')
  const [activeFilter, setActiveFilter] = useState('All')
  const searchId = useRef(0)
  // Leaving the page drops what's still loading: a late "Load more" would
  // write its ?pages= over the next page's URL
  useEffect(() => () => { searchId.current++ }, [])
  // The type filter and how many pages were loaded live in the URL too
  // (replacing the entry), so Info → Back comes back to the same grid.
  const [params, updateParams] = useUrlParams()
  const paramsRef = useRef(params)
  useEffect(() => { paramsRef.current = params })

  const chooseFilter = (label) => {
    setActiveFilter(label)
    updateParams({ type: label === 'All' ? null : label })
  }

  // `restore` re-opens the pages and filter saved in the URL (pages 1..N
  // come from the search cache); a fresh search starts again at page 1, All.
  const runSearch = async (q, { restore = false } = {}) => {
    if (!q.trim()) return
    recentSearches.remember(q.trim())
    const id = ++searchId.current
    const saved = restore ? paramsRef.current : null
    const wantPages = saved ? pagesToRestore(saved) : 1
    setLoading(true)
    setSearched(true)
    setSearchedTerm(q.trim())
    setActiveFilter(saved ? pick(saved, 'type', FILTERS.map(f => f.label), 'All') : 'All')
    if (!restore) updateParams({ type: null, pages: null })
    setPage(1)
    setHasNext(false)
    setLoadingMore(false)
    setMoreFailed(false)
    try {
      // null means AniList couldn't be reached: show an error, not "no results"
      const res = await searchMangaPage(q, { includeAdult: adultRef.current, page: 1 })
      let media = res?.media || []
      let more = !!res?.hasNextPage
      let last = 1
      for (let p = 2; res && more && p <= wantPages; p++) {
        let next = null
        try { next = await searchMangaPage(q, { includeAdult: adultRef.current, page: p }) } catch { next = null }
        if (!next || id !== searchId.current) break
        media = appendNew(media, next.media)
        more = next.hasNextPage
        last = p
      }
      if (id === searchId.current) {
        setResults(media)
        setHasNext(more)
        setPage(last)
        setFailed(res == null)
      }
    } catch {
      if (id === searchId.current) { setResults([]); setFailed(true) }
    } finally {
      if (id === searchId.current) setLoading(false)
    }
  }

  // The next page of the same search (same 18+ choice), added below
  const loadMore = async () => {
    if (loading || loadingMore || !hasNext || !searchedTerm) return
    const id = searchId.current
    const nextPage = page + 1
    setLoadingMore(true)
    setMoreFailed(false)
    let res = null
    try {
      res = await searchMangaPage(searchedTerm, { includeAdult: adultRef.current, page: nextPage })
    } catch { res = null }
    if (id !== searchId.current) return
    if (!res) {
      setMoreFailed(true)
    } else {
      setResults(prev => appendNew(prev, res.media))
      setPage(nextPage)
      setHasNext(res.hasNextPage)
      updateParams({ pages: nextPage })
    }
    setLoadingMore(false)
  }

  // In-page submit: push the term into the URL (?q=) so Back/headers stay in
  // sync; the initialQuery effect below then performs the search.
  const submitSearch = (q) => {
    const term = q.trim()
    if (!term) return
    if (term === initialQuery) runSearch(term)
    else onSearch(term)
  }

  // Auto-search whenever the URL query changes, reopening any pages and
  // filter that entry had (a navbar search arrives with neither)
  const runSearchRef = useRef(runSearch)
  useEffect(() => { runSearchRef.current = runSearch })
  useEffect(() => {
    if (initialQuery) runSearchRef.current(initialQuery, { restore: true })
  }, [initialQuery])

  const filtered = useMemo(
    () => activeFilter === 'All'
      ? results
      : results.filter(item => detectMangaType(item) === activeFilter),
    [results, activeFilter],
  )

  // Per-type counts for the filter pill chips
  const counts = useMemo(() => countByType(results, detectMangaType), [results])

  const toggleAdult = (on) => {
    adultRef.current = on
    setIncludeAdult(on)
    writeAdultPref(on)
    if (searchedTerm) runSearch(searchedTerm)
  }

  return {
    results, failed, loading, hasNext, loadingMore, moreFailed, includeAdult, searched, searchedTerm,
    activeFilter, filtered, counts, chooseFilter, runSearch, loadMore, submitSearch, toggleAdult,
  }
}
