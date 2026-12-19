import { useMemo } from 'react'
import ExploreRail from '../../../components/dashboard/ExploreRail'
import { useExplorePicks } from '../../../hooks/useExplorePicks'
import { franchiseKeys, scoreWeight } from '../../../utils/explorePick'
import { kindOf } from '../entryShared'
import { useRail, loadExplore } from './dramaRails'
import { RailError } from './RailStates'
import DramaCard from './DramaCard'

// ── 6. EXPLORE ────────────────────────────────────────────────────────────────
// Eight dramas drawn from a broad pool (dramaRails.loadExplore), minus what
// Trending and Recently Released already show. The draw itself
// (utils/explorePick): no duplicates, one per franchise, nothing already in
// your list (or a new season of it), and no repeats on "Cast the Nets"
// until the whole pool has been shown. It's kept for the tab, so coming
// back shows the same eight.
const exploreKeys   = m => franchiseKeys(m.name, m.original_name)
const exploreWeight = m => scoreWeight(m.vote_count >= 20 ? m.vote_average * 10 : null)

export default function ExploreSection({ dramas, listReady, isCompact }) {
  const rail = useRail(loadExplore)
  const exclude = useMemo(() => new Set(dramas.filter(d => kindOf(d) === 'tv' && d.tmdbId != null).map(d => Number(d.tmdbId))), [dramas])
  const avoidKeys = useMemo(() => new Set(dramas.flatMap(d => franchiseKeys(d.title))), [dramas])
  const explore = useExplorePicks({
    pool: rail.loading || rail.error ? null : rail.items,
    // Waits for your list, so the first draw already leaves it out
    ready: listReady,
    memoryKey: 'mid:explore',
    exclude,
    avoidKeys,
    keysOf: exploreKeys,
    weightOf: exploreWeight,
  })
  return (
    <ExploreRail
      explore={explore}
      loading={rail.loading || (!rail.error && !explore.ready)}
      failed={rail.error && <RailError title="Explore" rune="ᚱ" onRetry={rail.retry} isCompact={isCompact} />}
      refreshLabel="Cast the Nets"
      renderItem={item => <DramaCard key={item.id} item={item} isCompact={isCompact} />}
      isCompact={isCompact}
    />
  )
}
