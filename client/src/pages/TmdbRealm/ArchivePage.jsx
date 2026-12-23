// The realm's Archive: the shared page with TMDB's titles and the realm's colours, ornaments and list.
import Archive from '../../components/archive/ArchivePage'
import ArchiveCard from '../../components/archive/ArchiveCard'
import { tmdbPosterProps } from '../../utils/display'
import { RuneStone, KnotRule } from './ornaments'
import { useMyList } from './myListStore'
import { useRealm } from './realmContext'

function Card({ item, isCompact }) {
  const { Emblem, Filigree, nav, STATUS_CONFIG, typeColor } = useRealm()
  const status = useMyList().find(item.kind, item.id)?.status
  return (
    <ArchiveCard
      item={item} isCompact={isCompact} Emblem={Emblem} Filigree={Filigree}
      color={typeColor(item.typeKey)}
      poster={tmdbPosterProps(item.cover, '(max-width: 1023px) 30vw, 200px')}
      entryStatus={status} statusStyle={STATUS_CONFIG[status]}
      // Tells Info's Back that it came from inside the realm
      linkState={nav}
    />
  )
}

export default function ArchivePage() {
  const { key, name, C, Emblem, Filigree, source } = useRealm()
  return <Archive realm={key} name={name} C={C} source={source} Card={Card} ornaments={{ Emblem, RuneStone, KnotRule, Filigree }} />
}
