// client/src/pages/Alfheim/mylist/useListParams.js
// My List's view state that lives in the URL: status tab, types, tag, smart
// list and the typed title filter.
import { useState, useEffect, useMemo, useCallback } from 'react'
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { normaliseTag } from '../../../utils/tags'
import { useSmartLists } from '../../../utils/smartLists'
import { readTypes, toggleTypeParam, isWeekParam } from '../../../utils/listFilters'
import { STATUS_TABS, FORMATS } from './listConfig'
import { paramsNow } from '../../../utils/urlNow'

export function useListParams(signedIn) {
  // Tab, sort chain and title filter live in the URL
  // (?status=…&sort=title.asc,rating.desc&filter=…) so Back from a title
  // returns to the same view
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status')
  // A tag (?tag=cosy) and a smart list (?sl=<id>) filter too; while a smart
  // list is showing, its own rules decide the statuses (the tab reads All)
  const activeTag   = normaliseTag(searchParams.get('tag')) || null
  const slParam     = searchParams.get('sl') || null
  const smart       = useSmartLists('anime', signedIn)
  const activeSmart = signedIn && slParam ? smart.lists.find(l => l.id === slParam) || null : null
  const activeTab   = slParam ? 'All' : STATUS_TABS.includes(statusParam) ? statusParam : 'All'
  // This Week's "See all" shows two statuses at once (the tab reads All)
  const weekOnly    = !slParam && isWeekParam(statusParam)
  // The types to show (?types=Series,Movie), chosen in the Sort & filter sheet
  const typesParam  = searchParams.get('types')
  const selectedTypes = useMemo(() => readTypes(typesParam, FORMATS), [typesParam])
  // The text field keeps its own state and is mirrored into the URL
  const [searchQuery, setSearch]      = useState(() => searchParams.get('filter') || '')
  // A new visit from outside (the My List nav link, Back/Forward) brings its
  // own filter text; our own edits replace the entry, so they're skipped.
  const location = useLocation()
  const navType  = useNavigationType()
  const [seenKey, setSeenKey] = useState(location.key)
  if (seenKey !== location.key) {
    setSeenKey(location.key)
    const urlFilter = searchParams.get('filter') || ''
    if (navType !== 'REPLACE' && urlFilter !== searchQuery) setSearch(urlFilter)
  }

  // Replaces the history entry, and skips no-op writes (a fresh entry would
  // cut short the scroll restore that runs while the list loads)
  const setParams = useCallback((patch) => {
    const now = paramsNow(searchParams)
    // Already on the way to another page: its URL isn't ours to change
    if (now.get('page') !== searchParams.get('page')) return
    const next = new URLSearchParams(now)
    for (const [k, v] of Object.entries(patch)) {
      if (v == null || v === '') next.delete(k)
      else next.set(k, v)
    }
    if (next.toString() !== now.toString()) setSearchParams(next, { replace: true })
  }, [searchParams, setSearchParams])
  const setActiveTab = tab => setParams({ status: tab === 'All' ? null : tab, sl: null })
  const selectSmart  = id => setParams({ sl: id || null, status: null })
  const setTag       = tag => setParams({ tag: tag ? normaliseTag(tag) : null })
  const toggleType   = type => setParams({ types: toggleTypeParam(type, selectedTypes, FORMATS) })
  const showAllTypes = () => setParams({ types: null })
  const clearFilter  = () => { setSearch(''); setParams({ filter: null }) }

  // A smart list that no longer exists (deleted elsewhere) drops out of the URL
  useEffect(() => {
    if (slParam && smart.ready && signedIn && !smart.lists.some(l => l.id === slParam)) setParams({ sl: null })
  }, [slParam, smart.ready, smart.lists, signedIn, setParams])

  // The typed filter follows into the URL at once: opening a title straight
  // after typing must not lose it
  useEffect(() => {
    setParams({ filter: searchQuery.trim() ? searchQuery : null })
  }, [searchQuery, setParams])

  return {
    activeTab, activeTag, activeSmart, searchQuery, weekOnly, selectedTypes,
    setSearch, setActiveTab, selectSmart, setTag, clearFilter, toggleType, showAllTypes,
  }
}
