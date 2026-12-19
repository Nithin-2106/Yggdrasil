// client/src/pages/Midgard/mylist/useDramaGaps.js
import { useState, useRef, useCallback } from 'react'
import axios from 'axios'
import { API } from '../entryShared'
import { infoHref, entryHref } from '../../../components/featureTheme'
import { runDramaGaps } from '../dramaGaps'

export function useDramaGaps(dramas, myList) {
  // Gap check (sequels and earlier films not in the list, changed totals)
  const [gapsOpen, setGapsOpen] = useState(false)
  const gapsBtnRef = useRef(null)
  const closeGaps = useCallback(() => { setGapsOpen(false); gapsBtnRef.current?.focus() }, [])
  const runGaps = useCallback(opts => runDramaGaps(dramas, opts), [dramas])
  const { add: addToList, resolve: resolveEntry, upsert: upsertEntry } = myList
  const addGap = useCallback(node => addToList(node.item || { id: node.id, title: node.title }, node.kind, 'Plan to Watch'), [addToList])
  const fixTotal = useCallback(async (entry, total) => {
    const cur = resolveEntry(entry)
    // A finished title is finished at the new total too
    const current = cur.status === 'Completed' ? total : Math.min(Number(cur.episodes?.current) || 0, total)
    const episodes = { ...(cur.episodes || {}), total, current }
    const { data } = await axios.put(`${API}/${cur._id}`, { episodes })
    upsertEntry(data?._id ? data : { ...cur, episodes })
  }, [resolveEntry, upsertEntry])
  const gapNodeHref = useCallback(node => infoHref('drama', node.id, node.kind), [])
  const gapEntryHref = useCallback(e => entryHref('drama', e), [])

  return { gapsOpen, setGapsOpen, gapsBtnRef, closeGaps, runGaps, addGap, fixTotal, gapNodeHref, gapEntryHref }
}
