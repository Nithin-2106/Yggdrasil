// Alfheim's Archive: the shared page with AniList's anime and this realm's
// colours, ornaments and list.
import Archive from '../../components/archive/ArchivePage'
import ArchiveCard from '../../components/archive/ArchiveCard'
import { createAnilistSource } from '../../components/archive/anilistSource'
import { detectAnimeFormat } from '../../utils/anilistAnimeSearch'
import { anilistPosterProps } from '../../utils/display'
import { C, FORMAT_COLOR } from './theme'
import { ElvenStar, RuneStone, KnotRule, Filigree } from './ornaments'
import { infoTo } from './infoLink'
import { useListStatus } from './listStore'
import { STATUS_CONFIG } from './entryShared'

const source = createAnilistSource({
  mediaType: 'ANIME',
  types: [
    { value: 'all',     label: 'All' },
    { value: 'series',  label: 'Series',  filter: { formats: ['TV', 'TV_SHORT', 'ONA'] } },
    { value: 'movie',   label: 'Movie',   filter: { formats: ['MOVIE'] } },
    { value: 'ova',     label: 'OVA',     filter: { formats: ['OVA'] } },
    { value: 'special', label: 'Special', filter: { formats: ['SPECIAL'] } },
  ],
  typeOf: detectAnimeFormat,
  hrefOf: infoTo,
})

function Card({ item, isCompact }) {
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

export default function ArchivePage() {
  return <Archive realm="anime" name="Alfheim" C={C} source={source} Card={Card} ornaments={{ Emblem: ElvenStar, RuneStone, KnotRule, Filigree }} />
}
