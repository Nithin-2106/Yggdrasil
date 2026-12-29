import { Suspense, lazy, useCallback, useState } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useSearchParams } from 'react-router-dom'
import SearchPage  from './SearchPage'
import InfoPage    from './InfoPage'
import MyList      from './MyList'
import Dashboard   from './Dashboard'
import ArchivePage from './ArchivePage'
import PersonPage  from './PersonPage'
import RealmCompare from './RealmCompare'
import RealmNav from '../../components/RealmNav'
import ErrorBoundary from '../../components/ErrorBoundary'
import { useAuth } from '../../context/AuthContext'
import { currentPage } from '../../components/archive/archiveModel'
import { FONT } from './fonts'
import { TreeGlyph, KnotRule } from './ornaments'
import { RealmContext, useRealm } from './realmContext'
import UndoToast from '../../components/UndoToast'
import ListGate from '../../components/mylist/ListGate'
import { MyListContext, useMyListState } from './myListStore'
import { useRecentSearches } from '../../hooks/useRecentSearches'
import { useScrollMemory } from '../../hooks/useScrollMemory'
import './realm.css'

// The Story map brings its own scenery, so it loads when one is opened
const StoryPage = lazy(() => import('./StoryPage'))

// iPhone status bar / notch height (0 elsewhere)
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'

// ── Page title bar ────────────────────────────────────────────────────────────
function PageTitle({ activePage }) {
  const { C, words } = useRealm()
  const title = activePage.toUpperCase()

  return (
    <div style={{ maxWidth: activePage === 'Dashboard' ? 1392 : undefined, margin: '0 auto 14px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span aria-hidden="true" style={{ width: 26, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
        <div style={{ fontSize: 'max(10px, var(--fs-min))', letterSpacing: 'min(0.45em, 0.9vw)', color: C.gold, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {words.realmLine}
        </div>
      </div>

      <h1 key={title} className="mid-title-glow" style={{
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
// Anything else in ?page= (a stale or mistyped link) shows the Dashboard
const PAGES = new Set(['Dashboard', 'Archive', 'My List', 'Search', 'Info', 'Person', 'Compare', 'Story'])

/** A whole TMDB realm: `realm` comes from createRealm(). */
export default function RealmApp({ realm }) {
  const { C, name, slug, pageTo, Emblem, Backdrop, words } = realm
  const quickFind = useCallback(q => realm.finder.find(q, { quick: true }), [realm])

  const { user, loading } = useAuth()
  const isCompact   = useIsCompact()
  const [searchParams, setSearchParams] = useSearchParams()

  const pageParam       = currentPage(searchParams.get('page'))
  const activePage      = PAGES.has(pageParam) ? pageParam : 'Dashboard'
  const isStory         = activePage === 'Story'
  const searchQuery     = searchParams.get('q') || ''
  const selectedDramaId = searchParams.get('id') || null
  // Films open with &kind=movie; anything else is a series
  const selectedKind    = searchParams.get('kind') === 'movie' ? 'movie' : 'tv'

  // The user's list, fetched once and shared by every page of the realm
  const myList = useMyListState(realm)
  // Recent searches (this device only), shared by the navbar and Search page
  const recentSearches = useRecentSearches(slug)

  // An edit open on My List when the session ends keeps My List (and the
  // modal's form) on screen until the modal closes.
  const [listModalOpen, setListModalOpen] = useState(false)

  // Every link inside the realm comes through here
  const handleNavigate = (page, payload = '') => {
    // Start from a clean slate so stale q/id params don't linger on other pages
    const next = new URLSearchParams({ page })
    if (page === 'Search') next.set('q', payload)
    setSearchParams(next)
  }

  // New pages (a new search is one too) start at the top; Back returns to
  // where you were
  useScrollMemory(
    ['Info', 'Person', 'Story'].includes(activePage) ? `${activePage}:${selectedKind}:${selectedDramaId}` :
    activePage === 'Search' ? `Search:${searchQuery}` :
    activePage,
  )

  // Pages that bring their own heading
  const ownTitle = isStory || ['Info', 'Person', 'Search'].includes(activePage) || activePage === 'My List'

  // Which navbar entry is lit (Archive and Compare light Discover)
  const navActive =
    activePage === 'My List'  ? 'myList' :
    ['Dashboard', 'Archive', 'Compare'].includes(activePage) ? activePage.toLowerCase() :
    null

  // realm.css reads the colours from here
  const cssColors = {
    '--mid-bg': C.bg, '--mid-sea': C.primary, '--mid-gold': C.gold,
    '--mid-text': C.text, '--mid-sheen': C.sheen, '--mid-raised': C.rgb.raised,
  }

  return (
    <RealmContext.Provider value={realm}>
    <MyListContext.Provider value={myList}>
    <div className="mid-root" style={{ ...cssColors, minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
      {!isStory && <Backdrop />}

      <RealmNav
        C={C}
        realmKey={realm.key}
        name={name}
        runes={realm.runes}
        Emblem={Emblem}
        Tree={TreeGlyph}
        isCompact={isCompact}
        active={navActive}
        links={{
          dashboard: { to: pageTo('Dashboard') },
          archive:   { to: pageTo('Archive') },
          myList:    { to: pageTo('My List') },
        }}
        search={{ label: `Search ${words.all}`, onSearch: q => handleNavigate('Search', q), find: quickFind, recents: recentSearches }}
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
          key={activePage === 'Info' || isStory ? `${activePage}-${selectedKind}-${selectedDramaId}` : activePage === 'Person' ? `Person-${selectedDramaId}` : activePage}
          colors={C}
          realmName={name}
          onReturnHome={() => handleNavigate('Dashboard')}
        >
          {activePage === 'Dashboard' && (
            <Dashboard isCompact={isCompact} />
          )}
          {activePage === 'Archive' && (
            <ArchivePage />
          )}
          {activePage === 'My List' && (user || loading || listModalOpen) && (
            <MyList onModalChange={setListModalOpen} />
          )}
          {activePage === 'My List' && !user && !loading && !listModalOpen && (
            <ListGate realm={realm.key} look={realm.list.look} />
          )}
          {activePage === 'Search' && (
            <SearchPage recents={recentSearches} />
          )}
          {activePage === 'Person' && (
            <PersonPage key={selectedDramaId} id={selectedDramaId} />
          )}
          {activePage === 'Compare' && (
            <RealmCompare />
          )}
          {activePage === 'Info' && (
            <InfoPage
              key={`${selectedKind}-${selectedDramaId}`}
              tmdbId={selectedDramaId}
              kind={selectedKind}
            />
          )}
          {isStory && (
            <Suspense fallback={<div style={{ minHeight: '100vh' }} aria-busy="true" />}>
              <StoryPage key={`${selectedKind}-${selectedDramaId}`} tmdbId={selectedDramaId} kind={selectedKind} />
            </Suspense>
          )}
        </ErrorBoundary>
      </main>

      {/* "Removed “X” — Undo" and quick-action notices, shared by every page */}
      <UndoToast {...myList.undoProps} accent={C.primary} />
    </div>
    </MyListContext.Provider>
    </RealmContext.Provider>
  )
}
