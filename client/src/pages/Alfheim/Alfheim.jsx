import { useState } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import SearchPage  from './SearchPage'
import InfoPage    from './InfoPage'
import MyList      from './MyList'
import Dashboard   from './Dashboard'
import BrowsePage  from './BrowsePage'
import CharacterPage from './CharacterPage'
import PersonPage  from './PersonPage'
import RankingsPage from './RankingsPage'
import AlfheimCompare from './AlfheimCompare'
import Backdrop    from './Backdrop'
import RealmNav, { NavSearchField } from '../../components/RealmNav'
import ErrorBoundary from '../../components/ErrorBoundary'
import { useAuth } from '../../context/AuthContext'
import { C, FONT } from './theme'
import { ElvenStar, TreeGlyph, KnotRule } from './ornaments'
import { useScrollMemory } from './useScrollMemory'
import { rankingsTo } from './infoLink'
import RealmUndo from './RealmUndo'
import { RecentMenu } from './RecentSearches'
import { useRecentMenu } from './useRecentMenu'
import { useRecentSearches } from '../../hooks/useRecentSearches'
import './alfheim.css'

// iPhone notch / status bar: the fixed navbar grows by the top safe area
// (the page sets viewport-fit=cover), and the page starts below it.
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'

// ── Navbar search field (desktop bar and phone menu) ─────────────────────────
// Focused and empty, it offers recent searches: below the box on desktop,
// in the menu's flow on phones (pushing the links down, never covering them)
function SearchBar({ onSearch, recents, mobile = false }) {
  const [query, setQuery] = useState('')

  const submit = () => {
    if (query.trim()) { onSearch(query.trim()); setQuery('') }
  }
  const menu = useRecentMenu({ recents, query, onPick: q => { setQuery(''); onSearch(q) } })

  return (
    <NavSearchField
      mobile={mobile}
      onSubmit={submit}
      wrapProps={menu.wrapProps}
      inputProps={{
        'aria-label': 'Search anime',
        placeholder: 'Seek an anime…',
        ...menu.inputProps,
        value: query,
        onChange: e => { setQuery(e.target.value); menu.onType() },
        onKeyDown: e => { if (!menu.onKeyDown(e) && e.key === 'Enter') submit() },
        onFocus: menu.onFocus,
      }}
    >
      <RecentMenu menu={menu} inline={mobile} style={mobile ? undefined : { left: 'auto', width: 280 }} />
    </NavSearchField>
  )
}

// The navbar's destinations (RealmNav builds Compare and the account pages)
const pageTo = page => `/alfheim?${new URLSearchParams({ page })}`

// ── Page title bar ────────────────────────────────────────────────────────────
function PageTitle({ activePage, searchQuery }) {
  const title =
    activePage === 'Search' ? 'SEARCH'     :
    activePage === 'Info'   ? 'ANIME INFO' :
    activePage === 'Browse' ? 'BROWSE'     :
    activePage === 'Person' ? 'PERSON'     :
    activePage.toUpperCase()

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span aria-hidden="true" style={{ width: 26, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
        <div style={{ fontSize: 10, letterSpacing: 'min(0.45em, 0.9vw)', color: C.gold, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, whiteSpace: 'nowrap' }}>
          Realm of the Light Elves · Anime
        </div>
      </div>

      <h1 key={title} className="alf-title-glow" style={{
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
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em',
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
const PAGES = ['Dashboard', 'Browse', 'My List', 'Search', 'Info', 'Character', 'Person', 'Rankings', 'Compare']
// Pages about one thing (?id=): each id is its own page for scroll memory
// and the error boundary
const ID_PAGES = ['Info', 'Character', 'Person']

export default function Alfheim() {
  const { user, loading } = useAuth()
  const navigate    = useNavigate()
  const location    = useLocation()
  const isCompact   = useIsCompact()
  const [searchParams, setSearchParams] = useSearchParams()
  // Recent searches (this device only), shared by the navbar and Search page
  const recents = useRecentSearches('alfheim')

  const pageParam       = searchParams.get('page')
  const activePage      = PAGES.includes(pageParam) ? pageParam : 'Dashboard'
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
    if (ID_PAGES.includes(page) && payload) next.set('id', payload)
    // While auth is still resolving, let the render guard below decide
    if (page === 'My List' && !user && !loading) { signIn(`${location.pathname}?${next}`); return }
    setSearchParams(next)
  }

  // Back from Info: return to wherever the user came from (Dashboard, Browse,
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

  // Which navbar entry is lit (Top this season is the Rankings season tab)
  const navActive =
    activePage === 'Rankings' ? (searchParams.get('tab') === 'season' ? 'season' : 'rankings') :
    activePage === 'My List'  ? 'myList' :
    ['Dashboard', 'Browse', 'Compare'].includes(activePage) ? activePage.toLowerCase() :
    null

  return (
    <div className="alf-root" style={{ minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
      <Backdrop />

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
          browse:    { to: pageTo('Browse') },
          // Signed out, My List goes to sign-in (and back here afterwards)
          myList:    { to: pageTo('My List'), onNavigate: () => handleNavigate('My List') },
          rankings:  { to: rankingsTo() },
          season:    { to: rankingsTo({ tab: 'season' }) },
        }}
        renderSearch={mobile => (
          <SearchBar mobile={mobile} onSearch={q => handleNavigate('Search', q)} recents={recents} />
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
          ? `calc(92px + ${SAFE_TOP}) 16px 64px`
          : `calc(112px + ${SAFE_TOP}) 44px 96px`,
      }}>
        <PageTitle activePage={activePage} searchQuery={searchQuery} />

        <ErrorBoundary
          key={pageKey}
          colors={C}
          realmName="Alfheim"
          onReturnHome={() => handleNavigate('Dashboard')}
        >
          {activePage === 'Dashboard' && (
            <Dashboard isCompact={isCompact} />
          )}
          {activePage === 'Browse' && (
            <BrowsePage />
          )}
          {activePage === 'My List' && (user || listEditing) && (
            <MyList onNavigate={handleNavigate} onEditingChange={setListEditing} />
          )}
          {activePage === 'My List' && !user && !loading && !listEditing && (
            <SignInPrompt onSignIn={() => signIn()} />
          )}
          {activePage === 'Search' && (
            <SearchPage
              key={searchQuery}
              query={searchQuery}
              onSearch={q => handleNavigate('Search', q)}
              recents={recents}
            />
          )}
          {activePage === 'Info' && (
            <InfoPage
              key={selectedAnimeId}
              anilistId={selectedAnimeId}
              onBack={handleBack}
            />
          )}
          {activePage === 'Character' && (
            <CharacterPage key={selectedAnimeId} id={selectedAnimeId} onBack={handleBack} />
          )}
          {activePage === 'Person' && (
            <PersonPage key={selectedAnimeId} id={selectedAnimeId} onBack={handleBack} />
          )}
          {activePage === 'Rankings' && <RankingsPage />}
          {activePage === 'Compare' && <AlfheimCompare />}
        </ErrorBoundary>
      </main>

      <RealmUndo />
    </div>
  )
}
