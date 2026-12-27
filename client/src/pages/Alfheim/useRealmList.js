// Your anime list as the Story map and the character and person pages change
// it (components/story/storyList.js)
import { useCallback } from 'react'
import { storyList } from '../../components/story/storyList'
import { anilistPayload } from '../../utils/quickAdd'
import { reloadList, removeEntryLocal, resolveId, showUndo, upsertEntry, useAnimeList } from './listStore'

export function useRealmList() {
  const { signedIn, status, byAnilistId, reload } = useAnimeList({ fresh: true })
  return storyList({
    api: '/api/media/anime', signedIn, ready: status === 'ready' || status === 'idle', failed: status === 'error', retry: reload,
    find: useCallback(part => (part.realm === 'anime' && byAnilistId.get(part.id)) || null, [byAnilistId]),
    payload: part => anilistPayload('anime', part.item),
    upsert: upsertEntry, remove: removeEntryLocal, idOf: resolveId, reload: () => reloadList({ quiet: true }), toast: showUndo,
  })
}
