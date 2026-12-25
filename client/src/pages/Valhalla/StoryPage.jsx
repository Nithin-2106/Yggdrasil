// Valhalla's Story map: AniList's chain of sequels, kept on your manga list
import { useMemo } from 'react'
import { useAuth } from '../../context/AuthContext'
import StoryMap from '../../components/story/StoryMap'
import { fetchStory } from '../../components/story/anilistStory'
import { storyList } from '../../components/story/storyList'
import { infoHref } from '../../components/featureTheme'
import { anilistPayload } from '../../utils/quickAdd'
import { refreshMangaList, removeCachedEntry, resolveEntryId, upsertCachedEntry, useMangaList } from './listCache'

export default function StoryPage({ anilistId }) {
  const { user, loading: authLoading } = useAuth()
  const { manga, loading, error, retry } = useMangaList(user, authLoading)
  const byId = useMemo(() => new Map(manga.map(m => [Number(m.anilistId), m])), [manga])
  const list = storyList({
    api: '/api/media/manga', signedIn: !!user, ready: !loading && !error, failed: error, retry,
    find: part => (part.realm === 'manga' && byId.get(part.id)) || null,
    payload: part => anilistPayload('manga', part.item),
    upsert: upsertCachedEntry, remove: removeCachedEntry, idOf: resolveEntryId, reload: () => refreshMangaList(user, { fresh: true }),
  })
  return <StoryMap realm="manga" id={anilistId} load={() => fetchStory(anilistId)} list={list} backTo={infoHref('manga', anilistId) || '/valhalla'} />
}
