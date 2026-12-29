// Your progress in a title as the Info page shows it, and pressing an episode,
// which moves it there: shown at once, saved in turn (story/saveLine.js).
import { useLayoutEffect, useRef, useState } from 'react'
import { createSaveLine } from '../story/saveLine'
import { placeIn, placePatch } from './progress'

/**
 * title  see progress.js; also { unit: 'Episode', verb: 'Watched' }. null for a film.
 * entry  yours, or null
 * list   { show(entry), save(entry, patch), toast(message) }, the realm's own
 * Returns null without an entry, or { unit, verb, current, total, season, pct,
 * goTo({ season, at }) }.
 */
export function useProgress(title, entry, list) {
  const [line] = useState(createSaveLine)
  const now = useRef(entry)
  useLayoutEffect(() => { now.current = entry })
  if (!title || !entry) return null

  const goTo = to => {
    if (!to) return
    const from = now.current, patch = placePatch(title, from, to)
    const { current } = patch[title.counter]
    const finished = patch.status === 'Completed'
    const text = finished ? 'Finished! It’s in Completed now' : `${title.unit} ${current}${patch.season ? ` of season ${patch.season.current}` : ''}: saved`
    line.edit(list, from, patch, text, words => list.toast(words))
  }
  return {
    unit: title.unit, verb: title.verb, ...placeIn(title, entry),
    goTo,
  }
}
