// client/src/pages/Valhalla/mylist/useListGaps.js
import { useCallback } from 'react'
import axios from 'axios'
import { refreshMangaList, upsertCachedEntry, resolveEntryId, liveCachedEntry } from '../listCache'
import { infoHref, entryHref } from '../../../components/featureTheme'
import { anilistPayload } from '../../../utils/quickAdd'

/** What the "Find gaps" dialog does with a result, and where it links. */
export function useListGaps(user) {
  // Gap check actions keep the shared list in step, so My List updates at once
  const addGap = useCallback(async node => {
    try {
      const res = await axios.post('/api/media/manga', anilistPayload('manga', node))
      if (res?.data?._id) upsertCachedEntry(res.data)
      else if (user) await refreshMangaList(user)
    } catch (err) {
      // Already in the list (another tab or device): show the stored entry
      if (err.response?.status === 409) { if (user) await refreshMangaList(user).catch(() => {}); return }
      throw err
    }
  }, [user])
  const fixGapTotal = useCallback(async (entry, total) => {
    // The gap result may be older than your latest progress: use the live copy.
    const live = liveCachedEntry(entry)
    const id = await resolveEntryId(live)
    const chapters = { ...(live.chapters || {}), total, current: live.status === 'Completed' ? total : Math.min(live.chapters?.current ?? 0, total) }
    const res = await axios.put(`/api/media/manga/${id}`, { chapters })
    if (res?.data?._id) upsertCachedEntry(res.data)
    else upsertCachedEntry({ ...live, chapters })
  }, [])
  const gapNodeHref  = useCallback(node => infoHref('manga', node.id), [])
  const gapEntryHref = useCallback(entry => entryHref('manga', entry), [])
  return { addGap, fixGapTotal, gapNodeHref, gapEntryHref }
}
