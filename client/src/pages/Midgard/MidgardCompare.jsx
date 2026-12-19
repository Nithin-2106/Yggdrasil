// Compare (?page=Compare&ids=tv:1,movie:2): the shared Compare page with
// Midgard's palette, a picker that searches both series and films, and the
// signed-in user's list for "In your list".
import { useCallback } from 'react'
import ComparePage from '../../components/ComparePage'
import { usePageTitle } from '../../hooks/usePageTitle'
import { searchDramasWithMeta } from '../../utils/tmdbSearch'
import { C } from './theme'
import { useMyList } from './myListStore'
import { itemTitle, itemYear, tmdbImg } from './entryShared'

const toPick = kind => item => ({
  id: String(item.id),
  kind,
  title: itemTitle(item),
  cover: tmdbImg(item.poster_path, 'w185'),
  year: itemYear(item),
  format: kind === 'movie' ? 'Film' : 'Series',
})

export default function MidgardCompare() {
  usePageTitle('Compare · Midgard')
  const myList = useMyList()
  const search = useCallback(async (query, signal) => {
    const [tv, movie] = await Promise.allSettled([searchDramasWithMeta(query, 'tv'), searchDramasWithMeta(query, 'movie')])
    if (signal?.aborted) return []
    if (tv.status === 'rejected' && movie.status === 'rejected') throw tv.reason
    const series = tv.status === 'fulfilled' ? tv.value.results.slice(0, 5).map(toPick('tv')) : []
    const films = movie.status === 'fulfilled' ? movie.value.results.slice(0, 3).map(toPick('movie')) : []
    return [...series, ...films]
  }, [])
  return <ComparePage realm="drama" theme={C} search={search} entries={myList.signedIn ? myList.entries : null} />
}
