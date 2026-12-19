import { useState, useEffect, useRef } from 'react'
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
import ProfileIcon from '../../components/ProfileIcon'
import ErrorBoundary from '../../components/ErrorBoundary'
import { useAuth } from '../../context/AuthContext'
import { C, FONT } from './theme'
import { ElvenStar, TreeGlyph, KnotRule } from './ornaments'
import { useScrollMemory } from './useScrollMemory'
import RealmUndo from './RealmUndo'
import { RecentMenu } from './RecentSearches'
import { useRecentMenu } from './useRecentMenu'
import { useRecentSearches } from '../../hooks/useRecentSearches'
import { openCommandBar, commandShortcutLabel } from '../../utils/globalUi'
import { compareHref, readCompareSet } from '../../utils/compare'
import './alfheim.css'

// iPhone notch / status bar: the fixed navbar grows by the top safe area
// (the page sets viewport-fit=cover), and what hangs below it moves down too.
const SAFE_TOP  = 'env(safe-area-inset-top, 0px)'
const NAV_H     = 68
const BELOW_NAV = `calc(${NAV_H}px + ${SAFE_TOP})`

function SearchIcon({ size = 15, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </svg>
  )
}

// ── Navbar search bar (desktop and mobile share one component) ───────────────
// Focused and empty, it offers recent searches: below the box on desktop,
// in the menu's flow on phones (pushing the links down, never covering them)
function SearchBar({ onSearch, recents, mobile = false }) {
  const [query,   setQuery]   = useState('')
  const [focused, setFocused] = useState(false)

  const submit = () => {
    if (query.trim()) { onSearch(query.trim()); setQuery('') }
  }
  const menu = useRecentMenu({ recents, query, onPick: q => { setQuery(''); onSearch(q) } })

  return (
    <div {...menu.wrapProps} style={{ position: 'relative', width: mobile ? '100%' : 'auto' }}>
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: mobile ? '100%' : 'auto' }}>
      <button
        onClick={submit}
        aria-label="Search"
        style={{
          position: 'absolute', left: mobile ? 8 : 4, top: '50%', transform: 'translateY(-50%)',
          width: 32, height: 32, display: 'grid', placeItems: 'center',
          background: 'none', border: 'none', cursor: 'pointer', padding: 0, zIndex: 1,
        }}
      >
        <SearchIcon size={mobile ? 17 : 15} color={focused ? C.primary : C.textMuted} />
      </button>
      <input
        type="search"
        aria-label="Search anime"
        placeholder="Seek an anime…"
        autoComplete="off"
        {...menu.inputProps}
        value={query}
        onChange={e => { setQuery(e.target.value); menu.onType() }}
        onKeyDown={e => { if (!menu.onKeyDown(e) && e.key === 'Enter') submit() }}
        onFocus={() => { setFocused(true); menu.onFocus() }}
        onBlur={() => setFocused(false)}
        style={{
          paddingLeft: mobile ? 42 : 36, paddingRight: 14,
          height: mobile ? 48 : 36,
          width: mobile ? '100%' : focused ? 240 : 180,
          boxSizing: 'border-box',
          background: focused ? 'rgba(14,21,38,0.95)' : 'rgba(10,17,32,0.7)',
          border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
          borderRadius: 999,
          color: C.text, fontSize: mobile ? 15 : 13, fontFamily: FONT.story, fontStyle: 'italic',
          outline: 'none',
          transition: 'width .35s cubic-bezier(.16,1,.3,1), border-color .25s, box-shadow .25s, background .25s',
          boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'none',
        }}
      />
    </div>
    <RecentMenu menu={menu} inline={mobile} style={mobile ? undefined : { left: 'auto', width: 280 }} />
    </div>
  )
}

// ── Command bar button ───────────────────────────────────────────────────────
// A small rune-ringed magnifier beside the search box; desktop also shows the
// shortcut (from 1280px, so the bar never crowds at 1024px)
function CommandIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
      <path d="M10.5 7v7M10.5 9.2l2.4-1.6M10.5 11.6l2.4-1.6" />
    </svg>
  )
}

function CommandButton({ isCompact }) {
  const keys = commandShortcutLabel()
  return (
    <button
      type="button"
      className="alf-cmd-btn"
      onClick={openCommandBar}
      aria-label="Open the command bar (Ctrl K)"
      aria-keyshortcuts="Control+K Meta+K"
      title={`Command bar (${keys})`}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexShrink: 0,
        height: isCompact ? 44 : 36, minWidth: isCompact ? 44 : 36, padding: isCompact ? 0 : '0 10px',
        borderRadius: isCompact ? 12 : 999, boxSizing: 'border-box',
        color: C.primary, background: 'rgba(10,17,32,0.7)', border: `1px solid ${C.borderPrimary}`,
        cursor: 'pointer', WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <CommandIcon size={isCompact ? 18 : 16} />
      {!isCompact && (
        <kbd className="alf-cmd-kbd" aria-hidden="true" style={{
          fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.08em', lineHeight: 1,
          color: C.textMuted, padding: '4px 6px', borderRadius: 6,
          border: '1px solid rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)', whiteSpace: 'nowrap',
        }}>{keys}</kbd>
      )}
    </button>
  )
}

// ── Nav link ──────────────────────────────────────────────────────────────────
function NavLink({ label, active, onClick }) {
  const [hovered, setHovered] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-current={active ? 'page' : undefined}
      style={{
        position: 'relative',
        fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.22em',
        textTransform: 'uppercase',
        color: active ? C.gold : hovered ? C.text : C.textMuted,
        background: 'transparent', border: 'none',
        padding: '10px 18px', cursor: 'pointer', whiteSpace: 'nowrap',
        transition: 'color .25s ease',
      }}
    >
      {label}
      {/* glowing leaf underline */}
      <span aria-hidden="true" style={{
        position: 'absolute', left: '50%', bottom: 2, height: 2, width: 34, marginLeft: -17,
        borderRadius: 2,
        background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`,
        boxShadow: `0 0 10px ${C.gold}`,
        transform: `scaleX(${active ? 1 : hovered ? 0.5 : 0})`,
        opacity: active ? 1 : 0.6,
        transition: 'transform .35s cubic-bezier(.16,1,.3,1)',
      }} />
    </button>
  )
}

function HamburgerIcon({ open, color }) {
  const bar = { display: 'block', height: 1.6, width: '100%', background: color, borderRadius: 2, transition: 'transform .25s ease, opacity .2s ease' }
  return (
    <div style={{ width: 20, height: 14, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
      <span style={{ ...bar, transform: open ? 'translateY(6.2px) rotate(45deg)' : 'none' }} />
      <span style={{ ...bar, width: open ? '100%' : '70%', opacity: open ? 0 : 1 }} />
      <span style={{ ...bar, transform: open ? 'translateY(-6.2px) rotate(-45deg)' : 'none' }} />
    </div>
  )
}

// Return-to-the-World-Tree button (desktop and mobile)
function TreeButton({ onClick, block = false }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 9,
        fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em',
        color: hov ? C.bg : C.gold,
        background: hov ? `linear-gradient(135deg, ${C.gold}, #E3B45F)` : 'rgba(242,207,126,0.06)',
        border: `1px solid ${hov ? C.gold : C.borderGold}`,
        borderRadius: 999,
        padding: block ? '0 20px' : '9px 18px 9px 14px',
        minHeight: block ? 48 : 'auto',
        cursor: 'pointer',
        boxShadow: hov ? `0 0 24px ${C.gold}44` : 'none',
        transition: 'all .3s ease',
      }}
    >
      <TreeGlyph size={15} />
      YGGDRASIL
    </button>
  )
}

// ── Navbar ────────────────────────────────────────────────────────────────────
function Navbar({ activePage, onNavigate, onSearch, recents, isCompact }) {
  const navigate = useNavigate()
  const links    = ['Dashboard', 'Browse', 'My List']
  // Rankings joins the desktop bar only where it fits (1280px and up; below
  // that it's on the Dashboard); the phone/tablet menu always has both
  const wideLinks   = ['Rankings']
  const mobileLinks = [...links, 'Rankings', 'Compare']
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  const menuBtnRef = useRef(null)

  // Auto-close the mobile panel if the viewport grows past the breakpoint
  useEffect(() => { if (!isCompact) setMenuOpen(false) }, [isCompact])

  // The bar firms up once the page scrolls under it
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Escape closes the mobile panel
  useEffect(() => {
    if (!menuOpen) return
    // and hands focus back to the menu button
    const onKey = e => { if (e.key === 'Escape') { setMenuOpen(false); menuBtnRef.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])

  const handleNav = page => { onNavigate(page); setMenuOpen(false) }
  const handleSearchSubmit = q => { onSearch(q); setMenuOpen(false) }
  const solid = scrolled || menuOpen

  return (
    <>
      <style>{`
        @keyframes alfheim-mobile-menu-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
        .alf-cmd-btn { transition: border-color .2s, box-shadow .2s, background .2s; }
        .alf-cmd-btn:hover { border-color: ${C.primary}99 !important; background: rgba(14,21,38,0.95) !important; box-shadow: 0 0 16px ${C.primary}26; }
        @media (max-width: 1279px) { .alf-cmd-kbd { display: none; } .alf-nav-wide { display: none !important; } }
      `}</style>

      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        height: NAV_H, boxSizing: 'content-box',
        background: solid ? 'rgba(7,11,22,0.9)' : 'linear-gradient(180deg, rgba(7,11,22,0.85), rgba(7,11,22,0))',
        borderBottom: `1px solid ${solid ? C.borderGold : 'transparent'}`,
        boxShadow: solid ? '0 10px 30px rgba(0,0,0,0.35)' : 'none',
        display: 'flex', alignItems: 'center',
        padding: isCompact
          ? `${SAFE_TOP} max(16px, env(safe-area-inset-right, 0px)) 0 max(16px, env(safe-area-inset-left, 0px))`
          : `${SAFE_TOP} max(36px, env(safe-area-inset-right, 0px)) 0 max(36px, env(safe-area-inset-left, 0px))`,
        transition: 'background .35s ease, border-color .35s ease, box-shadow .35s ease',
      }}>
        {/* aurora thread along the top edge */}
        <div aria-hidden="true" style={{
          position: 'absolute', top: 0, left: '8%', right: '8%', height: 1,
          background: `linear-gradient(90deg, transparent, ${C.primary}aa, ${C.aurora}aa, ${C.gold}aa, transparent)`,
        }} />

        {/* Logo */}
        <button
          onClick={() => handleNav('Dashboard')}
          aria-label="Alfheim dashboard"
          style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', textAlign: 'left' }}
        >
          <ElvenStar size={isCompact ? 22 : 26} color={C.gold} style={{ filter: `drop-shadow(0 0 6px ${C.gold}66)` }} />
          <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
            <span style={{
              fontFamily: FONT.deco, fontSize: isCompact ? 17 : 20, fontWeight: 700, letterSpacing: '0.16em',
              color: C.text, textShadow: `0 0 22px ${C.primary}55`, whiteSpace: 'nowrap',
              fontVariantLigatures: 'no-common-ligatures no-discretionary-ligatures',
            }}>ALFHEIM</span>
            {!isCompact && (
              <span style={{ fontFamily: FONT.display, fontSize: 9, letterSpacing: '0.5em', color: C.primary, opacity: .75, marginTop: 5 }}>
                ᚨᛚᚠᚺᛖᛁᛗ
              </span>
            )}
          </span>
        </button>

        {/* Nav links — desktop only */}
        {!isCompact && (
          <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
            {[...links, ...wideLinks].map((link, i) => (
              <span key={link} className={wideLinks.includes(link) ? 'alf-nav-wide' : undefined} style={{ display: 'flex', alignItems: 'center' }}>
                {i > 0 && <span aria-hidden="true" style={{ width: 4, height: 4, transform: 'rotate(45deg)', background: C.gold, opacity: .35 }} />}
                <NavLink label={link} active={activePage === link} onClick={() => onNavigate(link)} />
              </span>
            ))}
          </div>
        )}

        {/* Right side */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: isCompact ? 10 : 14 }}>
          {!isCompact && <SearchBar onSearch={onSearch} recents={recents} />}
          <CommandButton isCompact={isCompact} />
          <ProfileIcon borderColor={C.borderGold} size={isCompact ? 44 : 34} />
          {!isCompact && <TreeButton onClick={() => navigate('/')} />}

          {isCompact && (
            <button
              ref={menuBtnRef}
              onClick={() => setMenuOpen(o => !o)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              style={{
                width: 44, height: 44, borderRadius: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: menuOpen ? C.goldSoft : 'rgba(14,21,38,0.6)',
                border: `1px solid ${menuOpen ? C.gold + '88' : C.borderGold}`,
                cursor: 'pointer', transition: 'all .2s ease', flexShrink: 0,
              }}
            >
              <HamburgerIcon open={menuOpen} color={menuOpen ? C.gold : C.text} />
            </button>
          )}
        </div>
      </nav>

      {/* Mobile dropdown panel */}
      {isCompact && menuOpen && (
        <>
          <div onClick={() => setMenuOpen(false)} aria-hidden="true" style={{ position: 'fixed', inset: 0, top: BELOW_NAV, zIndex: 98, background: 'rgba(4,6,14,0.55)' }} />
          <div style={{
            position: 'fixed', top: BELOW_NAV, left: 0, right: 0, zIndex: 99,
            maxHeight: `calc(100dvh - ${NAV_H}px - ${SAFE_TOP})`, overflowY: 'auto', boxSizing: 'border-box',
            background: 'rgba(9,14,28,0.98)',
            borderBottom: `1px solid ${C.borderGold}`,
            boxShadow: '0 24px 50px rgba(0,0,0,0.5)',
            padding: '20px max(16px, env(safe-area-inset-right, 0px)) calc(24px + env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px))',
            display: 'flex', flexDirection: 'column', gap: 18,
            animation: 'alfheim-mobile-menu-in .22s ease-out',
          }}>
            <SearchBar mobile onSearch={handleSearchSubmit} recents={recents} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {mobileLinks.map((link, i) => {
                const active = activePage === link
                return (
                  <button
                    key={link}
                    onClick={() => handleNav(link)}
                    aria-current={active ? 'page' : undefined}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 14,
                      textAlign: 'left', minHeight: 50, padding: '0 14px', borderRadius: 12,
                      fontFamily: FONT.display, fontSize: 13, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
                      color: active ? C.gold : C.textMuted,
                      background: active ? C.goldSoft : 'transparent',
                      border: `1px solid ${active ? C.borderGold : 'transparent'}`,
                      cursor: 'pointer', transition: 'all .2s ease',
                    }}
                  >
                    <span aria-hidden="true" style={{ fontSize: 15, color: active ? C.gold : C.primary, opacity: active ? 1 : .6, width: 16 }}>{['ᛞ', 'ᚱ', 'ᛗ', 'ᛏ', 'ᛒ'][i]}</span>
                    {link}
                  </button>
                )
              })}
            </div>

            <TreeButton block onClick={() => { navigate('/'); setMenuOpen(false) }} />
          </div>
        </>
      )}
    </>
  )
}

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
    // Compare opens with whatever was being compared in this tab
    if (page === 'Compare') { navigate(compareHref('anime', readCompareSet('anime'))); return }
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

  return (
    <div className="alf-root" style={{ minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
      <Backdrop />

      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        onSearch={q => handleNavigate('Search', q)}
        recents={recents}
        isCompact={isCompact}
      />

      <main style={{
        position: 'relative', zIndex: 1,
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
