// client/src/pages/Valhalla/InfoPage.jsx
// One title's page: AniList details, the reader's own entry, the
// MangaUpdates ledger, history, franchise, staff, characters and
// recommendations. The parts live in ./info/.
import { useState, useEffect, useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { fetchMangaDetail, getTitle } from '../../utils/anilistSearch'
import { C, FONT } from './theme'
import EntryModal from './EntryModal'
import { AniListBusyNote } from './StatusNotes'
import EntryHistory from '../../components/EntryHistory'
import { AniListFranchise } from '../../components/Franchise'
import WhereToWatch from '../../components/WhereToWatch'
import { anilistLinks } from '../../utils/whereToWatch'
import CommunityRecs from './CommunityRecs'
import { cleanDescription } from './info/infoUtils'
import { Spinner } from './info/infoUi'
import ReleaseLedger from './info/ReleaseLedger'
import InfoHero from './info/InfoHero'
import InfoFailure from './info/InfoFailure'
import { MyReview, Synopsis, Overview, StaffSection, CharactersSection, RelationsSection } from './info/sections'
import { useInfoEntry } from './info/useInfoEntry'
import { useMangaList } from './listCache'

export default function InfoPage({ anilistId, onBack }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading: authLoading } = useAuth()
  const isCompact = useIsCompact()
  // Only a positive whole number is an AniList id; anything else (missing,
  // "abc") goes straight to the failed-to-load view instead of a skeleton
  // that never ends or a random title.
  const numericId = /^[1-9]\d{0,9}$/.test(String(anilistId ?? '')) ? Number(anilistId) : null

  const [data,         setData]         = useState(null)
  const [loading,      setLoading]      = useState(true)
  const [showModal,    setShowModal]    = useState(false)
  // The entry the form was opened with: kept as it was, so the form (and
  // what was typed) survives the session ending while it is open
  const [modalEntry,   setModalEntry]   = useState(null)
  const [attempt,      setAttempt]      = useState(0)

  // The reader's own entry for this title (see useInfoEntry)
  // Loads the shared list too, for a link opened straight to this page
  useMangaList(user, authLoading)
  const { existing, entryChecked, lookupFailed, setExisting, fetchExisting, cachedList } =
    useInfoEntry({ user, authLoading, anilistId, numericId, attempt })

  // The shell keys this page by id (ErrorBoundary key `Info:<id>`), so a new
  // title always remounts with fresh state — no manual reset needed here.
  useEffect(() => {
    if (!numericId) return
    window.scrollTo({ top: 0, behavior: 'instant' })

    let cancelled = false
    const run = async () => {
      let d = null
      try {
        d = await fetchMangaDetail(numericId)
      } catch (err) {
        if (!cancelled) console.error('InfoPage fetch error:', err)
      }
      if (cancelled) return
      setData(d)
      setLoading(false)
    }
    run()
    return () => { cancelled = true }
  }, [numericId, attempt])

  usePageTitle(data ? `${getTitle(data)} · Valhalla` : 'Valhalla')

  const closeModal = useCallback(() => setShowModal(false), [])
  const openModal  = () => { setModalEntry(existing); setShowModal(true) }
  const retry = () => { setLoading(true); setAttempt(a => a + 1) }

  if (numericId && loading) return (
    <>
      <AniListBusyNote style={{ marginBottom: 18 }} />
      <Spinner isCompact={isCompact} />
    </>
  )

  if (!data) {
    return (
      <InfoFailure numericId={numericId} existing={existing} onBack={onBack} onRetry={retry} onEdit={openModal}>
        {showModal && modalEntry && (
          <EntryModal
            mangaData={null}
            existingEntry={modalEntry}
            onClose={closeModal}
            onSaved={(saved) => { setShowModal(false); if (saved?._id) setExisting(saved); else fetchExisting() }}
            onDeleted={() => { setShowModal(false); setExisting(null) }}
            isCompact={isCompact}
          />
        )}
      </InfoFailure>
    )
  }

  // ── Derived values ──────────────────────────────────────────────────────────
  const synopsis     = cleanDescription(data.description)

  // Unnamed people are left out (AniList sometimes has no name for one)
  const staffEdges = (data.staff?.edges || []).filter(e => e?.node?.name?.full &&
    ['Story', 'Art', 'Story & Art', 'Original Story', 'Character Design', 'Original Character Design'].includes(e.role)
  ).slice(0, 8)

  const charEdges = [...(data.characters?.edges || [])]
    .sort((a, b) => {
      const order = { MAIN: 0, SUPPORTING: 1, BACKGROUND: 2 }
      return (order[a.role] ?? 2) - (order[b.role] ?? 2)
    })
    .slice(0, 24)

  const relationEdges = data.relations?.edges || []

  // Official reading links (AniList), shown in the shared "Where to read" panel
  const readLinks = anilistLinks(data.externalLinks)

  const gridCols  = `repeat(auto-fill, minmax(${isCompact ? 96 : 112}px, 1fr))`

  const sectionStyle = { marginBottom: isCompact ? 44 : 60 }

  return (
    <div style={{ animation: 'fadeIn .45s ease' }}>
      {/* Back button */}
      <div style={{ marginBottom: 26 }}>
        <button
          type="button"
          onClick={onBack}
          style={{ fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em', color: C.textMuted, background: 'rgba(26,18,14,0.6)', border: '1px solid rgba(255,255,255,0.08)', borderRadius: 999, cursor: 'pointer', padding: '0 18px 0 14px', minHeight: isCompact ? 44 : 38, display: 'inline-flex', alignItems: 'center', gap: 8, transition: 'all .2s' }}
          onMouseEnter={(e) => { e.currentTarget.style.color = C.gold; e.currentTarget.style.borderColor = C.borderGold }}
          onMouseLeave={(e) => { e.currentTarget.style.color = C.textMuted; e.currentTarget.style.borderColor = 'rgba(255,255,255,0.08)' }}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          BACK
        </button>
      </div>

      <InfoHero
        data={data} existing={existing} entryChecked={entryChecked} lookupFailed={lookupFailed} onRetryLookup={fetchExisting} numericId={numericId}
        staffEdges={staffEdges} isCompact={isCompact}
        onAddEdit={() => { if (!user) { navigate('/profile', { state: { from: location.pathname + location.search } }); return } openModal() }}
      />

      {/* My Review */}
      {existing?.review && <MyReview review={existing.review} isCompact={isCompact} sectionStyle={sectionStyle} />}

      {/* Synopsis */}
      {synopsis && <Synopsis synopsis={synopsis} isCompact={isCompact} sectionStyle={sectionStyle} />}

      {/* Overview */}
      <Overview data={data} existing={existing} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Where to read: AniList's official links (replaces "Read Online") */}
      {readLinks.length > 0 && (
        <div className="val-section val-feat" style={sectionStyle}>
          <WhereToWatch theme={C} links={readLinks} verb="Read" />
        </div>
      )}

      <ReleaseLedger media={data} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Your history with this title (only when it's in your list) */}
      {existing?._id && (
        <div className="val-section val-feat" style={sectionStyle}>
          <EntryHistory realm="manga" entryId={existing._id} theme={C} />
        </div>
      )}

      {/* The whole saga: sequels, side stories and the anime adaptation */}
      <div className="val-section val-feat" style={sectionStyle}>
        <AniListFranchise realm="manga" anilistId={data.id ?? anilistId} theme={C} entries={user ? cachedList || undefined : undefined} signedIn={!!user} />
      </div>

      {/* Staff */}
      {staffEdges.length > 0 && <StaffSection staffEdges={staffEdges} gridCols={gridCols} sectionStyle={sectionStyle} />}

      {/* Characters */}
      {charEdges.length > 0 && <CharactersSection charEdges={charEdges} gridCols={gridCols} sectionStyle={sectionStyle} />}

      {/* Relations */}
      {relationEdges.length > 0 && <RelationsSection relationEdges={relationEdges} isCompact={isCompact} sectionStyle={sectionStyle} />}

      {/* Readers' recommendations (AniList), loaded when scrolled near */}
      <CommunityRecs anilistId={data.id ?? numericId} isCompact={isCompact} sectionStyle={sectionStyle} />

      {/* Add/Edit modal */}
      {showModal && (
        <EntryModal
          mangaData={data}
          existingEntry={modalEntry}
          onClose={closeModal}
          onSaved={(saved) => { setShowModal(false); if (saved?._id) setExisting(saved); else fetchExisting() }}
          onDeleted={() => { setShowModal(false); setExisting(null) }}
          onFoundExisting={setExisting}
          isCompact={isCompact}
        />
      )}
    </div>
  )
}
