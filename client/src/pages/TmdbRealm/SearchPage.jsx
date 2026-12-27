// The realm's Search: the shared page (components/search) with TMDB's titles
import Search from '../../components/search/SearchPage'
import { useWorkList } from '../../components/profile/useWorkList'
import { tmdbPosterProps } from '../../utils/display'
import { useRealm } from './realmContext'
import { useRealmList } from './useRealmList'

const poster = item => tmdbPosterProps(item.cover, '(max-width: 1023px) 30vw, 180px')

function useList() {
  const { STATUS_CONFIG } = useRealm()
  return { ...useWorkList(useRealmList(), 'Plan to Watch'), STATUS_CONFIG }
}

export default function SearchPage({ recents }) {
  const { key, name, look, finder, words } = useRealm()
  return <Search realm={key} name={name} look={look} source={finder} useList={useList} poster={poster} recents={recents} label={`Search ${words.all}`} />
}
