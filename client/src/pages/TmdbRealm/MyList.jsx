// A TMDB realm's My List: the shared page (components/mylist) with its list
import { useEffect } from 'react'
import { storyList } from '../../components/story/storyList'
import MyListPage from '../../components/mylist/MyListPage'
import EntryModal from './EntryModal'
import { useMyList } from './myListStore'
import { useDramaGaps } from './useDramaGaps'
import { countedSeasons } from './tmdbStory'
import { fetchTitle } from './info/infoData'
import { useRealm } from './realmContext'

export default function MyList({ onModalChange }) {
  const { key, API, list: { look, model, types, smartFormats, ownSort }, entryType } = useRealm()
  const myList = useMyList(), { entries, loading, error, retry, offlineCopy, signedIn, freshen, resolve } = myList
  useEffect(() => { freshen() }, [freshen])
  const gaps = useDramaGaps(entries, myList)
  const steps = {
    counter: 'episodes',
    list: { ...storyList({ api: API, upsert: myList.upsert, idOf: entry => resolve(entry)._id }), toast: myList.showUndo },
    about: async entry => {
      if (!entry.tmdbId) return { ongoing: false }
      const show = await fetchTitle('tv', entry.tmdbId)
      return { total: show.number_of_episodes, ...countedSeasons(show, key) }
    },
  }
  return (
    <MyListPage
      realm={key} look={look} model={model} types={types} typeOf={entryType} smartFormats={smartFormats} ownSort={ownSort} steps={steps} gaps={gaps}
      list={{ entries, signedIn, retry, offline: offlineCopy, state: loading ? 'loading' : error ? 'error' : 'ready' }}
      form={(entry, close) => <EntryModal key={entry._id} tmdbData={null} existingEntry={resolve(entry)} onClose={close} onSaved={close} onDeleted={close} />}
      onEditing={onModalChange}
    />
  )
}
