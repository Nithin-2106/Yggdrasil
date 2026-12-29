// My List's view and the titles it leaves, in order. Tab, title filter, sort,
// types, tag and smart list live in the URL (?status=&find=&sort=&types=&tag=
// &sl=), defaults left out, so Back from a title returns to the same list.
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react'
import { useLocation, useNavigationType, useSearchParams } from 'react-router-dom'
import { useSortChain, compareByChain } from '../../hooks/useSortChain'
import { useStableCallback } from '../../hooks/useStableCallback'
import { entryMatchesQuery } from '../../utils/entryTitles'
import { isWeekParam, readTypes, toggleTypeParam, weekStatuses } from '../../utils/listFilters'
import { matchesRules, useSmartLists } from '../../utils/smartLists'
import { hasTag, normaliseTag } from '../../utils/tags'
import { paramsNow } from '../../utils/urlNow'
import { DEFAULT_CHAIN, defaultDir, sortValue, tieBreak } from './listModel'

/**
 * list      { entries, signedIn }
 * statuses  the realm's statuses, without All
 * types     its type filters, [{ type }]
 * typeOf    (entry) => its type
 * sortKeys  what it can be sorted by (listModel)
 * ownSort   (entry, key) => value, for the realm's own orders
 */
export function useMyListView({ realm, list: { entries, signedIn }, statuses, types, typeOf, sortKeys, ownSort }) {
  const [params, setParams] = useSearchParams()
  const page = params.get('page')
  const update = useCallback(changes => {
    const now = paramsNow(params)
    // Already on the way to another page: its URL isn't ours to change
    if (now.get('page') !== page) return
    const next = new URLSearchParams(now)
    for (const [k, v] of Object.entries(changes)) (v == null || v === '' ? next.delete(k) : next.set(k, v))
    // A write that changes nothing would still cut short the return to where
    // you had scrolled
    if (next.toString() !== now.toString()) setParams(next, { replace: true })
  }, [params, page, setParams])

  // The text field keeps its own state (a URL update can land a frame later,
  // which would drop letters) and writes it to the URL
  const [search, setText] = useState(() => params.get('find') || '')
  // A visit from outside (the navbar's link, Back) brings its own filter; our
  // own edits replace the entry, so they're skipped
  const { key } = useLocation(), how = useNavigationType()
  const [seen, setSeen] = useState(key)
  if (seen !== key) {
    setSeen(key)
    const theirs = params.get('find') || ''
    if (how !== 'REPLACE' && theirs !== search) setText(theirs)
  }
  // The rows follow the typing a moment later, so the field never stutters
  const query = useDeferredValue(search)

  const sort = useSortChain({ validKeys: sortKeys, defaultChain: DEFAULT_CHAIN, defaultDir })
  const allTypes = useMemo(() => types.map(t => t.type), [types])
  const typesParam = params.get('types')
  const selected = useMemo(() => readTypes(typesParam, allTypes), [typesParam, allTypes])
  const tag = normaliseTag(params.get('tag') || '')

  // While a smart list shows, its rules decide and the tab reads as All
  const smartId = params.get('sl') || ''
  const smartLists = useSmartLists(realm, signedIn)
  const smart = (signedIn && smartId && smartLists.lists.find(l => l.id === smartId)) || null
  // One deleted on another device drops out of the URL
  useEffect(() => { if (smartId && smartLists.ready && signedIn && !smart) update({ sl: null }) }, [smartId, smartLists.ready, signedIn, smart, update])
  // Said out loud: the whole list would look like what the smart list found
  const smartLost = signedIn && smartId && smartLists.failed ? { onRetry: smartLists.retry, onClear: () => update({ sl: null }) } : null
  const statusParam = params.get('status')
  const status = !smart && statuses.includes(statusParam) ? statusParam : 'All'
  // This Week's "See all" shows two statuses at once
  const week = !smart && isWeekParam(statusParam, realm)

  // Everything but the tab and smart list: the tabs' counts are what each
  // would show
  const narrowed = useMemo(() => entries.filter(e => (!tag || hasTag(e, tag)) && (!query.trim() || entryMatchesQuery(e, query))), [entries, tag, query])
  const ofTypes = useMemo(() => (selected.length < allTypes.length ? narrowed.filter(e => selected.includes(typeOf(e))) : narrowed), [narrowed, selected, allTypes, typeOf])
  const counts = useMemo(() => {
    const n = { All: ofTypes.length }
    for (const e of ofTypes) n[e.status] = (n[e.status] || 0) + 1
    return n
  }, [ofTypes])
  const inView = useCallback(e => (smart ? matchesRules(e, smart.rules) : week ? weekStatuses(realm).includes(e.status) : status === 'All' || e.status === status), [smart, week, status, realm])
  const typeCounts = useMemo(() => {
    const n = {}
    for (const e of narrowed) if (inView(e)) n[typeOf(e)] = (n[typeOf(e)] || 0) + 1
    return n
  }, [narrowed, inView, typeOf])
  const { order } = sort
  // Level by level; entries with nothing there go last at that level
  const shown = useMemo(() => ofTypes.filter(inView).sort(compareByChain(order, (e, k) => sortValue(e, k, ownSort), tieBreak)), [ofTypes, inView, order, ownSort])

  const setSearch = q => { setText(q); update({ find: q || null }) }
  return {
    sort, search, setSearch, tag, status, smart, smartLost, week, selected, counts, typeCounts, shown,
    typesNarrowed: selected.length < allTypes.length,
    setStatus: s => update({ status: s === 'All' ? null : s, sl: null }),
    setSmart: id => update({ sl: id || null, status: null }),
    setTag: useStableCallback(t => update({ tag: normaliseTag(t || '') || null })),
    toggleType: t => update({ types: toggleTypeParam(t, selected, allTypes) }),
    allTypes: () => update({ types: null }),
  }
}

// ── List or covers, remembered on this device ───────────────────────────────
const viewKey = realm => `ygg:${realm}:listView`
/** ['list' | 'grid', set] for the realm in this `slug`. */
export function useListLayout(slug) {
  const [layout, setLayout] = useState(() => { try { return localStorage.getItem(viewKey(slug)) === 'grid' ? 'grid' : 'list' } catch { return 'list' } })
  const choose = useCallback(v => {
    setLayout(v)
    try { localStorage.setItem(viewKey(slug), v) } catch { /* private mode: this visit only */ }
  }, [slug])
  return [layout, choose]
}
