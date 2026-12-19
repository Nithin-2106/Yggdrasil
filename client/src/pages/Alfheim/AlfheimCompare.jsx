// Alfheim's Compare page: the shared side-by-side view with AniList's anime
// search for picking titles. ?page=Compare&ids=1,2,3
import { useCallback } from 'react'
import ComparePage from '../../components/ComparePage'
import { usePageTitle } from '../../hooks/usePageTitle'
import { searchAnimePage, getTitle, getYear, getCardCover, detectAnimeFormat } from '../../utils/anilistAnimeSearch'
import { C } from './theme'
import { useAnimeList } from './listStore'

export default function AlfheimCompare() {
  usePageTitle('Compare · Alfheim')
  const list = useAnimeList()
  const search = useCallback(async (query, signal) => {
    const { items } = await searchAnimePage(query, 1)
    if (signal?.aborted) return []
    return items.slice(0, 12).map(m => ({
      id: m.id,
      title: getTitle(m),
      cover: getCardCover(m),
      year: getYear(m),
      format: detectAnimeFormat(m),
    }))
  }, [])
  const entries = list.signedIn && list.status === 'ready' ? list.entries : null
  return <ComparePage realm="anime" theme={C} search={search} entries={entries} />
}
