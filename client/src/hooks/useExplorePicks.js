import { useCallback, useEffect, useState } from 'react'
import { EXPLORE_COUNT, pickExplore, readExploreMemory, recallExplore, writeExploreMemory } from '../utils/explorePick'

/**
 * The Explore rail's titles (see utils/explorePick).
 *   pool       the realm's Explore pool (null while it loads)
 *   ready      false until the reader's list is known (signed out: true),
 *              so the first draw can already leave out what they have
 *   memoryKey  where this tab remembers the draw
 *   exclude    Set of ids in the reader's list
 *   avoidKeys  Set of franchise keys of the reader's list
 *   keysOf, weightOf  see pickExplore
 * Returns { items, ready, refresh }.
 */
export function useExplorePicks({ pool, ready, memoryKey, exclude, avoidKeys, keysOf, weightOf, count = EXPLORE_COUNT }) {
  const [state, setState] = useState({ pool: null, items: [], seen: new Set() })

  // A newly arrived pool shows the remembered draw, or a fresh one (worked
  // out during render, not in an effect, so there's no empty pass)
  if (ready && pool && state.pool !== pool) {
    const kept = recallExplore(readExploreMemory(memoryKey), pool, count)
    const next = kept || pickExplore(pool, { count, exclude, avoidKeys, keysOf, weightOf })
    setState({ pool, items: next.items, seen: next.seen })
  }

  useEffect(() => {
    if (state.pool) writeExploreMemory(memoryKey, state.items.map(i => i.id), state.seen)
  }, [state, memoryKey])

  const refresh = useCallback(() => {
    setState(s => {
      if (!s.pool?.length) return s
      const next = pickExplore(s.pool, {
        count, exclude, avoidKeys, keysOf, weightOf, seen: s.seen, current: s.items.map(i => i.id),
      })
      return { pool: s.pool, items: next.items, seen: next.seen }
    })
  }, [count, exclude, avoidKeys, keysOf, weightOf])

  const shown = state.pool === pool ? state.items : []
  return { items: shown, ready: !!(ready && pool && state.pool === pool), refresh }
}
