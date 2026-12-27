import { Suspense, lazy, useState } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import SearchPage  from './SearchPage'
import InfoPage    from './InfoPage'
import MyList      from './MyList'
import Dashboard   from './Dashboard'
import ArchivePage from './ArchivePage'
import CharacterPage from './CharacterPage'
import PersonPage  from './PersonPage'
import AlfheimCompare from './AlfheimCompare'
import Backdrop    from './Backdrop'
import RealmNav from '../../components/RealmNav'
import ErrorBoundary from '../../components/ErrorBoundary'
import { useAuth } from '../../context/AuthContext'
import { currentPage } from '../../components/archive/archiveModel'
import { C, FONT } from './theme'
import { ElvenStar, TreeGlyph, KnotRule } from './ornaments'
import { useScrollMemory } from '../../hooks/useScrollMemory'
import RealmUndo from './RealmUndo'
import { useRecentSearches } from '../../hooks/useRecentSearches'
import './alfheim.css'

// The Story map brings its own scenery, so it loads when one is opened
const StoryPage = lazy(() => import('./StoryPage'))

// iPhone notch / status bar: the fixed navbar grows by the top safe area
// (the page sets viewport-fit=cover), and the page starts below it.
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'

// The navbar's destinations (RealmNav builds Compare and the account pages)
const pageTo = page => `/alfheim?${new URLSearchParams({ page })}`

// ── Page title bar ────────────────────────────────────────────────────────────
function PageTitle({ activePage }) {
  const title =
    activePage === 'Search' ? 'SEARCH'     :
    activePage === 'Person' ? 'PERSON'     :
    activePage.toUpperCase()

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span aria-hidden="true" style={{ width: 26, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
        <div style={{ fontSize: 'max(10px, var(--fs-min))', letterSpacing: 'min(0.45em, 0.9vw)', color: C.gold, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, whiteSpace: 'nowrap' }}>
          Realm of the Elves · Anime
        </div>
      </div>

      <h1 key={title} className="alf-title-glow" style={{
        fontFamily: FONT.deco, fontSize: 'clamp(26px, 3.4vw, 42px)', fontWeight: 700, letterSpacing: 'min(0.14em, var(--ls-max))',
        margin: 0, lineHeight: 1.1,
        fontVariantLigatures: 'no-common-ligatures no-discretionary-ligatures',
      }}>
        {title}
      </h1>


      <KnotRule color={C.gold} style={{ marginTop: 18 }} />
    </div>
  )
}

// ── Sign-in prompt (My List while logged out) ─────────────────────────────────
function SignInPrompt({ onSignIn }) {
  usePageTitle('My List · Alfheim')
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '35vh', gap: 18, textAlign: 'center' }}>
      <ElvenStar size={54} color={C.gold} strokeWidth={1} style={{ opacity: .6 }} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 20, color: C.textMuted }}>
        Your chronicle waits beyond the gate.
      </div>
      <button
        onClick={onSignIn}
        style={{
          fontFamily: FONT.display, fontSize: 'max(11px, var(--fs-min))', fontWeight: 600, letterSpacing: 'min(0.24em, var(--ls-max))',
          color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E3B45F)`,
          border: 'none', borderRadius: 999, padding: '13px 30px', minHeight: 44, cursor: 'pointer',
          boxShadow: `0 0 26px ${C.gold}33`,
        }}
      >
        SIGN IN
      </button>
    </div>
  )
}

// ── Root component ────────────────────────────────────────────────────────────
// Unknown ?page= values fall back to the Dashboard instead of a blank page
const PAGES = ['Dashboard', 'Archive', 'My List', 'Search', 'Info', 'Character', 'Person', 'Compare', 'Story']
// Pages about one thing (?id=): each id is its own page for scroll memory
// and the error boundary
const ID_PAGES = ['Info', 'Character', 'Person', 'Story']

export default function Alfheim() {
  const { user, loading } = useAuth()
  const navigate    = useNavigate()
  const location    = useLocation()
  const isCompact   = useIsCompact()
  const [searchParams, setSearchParams] = useSearchParams()
  // Recent searches (this device only), shared by the navbar and Search page
  const recents = useRecentSearches('alfheim')

  const pageParam       = currentPage(searchParams.get('page'))
  const activePage      = PAGES.includes(pageParam) ? pageParam : 'Dashboard'
  const isStory         = activePage === 'Story'
  const searchQuery     = searchParams.get('q') || ''
  const selectedAnimeId = searchParams.get('id') || null

  // My List keeps itself on screen while its edit form is open, even if the
  // session ends meanwhile (a 401, or a sign-out in another tab), so what
  // was typed isn't thrown away; the form says to sign in again.
  const [listEditing, setListEditing] = useState(false)

  // Sign-in returns here afterwards (ProfilePage reads state.from)
  const signIn = (from = location.pathname + location.search) =>
    navigate('/profile', { state: { from } })

  // Central navigation handler — navigate is stable here at the top level.
  // Each page starts from clean params: only what the target page needs.
  const handleNavigate = (page, payload = '') => {
    const next = new URLSearchParams({ page })
    if (page === 'Search') next.set('q', payload)
    // While auth is still resolving, let the render guard below decide
    if (page === 'My List' && !user && !loading) { signIn(`${location.pathname}?${next}`); return }
    setSearchParams(next)
  }

  // Back from Info: return to wherever the user came from (Dashboard, Archive,
  // My List, Search) if there is in-app history; otherwise land on Dashboard.
  const handleBack = () => {
    if (window.history.state?.idx > 0) navigate(-1)
    else handleNavigate('Dashboard')
  }

  // Each new page starts at the top; Back/Forward returns to where you were
  // (a new search is a new page too, so it starts at the top)
  const pageKey =
    ID_PAGES.includes(activePage) ? `${activePage}-${selectedAnimeId}` :
    activePage === 'Search'       ? `Search-${searchQuery}`           :
    activePage
  useScrollMemory(pageKey)

  // Pages that bring their own heading (My List only when it's yours to see)
  const ownTitle = isStory || activePage === 'Info' || (activePage === 'My List' && (user || loading || listEditing))

  // Which navbar entry is lit (Archive and Compare light Discover)
  const navActive =
    activePage === 'My List'  ? 'myList' :
    ['Dashboard', 'Archive', 'Compare'].includes(activePage) ? activePage.toLowerCase() :
    null

  return (
    <div className="alf-root" style={{ minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
      {!isStory && <Backdrop />}

      <RealmNav
        C={C}
        FONT={FONT}
        realmKey="anime"
        name="Alfheim"
        runes="ᚨᛚᚠᚺᛖᛁᛗ"
        Emblem={ElvenStar}
        Tree={TreeGlyph}
        isCompact={isCompact}
        active={navActive}
        links={{
          dashboard: { to: pageTo('Dashboard') },
          archive:   { to: pageTo('Archive') },
          // Signed out, My List goes to sign-in (and back here afterwards)
          myList:    { to: pageTo('My List'), onNavigate: () => handleNavigate('My List') },
        }}
        search={{ label: 'Search anime', onSearch: q => handleNavigate('Search', q), recents }}
      />

      {/* No z-index here: it would make <main> a stacking context and trap
          its modals and lightboxes under the fixed navbar. Being positioned
          and later in the page, it still paints above the realm's fixed
          backdrop. */}
      <main style={isStory ? { position: 'relative' } : {
        position: 'relative',
        maxWidth: 1680, margin: '0 auto',
        padding: isCompact
          ? `calc(92px + ${SAFE_TOP}) max(16px, env(safe-area-inset-right, 0px)) 64px max(16px, env(safe-area-inset-left, 0px))`
          : `calc(112px + ${SAFE_TOP}) 44px 96px`,
      }}>
        {!ownTitle && <PageTitle activePage={activePage} />}

        <ErrorBoundary
          key={ID_PAGES.includes(activePage) ? pageKey : activePage}
          colors={C}
          realmName="Alfheim"
          onReturnHome={() => handleNavigate('Dashboard')}
        >
          {activePage === 'Dashboard' && (
            <Dashboard isCompact={isCompact} />
          )}
          {activePage === 'Archive' && (
            <ArchivePage />
          )}
          {activePage === 'My List' && (user || listEditing) && (
            <MyList onEditingChange={setListEditing} />
          )}
          {activePage === 'My List' && !user && !loading && !listEditing && (
            <SignInPrompt onSignIn={() => signIn()} />
          )}
          {activePage === 'Search' && (
            <SearchPage recents={recents} />
          )}
          {activePage === 'Info' && (
            <InfoPage
              key={selectedAnimeId}
              anilistId={selectedAnimeId}
            />
          )}
          {activePage === 'Character' && (
            <CharacterPage key={selectedAnimeId} id={selectedAnimeId} onBack={handleBack} />
          )}
          {activePage === 'Person' && (
            <PersonPage key={selectedAnimeId} id={selectedAnimeId} onBack={handleBack} />
          )}
          {activePage === 'Compare' && <AlfheimCompare />}
          {isStory && (
            <Suspense fallback={<div style={{ minHeight: '100vh' }} aria-busy="true" />}>
              <StoryPage key={selectedAnimeId} anilistId={selectedAnimeId} />
            </Suspense>
          )}
        </ErrorBoundary>
      </main>

      <RealmUndo />
    </div>
  )
}
