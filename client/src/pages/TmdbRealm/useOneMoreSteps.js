// What the + beside a series you're watching needs (components/mylist/useOneMore.js)
import { storyList } from '../../components/story/storyList'
import { fetchTitle } from './info/infoData'
import { useMyList } from './myListStore'
import { useRealm } from './realmContext'
import { countedSeasons } from './tmdbStory'

export function useOneMoreSteps() {
  const { key, API } = useRealm(), { upsert, resolve, showUndo } = useMyList()
  return {
    counter: 'episodes',
    list: { ...storyList({ api: API, upsert, idOf: entry => resolve(entry)._id }), toast: showUndo },
    about: async entry => {
      if (!entry.tmdbId) return { ongoing: false }
      const show = await fetchTitle('tv', entry.tmdbId)
      return { total: show.number_of_episodes, ...countedSeasons(show, key) }
    },
  }
}
