// The Story map in Midgard and Jotunheim: a show's seasons, or the films of a
// collection, kept on your list
import StoryMap from '../../components/story/StoryMap'
import { storyList } from '../../components/story/storyList'
import { filmWord, infoHref } from '../../components/featureTheme'
import { isValidTmdbId } from './info/infoData'
import { useMyList } from './myListStore'
import { useRealm } from './realmContext'
import { fetchStory } from './tmdbStory'

export default function StoryPage({ tmdbId, kind }) {
  const { key, path, API, quickAddPayload } = useRealm()
  const my = useMyList()
  const list = storyList({
    api: API, signedIn: my.signedIn, ready: my.ready || my.status === 'signedOut', failed: my.error, retry: my.retry,
    find: part => my.find(part.tmdbKind, part.id),
    payload: part => quickAddPayload(part.item, part.tmdbKind, 'Plan to Watch'),
    upsert: my.upsert, remove: my.removeLocal, idOf: entry => my.resolve(entry)._id, reload: my.reload,
  })
  const load = () => (isValidTmdbId(tmdbId) ? fetchStory(tmdbId, kind, key, filmWord(key)) : Promise.resolve(null))
  return <StoryMap realm={key} id={`${kind}:${tmdbId}`} load={load} list={list} backTo={infoHref(key, tmdbId, kind) || path} />
}
