// Alfheim's Search: the shared page (components/search) with AniList's anime
import { useCallback, useMemo } from 'react'
import Search from '../../components/search/SearchPage'
import { C } from './theme'
import { ElvenStar, RuneStone, KnotRule, Filigree } from './ornaments'
import { finder } from './catalogue'
import { useAnimeList } from './listStore'
import TitleCard from './TitleCard'

function useStatusOf() {
  const { entries } = useAnimeList()
  const byId = useMemo(() => new Map(entries.map(e => [Number(e.anilistId), e.status])), [entries])
  return useCallback(item => byId.get(item.id) || null, [byId])
}

export default function SearchPage({ recents }) {
  return (
    <Search
      realm="anime" name="Alfheim" C={C} glass="9,14,28" source={finder} Card={TitleCard} useStatusOf={useStatusOf} recents={recents}
      ornaments={{ Emblem: ElvenStar, RuneStone, KnotRule, Filigree }}
      label={'Search anime'}
    />
  )
}
