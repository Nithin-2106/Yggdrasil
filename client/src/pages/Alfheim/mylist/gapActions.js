// client/src/pages/Alfheim/mylist/gapActions.js
// What the gap check's buttons do to the list
import { addEntry, updateEntry, liveEntry } from '../listStore'
import { anilistPayload } from '../../../utils/quickAdd'

export async function addGap(node) {
  await addEntry(anilistPayload('anime', node), 'Plan to Watch')
}

export async function fixGapTotal(entry, total) {
  // The gap result may be older than your latest progress: use the live copy.
  const live = liveEntry(entry)
  const current = live.status === 'Completed' ? total : Math.min(live.episodes?.current ?? 0, total)
  await updateEntry(live, { episodes: { ...(live.episodes || {}), current, total } })
}
