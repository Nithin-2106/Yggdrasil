// Valhalla's Story map: AniList's chain of sequels, kept on your manga list
import StoryMap from '../../components/story/StoryMap'
import { fetchStory } from '../../components/story/anilistStory'
import { infoHref } from '../../components/featureTheme'
import { useRealmList } from './useRealmList'

export default function StoryPage({ anilistId }) {
  const list = useRealmList()
  return <StoryMap realm="manga" id={anilistId} load={() => fetchStory(anilistId)} list={list} backTo={infoHref('manga', anilistId) || '/valhalla'} />
}
