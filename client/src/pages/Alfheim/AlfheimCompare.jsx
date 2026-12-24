// Alfheim's Compare: the shared page (components/compare) with the anime list
import ComparePage from '../../components/compare/ComparePage'
import { finder } from './catalogue'
import { useAnimeList } from './listStore'
import { look } from './look'

export default function AlfheimCompare() {
  const { signedIn, status, entries } = useAnimeList()
  return <ComparePage realm="anime" look={look} finder={finder} signedIn={signedIn} entries={signedIn && status === 'ready' ? entries : null} />
}
