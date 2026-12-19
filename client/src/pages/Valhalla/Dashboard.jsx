// Valhalla's Dashboard: the same blueprint as Alfheim's and Midgard's (only
// the realm's colours and wording differ), built from the shared pieces in
// components/dashboard (themed by ./dashboard/theme) and Valhalla's own
// sections in ./dashboard.
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { DashThemeContext } from '../../components/dashboard/dashTheme'
import { SectionHeader } from '../../components/dashboard/DashUI'
import { ErrorNotice } from './StatusNotes'
import { useMangaList } from './listCache'
import { HeroBanner, ComingSoon } from './DashboardExtras'
import { useDashExtras } from './useDashExtras'
import { VAL_DASH } from './dashboard/theme'
import { useDashboardData } from './dashboard/useDashboardData'
import StatsRow from './dashboard/StatsRow'
import { TrendingSection, RecentlyReleasedSection } from './dashboard/Rails'
import CurrentlyReadingSection from './dashboard/ReadingSection'
import Top10Section from './dashboard/Top10Section'
import BecauseYouLikedSection from './dashboard/BecauseYouLikedSection'
import ExploreSection from './dashboard/ExploreSection'
import RecentlyAddedSection from './dashboard/RecentlyAddedSection'

export default function Dashboard({ isCompact = false }) {
  usePageTitle('Valhalla')
  const { user, loading: authLoading } = useAuth()
  const dash = useDashboardData()
  // Spotlight and Coming soon: one more request, kept for a few hours
  const extras = useDashExtras()

  // The reader's list, shared with My List: the last copy shows at once and
  // is refreshed in the background. Signed out, there is nothing to fetch.
  const { manga, loading, error, retry: retryList } = useMangaList(user, authLoading)

  return (
    <DashThemeContext.Provider value={VAL_DASH}>
      <div style={{ width: '100%', minWidth: 0 }}>
        <HeroBanner extras={extras} isCompact={isCompact} />
        {/* A failed list load says so, rather than showing zeros */}
        {error ? (
          <ErrorNotice
            compact
            message="Couldn't load your list, so your stats aren't shown."
            onRetry={retryList}
            style={{ marginBottom: isCompact ? 40 : 60 }}
          />
        ) : (
          <StatsRow manga={manga} loading={loading} isCompact={isCompact} />
        )}
        <TrendingSection dash={dash} isCompact={isCompact} />
        {!loading && !error && <CurrentlyReadingSection manga={manga} isCompact={isCompact} signedIn={!!user} />}
        <Top10Section isCompact={isCompact} />
        {/* Signed out (or nothing rated 7+), this hides itself */}
        {user && !loading && !error && <BecauseYouLikedSection manga={manga} isCompact={isCompact} />}
        <RecentlyReleasedSection dash={dash} isCompact={isCompact} />
        <ComingSoon extras={extras} isCompact={isCompact} Header={SectionHeader} />
        <ExploreSection dash={dash} manga={manga} listReady={!authLoading && !loading} isCompact={isCompact} />
        {/* Recently Added — uses manga already fetched above, no extra API call */}
        {!loading && !error && <RecentlyAddedSection manga={manga} isCompact={isCompact} />}
      </div>
    </DashThemeContext.Provider>
  )
}
