import { useState, useEffect } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useNavigate, useSearchParams, useLocation, useNavigationType } from 'react-router-dom'
import SearchPage  from './SearchPage'
import InfoPage    from './InfoPage'
import MyList      from './MyList'
import Dashboard   from './Dashboard'
import BrowsePage  from './BrowsePage'
import PersonPage  from './PersonPage'
import RankingsPage from './RankingsPage'
import MidgardCompare from './MidgardCompare'
import Backdrop    from './Backdrop'
import RealmNav, { NavSearchField } from '../../components/RealmNav'
import ErrorBoundary from '../../components/ErrorBoundary'
import { useAuth } from '../../context/AuthContext'
import { C, FONT } from './theme'
import { SerpentEmblem, TreeGlyph, KnotRule } from './ornaments'
import { MID_NAV } from './entryShared'
import { usePageTitle } from '../../hooks/usePageTitle'
import UndoToast from '../../components/UndoToast'
import { MyListContext, useMyListState } from './myListStore'
import { useRecentSearches } from '../../hooks/useRecentSearches'
import { RecentMenu } from './RecentSearches'
import { useRecentMenu } from './useRecentMenu'
import './midgard.css'

// ── Navbar search field (desktop bar and phone menu) ─────────────────────────
// Focused and empty, it lists recent searches (`recent` from useRecentSearches).
// On phones the list sits in the menu's flow, pushing the realm links down.
function SearchBar({ onSearch, recent, mobile = false }) {
  const [query, setQuery] = useState('')
  const menu = useRecentMenu({ recent: recent.recent, query, onPick: q => onSearch(q) })

  const submit = () => {
    if (query.trim()) { onSearch(query.trim()); setQuery(''); menu.close() }
  }

  return (
    <NavSearchField
      mobile={mobile}
      onSubmit={submit}
      wrapProps={menu.wrapProps}
      inputProps={{
        'aria-label': 'Search dramas',
        placeholder: 'Seek a drama…',
        value: query,
        onChange: e => setQuery(e.target.value),
        onKeyDown: e => { menu.onInputKeyDown(e); if (e.key === 'Enter') submit() },
        'aria-controls': menu.open ? menu.listId : undefined,
      }}
    >
      <RecentMenu menu={menu} recent={recent.recent} forget={recent.forget} clear={recent.clear} inline={mobile} align="right" />
    </NavSearchField>
  )
}

// iPhone status bar / notch height (0 elsewhere)
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'

// The navbar's destinations (RealmNav builds Compare and the account pages)
const pageTo = (page, extra = {}) => `/midgard?${new URLSearchParams({ page, ...extra })}`

// ── Page title bar ────────────────────────────────────────────────────────────
function PageTitle({ activePage, searchQuery, film = false }) {
  const title =
    activePage === 'Search' ? 'SEARCH'     :
    activePage === 'Info'   ? (film ? 'FILM INFO' : 'DRAMA INFO') :
    activePage === 'Browse' ? 'BROWSE'     :
    activePage === 'Person' ? 'CAST & CREW' :
    activePage.toUpperCase()

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span aria-hidden="true" style={{ width: 26, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
        <div style={{ fontSize: 10, letterSpacing: 'min(0.45em, 0.9vw)', color: C.gold, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, whiteSpace: 'nowrap' }}>
          Realm of Mortals · Drama
        </div>
      </div>

      <h1 key={title} className="mid-title-glow" style={{
        fontFamily: FONT.deco, fontSize: 'clamp(26px, 3.4vw, 42px)', fontWeight: 700, letterSpacing: '0.14em',
        margin: 0, lineHeight: 1.1,
        fontVariantLigatures: 'no-common-ligatures no-discretionary-ligatures',
      }}>
        {title}
      </h1>

      {activePage === 'Search' && searchQuery && (
        <div style={{ fontSize: 16, color: C.textMuted, marginTop: 8, fontFamily: FONT.story, fontStyle: 'italic' }}>
          Visions for <span style={{ color: C.primary, fontStyle: 'normal', fontFamily: FONT.display, fontSize: 13, letterSpacing: '0.06em' }}>“{searchQuery}”</span>
        </div>
      )}

      <KnotRule color={C.gold} style={{ marginTop: 18 }} />
    </div>
  )
}

// ── Sign-in prompt (My List while logged out) ─────────────────────────────────
function SignInPrompt({ onSignIn }) {
  usePageTitle('My List · Midgard')
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '35vh', gap: 18, textAlign: 'center' }}>
      <SerpentEmblem size={54} color={C.gold} strokeWidth={1} style={{ opacity: .6 }} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 20, color: C.textMuted }}>
        Your chronicle waits beyond the gate.
      </div>
      <button
        onClick={onSignIn}
        style={{
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em',
          color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #D9AC55)`,
          border: 'none', borderRadius: 999, padding: '13px 30px', minHeight: 44, cursor: 'pointer',
          boxShadow: `0 0 26px ${C.gold}33`,
        }}
      >
        SIGN IN
      </button>
    </div>
  )
}

// ── Scroll memory ─────────────────────────────────────────────────────────────
// Each history entry remembers its scroll position. A new page (PUSH) starts
// at the top; Back/Forward (POP) returns to where it was, waiting briefly for
// the content to be tall enough; a filter/sort change (REPLACE) stays put.
const scrollMemory = new Map()

function useScrollMemory() {
  const location = useLocation()
  const navType  = useNavigationType()
  const key      = location.key

  useEffect(() => {
    let restoring = false
    let timer = 0, frame = 0, tries = 0

    const save = () => {
      if (restoring || frame) return
      frame = requestAnimationFrame(() => { frame = 0; scrollMemory.set(key, window.scrollY) })
    }
    const stopRestore = () => { restoring = false; clearTimeout(timer) }

    if (navType === 'PUSH') {
      window.scrollTo({ top: 0, behavior: 'instant' })
    } else if (navType === 'POP' && scrollMemory.has(key)) {
      const target = scrollMemory.get(key)
      restoring = true
      const attempt = () => {
        if (!restoring) return
        const max = document.documentElement.scrollHeight - window.innerHeight
        if (max >= target - 2 || tries++ > 40) {
          window.scrollTo({ top: Math.min(target, Math.max(max, 0)), behavior: 'instant' })
          restoring = false
          return
        }
        timer = setTimeout(attempt, 50)
      }
      attempt()
    }
    if (!restoring) scrollMemory.set(key, window.scrollY)

    window.addEventListener('scroll', save, { passive: true })
    // The user taking over cancels a pending restore
    const opts = { passive: true }
    window.addEventListener('wheel', stopRestore, opts)
    window.addEventListener('touchstart', stopRestore, opts)
    window.addEventListener('keydown', stopRestore)
    return () => {
      stopRestore()
      cancelAnimationFrame(frame)
      window.removeEventListener('scroll', save)
      window.removeEventListener('wheel', stopRestore, opts)
      window.removeEventListener('touchstart', stopRestore, opts)
      window.removeEventListener('keydown', stopRestore)
    }
  }, [key, navType])
}

// ── Root component ────────────────────────────────────────────────────────────
// Anything else in ?page= (a stale or mistyped link) shows the Dashboard
const PAGES = new Set(['Dashboard', 'Browse', 'My List', 'Search', 'Info', 'Person', 'Rankings', 'Compare'])

export default function Midgard() {
  const { user, loading } = useAuth()
  const navigate    = useNavigate()
  const location    = useLocation()
  const isCompact   = useIsCompact()
  const [searchParams, setSearchParams] = useSearchParams()

  const pageParam       = searchParams.get('page')
  const activePage      = PAGES.has(pageParam) ? pageParam : 'Dashboard'
  const searchQuery     = searchParams.get('q') || ''
  const selectedDramaId = searchParams.get('id') || null
  // Films open with &kind=movie; anything else is a series
  const selectedKind    = searchParams.get('kind') === 'movie' ? 'movie' : 'tv'

  // The user's list, fetched once and shared by every page of the realm
  const myList = useMyListState()
  // Recent searches (this device only), shared by the navbar and Search page
  const recentSearches = useRecentSearches('midgard')
  const { remember } = recentSearches

  // Sign-in remembers where to come back to (`from`)
  const signIn = (from = location.pathname + location.search) => navigate('/profile', { state: { from } })

  // An edit open on My List when the session ends keeps My List (and the
  // modal's form) on screen until the modal closes.
  const [listModalOpen, setListModalOpen] = useState(false)

  // Central navigation handler — navigate is stable here at the top level
  const handleNavigate = (page, payload = '', kind = 'tv') => {
    // While auth is still resolving, let the render guard below decide
    if (page === 'My List' && !user && !loading) {
      signIn(`${location.pathname}?${new URLSearchParams({ page })}`)
      return
    }
    // Start from a clean slate so stale q/id params don't linger on other pages
    const next = new URLSearchParams({ page })
    if (page === 'Search') { next.set('q', payload); remember(payload) }
    if (page === 'Info' || page === 'Person') next.set('id', payload)
    if ((page === 'Info' || page === 'Search') && kind === 'movie') next.set('kind', 'movie')
    // The flag tells Info's Back that the previous entry is a Midgard page
    setSearchParams(next, { state: MID_NAV })
  }

  // Back from Info: step back only when the previous history entry is a
  // Midgard page (this entry was reached from inside the realm). Opened
  // directly, from a bookmark or from another realm, Back lands on the
  // Midgard Dashboard instead of leaving the realm.
  const cameFromMidgard = !!location.state?.midgard
  const handleBack = () => {
    if (cameFromMidgard && window.history.state?.idx > 0) navigate(-1)
    else handleNavigate('Dashboard')
  }

  // New pages start at the top; Back restores the previous scroll position
  useScrollMemory()

  // Which navbar entry is lit (Trending now is the Rankings trending tab)
  const navActive =
    activePage === 'Rankings' ? (searchParams.get('tab') === 'trending' ? 'season' : 'rankings') :
    activePage === 'My List'  ? 'myList' :
    ['Dashboard', 'Browse', 'Compare'].includes(activePage) ? activePage.toLowerCase() :
    null

  return (
    <MyListContext.Provider value={myList}>
    <div className="mid-root" style={{ minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
      <Backdrop />

      <RealmNav
        C={C}
        FONT={FONT}
        realmKey="drama"
        name="Midgard"
        runes="ᛗᛁᛞᚷᚨᚱᛞ"
        Emblem={SerpentEmblem}
        Tree={TreeGlyph}
        isCompact={isCompact}
        active={navActive}
        // Marks the entries as Midgard pages, for Info's Back button
        navState={MID_NAV}
        links={{
          dashboard: { to: pageTo('Dashboard') },
          browse:    { to: pageTo('Browse') },
          // Signed out, My List goes to sign-in (and back here afterwards)
          myList:    { to: pageTo('My List'), onNavigate: () => handleNavigate('My List') },
          rankings:  { to: pageTo('Rankings') },
          // TMDB has no airing seasons: the nearest thing is the Trending tab
          season:    { to: pageTo('Rankings', { tab: 'trending' }), label: 'Trending now', note: 'The week’s most-watched dramas', icon: 'trending' },
        }}
        renderSearch={mobile => (
          // On the Search page a new search keeps its Series/Films choice
          <SearchBar mobile={mobile} onSearch={q => handleNavigate('Search', q, activePage === 'Search' ? selectedKind : 'tv')} recent={recentSearches} />
        )}
      />

      {/* No z-index here: it would make <main> a stacking context and trap
          its modals and lightboxes under the fixed navbar. Being positioned
          and later in the page, it still paints above the realm's fixed
          backdrop. */}
      <main style={{
        position: 'relative',
        maxWidth: 1680, margin: '0 auto',
        padding: isCompact
          ? `calc(92px + ${SAFE_TOP}) max(16px, env(safe-area-inset-right, 0px)) 64px max(16px, env(safe-area-inset-left, 0px))`
          : `calc(112px + ${SAFE_TOP}) 44px 96px`,
      }}>
        <PageTitle activePage={activePage} searchQuery={searchQuery} film={selectedKind === 'movie'} />

        <ErrorBoundary
          key={activePage === 'Info' ? `Info-${selectedKind}-${selectedDramaId}` : activePage === 'Person' ? `Person-${selectedDramaId}` : activePage === 'Search' ? `Search-${searchQuery}` : activePage}
          colors={C}
          realmName="Midgard"
          onReturnHome={() => handleNavigate('Dashboard')}
        >
          {activePage === 'Dashboard' && (
            <Dashboard isCompact={isCompact} />
          )}
          {activePage === 'Browse' && (
            <BrowsePage />
          )}
          {activePage === 'My List' && (user || listModalOpen) && (
            <MyList onModalChange={setListModalOpen} />
          )}
          {activePage === 'My List' && !user && !loading && !listModalOpen && (
            <SignInPrompt onSignIn={() => signIn()} />
          )}
          {activePage === 'Search' && (
            <SearchPage
              key={searchQuery}
              query={searchQuery}
              onSearch={q => handleNavigate('Search', q, selectedKind)}
              recent={recentSearches}
            />
          )}
          {activePage === 'Person' && (
            <PersonPage key={selectedDramaId} personId={selectedDramaId} onBack={handleBack} />
          )}
          {activePage === 'Rankings' && (
            <RankingsPage />
          )}
          {activePage === 'Compare' && (
            <MidgardCompare />
          )}
          {activePage === 'Info' && (
            <InfoPage
              key={`${selectedKind}-${selectedDramaId}`}
              tmdbId={selectedDramaId}
              kind={selectedKind}
              onBack={handleBack}
            />
          )}
        </ErrorBoundary>
      </main>

      {/* "Removed “X” — Undo" and quick-action notices, shared by every page */}
      <UndoToast {...myList.undoProps} accent={C.primary} />
    </div>
    </MyListContext.Provider>
  )
}
