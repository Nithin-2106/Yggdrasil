// Trending and Recently Released: two rails from the Dashboard's single
// AniList request (see useDashboardRails), and the loading / failure state
// they share with Because You Liked and Explore.
import { SectionHeader, HorizontalScroll, RailSkeleton, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { InlineError, BusyNote } from '../feedback'
import AnimeCard from './AnimeCard'

// Number of items pulled for the horizontal-scroll rails.
const TRENDING_COUNT = 45
const SEASONAL_COUNT = 45

// Loading and failure states shared by the AniList rails. A failed rail
// keeps its place with a small Retry instead of vanishing.
export function RailFallback({ title, rune, rails, isCompact, showBusy = false }) {
  return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title={title} rune={rune} isCompact={isCompact} />
      {rails.error ? (
        <InlineError message="Couldn’t load this from AniList." onRetry={rails.retry} />
      ) : (
        <>
          {showBusy && <BusyNote style={{ marginBottom: 12 }} />}
          <RailSkeleton isCompact={isCompact} />
        </>
      )}
    </section>
  )
}

// ── 2. TRENDING ───────────────────────────────────────────────────────────────
export function TrendingSection({ rails, isCompact }) {
  if (rails.loading || rails.error) {
    // The busy note sits on the first rail; all three share one request
    return <RailFallback title="Trending Now" rune="ᚦ" rails={rails} isCompact={isCompact} showBusy />
  }

  const items = (rails.data?.trending || []).slice(0, TRENDING_COUNT)
  if (!items.length) return null

  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Trending Now" rune="ᚦ" count={items.length} isCompact={isCompact} right={<SeeAllLink to="/alfheim?page=Archive&tab=trending" label="See all trending anime" />} />
      <HorizontalScroll memoryKey="trending" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 5. RECENTLY RELEASED ─────────────────────────────────────────────────────
// Current-season airing anime, sorted by popularity. AniList's
// season/seasonYear filter is accurate server-side, so no pooling is needed.
export function RecentlyReleasedSection({ rails, isCompact }) {
  if (rails.loading || rails.error) {
    return <RailFallback title="Recently Released" rune="ᚾ" rails={rails} isCompact={isCompact} />
  }

  const items = (rails.data?.seasonal || []).slice(0, SEASONAL_COUNT)
  if (!items.length) return null

  return (
    <section className="alf-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Recently Released" rune="ᚾ" count={items.length} isCompact={isCompact} right={<SeeAllLink to="/alfheim?page=Archive&tab=recent" label="See all recently released anime" />} />
      <HorizontalScroll memoryKey="recent" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <AnimeCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}
