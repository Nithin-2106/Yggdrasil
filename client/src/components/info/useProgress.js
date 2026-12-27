// Your progress in a title as the Info page shows it, and the presses that
// move it. Each press shows at once, is saved in turn (story/saveLine.js) and
// can be undone.
import { useLayoutEffect, useRef, useState } from 'react'
import { createSaveLine } from '../story/saveLine'
import { undoPatch } from '../story/storyModel'
import { placeIn, placePatch, stepTo } from './progress'

/**
 * title  see progress.js; also { unit: 'Episode', verb: 'Watched' }. null for a film.
 * entry  yours, or null
 * list   { show(entry), save(entry, patch), toast(message, undo) }, the realm's own
 * Returns null without an entry, or { unit, verb, current, total, season, pct,
 * canBack, canGo, step(±1), goTo({ season, at }) }.
 */
export function useProgress(title, entry, list) {
  const [line] = useState(createSaveLine)
  const now = useRef(entry)
  const undoLast = useRef(null) // a message may still be about the press before the last
  useLayoutEffect(() => { now.current = entry })
  if (!title || !entry) return null

  const tell = note => {
    if (!note) return
    if (note.undo) list.toast(note.text, async () => { note.undo() })
    else list.toast(note.text)
  }
  const change = (from, patch, done) => line.edit(list, from, patch, done, tell)
  const goTo = to => {
    if (!to) return
    const from = now.current, patch = placePatch(title, from, to)
    const { current } = patch[title.counter]
    const finished = patch.status === 'Completed'
    const text = finished ? 'Finished! It’s in Completed now' : `${title.unit} ${current}${patch.season ? ` of season ${patch.season.current}` : ''}: saved`
    undoLast.current = () => change(now.current?._id === from._id ? now.current : from, undoPatch(from, patch))
    change(from, patch, { text, undo: () => undoLast.current() })
  }
  return {
    unit: title.unit, verb: title.verb, ...placeIn(title, entry),
    canBack: !!stepTo(title, entry, -1), canGo: !!stepTo(title, entry, 1),
    step: by => goTo(stepTo(title, now.current, by)), goTo,
  }
}
