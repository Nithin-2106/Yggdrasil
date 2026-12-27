// Your manga list as the Story map and the character and person pages change
// it (components/story/storyList.js)
import { useCallback, useMemo } from 'react'
import { useAuth } from '../../context/AuthContext'
import { storyList } from '../../components/story/storyList'
import { anilistPayload } from '../../utils/quickAdd'
import { refreshMangaList, removeCachedEntry, resolveEntryId, upsertCachedEntry, useMangaList } from './listCache'
import { announce } from './realmToast'

export function useRealmList() {
  const { user, loading: authLoading } = useAuth()
  const { manga, loading, error, retry } = useMangaList(user, authLoading)
  const byId = useMemo(() => new Map(manga.map(m => [Number(m.anilistId), m])), [manga])
  return storyList({
    api: '/api/media/manga', signedIn: !!user, ready: !loading && !error, failed: error, retry,
    find: useCallback(part => (part.realm === 'manga' && byId.get(part.id)) || null, [byId]),
    payload: part => anilistPayload('manga', part.item),
    upsert: upsertCachedEntry, remove: removeCachedEntry, idOf: resolveEntryId, reload: () => refreshMangaList(user, { fresh: true }), toast: announce,
  })
}
