import { useMemo } from 'react'
import ExploreRail from '../../../components/dashboard/ExploreRail'
import { useExplorePicks } from '../../../hooks/useExplorePicks'
import { franchiseKeys, scoreWeight } from '../../../utils/explorePick'
import { useMyList } from '../myListStore'
import { itemKind } from '../../../utils/tmdbRules'
import { useRail } from './dramaRails'
import { RailError } from './RailStates'
import DramaCard from './DramaCard'
import { useRealm } from '../realmContext'

// ── 6. EXPLORE ────────────────────────────────────────────────────────────────
// Eight titles drawn from a broad pool (dramaRails.js, loadExplore), minus what
// Trending and Recently Released already show. The draw itself
// (utils/explorePick): no duplicates, one per franchise, nothing already in
// your list (or a new season of it), and no repeats on a refresh
// until the whole pool has been shown. It's kept for the tab, so coming
// back shows the same eight.
const exploreKeys   = m => franchiseKeys(m.name || m.title, m.original_name || m.original_title)
const exploreWeight = m => scoreWeight(m.vote_count >= 20 ? m.vote_average * 10 : null)

export default function ExploreSection({ dramas, listReady, isCompact }) {
  const { rails, short, words } = useRealm()
  const { find } = useMyList()
  const rail = useRail(rails.loadExplore)
  // What you have already (by kind: a film can share a series' id)
  const exclude = useMemo(() => new Set(rail.items.filter(m => find(itemKind(m), m.id)).map(m => m.id)), [rail.items, find])
  const avoidKeys = useMemo(() => new Set(dramas.flatMap(d => franchiseKeys(d.title))), [dramas])
  const explore = useExplorePicks({
    pool: rail.loading || rail.error ? null : rail.items,
    // Waits for your list, so the first draw already leaves it out
    ready: listReady,
    memoryKey: `${short}:explore`,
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
      refreshLabel={words.refresh}
      renderItem={item => <DramaCard key={item.id} item={item} isCompact={isCompact} />}
      memoryKey="explore"
      isCompact={isCompact}
    />
  )
}
