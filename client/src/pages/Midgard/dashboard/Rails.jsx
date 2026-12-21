// Trending This Week and Recently Released (loaders in ./dramaRails)
import { SectionHeader, HorizontalScroll, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { useRail, loadTrending, loadRecentlyReleased } from './dramaRails'
import { RailLoading, RailError } from './RailStates'
import DramaCard from './DramaCard'

// ── 2. TRENDING ───────────────────────────────────────────────────────────────
export function TrendingSection({ isCompact }) {
  const { items, loading, error, retry } = useRail(loadTrending)

  if (loading) return <RailLoading title="Trending This Week" rune="ᚦ" isCompact={isCompact} />
  if (error) return <RailError title="Trending This Week" rune="ᚦ" onRetry={retry} isCompact={isCompact} />

  if (!items.length) return null

  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Trending This Week" rune="ᚦ" count={items.length} isCompact={isCompact} right={<SeeAllLink to="/midgard?page=Browse&sort=popularity" label="See all trending dramas" />} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <DramaCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 5. RECENTLY RELEASED ──────────────────────────────────────────────────────
export function RecentlyReleasedSection({ isCompact }) {
  const { items, loading, error, retry } = useRail(loadRecentlyReleased)

  if (loading) return <RailLoading title="Recently Released" rune="ᚾ" isCompact={isCompact} />
  if (error) return <RailError title="Recently Released" rune="ᚾ" onRetry={retry} isCompact={isCompact} />

  if (!items.length) return null

  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Released" rune="ᚾ" count={items.length} isCompact={isCompact} right={<SeeAllLink to="/midgard?page=Browse&sort=recent" label="See all recently released dramas" />} />
      <HorizontalScroll isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <DramaCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}
