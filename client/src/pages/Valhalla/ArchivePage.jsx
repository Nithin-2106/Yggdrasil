// Valhalla's Archive: the shared page with AniList's manga and this realm's
// colours and ornaments.
import Archive from '../../components/archive/ArchivePage'
import { C } from './theme'
import { ShieldEmblem, RuneStone, KnotRule, Filigree } from './ornaments'
import { source } from './catalogue'
import TitleCard from './TitleCard'

export default function ArchivePage() {
  return <Archive realm="manga" name="Valhalla" C={C} source={source} Card={TitleCard} ornaments={{ Emblem: ShieldEmblem, RuneStone, KnotRule, Filigree }} />
}
