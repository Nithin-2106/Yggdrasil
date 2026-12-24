// A TMDB realm's My List: the shared page (components/mylist) with its list
import { useEffect } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import MyListPage from '../../components/mylist/MyListPage'
import EntryModal from './EntryModal'
import { useMyList } from './myListStore'
import { useDramaGaps } from './useDramaGaps'
import { useRealm } from './realmContext'

export default function MyList({ onModalChange }) {
  const { key, list: { look, model, types, smartFormats, ownSort }, entryType } = useRealm()
  const myList = useMyList(), { entries, loading, error, retry, offlineCopy, signedIn, freshen, resolve } = myList
  useEffect(() => { freshen() }, [freshen])
  const gaps = useDramaGaps(entries, myList), isCompact = useIsCompact()
  return (
    <MyListPage
      realm={key} look={look} model={model} types={types} typeOf={entryType} smartFormats={smartFormats} ownSort={ownSort} gaps={gaps}
      list={{ entries, signedIn, retry, offline: offlineCopy, state: loading ? 'loading' : error ? 'error' : 'ready' }}
      form={(entry, close) => <EntryModal key={entry._id} tmdbData={null} existingEntry={resolve(entry)} onClose={close} onSaved={close} onDeleted={close} isCompact={isCompact} />}
      onEditing={onModalChange}
    />
  )
}
