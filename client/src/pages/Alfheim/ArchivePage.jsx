// Alfheim's Archive: the shared page with AniList's anime and this realm's
// colours, ornaments and list.
import Archive from '../../components/archive/ArchivePage'
import { C } from './theme'
import { ElvenStar, RuneStone, KnotRule, Filigree } from './ornaments'
import { source } from './catalogue'
import TitleCard from './TitleCard'

export default function ArchivePage() {
  return <Archive realm="anime" name="Alfheim" C={C} source={source} Card={TitleCard} ornaments={{ Emblem: ElvenStar, RuneStone, KnotRule, Filigree }} />
}
