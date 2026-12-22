// Multi-column sorting for My List, like MyDramaList: click "Country" then
// "Score" and the list is grouped by country with the best-rated first in
// each. Each further column becomes the next tie-breaker (up to 3). Each
// column cycles: sorted, reversed, not sorted.
//
// The chain lives in the URL (?sort=country.asc,rating.desc) so Back keeps
// it. With no column sorted the list is in its default order (newest added
// first).
import { useCallback, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

const MAX_SORT_LEVELS = 3

/** "country.asc,rating.desc" → [{ key, dir }] (unknown keys dropped). */
export function parseSortChain(text, validKeys) {
  if (!text) return []
  const seen = new Set()
  const out = []
  for (const part of String(text).split(',')) {
    const [key, dir] = part.split('.')
    if (!validKeys.has(key) || seen.has(key)) continue
    seen.add(key)
    out.push({ key, dir: dir === 'asc' ? 'asc' : 'desc' })
    if (out.length === MAX_SORT_LEVELS) break
  }
  return out
}
export const formatSortChain = chain => chain.map(s => `${s.key}.${s.dir}`).join(',')

/**
 * Builds the comparator for a chain. `valueOf(entry, key)` returns a number,
 * a string, or null/undefined for "no value" (always sorted last, whatever
 * the direction). Ties fall through to the next level, then to `tieBreak`.
 */
export function compareByChain(chain, valueOf, tieBreak) {
  const collator = new Intl.Collator(undefined, { sensitivity: 'base', numeric: true })
  return (a, b) => {
    for (const { key, dir } of chain) {
      const va = valueOf(a, key)
      const vb = valueOf(b, key)
      const na = va == null || va === '' || Number.isNaN(va)
      const nb = vb == null || vb === '' || Number.isNaN(vb)
      if (na && nb) continue
      if (na) return 1
      if (nb) return -1
      const c = typeof va === 'string' || typeof vb === 'string'
        ? collator.compare(String(va), String(vb))
        : va - vb
      if (c !== 0) return dir === 'asc' ? c : -c
    }
    return tieBreak ? tieBreak(a, b) : 0
  }
}

/**
 * The chain one click on `key` leads to, from `now`:
 * - a new column joins as the last level, in its natural direction (past 3
 *   levels the oldest tie-breaker drops off; the first, the grouping, stays),
 * - a second click reverses it,
 * - a third click takes it out of the sort.
 */
export function toggleChain(now, key, defaultDir = () => 'desc') {
  const i = now.findIndex(s => s.key === key)
  if (i >= 0) {
    const first = defaultDir(key)
    if (now[i].dir !== first) return now.filter((_, j) => j !== i)
    return now.map((s, j) => (j === i ? { ...s, dir: first === 'asc' ? 'desc' : 'asc' } : s))
  }
  const next = [...now, { key, dir: defaultDir(key) }]
  return next.length > MAX_SORT_LEVELS ? [next[0], ...next.slice(-(MAX_SORT_LEVELS - 1))] : next
}

/**
 * The chain a click builds on. The router applies URL updates in a
 * transition, so the chain on screen can lag behind what was last written,
 * or show a write in between (three quick clicks: the screen may show the
 * first while the second is already in the URL). Building on that lagging
 * chain lost clicks: the third click on a column re-wrote the second
 * click's direction instead of flipping it.
 *
 * `pending` is the last write ({ next, text }: the chain and its URL text,
 * null for no sort). It is what clicks build on for as long as it is
 * still in the address bar (`urlNow`, read straight from the browser);
 * once something else replaced it there (Back, a link), the chain on
 * screen wins. Without a browser URL to check, it counts until the screen
 * catches up with it.
 */
export function chainToBuildOn(rendered, pending, urlNow) {
  if (!pending) return rendered
  if (urlNow === undefined) return formatSortChain(rendered) === pending.text ? rendered : pending.next
  return urlNow === pending.text ? pending.next : rendered
}

const urlParam = param => {
  if (typeof window === 'undefined' || !window.location) return undefined
  return new URLSearchParams(window.location.search).get(param)
}

/**
 * useSortChain({ validKeys, defaultChain, defaultDir })
 * → { chain, order, isDefault, toggle(key), reset() }
 *
 * `chain` is what the reader sorted by (empty: nothing); `order` is what to
 * sort the list with, the default order when nothing is chosen.
 */
export function useSortChain({ validKeys, defaultChain, defaultDir = () => 'desc', param = 'sort' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const fromUrl = searchParams.get(param)

  const chain = useMemo(() => {
    let parsed = parseSortChain(fromUrl, validKeys)
    // Old links: ?sort=key&dir=asc
    if (!parsed.length && fromUrl && validKeys.has(fromUrl)) {
      const d = searchParams.get('dir')
      parsed = [{ key: fromUrl, dir: d === 'asc' || d === 'desc' ? d : defaultDir(fromUrl) }]
    }
    return parsed
  }, [fromUrl, searchParams, validKeys, defaultDir])

  const isDefault = chain.length === 0
  const order = isDefault ? defaultChain : chain

  const pending = useRef(null)
  const latest = useCallback(() => chainToBuildOn(chain, pending.current, urlParam(param)), [chain, param])

  const write = useCallback(next => {
    const text = formatSortChain(next) || null
    pending.current = { next, text }
    setSearchParams(prev => {
      const p = new URLSearchParams(prev)
      p.delete('dir')
      if (text) p.set(param, text)
      else p.delete(param)
      return p
    }, { replace: true })
  }, [param, setSearchParams])

  const toggle = useCallback(key => write(toggleChain(latest(), key, defaultDir)), [latest, defaultDir, write])

  const reset = useCallback(() => write([]), [write])

  return { chain, order, isDefault, toggle, reset }
}
