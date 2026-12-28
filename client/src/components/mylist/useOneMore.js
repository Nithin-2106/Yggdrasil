// The + beside a title you're watching: one more episode or chapter, saved at
// once, in turn (story/saveLine.js), with an Undo.
import { useLayoutEffect, useRef, useState } from 'react'
import { useStableCallback } from '../../hooks/useStableCallback'
import { isOfflineId } from '../../utils/offline'
import { createSaveLine } from '../story/saveLine'
import { undoPatch } from '../story/storyModel'
import { hasEnded, placeIn, placePatch, stepTo } from '../info/progress'

const PATIENCE = 6000
const inTime = (work, patience) => Promise.race([work, new Promise((_, no) => { setTimeout(() => no(new Error('Took too long')), patience) })])

/**
 * What one more changes: { patch, text }, or { text } when there is no more.
 * title: see info/progress.js. `checked` is false when its catalogue couldn't
 * be asked, so whether it has ended isn't known.
 */
export function oneMore(title, entry, unit, checked = true) {
  const { current, seasonNo } = placeIn(title, entry)
  const to = stepTo(title, entry, 1)
  if (!to && title.ongoing) return { text: checked ? `${entry.title}: that’s every ${unit} so far` : `Couldn’t check ${entry.title} for more ${unit}s. Try again in a moment` }
  // Already at the last one, but never marked as finished
  const patch = placePatch(title, entry, to || { season: seasonNo, at: current })
  if (patch.status === 'Completed') return { patch, text: `You finished ${entry.title}. It’s in Completed now` }
  return { patch, text: `${entry.title}: ${unit} ${patch[title.counter].current}${patch.season ? ` of season ${patch.season.current}` : ''}` }
}

/** AniList's word on a title, for `about` below; one with no link has only your own total. */
export const askAniList = fetchDetail => async entry => {
  if (!entry.anilistId) return { ongoing: false }
  const d = await fetchDetail(Number(entry.anilistId))
  if (!d) throw new Error('AniList has no answer')
  return { total: d.episodes ?? d.chapters, ongoing: !hasEnded(d.status) }
}

/** Whether one more reaches the last one your list knows of. */
export const nearEnd = (entry, counter) => {
  const { current, total } = placeIn({ counter }, entry)
  return !!total && Math.floor(current) + 1 >= total
}

// One added offline has a new id once it has synced
const sameTitle = (a, b) => isOfflineId(b._id) && ['anilistId', 'tmdbId'].some(k => b[k] != null && String(a[k]) === String(b[k])) && (a.tmdbKind || '') === (b.tmdbKind || '')

/**
 * steps    { counter, list, about(entry) }: `list` as in info/useProgress.js;
 *          `about` asks the catalogue for { total, ongoing, seasons? }
 * Returns (entry) => void.
 */
export function useOneMore({ counter, list, about }, { active, unit, entries }) {
  const [line] = useState(createSaveLine)
  const [asking] = useState(() => new Set())
  const [answers] = useState(() => new Map()) // for titles your list has no total of
  // The message may still be about the press before the last, so its Undo
  // always takes back a title's newest one
  const [undos] = useState(() => new Map())
  const live = useRef(entries)
  useLayoutEffect(() => { live.current = entries })
  const now = entry => live.current.find(e => e._id === entry._id) || live.current.find(e => sameTitle(e, entry)) || entry

  const tell = note => { if (note) list.toast(note.text, note.undo && (async () => { note.undo() })) }
  return useStableCallback(async pressed => {
    if (asking.has(pressed._id)) return
    // Your list doesn't know if a title is still running, so nothing is
    // finished, and no season begun, without asking
    let title = { counter, active, ongoing: true }, checked = true
    const open = !placeIn({ counter }, now(pressed)).total
    if (open && answers.has(pressed._id)) title = { ...title, ...answers.get(pressed._id) }
    else if (open || nearEnd(now(pressed), counter)) {
      asking.add(pressed._id)
      try {
        const answer = await inTime(about(pressed), open ? 2500 : PATIENCE)
        if (open) answers.set(pressed._id, answer)
        title = { ...title, ...answer }
      } catch { checked = false }
      asking.delete(pressed._id)
    }
    const from = now(pressed), { patch, text } = oneMore(title, from, unit, checked)
    if (!patch) { list.toast(text); return }
    undos.set(from._id, () => line.edit(list, now(from), undoPatch(from, patch), null, tell))
    line.edit(list, from, patch, { text, undo: () => undos.get(from._id)() }, tell)
  })
}
