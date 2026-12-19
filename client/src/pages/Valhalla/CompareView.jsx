// Valhalla's Compare page: the shared side-by-side view, with a manga
// title search for picking and the reader's list for "In your list".
import { useCallback } from 'react'
import ComparePage from '../../components/ComparePage'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useAuth } from '../../context/AuthContext'
import { detectMangaType, getTitle } from '../../utils/anilistSearch'
import { C } from './theme'
import { useMangaList } from './listCache'
import { readAdultPref } from './adultPref'
import { searchForCompare } from './anilistExtra'

export default function CompareView() {
  usePageTitle('Compare · Valhalla')
  const { user, loading: authLoading } = useAuth()
  const { manga } = useMangaList(user, authLoading)

  const search = useCallback(async (query, signal) => {
    const media = await searchForCompare(query, readAdultPref())
    if (signal?.aborted) return []
    return media.map(m => ({
      id: m.id,
      title: getTitle(m),
      cover: m.coverImage?.medium || '',
      year: m.startDate?.year || null,
      format: m.format === 'ONE_SHOT' ? 'One-shot' : detectMangaType(m),
    }))
  }, [])

  return <ComparePage realm="manga" theme={C} search={search} entries={user ? manga : null} />
}
