// Valhalla's Archive: the shared page with AniList's manga and this realm's
// colours, ornaments and list.
import Archive from '../../components/archive/ArchivePage'
import { useAuth } from '../../context/AuthContext'
import { C } from './theme'
import { ShieldEmblem, RuneStone, KnotRule, Filigree } from './ornaments'
import { useMangaList } from './listCache'
import { source } from './catalogue'
import TitleCard from './TitleCard'

export default function ArchivePage() {
  // The reader's list, for the "in my list" chips
  const { user, loading } = useAuth()
  useMangaList(user, loading)
  return <Archive realm="manga" name="Valhalla" C={C} source={source} Card={TitleCard} ornaments={{ Emblem: ShieldEmblem, RuneStone, KnotRule, Filigree }} />
}
