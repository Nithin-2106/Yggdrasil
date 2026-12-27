// The Story map in Midgard and Jotunheim: a show's seasons, or the films of a
// collection, kept on your list
import StoryMap from '../../components/story/StoryMap'
import { filmWord, infoHref } from '../../components/featureTheme'
import { isValidTmdbId } from './info/infoData'
import { useRealm } from './realmContext'
import { useRealmList } from './useRealmList'
import { fetchStory } from './tmdbStory'

export default function StoryPage({ tmdbId, kind }) {
  const { key, path } = useRealm()
  const list = useRealmList()
  const load = () => (isValidTmdbId(tmdbId) ? fetchStory(tmdbId, kind, key, filmWord(key)) : Promise.resolve(null))
  return <StoryMap realm={key} id={`${kind}:${tmdbId}`} load={load} list={list} backTo={infoHref(key, tmdbId, kind) || path} />
}
