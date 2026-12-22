// Midgard's Archive: the shared page with TMDB's dramas and films and this
// realm's colours, ornaments and list.
import Archive from '../../components/archive/ArchivePage'
import ArchiveCard from '../../components/archive/ArchiveCard'
import { tmdbPosterProps } from '../../utils/display'
import { C, TYPE_COLOR } from './theme'
import { SerpentEmblem, RuneStone, KnotRule, Filigree } from './ornaments'
import { MID_NAV, STATUS_CONFIG } from './entryShared'
import { useMyList } from './myListStore'
import { tmdbSource } from './archiveSource'

const COLOR = { Korean: TYPE_COLOR.Kdrama, Chinese: TYPE_COLOR.Cdrama, Japanese: TYPE_COLOR.Jdrama }

function Card({ item, isCompact }) {
  const status = useMyList().find(item.kind, item.id)?.status
  return (
    <ArchiveCard
      item={item} isCompact={isCompact} Emblem={SerpentEmblem} Filigree={Filigree}
      color={COLOR[item.type] || C.primary}
      poster={tmdbPosterProps(item.cover, '(max-width: 1023px) 30vw, 200px')}
      entryStatus={status} statusStyle={STATUS_CONFIG[status]}
      // Tells Info's Back that it came from inside Midgard
      linkState={MID_NAV}
    />
  )
}

export default function ArchivePage() {
  return <Archive realm="drama" name="Midgard" C={C} source={tmdbSource} Card={Card} ornaments={{ Emblem: SerpentEmblem, RuneStone, KnotRule, Filigree }} />
}
