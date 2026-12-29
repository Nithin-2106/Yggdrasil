import { useCallback, useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { EXPLORE_COUNT, pickExplore, readExploreMemory, recallExplore, writeExploreMemory } from '../utils/explorePick'

const NONE = []

/**
 * The Explore rail's titles (see utils/explorePick).
 *   pool       the realm's Explore pool (null while it loads)
 *   ready      false until the reader's list is known (signed out: true),
 *              so the first draw can already leave out what they have
 *   known      false when the list couldn't be read: once it can, what they
 *              have already leaves the draw
 *   memoryKey  where this tab remembers the draw (kept per account)
 *   exclude    Set of ids in the reader's list
 *   avoidKeys  Set of franchise keys of the reader's list
 *   keysOf, weightOf  see pickExplore
 * Returns { items, ready, refresh }.
 */
export function useExplorePicks({ pool, ready, known, memoryKey: baseKey, exclude, avoidKeys, keysOf, weightOf }) {
  const { user } = useAuth()
  const memoryKey = `${baseKey}:${user ? (user.id ?? user._id ?? 'me') : 'guest'}`
  const [state, setState] = useState({ pool: null, key: null, known: false, items: [], seen: new Set() })

  // A newly arrived pool shows the remembered draw (less anything added to
  // the list since), or a fresh one (worked out during render, not in an
  // effect, so there's no empty pass)
  if (ready && pool && (state.pool !== pool || state.key !== memoryKey || (known && !state.known))) {
    const kept = recallExplore(readExploreMemory(memoryKey), pool, EXPLORE_COUNT, { exclude, avoidKeys, keysOf, weightOf })
    // (one drawn when the box was smaller is drawn again)
    const next = kept?.items.length >= Math.min(EXPLORE_COUNT, pool.length) ? kept : pickExplore(pool, { count: EXPLORE_COUNT, exclude, avoidKeys, keysOf, weightOf })
    setState({ pool, key: memoryKey, known, items: next.items, seen: next.seen })
  }

  useEffect(() => {
    if (state.pool && state.key) writeExploreMemory(state.key, state.items.map(i => i.id), state.seen)
  }, [state])

  const refresh = useCallback(() => {
    setState(s => {
      if (!s.pool?.length) return s
      const next = pickExplore(s.pool, {
        count: EXPLORE_COUNT, exclude, avoidKeys, keysOf, weightOf, seen: s.seen, current: s.items.map(i => i.id),
      })
      return { ...s, items: next.items, seen: next.seen }
    })
  }, [exclude, avoidKeys, keysOf, weightOf])

  const current = state.pool === pool && state.key === memoryKey
  return { items: current ? state.items : NONE, ready: !!(ready && pool && current), refresh }
}
