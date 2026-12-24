// A title's card in Alfheim's Archive and Search
import ArchiveCard from '../../components/archive/ArchiveCard'
import { anilistPosterProps } from '../../utils/display'
import { C, FORMAT_COLOR } from './theme'
import { ElvenStar, Filigree } from './ornaments'
import { useListStatus } from './listStore'
import { STATUS_CONFIG } from './entryShared'

export default function TitleCard({ item, isCompact }) {
  const status = useListStatus(item.id)
  return (
    <ArchiveCard
      item={item} isCompact={isCompact} Emblem={ElvenStar} Filigree={Filigree}
      color={FORMAT_COLOR[item.type] || C.primary}
      poster={anilistPosterProps(item.cover, '(max-width: 1023px) 30vw, 200px')}
      entryStatus={status} statusStyle={STATUS_CONFIG[status]}
    />
  )
}
