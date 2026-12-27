// Alfheim's My List: the shared page (components/mylist) with the anime list
import { C, FORMAT_COLOR, STATUS_COLOR } from './theme'
import { ElvenStar } from './ornaments'
import EntryModal from './EntryModal'
import { useAnimeList, addEntry, updateEntry, liveEntry, resolveId, showUndo, upsertEntry } from './listStore'
import { storedAnilistPosterProps } from '../../utils/display'
import { fetchAnimeDetail } from '../../utils/anilistAnimeSearch'
import { anilistPayload } from '../../utils/quickAdd'
import { entryHref, infoHref } from '../../components/featureTheme'
import MyListPage from '../../components/mylist/MyListPage'
import { createListModel } from '../../components/mylist/listModel'
import { askAniList } from '../../components/mylist/useOneMore'
import { storyList } from '../../components/story/storyList'

const FORMATS = Object.keys(FORMAT_COLOR)
const TYPES = FORMATS.map(f => ({ type: f, label: f, color: FORMAT_COLOR[f] }))
const typeOf = e => e.format
const model = createListModel({ repeat: { key: 'rewatchCount', label: 'Rewatches' } })
const look = {
  C, STATUS_COLOR, Emblem: ElvenStar, source: 'AniList', repeatKey: 'rewatchCount',
  href: e => entryHref('anime', e),
  poster: storedAnilistPosterProps,
  kind: () => null,
}
const steps = {
  counter: 'episodes', about: askAniList(fetchAnimeDetail),
  list: { ...storyList({ api: '/api/media/anime', upsert: upsertEntry, idOf: resolveId }), toast: showUndo },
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
  return (
    <MyListPage
      realm="anime" look={look} model={model} types={TYPES} typeOf={typeOf} smartFormats={FORMATS} steps={steps} gaps={gaps}
      list={{ entries, offline, signedIn, retry: reload, state: status === 'idle' ? 'ready' : status }}
      form={(entry, close) => <EntryModal key={entry._id} animeData={null} existingEntry={entry} onClose={close} onSaved={close} onDeleted={close} />}
      onEditing={onEditingChange}
    />
  )
}
