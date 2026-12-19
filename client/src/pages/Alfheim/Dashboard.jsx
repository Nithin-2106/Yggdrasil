// Alfheim's Dashboard: the same blueprint as Valhalla's and Midgard's, built
// from the shared pieces in components/dashboard (themed by ./dashboard/theme)
// and Alfheim's own sections in ./dashboard.
import { usePageTitle } from '../../hooks/usePageTitle'
import { DashThemeContext } from '../../components/dashboard/dashTheme'
import { SectionHeader } from '../../components/dashboard/DashUI'
import { ErrorNotice } from './feedback'
import { useAnimeList } from './listStore'
import { DashboardSpotlight, ComingSoonSection } from './DashboardHero'
import { useDashboardExtras } from './useAlfheimExtras'
import { ALF_DASH } from './dashboard/theme'
import { useDashboardRails, useAiring, useNow } from './dashboard/hooks'
import StatsRow from './dashboard/StatsRow'
import { TrendingSection, RecentlyReleasedSection } from './dashboard/Rails'
import CurrentlyWatchingSection from './dashboard/WatchingSection'
import ThisWeekSection from './dashboard/ThisWeekSection'
import Top10Section from './dashboard/Top10Section'
import RecommendationsSection from './dashboard/RecommendationsSection'
import ExploreSection from './dashboard/ExploreSection'
import RecentlyAddedSection from './dashboard/RecentlyAddedSection'

export default function Dashboard({ isCompact = false }) {
  usePageTitle('Alfheim')
  // The realm's shared copy of your list (quick changes anywhere show here)
  const list  = useAnimeList({ fresh: true })
  const rails = useDashboardRails()
  // The spotlight and Coming soon: one more AniList request, shared
  const extras = useDashboardExtras()
  const now   = useNow()

  const anime   = list.entries
  const loading = list.status === 'loading'
  const error   = list.status === 'error'
  const ready   = list.status === 'ready'
  const airing  = useAiring(anime, ready)

  return (
    <DashThemeContext.Provider value={ALF_DASH}>
      <div style={{ width: '100%', minWidth: 0 }}>
        <DashboardSpotlight extras={extras} />
        {/* A failed list load must not read as an empty list (all zeros) */}
        {error ? (
          <ErrorNotice
            message="Could not load your list, so your stats can’t be counted."
            onRetry={list.reload}
            compact={isCompact}
            style={{ marginBottom: isCompact ? 40 : 60 }}
          />
        ) : (
          <StatsRow anime={anime} isCompact={isCompact} loading={loading} />
        )}
        <TrendingSection rails={rails} isCompact={isCompact} />
        {!loading && !error && <CurrentlyWatchingSection anime={anime} isCompact={isCompact} airingMap={airing.map} now={now} signedIn={ready} />}
        {ready && <ThisWeekSection anime={anime} airing={airing} isCompact={isCompact} now={now} />}
        <Top10Section isCompact={isCompact} />
        <RecommendationsSection anime={anime} enabled={ready} isCompact={isCompact} />
        <RecentlyReleasedSection rails={rails} isCompact={isCompact} />
        <ComingSoonSection extras={extras} isCompact={isCompact} Header={SectionHeader} />
        <ExploreSection rails={rails} list={list} isCompact={isCompact} />
        {!loading && !error && <RecentlyAddedSection anime={anime} isCompact={isCompact} />}
      </div>
    </DashThemeContext.Provider>
  )
}
