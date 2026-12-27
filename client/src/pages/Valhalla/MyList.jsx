// Valhalla's My List: the shared page (components/mylist) with the manga list
import { useCallback, useMemo } from 'react'
import { useAuth } from '../../context/AuthContext'
import { storedAnilistPosterProps } from '../../utils/display'
import { entryHref } from '../../components/featureTheme'
import MyListPage from '../../components/mylist/MyListPage'
import { createListModel } from '../../components/mylist/listModel'
import { askAniList } from '../../components/mylist/useOneMore'
import { storyList } from '../../components/story/storyList'
import { fetchMangaDetail } from '../../utils/anilistSearch'
import { C, STATUS_COLOR, TYPE_COLOR } from './theme'
import { ShieldEmblem } from './ornaments'
import EntryModal from './EntryModal'
import { useMangaList, refreshMangaList, resolveEntryId, upsertCachedEntry, useListIsOfflineCopy } from './listCache'
import { behindOf, useLatestChapters } from './chaptersBehind'
import { useListGaps } from './useListGaps'
import { announce } from './realmToast'

const TYPE_KEYS = Object.keys(TYPE_COLOR)
const TYPES = TYPE_KEYS.map(t => ({ type: t, label: t, color: TYPE_COLOR[t] }))
const SMART_FORMATS = [...TYPE_KEYS, 'Series', 'Special']
const typeOf = e => e.type
const model = createListModel({
  origin: { key: 'type', label: 'Type' },
  repeat: { key: 'rereadCount', label: 'Rereads' },
  extra: [{ key: 'behind', label: 'Most behind' }],
})
const look = {
  C, STATUS_COLOR, Emblem: ShieldEmblem, source: 'AniList', repeatKey: 'rereadCount',
  href: e => entryHref('manga', e),
  poster: storedAnilistPosterProps,
  kind: e => e.type,
}
const steps = {
  counter: 'chapters', about: askAniList(fetchMangaDetail),
  list: { ...storyList({ api: '/api/media/manga', upsert: upsertCachedEntry, idOf: resolveEntryId }), toast: announce },
}

export default function MyList({ onDialogChange }) {
  const { user, loading: authLoading } = useAuth()
  const { manga, loading, error, retry } = useMangaList(user, authLoading)
  // The latest released chapters of what's being read ("N behind")
  const latest = useLatestChapters(manga)
  const own = useMemo(() => ({
    sort: (e, key) => (key === 'behind' ? behindOf(e, latest) : key === 'type' ? e.type || null : null),
    behind: e => behindOf(e, latest),
  }), [latest])
  const offline = useListIsOfflineCopy(user)
  const { addGap, fixGapTotal, gapNodeHref, gapEntryHref } = useListGaps(user)
  const onSaved = useCallback(saved => { if (!saved?._id && user) refreshMangaList(user).catch(() => {}) }, [user])
  return (
    <MyListPage
      realm="manga" look={look} model={model} types={TYPES} typeOf={typeOf} smartFormats={SMART_FORMATS} steps={steps}
      ownSort={own.sort} behindOf={own.behind}
      gaps={{ onAdd: addGap, onFixTotal: fixGapTotal, nodeHref: gapNodeHref, entryHref: gapEntryHref }}
      list={{ entries: manga, offline, signedIn: !!user, retry, state: loading ? 'loading' : error ? 'error' : 'ready' }}
      form={(entry, close) => (
        <EntryModal key={entry._id} mangaData={null} existingEntry={entry} onClose={close} onSaved={saved => { close(); onSaved(saved) }} onDeleted={close} />
      )}
      onEditing={onDialogChange}
    />
  )
}
