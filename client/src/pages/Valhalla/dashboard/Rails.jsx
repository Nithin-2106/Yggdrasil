// Trending and New Manhwa: two rails from the Dashboard's single AniList
// request (useDashboardData), and the failure notice the AniList rails share.
import { SectionHeader, HorizontalScroll, RailSkeleton, SeeAllLink } from '../../../components/dashboard/DashUI'
import { sectionGap } from '../../../components/dashboard/dashKit'
import { ErrorNotice, AniListBusyNote } from '../StatusNotes'
import MangaCard from './MangaCard'

// Number of items pulled for the horizontal-scroll rails.
const TRENDING_COUNT = 45
const RELEASED_COUNT = 45

// Shown in place of a rail whose AniList data failed, so the rail doesn't
// silently vanish.
export function RailError({ onRetry }) {
  return <ErrorNotice compact message="Couldn't load this rail from AniList." onRetry={onRetry} />
}

// ── 2. TRENDING ───────────────────────────────────────────────────────────────
// Manhwa + manhua only (the header says so). Comes from the Dashboard's
// single AniList request (fetchMangaDashboard), which filters by country on
// AniList's side.
export function TrendingSection({ dash, isCompact }) {
  const items = (dash.data?.trending || []).slice(0, TRENDING_COUNT)

  // The busy note sits on the first rail; all three share one request
  if (dash.loading || dash.error) return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title="Trending Manhwa & Manhua" rune="ᚦ" isCompact={isCompact} />
      {dash.error ? <RailError onRetry={dash.retry} /> : (
        <>
          <AniListBusyNote style={{ marginBottom: 12 }} />
          <RailSkeleton isCompact={isCompact} />
        </>
      )}
    </section>
  )

  if (!items.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="Trending Manhwa & Manhua" rune="ᚦ" count={items.length} isCompact={isCompact} right={<SeeAllLink to="/valhalla?page=Browse&sort=trending" label="See all trending manga" />} />
      <HorizontalScroll memoryKey="trending" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <MangaCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}

// ── 5. RECENTLY RELEASED ──────────────────────────────────────────────────────
// Manhwa only (headed "New Manhwa"), newest start dates first; titles that
// haven't started yet are excluded on AniList's side. Shares the Dashboard's
// single request.
export function RecentlyReleasedSection({ dash, isCompact }) {
  const items = (dash.data?.recent || []).slice(0, RELEASED_COUNT)

  if (dash.loading || dash.error) return (
    <section style={sectionGap(isCompact)}>
      <SectionHeader title="New Manhwa" rune="ᚾ" isCompact={isCompact} />
      {dash.error ? <RailError onRetry={dash.retry} /> : <RailSkeleton isCompact={isCompact} />}
    </section>
  )

  if (!items.length) return null

  return (
    <section className="val-section" style={sectionGap(isCompact)}>
      <SectionHeader title="New Manhwa" rune="ᚾ" count={items.length} isCompact={isCompact} right={<SeeAllLink to="/valhalla?page=Browse&sort=recent&type=manhwa" label="See all new manhwa" />} />
      <HorizontalScroll memoryKey="new-manhwa" isCompact={isCompact} gap={isCompact ? '10px' : '16px'}>
        {items.map(item => <MangaCard key={item.id} item={item} isCompact={isCompact} />)}
      </HorizontalScroll>
    </section>
  )
}
