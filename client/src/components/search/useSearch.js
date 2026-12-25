// Loads what the Search page shows: everything matching the words in ?q=, or,
// with no words, titles by the advanced choices alone. With words the choices
// only narrow what is already here, so they answer at once.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { matchScore, rankLikely } from '../../utils/searchRank'
import { countFilters, openingView, passes, sortItems, splitYear } from './searchModel'

// The last few searches stay in memory for the tab, so Back finds the same
// page at the same height
const KEEP = 8
const memory = new Map()
const recall = key => memory.get(key) || null
function keep(key, data) {
  memory.delete(key)
  memory.set(key, data)
  if (memory.size > KEEP) memory.delete(memory.keys().next().value)
}
// Several choices in a row are one request
const SETTLE_MS = 550

const merge = (a, b) => { const have = new Set(a.map(i => i.key)); return [...a, ...b.filter(i => !have.has(i.key))] }

export function useSearch({ realm, source, view, adult, statusOf }) {
  const byWords = !!view.q
  const active = byWords || countFilters(view) > 0
  const { q, type, genres, status, from, to, score, length, sort } = view
  const key = !active ? '' : byWords ? `${realm}|${adult}|q|${q.toLowerCase()}` : `${realm}|${adult}|d|${[type, genres, status, from, to, score, length, sort].join('|')}`

  const [state, setState] = useState(() => ({ key, data: recall(key), failed: false }))
  const [more, setMore] = useState('') // '' | 'loading' | 'error'
  const [attempt, setAttempt] = useState(0)
  const now = useRef(key)
  useEffect(() => { now.current = key; setMore('') }, [key])
  useEffect(() => () => { now.current = null }, [])
  const asked = useRef(view)
  useEffect(() => { asked.current = view })

  const load = useCallback(cursor => (byWords ? source.find(q, { cursor, adult }) : source.discover(asked.current, cursor, { adult })), [byWords, source, q, adult])

  useEffect(() => {
    if (!key) return undefined
    const known = recall(key)
    if (known) { setState(s => (s.key === key && s.data === known ? s : { key, data: known, failed: false })); return undefined }
    let live = true
    const timer = setTimeout(() => {
      load(null).then(r => {
        const data = { items: r.items, next: r.next, characters: r.characters || [], people: r.people || [] }
        keep(key, data)
        if (live) setState({ key, data, failed: false })
      }).catch(err => {
        console.error('Search error:', err)
        if (live) setState({ key, data: null, failed: true })
      })
    }, byWords ? 0 : SETTLE_MS)
    return () => { live = false; clearTimeout(timer) }
  }, [key, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  const data = state.key === key ? state.data : null
  const failed = state.key === key && state.failed
  const loading = active && !data && !failed

  const showMore = () => {
    if (!data?.next || more === 'loading') return
    setMore('loading')
    load(data.next).then(async r => {
      // Its details first (they are kept), so the new titles land all at once
      if (needsLook) await source.details(r.items).catch(() => {})
      const grown = { ...data, items: merge(data.items, r.items), next: r.next }
      keep(key, grown)
      if (now.current !== key) return
      setState({ key, data: grown, failed: false })
      setMore('')
    }).catch(() => { if (now.current === key) setMore('error') })
  }

  // Best match first
  const ranked = useMemo(() => {
    if (!data) return []
    if (!byWords) return data.items.map(item => ({ item, match: 0 }))
    const { text, year } = splitYear(q)
    return rankLikely(text, data.items, { owned: i => !!statusOf(i), year })
  }, [data, byWords, q, statusOf])
  const items = useMemo(() => ranked.map(r => r.item), [ranked])

  // TMDB's lists don't say whether a series is still running, or how many
  // episodes it has: looked up when that is asked
  const [looked, setLooked] = useState({ key: '', map: new Map(), missed: 0 })
  const [round, setRound] = useState(0)
  const [asking, setAsking] = useState(false)
  const needsLook = !!source.details && ((!!view.status && items.some(i => !i.run)) || (!!view.length && items.some(i => i.count === undefined)))
  useEffect(() => {
    if (!needsLook) return undefined
    let live = true
    source.details(items).then(r => { if (live) { setLooked({ key, ...r }); setAsking(false) } })
    return () => { live = false }
  }, [needsLook, items, source, key, round])
  const checking = needsLook && looked.key !== key
  const runOf = useCallback(i => i.run || looked.map.get(i.key)?.run || '', [looked])
  const countOf = useCallback(i => i.count ?? looked.map.get(i.key)?.count ?? null, [looked])

  const shown = useMemo(() => {
    const ctx = { source, statusOf, runOf, countOf }
    const rest = items.filter(i => passes(i, view, ctx, true))
    const counts = Object.fromEntries(source.quickTypes.map(t => [t.value, rest.filter(i => source.isType(i, t.value)).length]))
    return { items: sortItems(rest.filter(i => view.type === 'all' || source.isType(i, view.type)), view.sort), counts }
  }, [items, view, source, statusOf, runOf, countOf])

  const others = useMemo(() => {
    const rank = list => (byWords && data ? rankLikely(q, list) : [])
    const characters = rank(data?.characters || []), people = rank(data?.people || [])
    const best = [['characters', characters], ['people', people]].map(([v, l]) => ({ view: v, score: l[0]?.match || 0 })).sort((a, b) => b.score - a.score)[0]
    return { characters: characters.map(r => r.item), people: people.map(r => r.item), best }
  }, [data, byWords, q])

  const opening = data ? openingView({ titles: items, ...others, bestTitle: ranked[0] ? matchScore(q, ranked[0].item.names) : 0, bestPerson: others.best }) : 'titles'

  return {
    active, byWords, loading: loading || checking, failed, retry: () => { setState({ key: '', data: null, failed: false }); setAttempt(a => a + 1) },
    items: checking ? [] : shown.items, counts: shown.counts, total: items.length, characters: others.characters, people: others.people, opening,
    hasMore: !!data?.next, more, showMore,
    // Series whose status or length isn't known yet, so they can't be shown
    unchecked: needsLook && !checking ? looked.missed : 0, asking, checkRest: () => { setAsking(true); setRound(n => n + 1) },
  }
}
