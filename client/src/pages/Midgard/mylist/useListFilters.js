// client/src/pages/Midgard/mylist/useListFilters.js
// My List's view state (tab, title filter, sort, countries, tag and smart
// list) and the entries it leaves, in order.
import { useState, useEffect, useMemo, useCallback } from 'react'
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { useSortChain, compareByChain } from '../../../hooks/useSortChain'
import { normaliseTag, hasTag } from '../../../utils/tags'
import { matchesRules, useSmartLists } from '../../../utils/smartLists'
import { entryMatchesQuery } from '../../../utils/entryTitles'
import { STATUS_TABS, ALL_COUNTRY_TYPES, SORT_KEYS, DEFAULT_CHAIN, defaultDir, sortValue, tieBreak } from './listConfig'
import { paramsNow } from '../../../utils/urlNow'

export function useListFilters(dramas, signedIn) {
  // Tab, title filter, sort and countries live in the URL (?status=&find=
  // &sort=&dir=&countries=) so Back restores them. Defaults are left out.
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
  const countriesParam = searchParams.get('countries')
  const selectedCountries = useMemo(() => (
    countriesParam == null
      ? ALL_COUNTRY_TYPES
      : countriesParam.split(',').filter(t => ALL_COUNTRY_TYPES.includes(t))
  ), [countriesParam])

  // A tag clicked on a row (?tag=) and the active smart list (?sl=)
  const tagFilter = normaliseTag(searchParams.get('tag') || '')
  const slParam = searchParams.get('sl') || ''
  const { lists: smartLists, ready: smartReady } = useSmartLists('drama', signedIn)
  const activeSmart = slParam ? smartLists.find(l => l.id === slParam) || null : null
  // While a smart list is showing, its rules decide and the tab reads as All
  const effectiveTab = activeSmart ? 'All' : activeTab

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
  const setTagFilter = tag => updateParams({ tag: tag ? normaliseTag(tag) : null })
  const selectSmart  = useCallback(id => updateParams({ sl: id || null, status: null }), [updateParams])
  // A smart list that no longer exists (deleted elsewhere) drops out of the URL
  useEffect(() => {
    if (slParam && smartReady && !activeSmart) updateParams({ sl: null })
  }, [slParam, smartReady, activeSmart, updateParams])

  // The country filter (in the Sort & filter sheet, every screen size)
  const countryFiltered = selectedCountries.length < ALL_COUNTRY_TYPES.length

  // Every filter but the status tab and smart list (picking a tab leaves the
  // smart list): the tab counts are what each tab would show
  const narrowedList = useMemo(() => {
    let list = dramas
    if (tagFilter) list = list.filter(d => hasTag(d, tagFilter))
    if (countryFiltered) list = list.filter(d => selectedCountries.includes(d.type))
    // The app-wide matcher: accents, punctuation and word order don't
    // matter, small typos are forgiven, initials work; original-language
    // and alternative names count too when the entry stores them
    if (searchQuery.trim()) list = list.filter(d => entryMatchesQuery(d, searchQuery))
    return list
  }, [dramas, tagFilter, countryFiltered, selectedCountries, searchQuery])

  const counts = useMemo(() => {
    const map = { All: narrowedList.length }
    STATUS_TABS.slice(1).forEach(s => { map[s] = narrowedList.filter(d => d.status === s).length })
    return map
  }, [narrowedList])

  const toggleCountry = (type) => {
    const next = selectedCountries.includes(type)
      ? selectedCountries.filter(t => t !== type)
      : [...selectedCountries, type]
    updateParams({ countries: next.length === ALL_COUNTRY_TYPES.length ? null : next.join(',') || 'none' })
  }

  const filtered = useMemo(() => {
    let list = narrowedList

    if (activeSmart) {
      list = list.filter(d => matchesRules(d, activeSmart.rules))
    } else if (activeTab !== 'All') {
      list = list.filter(d => d.status === activeTab)
    }

    // Level by level; entries without a value go last at that level
    return [...list].sort(compareByChain(order, sortValue, tieBreak))
  }, [narrowedList, activeTab, activeSmart, order])

  const narrowed = tagFilter
    ? `Nothing tagged #${tagFilter}${activeSmart ? ` in “${activeSmart.name}”` : effectiveTab !== 'All' ? ` under “${effectiveTab}”` : ''}`
    : activeSmart ? `Nothing in “${activeSmart.name}” right now` : ''

  return {
    sort, sortChain, sortIsDefault,
    activeTab, effectiveTab, setActiveTab,
    searchQuery, setSearch,
    tagFilter, setTagFilter,
    activeSmart, selectSmart,
    selectedCountries, countryFiltered, toggleCountry, updateParams,
    counts, filtered, narrowed,
  }
}
