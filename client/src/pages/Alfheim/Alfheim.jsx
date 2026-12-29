import { Suspense, lazy, useState } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useSearchParams } from 'react-router-dom'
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
import ListGate from '../../components/mylist/ListGate'
import { C, FONT, STATUS_COLOR } from './theme'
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
  const title = activePage.toUpperCase()

  return (
    <div style={{ maxWidth: activePage === 'Dashboard' ? 1392 : undefined, margin: '0 auto 14px' }}>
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

// ── Root component ────────────────────────────────────────────────────────────
// Unknown ?page= values fall back to the Dashboard instead of a blank page
const PAGES = ['Dashboard', 'Archive', 'My List', 'Search', 'Info', 'Character', 'Person', 'Compare', 'Story']
// Pages about one thing (?id=): each id is its own page for scroll memory
// and the error boundary
const ID_PAGES = ['Info', 'Character', 'Person', 'Story']

const quickFind = q => import('./catalogue').then(m => m.finder.find(q, { quick: true }))

export default function Alfheim() {
  const { user, loading } = useAuth()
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

  // Every link inside the realm comes through here
  // Each page starts from clean params: only what the target page needs.
  const handleNavigate = (page, payload = '') => {
    const next = new URLSearchParams({ page })
    if (page === 'Search') next.set('q', payload)
    setSearchParams(next)
  }

  // Each new page starts at the top; Back/Forward returns to where you were
  // (a new search is a new page too, so it starts at the top)
  const pageKey =
    ID_PAGES.includes(activePage) ? `${activePage}-${selectedAnimeId}` :
    activePage === 'Search'       ? `Search-${searchQuery}`           :
    activePage
  useScrollMemory(pageKey)

  // Pages that bring their own heading
  const ownTitle = isStory || activePage === 'Search' || ID_PAGES.includes(activePage) || activePage === 'My List'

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
          myList:    { to: pageTo('My List') },
        }}
        search={{ label: 'Search anime', onSearch: q => handleNavigate('Search', q), find: quickFind, recents }}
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
          {activePage === 'My List' && (user || loading || listEditing) && (
            <MyList onEditingChange={setListEditing} />
          )}
          {activePage === 'My List' && !user && !loading && !listEditing && (
            <ListGate realm="anime" look={{ C, STATUS_COLOR, Emblem: ElvenStar }} />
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
            <CharacterPage key={selectedAnimeId} id={selectedAnimeId} />
          )}
          {activePage === 'Person' && (
            <PersonPage key={selectedAnimeId} id={selectedAnimeId} />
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
