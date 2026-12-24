// The realm's Archive: the shared page with TMDB's titles and the realm's colours, ornaments and list.
import Archive from '../../components/archive/ArchivePage'
import { RuneStone, KnotRule } from './ornaments'
import { useRealm } from './realmContext'
import TitleCard from './TitleCard'

export default function ArchivePage() {
  const { key, name, C, Emblem, Filigree, source } = useRealm()
  return <Archive realm={key} name={name} C={C} source={source} Card={TitleCard} ornaments={{ Emblem, RuneStone, KnotRule, Filigree }} />
}
