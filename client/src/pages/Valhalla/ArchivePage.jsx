// Valhalla's Archive: the shared page with AniList's manga and this realm's
// colours, ornaments and list.
import Archive from '../../components/archive/ArchivePage'
import ArchiveCard from '../../components/archive/ArchiveCard'
import { createAnilistSource } from '../../components/archive/anilistSource'
import { useAuth } from '../../context/AuthContext'
import { detectMangaType } from '../../utils/anilistSearch'
import { anilistPosterProps } from '../../utils/display'
import { C, TYPE_COLOR } from './theme'
import { ShieldEmblem, RuneStone, KnotRule, Filigree } from './ornaments'
import { infoPath } from './links'
import { useMangaList } from './listCache'
import { useListEntry } from './listIndex'
import { STATUS_CONFIG } from './entryStatus'

const source = createAnilistSource({
  mediaType: 'MANGA',
  types: [
    { value: 'all',    label: 'All' },
    { value: 'manga',  label: 'Manga',  filter: { country: 'JP' } },
    { value: 'manhwa', label: 'Manhwa', filter: { country: 'KR' } },
    { value: 'manhua', label: 'Manhua', filter: { country: 'CN' } },
  ],
  typeOf: detectMangaType,
  hrefOf: infoPath,
})

function Card({ item, isCompact }) {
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

export default function ArchivePage() {
  // The reader's list, for the "in my list" chips
  const { user, loading } = useAuth()
  useMangaList(user, loading)
  return <Archive realm="manga" name="Valhalla" C={C} source={source} Card={Card} ornaments={{ Emblem: ShieldEmblem, RuneStone, KnotRule, Filigree }} />
}
