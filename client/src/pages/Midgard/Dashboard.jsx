// Midgard's Dashboard: the same blueprint as Alfheim's and Valhalla's (only
// the realm's colours and wording differ), built from the shared pieces in
// components/dashboard (themed by ./dashboard/theme) and Midgard's own
// sections in ./dashboard.
import { useState, useCallback } from 'react'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { DashThemeContext } from '../../components/dashboard/dashTheme'
import { SectionHeader } from '../../components/dashboard/DashUI'
import EntryModal from './EntryModal'
import { useMyList } from './myListStore'
import DashHero from './DashHero'
import ComingSoon from './ComingSoon'
import { MID_DASH } from './dashboard/theme'
import { loadTrending } from './dashboard/dramaRails'
import { useAiring } from './dashboard/useAiring'
import { InlineError } from './dashboard/RailStates'
import SignInNote from './dashboard/SignInNote'
import StatsRow from './dashboard/StatsRow'
import { TrendingSection, RecentlyReleasedSection } from './dashboard/Rails'
import CurrentlyWatchingSection from './dashboard/WatchingSection'
import ThisWeekSection from './dashboard/ThisWeekSection'
import Top10Section from './dashboard/Top10Section'
import BecauseYouLikedSection from './dashboard/BecauseYouLikedSection'
import ExploreSection from './dashboard/ExploreSection'
import RecentlyAddedSection from './dashboard/RecentlyAddedSection'

export default function Dashboard({ isCompact = false }) {
  usePageTitle('Midgard')
  const { user, loading: authLoading } = useAuth()
  // The realm's shared list (fetched once by the Midgard shell)
  const myList    = useMyList()
  const dramas    = myList.entries
  const loading   = myList.loading
  const listError = myList.error
  const retryList = myList.retry
  const listReady = myList.ready && !!user
  const airing    = useAiring(dramas, listReady)

  // Entries without a TMDB link can't open the Info page, so they open the
  // editor here; the modal updates the shared list itself.
  const [editing, setEditing] = useState(null)
  const closeEdit = useCallback(() => setEditing(null), [])
  const handleSaved = () => setEditing(null)
  const handleDeleted = () => setEditing(null)

  return (
    <DashThemeContext.Provider value={MID_DASH}>
      <div style={{ width: '100%', minWidth: 0 }}>
        {/* Spotlight: this week's trending dramas (same cached request as the rail) */}
        <DashHero load={loadTrending} isCompact={isCompact} />
        {/* Stats render while loading (zeros fill in); a failed load shows an
            error with Retry instead of misleading zero counts. */}
        {listError ? (
          <div className="mid-section" style={{ marginBottom: isCompact ? 40 : 60 }}>
            <InlineError text="Couldn’t load your list, so your stats and Currently Watching are hidden." onRetry={retryList} isCompact={isCompact} />
          </div>
        ) : !authLoading && !user ? (
          // Signed out: no list, so no row of zeros
          <div className="mid-section" style={{ marginBottom: isCompact ? 40 : 60 }}>
            <SignInNote text="Sign in to see your drama stats here." isCompact={isCompact} />
          </div>
        ) : (
          <StatsRow dramas={dramas} loading={loading || authLoading} isCompact={isCompact} />
        )}
        <TrendingSection isCompact={isCompact} />
        {listReady && <CurrentlyWatchingSection dramas={dramas} airing={airing} onEdit={setEditing} isCompact={isCompact} />}
        {listReady && <ThisWeekSection dramas={dramas} airing={airing} isCompact={isCompact} />}
        <Top10Section isCompact={isCompact} />
        {listReady && <BecauseYouLikedSection dramas={dramas} isCompact={isCompact} />}
        <RecentlyReleasedSection isCompact={isCompact} />
        <ComingSoon isCompact={isCompact} Header={SectionHeader} />
        <ExploreSection dramas={dramas} listReady={!authLoading && (!user || !loading)} isCompact={isCompact} />
        {/* Recently Added — uses the shared list, no extra API call */}
        {listReady && <RecentlyAddedSection dramas={dramas} onEdit={setEditing} isCompact={isCompact} />}
        {editing && (
          <EntryModal
            key={editing._id}
            tmdbData={null}
            existingEntry={myList.resolve(editing)}
            onClose={closeEdit}
            onSaved={handleSaved}
            onDeleted={handleDeleted}
            isCompact={isCompact}
          />
        )}
      </div>
    </DashThemeContext.Provider>
  )
}
