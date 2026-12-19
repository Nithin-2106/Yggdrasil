import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { Link, useNavigate, useSearchParams, useLocation, useNavigationType } from 'react-router-dom'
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
import ProfileIcon from '../../components/ProfileIcon'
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
import { openCommandBar, commandShortcutLabel } from '../../utils/globalUi'
import './valhalla.css'

// Every page the realm knows; anything else in ?page= falls back to Dashboard
const PAGES = ['Dashboard', 'Browse', 'My List', 'Search', 'Info', 'Character', 'Person', 'Rankings', 'Compare']

// Pages that show one AniList record, keyed by ?id=
const ID_PAGES = ['Info', 'Character', 'Person']

// iPhones with a notch or Dynamic Island draw the page under the status bar
// (viewport-fit=cover): the fixed bar grows by the inset and keeps its
// content below it.
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'
const NAV_H    = 68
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
// Focused and empty, it offers the last few searches (on phones the list
// sits in the menu's flow, so it never covers the menu's links).
function SearchBar({ onSearch, recentSearches, mobile = false }) {
  const [query,   setQuery]   = useState('')
  const [focused, setFocused] = useState(false)
  const { recent, forget, clear } = recentSearches
  const rd = useRecentDropdown({ recent, forget, clear, query, onPick: q => onSearch(q) })

  const submit = () => {
    if (query.trim()) { rd.dismiss(); onSearch(query.trim()); setQuery('') }
  }

  return (
    <div style={{ width: mobile ? '100%' : 'auto', position: 'relative' }}>
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: mobile ? '100%' : 'auto' }}>
        <button
          onClick={submit}
          aria-label="Search"
          style={{
            position: 'absolute', left: mobile ? 2 : 4, top: '50%', transform: 'translateY(-50%)',
            width: mobile ? 44 : 32, height: mobile ? 44 : 32, display: 'grid', placeItems: 'center',
            background: 'none', border: 'none', cursor: 'pointer', padding: 0, zIndex: 1,
          }}
        >
          <SearchIcon size={mobile ? 17 : 15} color={focused ? C.primary : C.textMuted} />
        </button>
        <input
          type="search"
          aria-label="Search manga"
          placeholder="Seek a saga…"
          autoComplete="off"
          {...rd.inputProps}
          value={query}
          onChange={e => setQuery(e.target.value)}
          onKeyDown={e => { if (!rd.onKeyDown(e) && e.key === 'Enter') submit() }}
          onFocus={() => { setFocused(true); rd.inputProps.onFocus() }}
          onBlur={() => { setFocused(false); rd.inputProps.onBlur() }}
          style={{
            paddingLeft: mobile ? 42 : 36, paddingRight: 14,
            height: mobile ? 48 : 36,
            width: mobile ? '100%' : focused ? 240 : 180,
            boxSizing: 'border-box',
            background: focused ? 'rgba(26,18,14,0.95)' : 'rgba(18,12,9,0.7)',
            border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
            borderRadius: 999,
            color: C.text, fontSize: mobile ? 16 : 13, fontFamily: FONT.story, fontStyle: 'italic',
            outline: 'none',
            transition: 'width .35s cubic-bezier(.16,1,.3,1), border-color .25s, box-shadow .25s, background .25s',
            boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'none',
          }}
        />
      </div>
      {rd.open && <RecentSearchList {...rd.listProps} inline={mobile} />}
    </div>
  )
}

// ── Command bar button ───────────────────────────────────────────────────────
// Opens the app-wide command bar (also Ctrl K / ⌘K anywhere). A 44px round
// button on phones; on desktop a pill with the shortcut, which drops to the
// icon alone on narrower laptops so the bar never overflows.
function CommandIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="3" y="4.5" width="18" height="15" rx="3.5" />
      <path d="M7.5 10l3 2.5-3 2.5M12.5 15.5h4" />
    </svg>
  )
}

function CommandButton({ compact, showHint }) {
  const hint = showHint && !compact
  return (
    <button
      type="button"
      className="val-cmd-btn"
      onClick={() => openCommandBar()}
      aria-label="Open the command bar (Ctrl K)"
      title={`Command bar (${commandShortcutLabel()})`}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexShrink: 0,
        height: compact ? 44 : 36, minWidth: compact ? 44 : 36,
        padding: hint ? '0 8px 0 12px' : 0, boxSizing: 'border-box',
        borderRadius: compact ? 12 : 999,
        background: compact ? 'rgba(26,18,14,0.6)' : 'rgba(18,12,9,0.7)',
        border: `1px solid ${compact ? C.borderGold : C.borderPrimary}`,
        color: C.textMuted, cursor: 'pointer',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <CommandIcon size={compact ? 18 : 15} />
      {hint && (
        <kbd aria-hidden="true" style={{
          fontFamily: FONT.display, fontSize: 9.5, fontWeight: 700, letterSpacing: '0.08em', lineHeight: 1,
          color: C.gold, padding: '4px 7px', borderRadius: 6, whiteSpace: 'nowrap',
          background: C.goldSoft, border: `1px solid ${C.borderGold}`,
        }}>{commandShortcutLabel()}</kbd>
      )}
    </button>
  )
}

// ── Nav link ──────────────────────────────────────────────────────────────────
// Real links (open in a new tab works); same look as the old buttons.
function NavLink({ label, active, to, onClick }) {
  const [hovered, setHovered] = useState(false)
  return (
    <Link
      to={to}
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-current={active ? 'page' : undefined}
      style={{
        position: 'relative', display: 'inline-block', textDecoration: 'none', lineHeight: 'normal',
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
    </Link>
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
        background: hov ? `linear-gradient(135deg, ${C.gold}, #E2A954)` : 'rgba(245,207,120,0.06)',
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
function Navbar({ activePage, pathFor, onSearch, recentSearches, isCompact }) {
  const navigate = useNavigate()
  // Rankings joins the desktop bar only where it still fits beside the
  // search field and buttons; the phone menu always lists it (and Compare)
  const roomy    = useMediaQuery('(min-width: 1360px)')
  const links    = roomy ? ['Dashboard', 'Browse', 'My List', 'Rankings'] : ['Dashboard', 'Browse', 'My List']
  const menuLinks = ['Dashboard', 'Browse', 'My List', 'Rankings', 'Compare']
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  // Room for the command bar's shortcut hint
  const wide = useMediaQuery('(min-width: 1280px)')

  // Auto-close the mobile panel if the viewport grows past the breakpoint
  useEffect(() => { if (!isCompact) setMenuOpen(false) }, [isCompact])

  // The bar firms up once the page scrolls under it
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // The mobile panel: focus moves into it on open (the panel itself, so the
  // phone keyboard doesn't pop up for the search field), Escape closes it,
  // and focus goes back to the menu button when it closes
  const menuBtnRef = useRef(null)
  const panelRef   = useRef(null)
  useEffect(() => {
    if (!menuOpen) return
    const btn   = menuBtnRef.current
    const panel = panelRef.current
    panel?.focus({ preventScroll: true })
    // (Escape inside the search field's recent list closes only that list)
    const onKey = e => { if (e.key === 'Escape' && !e.defaultPrevented) setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      // Only if focus was still inside the panel (not after a navigation)
      if (btn?.isConnected && (!document.activeElement || document.activeElement === document.body || panel?.contains(document.activeElement))) {
        btn.focus({ preventScroll: true })
      }
    }
  }, [menuOpen])

  const closeMenu = () => setMenuOpen(false)
  const handleSearchSubmit = q => { onSearch(q); setMenuOpen(false) }
  const solid = scrolled || menuOpen

  return (
    <>
      <style>{`
        @keyframes alfheim-mobile-menu-in { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: translateY(0); } }
        .val-cmd-btn { transition: color .2s, border-color .2s, background .2s; }
        .val-cmd-btn:hover { color: ${C.primary} !important; border-color: ${C.primary}88 !important; }
      `}</style>

      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        height: BELOW_NAV, boxSizing: 'border-box',
        background: solid ? 'rgba(12,8,6,0.9)' : 'linear-gradient(180deg, rgba(12,8,6,0.85), rgba(12,8,6,0))',
        borderBottom: `1px solid ${solid ? C.borderGold : 'transparent'}`,
        boxShadow: solid ? '0 10px 30px rgba(0,0,0,0.35)' : 'none',
        display: 'flex', alignItems: 'center',
        padding: isCompact
          ? `${SAFE_TOP} max(16px, env(safe-area-inset-right, 0px)) 0 max(16px, env(safe-area-inset-left, 0px))`
          : `${SAFE_TOP} 36px 0`,
        transition: 'background .35s ease, border-color .35s ease, box-shadow .35s ease',
      }}>
        {/* aurora thread along the top edge */}
        <div aria-hidden="true" style={{
          position: 'absolute', top: 0, left: '8%', right: '8%', height: 1,
          background: `linear-gradient(90deg, transparent, ${C.primary}aa, ${C.aurora}aa, ${C.gold}aa, transparent)`,
        }} />

        {/* Logo */}
        <Link
          to={pathFor('Dashboard')}
          onClick={closeMenu}
          aria-label="Valhalla dashboard"
          style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, minHeight: 44, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', textAlign: 'left', textDecoration: 'none' }}
        >
          <ShieldEmblem size={isCompact ? 22 : 26} color={C.gold} style={{ filter: `drop-shadow(0 0 6px ${C.gold}66)` }} />
          <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
            <span style={{
              fontFamily: FONT.deco, fontSize: isCompact ? 17 : 20, fontWeight: 700, letterSpacing: '0.16em',
              color: C.text, textShadow: `0 0 22px ${C.primary}55`, whiteSpace: 'nowrap',
              fontVariantLigatures: 'no-common-ligatures no-discretionary-ligatures',
            }}>VALHALLA</span>
            {!isCompact && (
              <span style={{ fontFamily: FONT.display, fontSize: 9, letterSpacing: '0.5em', color: C.primary, opacity: .75, marginTop: 5 }}>
                ᚹᚨᛚᚺᚨᛚᛚᚨ
              </span>
            )}
          </span>
        </Link>

        {/* Nav links — desktop only */}
        {!isCompact && (
          <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
            {links.map((link, i) => (
              <span key={link} style={{ display: 'flex', alignItems: 'center' }}>
                {i > 0 && <span aria-hidden="true" style={{ width: 4, height: 4, transform: 'rotate(45deg)', background: C.gold, opacity: .35 }} />}
                <NavLink label={link} active={activePage === link} to={pathFor(link)} />
              </span>
            ))}
          </div>
        )}

        {/* Right side */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: isCompact ? 8 : wide ? 14 : 10 }}>
          {!isCompact && <SearchBar onSearch={onSearch} recentSearches={recentSearches} />}
          <CommandButton compact={isCompact} showHint={wide} />
          <ProfileIcon borderColor={C.borderGold} size={34} />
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
                background: menuOpen ? C.goldSoft : 'rgba(26,18,14,0.6)',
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
          <div onClick={() => setMenuOpen(false)} aria-hidden="true" style={{ position: 'fixed', inset: 0, top: BELOW_NAV, zIndex: 98, background: 'rgba(7,4,3,0.55)' }} />
          <div ref={panelRef} role="dialog" aria-label="Valhalla menu" tabIndex={-1} style={{
            outline: 'none',
            position: 'fixed', top: BELOW_NAV, left: 0, right: 0, zIndex: 99,
            maxHeight: `calc(100dvh - ${NAV_H}px - ${SAFE_TOP})`, overflowY: 'auto', boxSizing: 'border-box',
            background: 'rgba(16,11,8,0.98)',
            borderBottom: `1px solid ${C.borderGold}`,
            boxShadow: '0 24px 50px rgba(0,0,0,0.5)',
            padding: '20px max(16px, env(safe-area-inset-right, 0px)) calc(24px + env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px))',
            display: 'flex', flexDirection: 'column', gap: 18,
            animation: 'alfheim-mobile-menu-in .22s ease-out',
          }}>
            <SearchBar mobile onSearch={handleSearchSubmit} recentSearches={recentSearches} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {menuLinks.map((link, i) => {
                const active = activePage === link
                return (
                  <Link
                    key={link}
                    to={pathFor(link)}
                    onClick={closeMenu}
                    aria-current={active ? 'page' : undefined}
                    style={{
                      display: 'flex', alignItems: 'center', gap: 14, textDecoration: 'none',
                      textAlign: 'left', minHeight: 50, padding: '0 14px', borderRadius: 12,
                      fontFamily: FONT.display, fontSize: 13, fontWeight: 600, letterSpacing: '0.2em', textTransform: 'uppercase',
                      color: active ? C.gold : C.textMuted,
                      background: active ? C.goldSoft : 'transparent',
                      border: `1px solid ${active ? C.borderGold : 'transparent'}`,
                      cursor: 'pointer', transition: 'all .2s ease',
                    }}
                  >
                    <span aria-hidden="true" style={{ fontSize: 15, color: active ? C.gold : C.primary, opacity: active ? 1 : .6, width: 16 }}>{['ᛞ', 'ᚱ', 'ᛗ', 'ᛏ', 'ᚷ'][i]}</span>
                    {link}
                  </Link>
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

  // Nav targets as real links: My List goes straight to sign-in when
  // nobody is signed in (once auth has resolved)
  const pathFor = page => (page === 'My List' && !user && !loading ? '/profile' : pagePath(page))

  // Central navigation handler — navigate is stable here at the top level
  const handleNavigate = (page, payload = '') => {
    // While auth is still resolving, let the render guard below decide
    if (page === 'My List' && !user && !loading) { navigate('/profile'); return }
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

      <Navbar
        activePage={activePage}
        pathFor={pathFor}
        onSearch={runSearch}
        recentSearches={recentSearches}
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
            <SignInPrompt onSignIn={() => navigate('/profile')} />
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
