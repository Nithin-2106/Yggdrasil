// The realm's Search: the shared page (components/search) with TMDB's titles
import { useCallback } from 'react'
import Search from '../../components/search/SearchPage'
import { RuneStone, KnotRule } from './ornaments'
import { useMyList } from './myListStore'
import { useRealm } from './realmContext'
import TitleCard from './TitleCard'

function useStatusOf() {
  const { find } = useMyList()
  return useCallback(item => find(item.kind, item.id)?.status || null, [find])
}

export default function SearchPage({ recents }) {
  const { key, name, C, Emblem, Filigree, finder, words } = useRealm()
  return (
    <Search
      realm={key} name={name} C={C} glass={C.rgb.glass} source={finder} Card={TitleCard} useStatusOf={useStatusOf} recents={recents}
      ornaments={{ Emblem, RuneStone, KnotRule, Filigree }}
      label={`Search ${words.all}`}
    />
  )
}
