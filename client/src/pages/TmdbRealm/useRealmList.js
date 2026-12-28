// Your list as the Story map and the person pages change it
// (components/story/storyList.js)
import { useCallback, useEffect } from 'react'
import { storyList } from '../../components/story/storyList'
import { useMyList } from './myListStore'
import { useRealm } from './realmContext'

export function useRealmList() {
  const { API, quickAddPayload } = useRealm()
  const my = useMyList(), { find, freshen } = my
  useEffect(() => { freshen() }, [freshen])
  return storyList({
    api: API, signedIn: my.signedIn, ready: my.ready || my.status === 'signedOut', failed: my.error, retry: my.retry,
    find: useCallback(part => find(part.tmdbKind, part.id), [find]),
    payload: part => quickAddPayload(part.item, part.tmdbKind, 'Plan to Watch'),
    upsert: my.upsert, remove: my.removeLocal, idOf: entry => my.resolve(entry)._id, reload: my.reload, toast: my.showUndo,
  })
}
