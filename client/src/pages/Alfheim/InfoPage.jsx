// client/src/pages/Alfheim/InfoPage.jsx
// One anime's page. The pieces live in ./info: data hooks (useAnimeDetail,
// useOwnEntry), the hero, the overview, cards and small UI parts.
import { useState, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { detectAnimeFormat, getTitle } from '../../utils/anilistAnimeSearch'
import { C, FONT } from './theme'
import EntryModal from './EntryModal'
import { BusyNote } from './feedback'
import { useAnimeList } from './listStore'
import EntryHistory from '../../components/EntryHistory'
import { AniListFranchise } from '../../components/Franchise'
import { useInfoExtras } from './useAlfheimExtras'
import { EpisodeList, CommunityRecs } from './InfoExtras'
import { cleanDescription, pickStaff, orderCharacters } from './info/infoUtil'
import { SectionDivider, Panel, Spinner, TrailerSection } from './info/ui'
import { CharacterCard, StaffCard, RelationCard } from './info/cards'
import { useAnimeDetail } from './info/useAnimeDetail'
import { useOwnEntry } from './info/useOwnEntry'
import InfoFailure from './info/InfoFailure'
import InfoHero from './info/InfoHero'
import OverviewSection from './info/OverviewSection'

// ── Main InfoPage ─────────────────────────────────────────────────────────────
export default function InfoPage({ anilistId, onBack }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading: authLoading } = useAuth()
  const isCompact = useIsCompact()
  // The realm's list (for the franchise view's "in your list" marks)
  const realmList = useAnimeList()
  const listEntries = realmList.status === 'ready' ? realmList.entries : undefined
  // Episodes, community recommendations and voice actor links: one more
  // request, made alongside the title's own
  const extras = useInfoExtras(/^[1-9]\d*$/.test(anilistId || '') ? anilistId : null)

  // ?id= must be a positive whole number; anything else (missing, "abc",
  // "0") goes straight to the error state instead of loading forever
  const validId = /^[1-9]\d*$/.test(anilistId || '')

  const { data, loading, retry } = useAnimeDetail(anilistId, validId)
  // The open form, with the entry captured when it was opened: the live
  // entry goes null if the session ends, and the form must not lose what
  // was typed (or vanish) when it does
  const [modal,        setModal]        = useState(null)
  const [showAllCast,  setShowAllCast]  = useState(false)
  const [synopsisOpen, setSynopsisOpen] = useState(false)

  // The user's own entry for this title (until the check has finished the
  // page shows neither "Add" nor the entry)
  const { existing, existingReady, lookupFailed, setExisting, fetchExisting, retryLookup } =
    useOwnEntry({ user, authLoading, anilistId, validId })

  usePageTitle(data ? `${getTitle(data)} · Alfheim` : 'Alfheim')

  const closeModal = useCallback(() => setModal(null), [])
  const openModal  = () => setModal({ entry: existing })
  const signIn = () => navigate('/profile', { state: { from: location.pathname + location.search } })

  // Use the saved entry the API sends back; refetch only when it doesn't
  const handleSaved = saved => {
    setModal(null)
    if (saved && saved._id) setExisting(saved)
    else fetchExisting()
  }
  const handleDeleted = () => { setModal(null); setExisting(null) }

  // Keyed by the entry captured on open, so live changes never remount it
  const entryModal = modal && (
    <EntryModal
      key={modal.entry?._id ?? 'new'}
      animeData={data}
      existingEntry={modal.entry}
      onClose={closeModal}
      onSaved={handleSaved}
      onDeleted={handleDeleted}
      // Saving as new hit "already in your list": the modal switches to
      // the stored entry and the page follows it
      onFoundExisting={setExisting}
      isCompact={isCompact}
    />
  )

  if (loading) return (
    <>
      <BusyNote style={{ marginBottom: 18 }} />
      <Spinner isCompact={isCompact} />
    </>
  )

  if (!data) return (
    <InfoFailure validId={validId} existing={existing} onBack={onBack} onRetry={retry} onEdit={openModal}>
      {entryModal}
    </InfoFailure>
  )

  // ── Derived values ──────────────────────────────────────────────────────────
  const format       = detectAnimeFormat(data)
  const synopsis     = cleanDescription(data.description)
  const longSynopsis = synopsis.length > 700

  const staffEdges    = pickStaff(data)
  const charEdges     = orderCharacters(data)
  const relationEdges = data.relations?.edges || []

  const gridCols   = `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`

  const sectionStyle = { marginBottom: isCompact ? 44 : 60 }

  return (
    <div style={{ animation: 'fadeIn .45s ease' }}>
      {/* Back button */}
      <div style={{ marginBottom: 26 }}>
        <button
          type="button"
          onClick={onBack}
          style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em', color: C.textMuted, background: 'rgba(14,21,38,0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 999, cursor: 'pointer', padding: '0 18px 0 14px', minHeight: isCompact ? 44 : 38, display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all .2s' }}
          onMouseEnter={(e) => { e.currentTarget.style.color = C.gold; e.currentTarget.style.borderColor = C.borderGold }}
          onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          BACK
        </button>
      </div>

      <InfoHero
        data={data}
        anilistId={anilistId}
        existing={existing}
        existingReady={existingReady}
        lookupFailed={lookupFailed}
        onRetryLookup={retryLookup}
        onAction={() => { if (!user) { signIn(); return } openModal() }}
        isCompact={isCompact}
      />

      {/* Trailer */}
      {data.trailer?.id && data.trailer.site === 'youtube' && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Trailer" rune="ᛉ" />
          <TrailerSection trailer={data.trailer} isCompact={isCompact} />
        </section>
      )}

      {/* My Review */}
      {existing?.review && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="My Review" rune="ᚾ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <span aria-hidden="true" style={{ position: 'absolute', top: -6, left: 18, fontFamily: FONT.story, fontSize: 70, lineHeight: 1, color: C.gold, opacity: .35 }}>“</span>
            <p style={{ fontSize: 18, color: C.text, lineHeight: 1.7, margin: 0, fontStyle: 'italic', fontFamily: FONT.story, whiteSpace: 'pre-line' }}>
              {existing.review}
            </p>
          </Panel>
        </section>
      )}

      {/* Synopsis */}
      {synopsis && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Synopsis" rune="ᛊ" />
          <Panel style={{ padding: isCompact ? '22px 22px' : '28px 34px' }}>
            <p style={{
              fontSize: 15.5, color: C.textMuted, lineHeight: 1.9, margin: 0, whiteSpace: 'pre-line', maxWidth: '78ch',
              ...(longSynopsis && !synopsisOpen ? { display: '-webkit-box', WebkitLineClamp: 7, WebkitBoxOrient: 'vertical', overflow: 'hidden' } : {}),
            }}>
              {synopsis}
            </p>
            {longSynopsis && (
              <button type="button" onClick={() => setSynopsisOpen(o => !o)}
                style={{ marginTop: 14, fontFamily: FONT.display, fontSize: 10.5, fontWeight: 600, letterSpacing: '0.2em', color: C.gold, background: 'none', border: 'none', cursor: 'pointer', padding: '6px 0', minHeight: isCompact ? 44 : 'auto' }}>
                {synopsisOpen ? 'SHOW LESS ▲' : 'READ THE FULL TALE ▼'}
              </button>
            )}
          </Panel>
        </section>
      )}

      <OverviewSection data={data} format={format} existing={existing} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Episodes: aired, upcoming (the next one marked), streaming links */}
      <EpisodeList extras={extras} sectionStyle={sectionStyle} />

      {/* Your history with this title (only when it's in your list) */}
      {existing?._id && (
        <div className="alf-section alf-info-slot" style={sectionStyle}>
          <EntryHistory realm="anime" entryId={existing._id} theme={C} />
        </div>
      )}

      {/* The whole franchise, in watch order */}
      <div className="alf-section alf-info-slot" style={sectionStyle}>
        <AniListFranchise
          realm="anime"
          anilistId={Number(anilistId)}
          theme={C}
          signedIn={!!user}
          {...(listEntries ? { entries: listEntries } : {})}
        />
      </div>

      {/* Staff */}
      {staffEdges.length > 0 && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Staff" rune="ᚾ" right={`${staffEdges.length} listed`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {staffEdges.map((edge, i) => <StaffCard key={i} edge={edge} />)}
          </div>
        </section>
      )}

      {/* Characters */}
      {charEdges.length > 0 && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Characters" rune="ᛈ" right={`${charEdges.length} listed`} />
          <div style={{ display: 'grid', gridTemplateColumns: gridCols, gap: '18px 14px' }}>
            {(showAllCast ? charEdges : charEdges.slice(0, 12)).map((edge, i) => (
              <CharacterCard key={i} edge={edge} vaId={extras.data?.vaByChar?.[edge.node?.id]} />
            ))}
          </div>
          {charEdges.length > 12 && (
            <button
              type="button"
              onClick={() => setShowAllCast((s) => !s)}
              style={{ marginTop: 24, fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.2em', color: C.primary, background: C.primarySoft, border: `1px solid ${C.primary}44`, borderRadius: 999, padding: '0 26px', minHeight: 42, cursor: 'pointer', transition: 'all .2s' }}
              onMouseEnter={(e) => { e.currentTarget.style.borderColor = C.primary }}
              onMouseLeave={(e) => { e.currentTarget.style.borderColor = C.primary + '44' }}
            >{showAllCast ? '▲ Show Less' : `▼ Show All ${charEdges.length} Characters`}</button>
          )}
        </section>
      )}

      {/* Relations */}
      {relationEdges.length > 0 && (
        <section className="alf-section" style={sectionStyle}>
          <SectionDivider title="Related Titles" rune="ᚦ" right={`${relationEdges.length} related`} />
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', justifyContent: isCompact ? 'center' : 'flex-start' }}>
            {relationEdges.map((edge, i) => <RelationCard key={i} edge={edge} />)}
          </div>
        </section>
      )}

      {/* What AniList members recommend alongside this title */}
      <CommunityRecs extras={extras} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Add/Edit modal */}
      {entryModal}
    </div>
  )
}
