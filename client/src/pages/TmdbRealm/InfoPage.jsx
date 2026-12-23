// One drama or film: the hero, then trailers, review, synopsis, where to
// watch, overview, the saga, episodes, history, cast, images and
// recommendations. The pieces live in ./info/.
import { useIsCompact } from '../../hooks/useMediaQuery'
import EntryModal from './EntryModal'
import EntryHistory from '../../components/EntryHistory'
import WhereToWatch from '../../components/WhereToWatch'
import DramaFranchise from './DramaFranchise'
import EpisodeList from './EpisodeList'
import InfoRecommendations from './InfoRecommendations'
import { isValidTmdbId, playableVideos, isTrailer } from './info/infoData'
import { Spinner, SectionDivider } from './info/ui'
import { useInfoPage } from './info/useInfoPage'
import InfoLoadFailed from './info/InfoLoadFailed'
import InfoHero from './info/InfoHero'
import TrailerSection from './info/TrailerSection'
import OverviewSection from './info/OverviewSection'
import { ReviewSection, SynopsisSection, CastSection, ImagesSection } from './info/sections'
import { useRealm } from './realmContext'
import { FONT } from './fonts'

// ── Main InfoPage ─────────────────────────────────────────────────────────────
// The shell passes the TMDB id from the URL (?id=) and the kind (&kind=movie
// for a film; a series otherwise).
export default function InfoPage({ tmdbId, kind = 'tv', onBack }) {
  const { C, key: realmKey } = useRealm()
  const { statLabel } = useRealm().styles
  const validId = isValidTmdbId(tmdbId)
  const isFilm = kind === 'movie'
  const isCompact = useIsCompact()
  const info = useInfoPage({ tmdbId, kind, validId })
  const {
    myList, user, signIn, trailerSectionRef,
    data, credits, images, videos, keywords, loading, origSynopsis,
    entryKnown, myEntry, lookupFailed, retryLookup,
    showModal, modalEntry, openModal, closeModal, handleConflict, handleSaved, handleDeleted,
    showTrailers, toggleTrailers,
  } = info

  if (!validId || (!loading && !data)) return (
    <InfoLoadFailed info={info} tmdbId={tmdbId} kind={kind} validId={validId} isFilm={isFilm} onBack={onBack} isCompact={isCompact} />
  )

  if (loading) return <Spinner isCompact={isCompact} />

  // ── Derived values ──────────────────────────────────────────────────────────
  const runtime      = isFilm ? null : data.episode_run_time?.[0]
  const cast         = credits?.cast || []
  const recommendations = data.recommendations?.results || []
  const backdrops    = images?.backdrops || []
  const posters      = images?.posters   || []
  const videoList    = playableVideos(videos?.results)
  // The Trailers button only appears when TMDB lists a trailer or teaser
  const trailerCount = videoList.filter(isTrailer).length

  const sectionStyle = { marginBottom: isCompact ? 44 : 60 }
  const subLabel = { ...statLabel, marginBottom: 12, display: 'flex', gap: 6, alignItems: 'center' }

  return (
    <div style={{ animation: 'fadeIn .45s ease' }}>
      <style>{'.mid-info-slot:empty { display: none; }'}</style>
      {/* Back button */}
      <div style={{ marginBottom: 26 }}>
        <button
          type="button"
          onClick={onBack}
          style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em', color: C.textMuted, background: `rgba(${C.rgb.panel},0.6)`, border: '1px solid rgba(255,255,255,0.08)', borderRadius: 999, cursor: 'pointer', padding: '0 18px 0 14px', minHeight: isCompact ? 44 : 38, display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all .2s' }}
          onMouseEnter={(e) => { e.currentTarget.style.color = C.gold; e.currentTarget.style.borderColor = C.borderGold }}
          onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          BACK
        </button>
      </div>

      {/* Hero — layered: TMDB backdrop, night-sea wash, then poster + details */}
      <InfoHero
        data={data} credits={credits} isFilm={isFilm} isCompact={isCompact}
        runtime={runtime} videoCount={videoList.length} trailerCount={trailerCount}
        myEntry={myEntry} entryKnown={entryKnown} lookupFailed={lookupFailed} retryLookup={retryLookup} user={user} signIn={signIn} openModal={openModal}
        showTrailers={showTrailers} toggleTrailers={toggleTrailers}
      />

      {/* Trailers */}
      {showTrailers && trailerCount > 0 && (
        <section ref={trailerSectionRef} className="mid-section" style={{ ...sectionStyle, scrollMarginTop: 'calc(84px + env(safe-area-inset-top, 0px))' }}>
          <SectionDivider title="Trailers" rune="ᛉ" right={`${videoList.length} available`} />
          <TrailerSection videos={videos?.results} isCompact={isCompact} />
        </section>
      )}

      {/* My Review */}
      {myEntry?.review && <ReviewSection review={myEntry.review} isCompact={isCompact} sectionStyle={sectionStyle} />}

      {/* Synopsis */}
      <SynopsisSection data={data} origSynopsis={origSynopsis} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Where to watch (TMDB watch providers, by country) */}
      <div className="mid-info-slot" style={sectionStyle}>
        <WhereToWatch theme={C} tmdb={{ kind: isFilm ? 'movie' : 'tv', id: data.id }} verb="Watch" />
      </div>

      {/* Overview */}
      <OverviewSection
        data={data} isFilm={isFilm} runtime={runtime} keywords={keywords} myEntry={myEntry}
        isCompact={isCompact} sectionStyle={sectionStyle} subLabel={subLabel}
      />

      {/* The whole saga: a film's collection, or a series' seasons */}
      <div className="mid-info-slot" style={sectionStyle}>
        <DramaFranchise
          data={data}
          kind={isFilm ? 'movie' : 'tv'}
          entry={myEntry}
          signedIn={!!user}
          findEntry={myList.find}
        />
      </div>

      {/* Episodes, season by season (series only) */}
      {!isFilm && (
        <div className="mid-info-slot" style={sectionStyle}>
          <EpisodeList tvId={data.id} seasons={data.seasons || []} entry={myEntry} isCompact={isCompact} />
        </div>
      )}

      {/* Your history with this title (in your list only) */}
      {myEntry?._id && (
        <div className="mid-info-slot" style={sectionStyle}>
          <EntryHistory realm={realmKey} entryId={myEntry._id} theme={C} />
        </div>
      )}

      {/* Cast */}
      {cast.length > 0 && <CastSection cast={cast} isCompact={isCompact} sectionStyle={sectionStyle} />}

      {/* Images */}
      {(backdrops.length > 0 || posters.length > 0) && (
        <ImagesSection backdrops={backdrops} posters={posters} isCompact={isCompact} sectionStyle={sectionStyle} subLabel={subLabel} />
      )}

      {/* "If you liked this": TMDB's recommendations */}
      {recommendations.length > 0 && (
        <div className="mid-info-slot" style={sectionStyle}>
          <InfoRecommendations items={recommendations} kind={isFilm ? 'movie' : 'tv'} isCompact={isCompact} />
        </div>
      )}

      {/* Add/Edit modal */}
      {showModal && (
        <EntryModal
          key={modalEntry?._id || 'new'}
          tmdbData={data}
          existingEntry={myList.resolve(modalEntry)}
          kind={kind}
          onConflict={handleConflict}
          onClose={closeModal}
          onSaved={(saved) => handleSaved(saved, data.id)}
          onDeleted={handleDeleted}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
