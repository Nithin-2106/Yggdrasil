// Compare (?page=Compare&ids=tv:1,movie:2): the shared Compare page with
// the realm's palette, a picker that searches both series and films, and the
// signed-in user's list for "In your list".
import { useCallback } from 'react'
import ComparePage from '../../components/ComparePage'
import { usePageTitle } from '../../hooks/usePageTitle'
import { searchTmdbWithMeta } from '../../utils/tmdbSearch'
import { useMyList } from './myListStore'
import { itemTitle, itemYear, tmdbImg } from './entryShared'
import { useRealm } from './realmContext'

const toPick = (kind, format) => item => ({
  id: String(item.id),
  kind,
  title: itemTitle(item),
  cover: tmdbImg(item.poster_path, 'w185'),
  year: itemYear(item),
  format,
})

export default function RealmCompare() {
  const { key: realmKey, name, C, rules, words } = useRealm()
  usePageTitle(`Compare · ${name}`)
  const myList = useMyList()
  const search = useCallback(async (query, signal) => {
    const [tv, movie] = await Promise.allSettled([searchTmdbWithMeta(query, 'tv', rules), searchTmdbWithMeta(query, 'movie', rules)])
    if (signal?.aborted) return []
    if (tv.status === 'rejected' && movie.status === 'rejected') throw tv.reason
    const series = tv.status === 'fulfilled' ? tv.value.results.slice(0, 5).map(toPick('tv', 'Series')) : []
    const films = movie.status === 'fulfilled' ? movie.value.results.slice(0, 3).map(toPick('movie', words.film)) : []
    return [...series, ...films]
  }, [rules, words])
  return <ComparePage realm={realmKey} theme={C} search={search} entries={myList.signedIn ? myList.entries : null} />
}
