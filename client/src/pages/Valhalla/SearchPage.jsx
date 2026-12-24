// Valhalla's Search: the shared page (components/search) with AniList's manga,
// and a switch for 18+ titles (off by default, remembered on this device)
import { useCallback, useMemo, useState } from 'react'
import Search from '../../components/search/SearchPage'
import { useAuth } from '../../context/AuthContext'
import { C } from './theme'
import { ShieldEmblem, RuneStone, KnotRule, Filigree } from './ornaments'
import { readAdultPref, writeAdultPref } from './adultPref'
import { finder } from './catalogue'
import { useMangaList } from './listCache'
import TitleCard from './TitleCard'

function useStatusOf() {
  const { user, loading } = useAuth()
  const { manga } = useMangaList(user, loading)
  const byId = useMemo(() => new Map(manga.map(e => [Number(e.anilistId), e.status])), [manga])
  return useCallback(item => byId.get(item.id) || null, [byId])
}

export default function SearchPage({ recents }) {
  const [adult, setAdult] = useState(readAdultPref)
  return (
    <Search
      realm="manga" name="Valhalla" C={C} glass="16,11,8" source={finder} Card={TitleCard} useStatusOf={useStatusOf} recents={recents}
      ornaments={{ Emblem: ShieldEmblem, RuneStone, KnotRule, Filigree }}
      adult={{ on: adult, set: on => { writeAdultPref(on); setAdult(on) } }}
      label={'Search manga'}
    />
  )
}
