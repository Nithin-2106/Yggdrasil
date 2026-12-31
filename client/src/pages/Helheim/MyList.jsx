// Helheim's My List: the shared page with its list, for all of it or for one
// kind. Smart lists and the gap check belong to the other realms' lists.
import { useEffect, useMemo } from 'react'
import MyListPage from '../../components/mylist/MyListPage'
import EntryModal from '../TmdbRealm/EntryModal'
import { kindOf } from '../TmdbRealm/entryShared'
import { useMyList } from '../TmdbRealm/myListStore'
import { helheim } from './realm'
import { Shelf, useShelf } from './Shelf'

const { list: { look, model, types, smartFormats, ownSort }, entryType } = helheim

export default function MyList() {
  const [shown, pick] = useShelf()
  const { entries, loading, error, retry, freshen, resolve } = useMyList()
  useEffect(() => { freshen() }, [freshen])
  const own = useMemo(() => entries.filter(e => shown.kinds.includes(kindOf(e))), [entries, shown])
  return (
    <div className="hl">
      <Shelf shown={shown} onPick={pick} counts={loading || error ? undefined : s => entries.filter(e => s.kinds.includes(kindOf(e))).length} />
      <MyListPage
        key={shown.key} realm="hel" look={look} model={model} types={types.filter(t => shown.kinds.includes(t.type === 'Series' ? 'tv' : 'movie'))} typeOf={entryType}
        smartFormats={smartFormats} ownSort={ownSort} gaps={null}
        list={{ entries: own, signedIn: false, retry, offline: false, state: loading ? 'loading' : error ? 'error' : 'ready' }}
        form={(entry, close) => <EntryModal key={entry._id} tmdbData={null} existingEntry={resolve(entry)} onClose={close} onSaved={close} onDeleted={close} />}
      />
    </div>
  )
}
