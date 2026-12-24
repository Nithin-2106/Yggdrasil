// The gap check in a TMDB realm: GapsDialog's props
import { useMemo } from 'react'
import axios from 'axios'
import { infoHref, entryHref } from '../../components/featureTheme'
import { runDramaGaps } from './dramaGaps'
import { useRealm } from './realmContext'

export function useDramaGaps(entries, { add, resolve, upsert }) {
  const { API, key } = useRealm()
  return useMemo(() => ({
    run: opts => runDramaGaps(entries, opts),
    nodeHref: node => infoHref(key, node.id, node.kind),
    entryHref: e => entryHref(key, e),
    onAdd: node => add(node.item || { id: node.id, title: node.title }, node.kind, 'Plan to Watch'),
    onFixTotal: async (entry, total) => {
      const cur = resolve(entry)
      // A finished title is finished at the new total too
      const current = cur.status === 'Completed' ? total : Math.min(Number(cur.episodes?.current) || 0, total)
      const episodes = { ...(cur.episodes || {}), total, current }
      const { data } = await axios.put(`${API}/${cur._id}`, { episodes })
      upsert(data?._id ? data : { ...cur, episodes })
    },
  }), [entries, add, resolve, upsert, API, key])
}
