// Multi-column sorting for My List, like MyDramaList: click "Country" then
// "Score" and the list is grouped by country with the best-rated first in
// each. Each further column becomes the next tie-breaker (up to 3). Clicking
// a column that's already in the chain flips its direction.
//
// The chain lives in the URL (?sort=country.asc,rating.desc) so Back keeps
// it, and the last one used in each realm is remembered on this device.
import { useCallback, useMemo, useRef } from 'react'
import { useSearchParams } from 'react-router-dom'

const MAX_SORT_LEVELS = 3
const storeKey = realm => `ygg:sort:${realm}`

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
 * useSortChain('midgard', { validKeys, defaultChain, defaultDir })
 * → { chain, isDefault, toggle(key), remove(key), reset() }
 *
 * - toggle(key): the default order is replaced by the first click; after
 *   that a new column is added as the next tie-breaker (the oldest extra
 *   level drops off past 3), and a column already in the chain flips.
 */
export function useSortChain(realm, { validKeys, defaultChain, defaultDir = () => 'desc', param = 'sort' }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const fromUrl = searchParams.get(param)

  const chain = useMemo(() => {
    let parsed = parseSortChain(fromUrl, validKeys)
    // Old links: ?sort=key&dir=asc
    if (!parsed.length && fromUrl && validKeys.has(fromUrl)) {
      const d = searchParams.get('dir')
      parsed = [{ key: fromUrl, dir: d === 'asc' || d === 'desc' ? d : defaultDir(fromUrl) }]
    }
    if (!parsed.length && fromUrl == null) {
      try { parsed = parseSortChain(localStorage.getItem(storeKey(realm)), validKeys) } catch { /* ignore */ }
    }
    return parsed.length ? parsed : defaultChain
  }, [fromUrl, searchParams, validKeys, defaultChain, defaultDir, realm])

  const isDefault = formatSortChain(chain) === formatSortChain(defaultChain)

  // The router applies URL updates in a transition, so two quick clicks can
  // both see the chain from before the first one. `pending` holds the chain
  // just written, with the chain it replaced: while the URL still shows that
  // old chain, toggle/remove build on the pending one instead.
  const pending = useRef(null)
  const latest = useCallback(() => {
    const p = pending.current
    return p && p.base === formatSortChain(chain) ? p.next : chain
  }, [chain])

  const write = useCallback((next, base) => {
    pending.current = { base, next }
    const text = formatSortChain(next)
    const isDef = text === formatSortChain(defaultChain)
    try {
      if (isDef) localStorage.removeItem(storeKey(realm))
      else localStorage.setItem(storeKey(realm), text)
    } catch { /* storage blocked */ }
    setSearchParams(prev => {
      const p = new URLSearchParams(prev)
      p.delete('dir')
      if (isDef) p.delete(param)
      else p.set(param, text)
      return p
    }, { replace: true })
  }, [defaultChain, param, realm, setSearchParams])

  const toggle = useCallback(key => {
    const base = formatSortChain(chain)
    const now = latest()
    const put = next => write(next, base)
    const i = now.findIndex(s => s.key === key)
    if (i >= 0) {
      put(now.map((s, j) => (j === i ? { ...s, dir: s.dir === 'asc' ? 'desc' : 'asc' } : s)))
      return
    }
    const level = { key, dir: defaultDir(key) }
    if (formatSortChain(now) === formatSortChain(defaultChain)) { put([level]); return }
    const next = [...now, level]
    // Keep the first column (the grouping) and the newest ones
    put(next.length > MAX_SORT_LEVELS ? [next[0], ...next.slice(-(MAX_SORT_LEVELS - 1))] : next)
  }, [chain, latest, defaultChain, defaultDir, write])

  const remove = useCallback(key => {
    const next = latest().filter(s => s.key !== key)
    write(next.length ? next : defaultChain, formatSortChain(chain))
  }, [chain, latest, defaultChain, write])

  const reset = useCallback(() => write(defaultChain, formatSortChain(chain)), [chain, defaultChain, write])

  return { chain, isDefault, toggle, remove, reset }
}
