// My List's view state (tab, title filter, sort, types, tag and smart
// list) and the entries it leaves, in order.
import { useState, useEffect, useMemo, useCallback, useDeferredValue } from 'react'
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { useSortChain, compareByChain } from '../../../hooks/useSortChain'
import { useStableCallback } from '../../../hooks/useStableCallback'
import { normaliseTag, hasTag } from '../../../utils/tags'
import { matchesRules, useSmartLists } from '../../../utils/smartLists'
import { entryMatchesQuery } from '../../../utils/entryTitles'
import { STATUS_TABS, DEFAULT_CHAIN, defaultDir, tieBreak } from './listConfig'
import { readTypes, toggleTypeParam, isWeekParam, WEEK_STATUSES } from '../../../utils/listFilters'
import { paramsNow } from '../../../utils/urlNow'
import { useRealm } from '../realmContext'

export function useListFilters(dramas, signedIn) {
  const realm = useRealm()
  const { entryType } = realm
  const { ALL_TYPE_VALUES, SORT_KEYS, sortValue } = realm.list
  // Tab, title filter, sort and types live in the URL (?status=&find=
  // &sort=&types=) so Back restores them. Defaults are left out.
  const [searchParams, setSearchParams] = useSearchParams()
  const statusParam = searchParams.get('status')
  const activeTab   = STATUS_TABS.includes(statusParam) ? statusParam : 'All'
  // The text field keeps its own state (a URL update can land a frame
  // later, which would drop keystrokes) and mirrors it into the URL.
  const [searchQuery, setSearchText] = useState(() => searchParams.get('find') || '')
  // A new visit from outside (the My List nav link, Back/Forward) brings its
  // own filter text; our own edits replace the entry, so they're skipped.
  const location = useLocation()
  const navType  = useNavigationType()
  const [seenKey, setSeenKey] = useState(location.key)
  if (seenKey !== location.key) {
    setSeenKey(location.key)
    const urlFind = searchParams.get('find') || ''
    if (navType !== 'REPLACE' && urlFind !== searchQuery) setSearchText(urlFind)
  }
  // Multi-level sort (?sort=country.asc,rating.desc), kept in the URL
  const sort = useSortChain({ validKeys: SORT_KEYS, defaultChain: DEFAULT_CHAIN, defaultDir })
  const { chain: sortChain, order, isDefault: sortIsDefault } = sort
  const typesParam = searchParams.get('types')
  const selectedTypes = useMemo(() => readTypes(typesParam, ALL_TYPE_VALUES), [typesParam, ALL_TYPE_VALUES])

  // A tag clicked on a row (?tag=) and the active smart list (?sl=)
  const tagFilter = normaliseTag(searchParams.get('tag') || '')
  const slParam = searchParams.get('sl') || ''
  const { lists: smartLists, ready: smartReady } = useSmartLists(realm.key, signedIn)
  const activeSmart = slParam ? smartLists.find(l => l.id === slParam) || null : null
  // While a smart list is showing, its rules decide and the tab reads as All
  const effectiveTab = activeSmart ? 'All' : activeTab
  // This Week's "See all" shows two statuses at once (the tab reads All)
  const weekOnly = !activeSmart && isWeekParam(statusParam)

  const updateParams = useCallback((changes) => {
    setSearchParams(prev => {
      const next = paramsNow(prev)
      for (const [k, v] of Object.entries(changes)) {
        if (v == null || v === '') next.delete(k)
        else next.set(k, v)
      }
      return next
    }, { replace: true })
  }, [setSearchParams])
  const setActiveTab = tab => updateParams({ status: tab === 'All' ? null : tab, sl: null })
  const setSearch    = q => { setSearchText(q); updateParams({ find: q || null }) }
  const setTagFilter = useStableCallback(tag => updateParams({ tag: tag ? normaliseTag(tag) : null }))
  // The rows follow the typing a moment later, so the field never stutters
  const query = useDeferredValue(searchQuery)
  const selectSmart  = useCallback(id => updateParams({ sl: id || null, status: null }), [updateParams])
  // A smart list that no longer exists (deleted elsewhere) drops out of the URL
  useEffect(() => {
    if (slParam && smartReady && !activeSmart) updateParams({ sl: null })
  }, [slParam, smartReady, activeSmart, updateParams])

  // The type filter (in the Sort & filter sheet, every screen size)
  const typesNarrowed = selectedTypes.length < ALL_TYPE_VALUES.length

  // Every filter but the status tab and smart list (picking a tab leaves the
  // smart list): the tab counts are what each tab would show
  const narrowedList = useMemo(() => {
    let list = dramas
    if (tagFilter) list = list.filter(d => hasTag(d, tagFilter))
    if (typesNarrowed) list = list.filter(d => selectedTypes.includes(entryType(d)))
    // The app-wide matcher: accents, punctuation and word order don't
    // matter, small typos are forgiven, initials work; original-language
    // and alternative names count too when the entry stores them
    if (query.trim()) list = list.filter(d => entryMatchesQuery(d, query))
    return list
  }, [dramas, tagFilter, typesNarrowed, selectedTypes, query, entryType])

  const counts = useMemo(() => {
    const map = { All: narrowedList.length }
    STATUS_TABS.slice(1).forEach(s => { map[s] = narrowedList.filter(d => d.status === s).length })
    return map
  }, [narrowedList])

  const toggleType = type => updateParams({ types: toggleTypeParam(type, selectedTypes, ALL_TYPE_VALUES) })

  const filtered = useMemo(() => {
    let list = narrowedList

    if (activeSmart) {
      list = list.filter(d => matchesRules(d, activeSmart.rules))
    } else if (weekOnly) {
      list = list.filter(d => WEEK_STATUSES.includes(d.status))
    } else if (activeTab !== 'All') {
      list = list.filter(d => d.status === activeTab)
    }

    // Level by level; entries without a value go last at that level
    return [...list].sort(compareByChain(order, sortValue, tieBreak))
  }, [narrowedList, activeTab, activeSmart, weekOnly, order, sortValue])

  const narrowed = tagFilter
    ? `Nothing tagged #${tagFilter}${activeSmart ? ` in “${activeSmart.name}”` : effectiveTab !== 'All' ? ` under “${effectiveTab}”` : ''}`
    : activeSmart ? `Nothing in “${activeSmart.name}” right now` : ''

  return {
    sort, sortChain, sortIsDefault,
    effectiveTab, setActiveTab,
    searchQuery, setSearch,
    tagFilter, setTagFilter,
    activeSmart, selectSmart,
    selectedTypes, typesNarrowed, toggleType, weekOnly, updateParams,
    counts, filtered, narrowed,
  }
}
