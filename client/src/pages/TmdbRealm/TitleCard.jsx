// A title's card in the realm's Archive and Search
import ArchiveCard from '../../components/archive/ArchiveCard'
import { tmdbPosterProps } from '../../utils/display'
import { useMyList } from './myListStore'
import { useRealm } from './realmContext'

export default function TitleCard({ item, isCompact }) {
  const { Emblem, Filigree, STATUS_CONFIG, typeColor } = useRealm()
  const status = useMyList().find(item.kind, item.id)?.status
  return (
    <ArchiveCard
      item={item} isCompact={isCompact} Emblem={Emblem} Filigree={Filigree}
      color={typeColor(item.typeKey)}
      poster={tmdbPosterProps(item.cover, '(max-width: 1023px) 30vw, 200px')}
      entryStatus={status} statusStyle={STATUS_CONFIG[status]}
    />
  )
}
