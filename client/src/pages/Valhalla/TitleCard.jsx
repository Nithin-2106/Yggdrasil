// A title's card in Valhalla's Archive and Search
import ArchiveCard from '../../components/archive/ArchiveCard'
import { anilistPosterProps } from '../../utils/display'
import { C, TYPE_COLOR } from './theme'
import { ShieldEmblem, Filigree } from './ornaments'
import { useListEntry } from './listIndex'
import { STATUS_CONFIG } from './entryStatus'

export default function TitleCard({ item, isCompact }) {
  const status = useListEntry(item.id).entry?.status
  return (
    <ArchiveCard
      item={item} isCompact={isCompact} Emblem={ShieldEmblem} Filigree={Filigree}
      color={TYPE_COLOR[item.type] || C.primary}
      poster={anilistPosterProps(item.cover, '(max-width: 1023px) 30vw, 200px')}
      entryStatus={status} statusStyle={STATUS_CONFIG[status]}
    />
  )
}
