import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useNavigate, useSearchParams, useLocation, useNavigationType } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import SearchPage  from './SearchPage'
import InfoPage    from './InfoPage'
import MyList      from './MyList'
import Dashboard   from './Dashboard'
import BrowsePage  from './BrowsePage'
import CharacterPage from './CharacterPage'
import PersonPage  from './PersonPage'
import RankingsPage from './RankingsPage'
import CompareView from './CompareView'
import Backdrop    from './Backdrop'
import RealmNav, { NavSearchField } from '../../components/RealmNav'
import ErrorBoundary from '../../components/ErrorBoundary'
import UndoToast, { useUndoToast } from '../../components/UndoToast'
import { registerRealmToast } from './realmToast'
import { useAuth } from '../../context/AuthContext'
import { C, FONT } from './theme'
import { ShieldEmblem, TreeGlyph, KnotRule } from './ornaments'
import { pagePath } from './links'
import { RecentSearchList } from './ui'
import { useRecentDropdown } from './uiShared'
import { useRecentSearches } from '../../hooks/useRecentSearches'
import './valhalla.css'

// Every page the realm knows; anything else in ?page= falls back to Dashboard
const PAGES = ['Dashboard', 'Browse', 'My List', 'Search', 'Info', 'Character', 'Person', 'Rankings', 'Compare']

// Pages that show one AniList record, keyed by ?id=
const ID_PAGES = ['Info', 'Character', 'Person']

// iPhones with a notch or Dynamic Island draw the page under the status bar
// (viewport-fit=cover): the fixed bar grows by the inset and the page
// starts below it.
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'

// ── Navbar search field (desktop bar and phone menu) ─────────────────────────
// Focused and empty, it offers the last few searches (on phones the list
// sits in the menu's flow, so it never covers the menu's links).
function SearchBar({ onSearch, recentSearches, mobile = false }) {
  const [query, setQuery] = useState('')
  const { recent, forget, clear } = recentSearches
  const rd = useRecentDropdown({ recent, forget, clear, query, onPick: q => onSearch(q) })

  const submit = () => {
    if (query.trim()) { rd.dismiss(); onSearch(query.trim()); setQuery('') }
  }

  return (
    <NavSearchField
      mobile={mobile}
      onSubmit={submit}
      inputProps={{
        'aria-label': 'Search manga',
        placeholder: 'Seek a saga…',
        ...rd.inputProps,
        value: query,
        onChange: e => setQuery(e.target.value),
        onKeyDown: e => { if (!rd.onKeyDown(e) && e.key === 'Enter') submit() },
      }}
    >
      {rd.open && <RecentSearchList {...rd.listProps} inline={mobile} />}
    </NavSearchField>
  )
}

// ── Page title bar ────────────────────────────────────────────────────────────
function PageTitle({ activePage, searchQuery }) {
  const title =
    activePage === 'Search' ? 'SEARCH'     :
    activePage === 'Info'   ? 'MANGA INFO' :
    activePage === 'Browse' ? 'BROWSE'     :
    activePage === 'Person' ? 'PERSON'     :
    activePage.toUpperCase()

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span aria-hidden="true" style={{ width: 26, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
        <div style={{ fontSize: 10, letterSpacing: 'min(0.45em, 0.9vw)', color: C.gold, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, whiteSpace: 'nowrap' }}>
          Hall of the Chosen · Manga
        </div>
      </div>

      <h1 key={title} className="val-title-glow" style={{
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
  usePageTitle('My List · Valhalla')
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '35vh', gap: 18, textAlign: 'center' }}>
      <ShieldEmblem size={54} color={C.gold} strokeWidth={1} style={{ opacity: .6 }} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 20, color: C.textMuted }}>
        Your chronicle waits beyond the gate.
      </div>
      <button
        onClick={onSignIn}
        style={{
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em',
          color: C.bg, background: `linear-gradient(135deg, ${C.gold}, #E2A954)`,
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
// Where the reader was on each history entry (keyed by location.key), so
// Back returns to the same spot. Kept for the tab's lifetime.
const scrollPositions = new Map()

// Pages load their content after mounting, so the saved spot may not exist
// yet: keep scrolling towards it each frame until the page is tall enough,
// for up to 4 s, and stop as soon as the reader scrolls on their own.
function restoreScroll(target) {
  let raf = 0
  let done = false
  const started = performance.now()
  const events = ['wheel', 'touchstart', 'keydown', 'mousedown']
  const stop = () => {
    if (done) return
    done = true
    cancelAnimationFrame(raf)
    events.forEach(ev => window.removeEventListener(ev, stop))
  }
  const step = () => {
    if (done) return
    const max = document.documentElement.scrollHeight - window.innerHeight
    window.scrollTo({ top: Math.min(target, Math.max(0, max)), behavior: 'instant' })
    if (max >= target || performance.now() - started > 4000) { stop(); return }
    raf = requestAnimationFrame(step)
  }
  events.forEach(ev => window.addEventListener(ev, stop, { passive: true }))
  raf = requestAnimationFrame(step)
  return stop
}

function useScrollMemory(activePage) {
  const location = useLocation()
  const navType  = useNavigationType()
  const keyRef   = useRef(location.key)
  const prevPage = useRef(null)

  // Updated before the next scroll event can fire, so a scroll caused by
  // the new page's height is never filed under the old entry.
  useLayoutEffect(() => { keyRef.current = location.key }, [location.key])

  useEffect(() => {
    const onScroll = () => { scrollPositions.set(keyRef.current, window.scrollY) }
    window.addEventListener('scroll', onScroll, { passive: true })
    const prevMode = window.history.scrollRestoration
    window.history.scrollRestoration = 'manual'
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.history.scrollRestoration = prevMode
    }
  }, [])

  useEffect(() => {
    const pageChanged = prevPage.current !== activePage
    prevPage.current = activePage
    if (navType === 'POP' && scrollPositions.has(location.key)) {
      return restoreScroll(scrollPositions.get(location.key))
    }
    // A new page starts at the top (filter changes on the same page don't)
    if (pageChanged) window.scrollTo({ top: 0, behavior: 'instant' })
  }, [location.key, navType, activePage])
}

// ── Root component ────────────────────────────────────────────────────────────
export default function Valhalla() {
  const { user, loading } = useAuth()
  const navigate    = useNavigate()
  const location    = useLocation()
  const isCompact   = useIsCompact()
  const [searchParams, setSearchParams] = useSearchParams()

  const rawPage         = searchParams.get('page')
  const activePage      = PAGES.includes(rawPage) ? rawPage : 'Dashboard'
  const searchQuery     = searchParams.get('q') || ''
  const selectedMangaId = searchParams.get('id') || null

  // My List stays mounted while one of its edit dialogs is open, even if the
  // session ends underneath it (a 401, or a sign-out in another tab), so the
  // reader's edits aren't thrown away; the dialog says how to get back in.
  const [listDialogOpen, setListDialogOpen] = useState(false)

  // Recent searches (this device only), shared by the navbar field and the
  // Search page's own field; every search that runs is remembered.
  const recentSearches = useRecentSearches('valhalla')
  const { remember } = recentSearches
  const runSearch = q => { remember(q); handleNavigate('Search', q) }

  // The realm's one Undo toast (removed entries, cleared Top 10 slots,
  // quick-action messages), kept here so it survives page changes
  const undo = useUndoToast()
  const showToast = undo.show
  useEffect(() => registerRealmToast(showToast), [showToast])

  // Sign-in returns here afterwards (ProfilePage reads state.from)
  const signedOut = !user && !loading
  const signIn = (from = location.pathname + location.search) =>
    navigate('/profile', { state: { from } })

  // Central navigation handler — navigate is stable here at the top level
  const handleNavigate = (page, payload = '') => {
    // While auth is still resolving, let the render guard below decide
    if (page === 'My List' && signedOut) { signIn(pagePath('My List')); return }
    // Start from a clean slate so stale q/id params don't linger on other pages
    const next = new URLSearchParams({ page })
    if (page === 'Search') next.set('q', payload)
    if (ID_PAGES.includes(page)) next.set('id', payload)
    setSearchParams(next)
  }

  // Back from Info: return to wherever the user came from (Dashboard, Browse,
  // My List, Search) if there is in-app history; otherwise land on Dashboard.
  const handleBack = () => {
    if (window.history.state?.idx > 0) navigate(-1)
    else handleNavigate('Dashboard')
  }

  // Which navbar entry is lit (Trending now is the Rankings trending tab)
  const navActive =
    activePage === 'Rankings' ? (searchParams.get('tab') === 'trending' ? 'season' : 'rankings') :
    activePage === 'My List'  ? 'myList' :
    ['Dashboard', 'Browse', 'Compare'].includes(activePage) ? activePage.toLowerCase() :
    null

  // Each page change starts at the top; Back/Forward return to the spot
  // the reader left.
  // A new search (or another Info page) counts as a new page too.
  useScrollMemory(
    activePage === 'Search' ? `Search:${searchQuery}` :
    ID_PAGES.includes(activePage) ? `${activePage}:${selectedMangaId}` :
    activePage,
  )

  return (
    <div className="val-root" style={{ minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
      <Backdrop />

      <RealmNav
        C={C}
        FONT={FONT}
        realmKey="manga"
        name="Valhalla"
        runes="ᚹᚨᛚᚺᚨᛚᛚᚨ"
        Emblem={ShieldEmblem}
        Tree={TreeGlyph}
        isCompact={isCompact}
        active={navActive}
        links={{
          dashboard: { to: pagePath('Dashboard') },
          browse:    { to: pagePath('Browse') },
          // Signed out, My List goes to sign-in (and back here afterwards)
          myList:    signedOut
            ? { to: '/profile', state: { from: pagePath('My List') } }
            : { to: pagePath('My List') },
          rankings:  { to: pagePath('Rankings') },
          // Manga has no seasons: the nearest thing is the Trending tab
          season:    { to: `${pagePath('Rankings')}&tab=trending`, label: 'Trending now', note: 'What readers love this week', icon: 'trending' },
        }}
        renderSearch={mobile => <SearchBar mobile={mobile} onSearch={runSearch} recentSearches={recentSearches} />}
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
          key={ID_PAGES.includes(activePage) ? `${activePage}-${selectedMangaId}` : activePage === 'Search' ? `Search-${searchQuery}` : activePage}
          colors={C}
          realmName="Valhalla"
          onReturnHome={() => handleNavigate('Dashboard')}
        >
          {activePage === 'Dashboard' && (
            <Dashboard isCompact={isCompact} />
          )}
          {activePage === 'Browse' && (
            <BrowsePage />
          )}
          {activePage === 'My List' && (user || listDialogOpen) && (
            <MyList onNavigate={handleNavigate} onDialogChange={setListDialogOpen} />
          )}
          {activePage === 'My List' && !user && !loading && !listDialogOpen && (
            <SignInPrompt onSignIn={() => signIn()} />
          )}
          {activePage === 'Search' && (
            <SearchPage
              key={searchQuery}
              query={searchQuery}
              onSearch={runSearch}
              recentSearches={recentSearches}
            />
          )}
          {activePage === 'Info' && (
            <InfoPage
              key={selectedMangaId}
              anilistId={selectedMangaId}
              onBack={handleBack}
            />
          )}
          {activePage === 'Character' && (
            <CharacterPage key={selectedMangaId} characterId={selectedMangaId} onBack={handleBack} />
          )}
          {activePage === 'Person' && (
            <PersonPage key={selectedMangaId} personId={selectedMangaId} onBack={handleBack} />
          )}
          {activePage === 'Rankings' && <RankingsPage />}
          {activePage === 'Compare' && <CompareView />}
        </ErrorBoundary>
      </main>
      <UndoToast {...undo.props} accent={C.primary} />
    </div>
  )
}
