// A title's card in the realm's Archive
import ArchiveCard from '../../components/archive/ArchiveCard'
import { tmdbPosterProps } from '../../utils/display'
import { useRealm } from './realmContext'

export default function TitleCard({ item, isCompact }) {
  const { Emblem, Filigree, typeColor } = useRealm()
  return (
    <ArchiveCard
      item={item} isCompact={isCompact} Emblem={Emblem} Filigree={Filigree}
      color={typeColor(item.typeKey)}
      poster={tmdbPosterProps(item.cover, '(max-width: 1023px) 30vw, 200px')}
    />
  )
}
