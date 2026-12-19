import { useMemo } from 'react'
import ExploreRail from '../../../components/dashboard/ExploreRail'
import { SectionHeader } from '../../../components/dashboard/DashUI'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { useExplorePicks } from '../../../hooks/useExplorePicks'
import { franchiseKeys, scoreWeight } from '../../../utils/explorePick'
import MangaCard from './MangaCard'
import { RailError } from './Rails'

// ── 6. EXPLORE ────────────────────────────────────────────────────────────────
// Eight titles drawn from the bundle's broad Explore pool (see
// utils/explorePick): no duplicates or adult titles, one per franchise,
// nothing already in your list (or a sequel of it), and no repeats on
// "Cast the Runes" until the whole pool has been shown. The draw is kept
// for the tab, so coming back to the Dashboard shows the same eight.
const exploreKeys   = m => franchiseKeys(m.title?.english, m.title?.romaji)
const exploreWeight = m => scoreWeight(m.averageScore)

export default function ExploreSection({ dash, manga, listReady, isCompact }) {
  const exclude   = useMemo(() => new Set(manga.map(e => Number(e.anilistId)).filter(Boolean)), [manga])
  const avoidKeys = useMemo(() => new Set(manga.flatMap(e => franchiseKeys(e.title))), [manga])
  const explore = useExplorePicks({
    pool: dash.data?.explore || null,
    // Waits for your list, so the first draw already leaves it out
    ready: listReady,
    memoryKey: 'val:explore',
    exclude,
    avoidKeys,
    keysOf: exploreKeys,
    weightOf: exploreWeight,
  })
  return (
    <ExploreRail
      explore={explore}
      loading={dash.loading || (!!dash.data && !explore.ready)}
      failed={dash.error && (
        <section style={sectionGap(isCompact)}>
          <SectionHeader title="Explore" rune="ᚱ" isCompact={isCompact} />
          <RailError onRetry={dash.retry} />
        </section>
      )}
      refreshLabel="Cast the Runes"
      renderItem={item => <MangaCard key={item.id} item={item} isCompact={isCompact} />}
      memoryKey="explore"
      isCompact={isCompact}
    />
  )
}
