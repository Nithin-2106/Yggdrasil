import { useState, useEffect, useRef, useId } from 'react'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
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
import ProfileIcon from '../../components/ProfileIcon'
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
import { openCommandBar, commandShortcutLabel } from '../../utils/globalUi'
import { readCompareSet, compareToken } from '../../utils/compare'
import './midgard.css'

function SearchIcon({ size = 15, color }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <circle cx="10.5" cy="10.5" r="6.5" />
      <path d="M15.5 15.5L21 21" />
    </svg>
  )
}

// ── Navbar search bar (desktop and mobile share one component) ───────────────
// Focused and empty, it lists recent searches (`recent` from useRecentSearches).
// On phones the list sits in the menu's flow, pushing the realm links down.
function SearchBar({ onSearch, recent, mobile = false, narrow = false }) {
  const [query,   setQuery]   = useState('')
  const [focused, setFocused] = useState(false)
  const menu = useRecentMenu({ recent: recent.recent, query, onPick: q => onSearch(q) })

  const submit = () => {
    if (query.trim()) { onSearch(query.trim()); setQuery(''); menu.close() }
  }

  return (
    <div {...menu.wrapProps} style={{ position: 'relative', width: mobile ? '100%' : 'auto' }}>
    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', width: mobile ? '100%' : 'auto' }}>
      <button
        onClick={submit}
        aria-label="Search"
        style={{
          position: 'absolute', left: mobile ? 2 : 4, top: '50%', transform: 'translateY(-50%)',
          // a full 44px target on phones
          width: mobile ? 44 : 32, height: mobile ? 44 : 32, display: 'grid', placeItems: 'center',
          background: 'none', border: 'none', cursor: 'pointer', padding: 0, zIndex: 1,
        }}
      >
        <SearchIcon size={mobile ? 17 : 15} color={focused ? C.primary : C.textMuted} />
      </button>
      <input
        type="search"
        aria-label="Search dramas"
        placeholder="Seek a drama…"
        value={query}
        onChange={e => setQuery(e.target.value)}
        onKeyDown={e => { menu.onInputKeyDown(e); if (e.key === 'Enter') submit() }}
        aria-controls={menu.open ? menu.listId : undefined}
        autoComplete="off"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        style={{
          paddingLeft: mobile ? 46 : 36, paddingRight: 14,
          height: mobile ? 48 : 36,
          // Narrow desktops (under ~1200px) get a shorter field so the bar fits
          width: mobile ? '100%' : narrow ? (focused ? 190 : 140) : focused ? 240 : 180,
          boxSizing: 'border-box',
          background: focused ? 'rgba(14,24,32,0.95)' : 'rgba(10,20,27,0.7)',
          border: `1px solid ${focused ? C.primary + '88' : C.borderPrimary}`,
          borderRadius: 999,
          color: C.text, fontSize: mobile ? 15 : 13, fontFamily: FONT.story, fontStyle: 'italic',
          outline: 'none',
          transition: 'width .35s cubic-bezier(.16,1,.3,1), border-color .25s, box-shadow .25s, background .25s',
          boxShadow: focused ? `0 0 0 3px ${C.primary}1a, 0 0 22px ${C.primary}22` : 'none',
        }}
      />
    </div>
    <RecentMenu menu={menu} recent={recent.recent} forget={recent.forget} clear={recent.clear} inline={mobile} align="right" />
    </div>
  )
}

// ── Command bar button (next to search) ──────────────────────────────────────
// Opens the app-wide command bar; desktop shows the shortcut as a key hint.
function CommandIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect x="3" y="5" width="18" height="14" rx="3" />
      <path d="M7 10l3 2-3 2M12.5 14.5H17" />
    </svg>
  )
}

function CommandButton({ compact = false, showKey = true }) {
  const [hov, setHov] = useState(false)
  const keyLabel = commandShortcutLabel()
  return (
    <button
      type="button"
      onClick={() => openCommandBar()}
      aria-label="Open the command bar (Ctrl K)"
      title={`Command bar (${keyLabel})`}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 8, flexShrink: 0,
        height: compact ? 44 : 36, minWidth: compact ? 44 : 36, boxSizing: 'border-box',
        padding: compact || !showKey ? 0 : '0 8px 0 10px',
        borderRadius: compact ? 12 : 999,
        color: hov ? C.primary : C.textMuted,
        background: 'rgba(10,20,27,0.7)',
        border: `1px solid ${hov ? C.primary + '88' : C.borderPrimary}`,
        cursor: 'pointer', transition: 'color .2s ease, border-color .2s ease',
        WebkitTapHighlightColor: 'transparent', touchAction: 'manipulation',
      }}
    >
      <CommandIcon size={compact ? 18 : 16} />
      {!compact && showKey && (
        <kbd aria-hidden="true" style={{
          fontFamily: FONT.display, fontSize: 9.5, fontWeight: 600, letterSpacing: '0.08em',
          color: C.textMuted, padding: '2px 6px', borderRadius: 6, whiteSpace: 'nowrap',
          border: `1px solid ${C.borderPrimary}`, background: 'rgba(6,12,16,0.6)',
        }}>{keyLabel}</kbd>
      )}
    </button>
  )
}

// ── Nav link ──────────────────────────────────────────────────────────────────
function NavLink({ label, active, onClick, narrow = false }) {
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
        padding: narrow ? '10px 12px' : '10px 18px', cursor: 'pointer', whiteSpace: 'nowrap',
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

// ── "More" menu (desktop): the realm's other pages ───────────────────────────
// Rankings and Compare don't fit beside the three main links at 1024px, so
// they sit behind one small disclosure button.
const MORE_PAGES = [
  { page: 'Rankings', rune: 'ᛏ', note: 'Top rated, popular, trending' },
  { page: 'Compare',  rune: 'ᚷ', note: 'Up to three titles side by side' },
]

function MoreMenu({ activePage, onNavigate, narrow = false }) {
  const [open, setOpen] = useState(false)
  const [hovered, setHovered] = useState(false)
  const wrapRef = useRef(null)
  const btnRef = useRef(null)
  const menuId = useId()
  const active = MORE_PAGES.some(p => p.page === activePage)

  useEffect(() => {
    if (!open) return undefined
    const onDown = e => { if (!wrapRef.current?.contains(e.target)) setOpen(false) }
    const onKey = e => { if (e.key === 'Escape') { setOpen(false); btnRef.current?.focus() } }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  return (
    <div
      ref={wrapRef}
      style={{ position: 'relative' }}
      onBlur={e => { if (open && !e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
    >
      <button
        ref={btnRef}
        type="button"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-controls={menuId}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6,
          fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.22em', textTransform: 'uppercase',
          color: active || open ? C.gold : hovered ? C.text : C.textMuted,
          background: 'transparent', border: 'none', padding: narrow ? '10px 10px' : '10px 16px', cursor: 'pointer', whiteSpace: 'nowrap',
          transition: 'color .25s ease',
        }}
      >
        More
        <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform .2s ease' }}>
          <path d="M6 9l6 6 6-6" />
        </svg>
        <span aria-hidden="true" style={{
          position: 'absolute', left: '50%', bottom: 2, height: 2, width: 34, marginLeft: -17, borderRadius: 2,
          background: `linear-gradient(90deg, transparent, ${C.gold}, transparent)`, boxShadow: `0 0 10px ${C.gold}`,
          transform: `scaleX(${active ? 1 : 0})`, transition: 'transform .35s cubic-bezier(.16,1,.3,1)',
        }} />
      </button>
      {open && (
        <div id={menuId} style={{
          position: 'absolute', top: 'calc(100% + 8px)', left: '50%', transform: 'translateX(-50%)', zIndex: 120,
          minWidth: 250, padding: 6, borderRadius: 14, display: 'flex', flexDirection: 'column', gap: 2,
          background: 'rgba(9,16,21,0.98)', border: `1px solid ${C.borderGold}`, boxShadow: '0 20px 50px rgba(0,0,0,0.6)',
          animation: 'alfheim-mobile-menu-in .18s ease-out',
        }}>
          {MORE_PAGES.map(p => {
            const on = activePage === p.page
            return (
              <button
                key={p.page}
                type="button"
                className="mid-recent-item"
                aria-current={on ? 'page' : undefined}
                onClick={() => { setOpen(false); onNavigate(p.page) }}
                style={{
                  display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', padding: '10px 12px', minHeight: 44,
                  borderRadius: 10, cursor: 'pointer', background: on ? C.goldSoft : 'transparent',
                  border: `1px solid ${on ? C.borderGold : 'transparent'}`, color: on ? C.gold : C.text,
                }}
              >
                <span aria-hidden="true" style={{ fontSize: 16, color: on ? C.gold : C.primary, width: 18, textAlign: 'center' }}>{p.rune}</span>
                <span style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                  <span style={{ fontFamily: FONT.display, fontSize: 11.5, fontWeight: 600, letterSpacing: '0.18em', textTransform: 'uppercase' }}>{p.page}</span>
                  <span style={{ fontFamily: FONT.story, fontStyle: 'italic', fontSize: 14, color: C.textMuted }}>{p.note}</span>
                </span>
              </button>
            )
          })}
        </div>
      )}
    </div>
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

// Return-to-the-World-Tree button (desktop and mobile). `iconOnly` drops the
// YGGDRASIL label on narrow desktops so the navbar doesn't collide.
function TreeButton({ onClick, block = false, iconOnly = false }) {
  const [hov, setHov] = useState(false)
  return (
    <button
      onClick={onClick}
      aria-label={iconOnly ? 'Return to Yggdrasil' : undefined}
      title={iconOnly ? 'Yggdrasil' : undefined}
      onMouseEnter={() => setHov(true)}
      onMouseLeave={() => setHov(false)}
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 9,
        fontFamily: FONT.display, fontSize: 11, fontWeight: 600, letterSpacing: '0.24em',
        color: hov ? C.bg : C.gold,
        background: hov ? `linear-gradient(135deg, ${C.gold}, #D9AC55)` : 'rgba(238,199,114,0.06)',
        border: `1px solid ${hov ? C.gold : C.borderGold}`,
        borderRadius: 999,
        padding: block ? '0 20px' : iconOnly ? '9px 11px' : '9px 18px 9px 14px',
        minHeight: block ? 48 : 'auto',
        cursor: 'pointer',
        boxShadow: hov ? `0 0 24px ${C.gold}44` : 'none',
        transition: 'all .3s ease',
      }}
    >
      <TreeGlyph size={15} />
      {!iconOnly && 'YGGDRASIL'}
    </button>
  )
}

// iPhone status bar / notch height (0 elsewhere)
const SAFE_TOP = 'env(safe-area-inset-top, 0px)'

// ── Navbar ────────────────────────────────────────────────────────────────────
function Navbar({ activePage, onNavigate, onSearch, recent, isCompact }) {
  const navigate = useNavigate()
  const links    = ['Dashboard', 'Browse', 'My List']
  // The phone/tablet menu has room for every page
  const menuLinks = [...links, 'Rankings', 'Compare']
  const [menuOpen, setMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)
  // 1024–1199px: the full desktop bar would crowd, so it tightens up
  const narrow = useMediaQuery('(max-width: 1199px)') && !isCompact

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
    const onKey = e => { if (e.key === 'Escape') setMenuOpen(false) }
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
      `}</style>

      <nav style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        // Clears the iPhone status bar / notch (viewport-fit=cover)
        height: `calc(68px + ${SAFE_TOP})`, paddingTop: SAFE_TOP, boxSizing: 'border-box',
        background: solid ? 'rgba(6,12,16,0.9)' : 'linear-gradient(180deg, rgba(6,12,16,0.85), rgba(6,12,16,0))',
        borderBottom: `1px solid ${solid ? C.borderGold : 'transparent'}`,
        boxShadow: solid ? '0 10px 30px rgba(0,0,0,0.35)' : 'none',
        display: 'flex', alignItems: 'center',
        paddingLeft: isCompact ? 'max(16px, env(safe-area-inset-left, 0px))' : 36,
        paddingRight: isCompact ? 'max(16px, env(safe-area-inset-right, 0px))' : 36,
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
          aria-label="Midgard dashboard"
          style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 12, minWidth: 0, background: 'none', border: 'none', padding: 0, cursor: 'pointer', color: 'inherit', textAlign: 'left' }}
        >
          <SerpentEmblem size={isCompact ? 22 : 26} color={C.gold} style={{ filter: `drop-shadow(0 0 6px ${C.gold}66)` }} />
          <span style={{ display: 'flex', flexDirection: 'column', lineHeight: 1 }}>
            <span style={{
              fontFamily: FONT.deco, fontSize: isCompact ? 17 : 20, fontWeight: 700, letterSpacing: '0.16em',
              color: C.text, textShadow: `0 0 22px ${C.primary}55`, whiteSpace: 'nowrap',
              fontVariantLigatures: 'no-common-ligatures no-discretionary-ligatures',
            }}>MIDGARD</span>
            {!isCompact && (
              <span style={{ fontFamily: FONT.display, fontSize: 9, letterSpacing: '0.5em', color: C.primary, opacity: .75, marginTop: 5 }}>
                ᛗᛁᛞᚷᚨᚱᛞ
              </span>
            )}
          </span>
        </button>

        {/* Nav links — desktop only */}
        {!isCompact && (
          <div style={{ flex: 1, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 2 }}>
            {links.map((link, i) => (
              <span key={link} style={{ display: 'flex', alignItems: 'center' }}>
                {i > 0 && <span aria-hidden="true" style={{ width: 4, height: 4, transform: 'rotate(45deg)', background: C.gold, opacity: .35 }} />}
                <NavLink label={link} active={activePage === link} onClick={() => onNavigate(link)} narrow={narrow} />
              </span>
            ))}
            <span aria-hidden="true" style={{ width: 4, height: 4, transform: 'rotate(45deg)', background: C.gold, opacity: .35 }} />
            <MoreMenu activePage={activePage} onNavigate={onNavigate} narrow={narrow} />
          </div>
        )}

        {/* Right side */}
        <div style={{ flex: 1, display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: isCompact ? 10 : narrow ? 10 : 14 }}>
          {!isCompact && <SearchBar onSearch={onSearch} recent={recent} narrow={narrow} />}
          <CommandButton compact={isCompact} showKey={!narrow} />
          <ProfileIcon borderColor={C.borderGold} size={34} />
          {!isCompact && <TreeButton onClick={() => navigate('/')} iconOnly={narrow} />}

          {isCompact && (
            <button
              onClick={() => setMenuOpen(o => !o)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              style={{
                width: 44, height: 44, borderRadius: 12,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                background: menuOpen ? C.goldSoft : 'rgba(14,24,32,0.6)',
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
          <div onClick={() => setMenuOpen(false)} aria-hidden="true" style={{ position: 'fixed', inset: 0, top: `calc(68px + ${SAFE_TOP})`, zIndex: 98, background: 'rgba(3,7,10,0.55)' }} />
          <div style={{
            position: 'fixed', top: `calc(68px + ${SAFE_TOP})`, left: 0, right: 0, zIndex: 99,
            maxHeight: `calc(100dvh - 68px - ${SAFE_TOP})`, overflowY: 'auto',
            background: 'rgba(9,16,21,0.98)',
            borderBottom: `1px solid ${C.borderGold}`,
            boxShadow: '0 24px 50px rgba(0,0,0,0.5)',
            padding: '20px 16px 24px',
            display: 'flex', flexDirection: 'column', gap: 18,
            animation: 'alfheim-mobile-menu-in .22s ease-out',
          }}>
            <SearchBar mobile onSearch={handleSearchSubmit} recent={recent} />

            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              {menuLinks.map((link, i) => {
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
                    <span aria-hidden="true" style={{ fontSize: 15, color: active ? C.gold : C.primary, opacity: active ? 1 : .6, width: 16 }}>{['ᛞ', 'ᚱ', 'ᛗ', 'ᛏ', 'ᚷ'][i]}</span>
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
    // Compare opens on the titles already picked in this tab
    if (page === 'Compare') {
      const ids = readCompareSet('drama').map(i => compareToken('drama', i.id, i.kind)).join(',')
      if (ids) next.set('ids', ids)
    }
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

  return (
    <MyListContext.Provider value={myList}>
    <div className="mid-root" style={{ minHeight: '100vh', background: C.bg, color: C.text, overflowX: 'clip' }}>
      <Backdrop />

      <Navbar
        activePage={activePage}
        onNavigate={handleNavigate}
        // On the Search page a new search keeps its Series/Films choice
        onSearch={q => handleNavigate('Search', q, activePage === 'Search' ? selectedKind : 'tv')}
        recent={recentSearches}
        isCompact={isCompact}
      />

      <main style={{
        position: 'relative', zIndex: 1,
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
