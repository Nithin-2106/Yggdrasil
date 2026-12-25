import { useMemo } from 'react'
import ExploreRail from '../../../components/dashboard/ExploreRail'
import { useExplorePicks } from '../../../hooks/useExplorePicks'
import { franchiseKeys, scoreWeight } from '../../../utils/explorePick'
import AnimeCard from './AnimeCard'
import { RailFallback } from './Rails'

// ── 6. EXPLORE ────────────────────────────────────────────────────────────────
// Eight titles drawn from the bundle's broad Explore pool (see
// utils/explorePick): no duplicates or adult titles, one per franchise,
// nothing already in your list (or a sequel of it), and no repeats on
// "Cast the Runes" until the whole pool has been shown. The draw is kept
// for the tab, so coming back to the Dashboard shows the same eight.
const exploreKeys   = m => franchiseKeys(m.title?.english, m.title?.romaji)
const exploreWeight = m => scoreWeight(m.averageScore)

export default function ExploreSection({ rails, list, isCompact }) {
  // Shares the Dashboard's single AniList request with Trending and
  // Recently Released.
  const avoidKeys = useMemo(() => new Set(list.entries.flatMap(e => franchiseKeys(e.title))), [list.entries])
  const explore = useExplorePicks({
    pool: rails.data?.explore || null,
    // Waits for your list, so the first draw already leaves it out
    ready: list.status !== 'loading',
    memoryKey: 'alf:explore',
    exclude: list.byAnilistId,
    avoidKeys,
    keysOf: exploreKeys,
    weightOf: exploreWeight,
  })
  return (
    <ExploreRail
      explore={explore}
      loading={rails.loading || (!!rails.data && !explore.ready)}
      failed={rails.error && <RailFallback title="Explore" rune="ᚱ" rails={rails} isCompact={isCompact} />}
      refreshLabel="Cast the Runes"
      renderItem={item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />}
      memoryKey="explore"
      isCompact={isCompact}
    />
  )
}
