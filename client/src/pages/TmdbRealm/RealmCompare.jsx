// A TMDB realm's Compare: the shared page (components/compare) with its list
import ComparePage from '../../components/compare/ComparePage'
import { useMyList } from './myListStore'
import { useRealm } from './realmContext'

export default function RealmCompare() {
  const { key, look, finder } = useRealm()
  const { signedIn, entries } = useMyList()
  return <ComparePage realm={key} look={look} finder={finder} signedIn={signedIn} entries={signedIn ? entries : null} />
}
