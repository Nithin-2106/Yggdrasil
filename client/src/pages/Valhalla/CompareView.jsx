// Valhalla's Compare: the shared page (components/compare) with the manga list
import ComparePage from '../../components/compare/ComparePage'
import { useAuth } from '../../context/AuthContext'
import { readAdultPref } from './adultPref'
import { finder } from './catalogue'
import { useMangaList } from './listCache'
import { look } from './look'

export default function CompareView() {
  const { user, loading } = useAuth()
  const { manga } = useMangaList(user, loading)
  return <ComparePage realm="manga" look={look} finder={finder} adult={readAdultPref()} signedIn={!!user} entries={user ? manga : null} />
}
