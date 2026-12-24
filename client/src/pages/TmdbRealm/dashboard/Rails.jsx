// Trending This Week and Recently Released (loaders in ./dramaRails)
import { SectionHeader, HorizontalScroll, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { useRail } from './dramaRails'
import { RailLoading, RailError } from './RailStates'
import DramaCard from './DramaCard'
import { itemKey } from '../../../utils/tmdbRules'
import { useRealm } from '../realmContext'

// ── 2. TRENDING ───────────────────────────────────────────────────────────────
export function TrendingSection({ isCompact }) {
  const { rails, path, words } = useRealm()
  const { items, loading, error, retry } = useRail(rails.loadTrending)

  if (loading) return <RailLoading title="Trending This Week" rune="ᚦ" isCompact={isCompact} />
  if (error) return <RailError title="Trending This Week" rune="ᚦ" onRetry={retry} isCompact={isCompact} />

  if (!items.length) return null

  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Trending This Week" rune="ᚦ" count={items.length} isCompact={isCompact} right={<SeeAllLink to={`${path}?page=Archive&tab=trending`} label={`See all trending ${words.all}`} />} />
      <HorizontalScroll memoryKey="trending" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <DramaCard key={itemKey(item)} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 5. RECENTLY RELEASED ──────────────────────────────────────────────────────
export function RecentlyReleasedSection({ isCompact }) {
  const { rails, path, words } = useRealm()
  const { items, loading, error, retry } = useRail(rails.loadRecentlyReleased)

  if (loading) return <RailLoading title="Recently Released" rune="ᚾ" isCompact={isCompact} />
  if (error) return <RailError title="Recently Released" rune="ᚾ" onRetry={retry} isCompact={isCompact} />

  if (!items.length) return null

  return (
    <section className="mid-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Released" rune="ᚾ" count={items.length} isCompact={isCompact} right={<SeeAllLink to={`${path}?page=Archive&tab=recent`} label={`See all recently released ${words.all}`} />} />
      <HorizontalScroll memoryKey="recent" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <DramaCard key={itemKey(item)} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}
