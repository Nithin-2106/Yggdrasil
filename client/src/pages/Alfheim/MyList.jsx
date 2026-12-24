// Alfheim's My List: the shared page (components/mylist) with the anime list
import { C, FORMAT_COLOR, STATUS_COLOR } from './theme'
import { Filigree, ElvenStar } from './ornaments'
import EntryModal from './EntryModal'
import { useAnimeList, addEntry, updateEntry, liveEntry } from './listStore'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { storedAnilistPosterProps } from '../../utils/display'
import { anilistPayload } from '../../utils/quickAdd'
import { entryHref, infoHref } from '../../components/featureTheme'
import MyListPage from '../../components/mylist/MyListPage'
import { createListModel } from '../../components/mylist/listModel'

const FORMATS = Object.keys(FORMAT_COLOR)
const TYPES = FORMATS.map(f => ({ type: f, label: f, color: FORMAT_COLOR[f] }))
const typeOf = e => e.format
const model = createListModel({ repeat: { key: 'rewatchCount', label: 'Rewatches' } })
const formatColor = e => FORMAT_COLOR[e.format] || C.primary
const look = {
  C, STATUS_COLOR, Filigree, Emblem: ElvenStar, source: 'AniList', unit: 'EP', repeatKey: 'rewatchCount',
  href: e => entryHref('anime', e),
  poster: storedAnilistPosterProps,
  kind: e => ({ label: e.format, color: formatColor(e) }),
  formatColor,
}
const gaps = {
  nodeHref: node => infoHref('anime', node.id),
  entryHref: e => entryHref('anime', e),
  onAdd: node => addEntry(anilistPayload('anime', node), 'Plan to Watch'),
  onFixTotal: (entry, total) => {
    // The result may be older than your latest progress: use the live copy
    const live = liveEntry(entry)
    const current = live.status === 'Completed' ? total : Math.min(live.episodes?.current ?? 0, total)
    return updateEntry(live, { episodes: { ...(live.episodes || {}), current, total } })
  },
}

export default function MyList({ onEditingChange }) {
  const { entries, status, offline, signedIn, reload } = useAnimeList({ fresh: true })
  const isCompact = useIsCompact()
  return (
    <MyListPage
      realm="anime" look={look} model={model} types={TYPES} typeOf={typeOf} smartFormats={FORMATS} gaps={gaps}
      list={{ entries, offline, signedIn, retry: reload, state: status === 'idle' ? 'ready' : status }}
      form={(entry, close) => <EntryModal key={entry._id} animeData={null} existingEntry={entry} onClose={close} onSaved={close} onDeleted={close} isCompact={isCompact} />}
      onEditing={onEditingChange}
    />
  )
}
