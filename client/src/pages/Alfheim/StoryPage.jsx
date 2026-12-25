// Alfheim's Story map: AniList's chain of seasons, kept on your anime list
import StoryMap from '../../components/story/StoryMap'
import { fetchStory } from '../../components/story/anilistStory'
import { storyList } from '../../components/story/storyList'
import { infoHref } from '../../components/featureTheme'
import { anilistPayload } from '../../utils/quickAdd'
import { reloadList, removeEntryLocal, resolveId, upsertEntry, useAnimeList } from './listStore'

export default function StoryPage({ anilistId }) {
  const { signedIn, status, byAnilistId, reload } = useAnimeList({ fresh: true })
  const list = storyList({
    api: '/api/media/anime', signedIn, ready: status === 'ready' || status === 'idle', failed: status === 'error', retry: reload,
    find: part => (part.realm === 'anime' && byAnilistId.get(part.id)) || null,
    payload: part => anilistPayload('anime', part.item),
    upsert: upsertEntry, remove: removeEntryLocal, idOf: resolveId, reload: () => reloadList({ quiet: true }),
  })
  return <StoryMap realm="anime" id={anilistId} load={() => fetchStory(anilistId)} list={list} backTo={infoHref('anime', anilistId) || '/alfheim'} />
}
