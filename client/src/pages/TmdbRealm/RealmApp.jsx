import { useState, useEffect } from 'react'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { useNavigate, useSearchParams, useLocation, useNavigationType } from 'react-router-dom'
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
import { usePageTitle } from '../../hooks/usePageTitle'
import UndoToast from '../../components/UndoToast'
import { MyListContext, useMyListState } from './myListStore'
import { useRecentSearches } from '../../hooks/useRecentSearches'
import './realm.css'

// iPhone status bar / notch height (0 elsewhere)
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'

// ── Page title bar ────────────────────────────────────────────────────────────
function PageTitle({ activePage, searchQuery, film = false }) {
  const { C, words } = useRealm()
  const title =
    activePage === 'Search' ? 'SEARCH'     :
    activePage === 'Info'   ? (film ? words.film : words.series).toUpperCase() + ' INFO' :
    activePage === 'Person' ? 'CAST & CREW' :
    activePage.toUpperCase()

  return (
    <div style={{ marginBottom: 14 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
        <span aria-hidden="true" style={{ width: 26, height: 1, background: `linear-gradient(90deg, transparent, ${C.gold})` }} />
        <div style={{ fontSize: 10, letterSpacing: 'min(0.45em, 0.9vw)', color: C.gold, textTransform: 'uppercase', fontFamily: FONT.display, fontWeight: 600, whiteSpace: 'nowrap' }}>
          {words.realmLine}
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
  const { C, Emblem, name } = useRealm()
  usePageTitle(`My List · ${name}`)
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '35vh', gap: 18, textAlign: 'center' }}>
      <Emblem size={54} color={C.gold} strokeWidth={1} style={{ opacity: .6 }} />
      <div style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 20, color: C.textMuted }}>
        Your chronicle waits beyond the gate.
      </div>
      <button
        onClick={onSignIn}
        style={{
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em',
          color: C.bg, background: `linear-gradient(135deg, ${C.gold}, ${C.goldEnd})`,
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
const PAGES = new Set(['Dashboard', 'Archive', 'My List', 'Search', 'Info', 'Person', 'Compare'])

/** A whole TMDB realm: `realm` comes from createRealm(). */
export default function RealmApp({ realm }) {
  const { C, name, slug, nav, pageTo, Emblem, Backdrop, words } = realm

  const { user, loading } = useAuth()
  const navigate    = useNavigate()
  const location    = useLocation()
  const isCompact   = useIsCompact()
  const [searchParams, setSearchParams] = useSearchParams()

  const pageParam       = currentPage(searchParams.get('page'))
  const activePage      = PAGES.has(pageParam) ? pageParam : 'Dashboard'
  const searchQuery     = searchParams.get('q') || ''
  const selectedDramaId = searchParams.get('id') || null
  // Films open with &kind=movie; anything else is a series
  const selectedKind    = searchParams.get('kind') === 'movie' ? 'movie' : 'tv'

  // The user's list, fetched once and shared by every page of the realm
  const myList = useMyListState(realm)
  // Recent searches (this device only), shared by the navbar and Search page
  const recentSearches = useRecentSearches(slug)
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
    // The flag tells Info's Back that the previous entry is one of the realm's pages
    setSearchParams(next, { state: nav })
  }

  // Back from Info: step back only when the previous history entry is a
  // page of the realm (this entry was reached from inside the realm). Opened
  // directly, from a bookmark or from another realm, Back lands on the
  // realm's Dashboard instead of leaving the realm.
  const cameFromRealm = !!location.state?.[slug]
  const handleBack = () => {
    if (cameFromRealm && window.history.state?.idx > 0) navigate(-1)
    else handleNavigate('Dashboard')
  }

  // New pages start at the top; Back restores the previous scroll position
  useScrollMemory()

  // Which navbar entry is lit (Archive and Compare light Discover)
  const navActive =
    activePage === 'My List'  ? 'myList' :
    ['Dashboard', 'Archive', 'Compare'].includes(activePage) ? activePage.toLowerCase() :
    null

  // realm.css reads the colours from here
  const cssColors = {
    '--mid-bg': C.bg, '--mid-sea': C.primary, '--mid-gold': C.gold, '--mid-red': C.red,
    '--mid-text': C.text, '--mid-sheen': C.sheen, '--mid-raised': C.rgb.raised,
  }

  return (
    <RealmContext.Provider value={realm}>
    <MyListContext.Provider value={myList}>
    <div className="mid-root" style={{ ...cssColors, minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
      <Backdrop />

      <RealmNav
        C={C}
        FONT={FONT}
        realmKey={realm.key}
        name={name}
        runes={realm.runes}
        Emblem={Emblem}
        Tree={TreeGlyph}
        isCompact={isCompact}
        active={navActive}
        // Marks the entries as the realm's pages, for Info's Back button
        navState={nav}
        links={{
          dashboard: { to: pageTo('Dashboard') },
          archive:   { to: pageTo('Archive') },
          // Signed out, My List goes to sign-in (and back here afterwards)
          myList:    { to: pageTo('My List'), onNavigate: () => handleNavigate('My List') },
        }}
        // On the Search page a new search keeps its Series/Films choice
        search={{ label: `Search ${words.seriesMany}`, onSearch: q => handleNavigate('Search', q, activePage === 'Search' ? selectedKind : 'tv'), recents: recentSearches }}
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
          realmName={name}
          onReturnHome={() => handleNavigate('Dashboard')}
        >
          {activePage === 'Dashboard' && (
            <Dashboard isCompact={isCompact} />
          )}
          {activePage === 'Archive' && (
            <ArchivePage />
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
          {activePage === 'Compare' && (
            <RealmCompare />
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
    </RealmContext.Provider>
  )
}
