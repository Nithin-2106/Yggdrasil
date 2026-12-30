// The one navbar of the whole app: in the realms (RealmNav.jsx) and on the
// pages about you (AsgardNav.jsx). Both give it a name, an emblem, their
// colours (`C`, turned into the CSS variables of NavBar.css) and their links.
//
// Desktop (1024px and up), one 68px glass bar:
//   [emblem + name]  links · menu ▾   …   [search  Ctrl K] [tree Yggdrasil] [profile]
// The menu opens a two-column panel; it is lit while one of its pages is
// the current one.
//
// Phones and tablets (below 1024px):
//   [emblem + name]  …  [search] [menu] [profile]
// The menu button opens a panel with the links, the menu's groups as two
// columns of tiles, and the way back to Yggdrasil.
import { useEffect, useId, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import ProfileIcon from './ProfileIcon'
import { useKeyboardRoom } from '../hooks/useKeyboardRoom'
import { commandShortcutLabel, openCommandBar } from '../utils/globalUi'
import './NavBar.css'

// ── Icons (24px grid, stroked in currentColor) ──────────────────────────────
const ICON_PATHS = {
  dashboard: <><path d="M4 10.5 12 4l8 6.5" /><path d="M6 9v10h12V9" /><path d="M10 19v-5h4v5" /></>,
  archive:   <><path d="M3.5 4.5h17V9h-17z" /><path d="M5 9v10.5h14V9" /><path d="M9.5 13h5" /></>,
  myList:    <><path d="M7 3.5h10a1 1 0 0 1 1 1V20l-6-3.6L6 20V4.5a1 1 0 0 1 1-1z" /><path d="M9.5 8h5M9.5 11h3.5" /></>,
  compare:   <><path d="M12 4v16M8 20h8" /><path d="M5 7h14" /><path d="M5 7 2.5 13a3 3 0 0 0 5 0z" /><path d="m19 7-2.5 6a3 3 0 0 0 5 0z" /></>,
  oracle:    <><path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 10.9 10.1 9z" /><path d="M18.5 16.5v4M16.5 18.5h4" /></>,
  chronicle: <><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v3.5h3.5" /><path d="M12 8v4.2l2.8 1.8" /></>,
  legends:   <><path d="M6 21V8l6-5 6 5v13M6 14h12M9 14V9.500a3 3 0 0 1 6 0V14M4 21h16" /></>,
  search:    <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></>,
  analytics: <><path d="M4 20h16" /><path d="M6.500 20v-6M12 20V5M17.500 20V10" /></>,
  chevron:   <path d="m6 9 6 6 6-6" />,
}

function Icon({ name, size = 18, strokeWidth = 1.7 }) {
  return (
    <svg className="rn-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {ICON_PATHS[name]}
    </svg>
  )
}

// The menu panel's entries, in order
const megaItemsIn = el => [...(el?.querySelectorAll('.rn-mega-item') || [])]

// A plain left click (not a new-tab click) can be handled in the app
const isPlainClick = e => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented

// The page's palette as CSS variables (same idea as featureTheme's themeVars)
function navVars(C) {
  return {
    '--rn-bg': C.bg,
    '--rn-surface': C.surface,
    '--rn-primary': C.primary,
    '--rn-primary-soft': C.primarySoft,
    '--rn-aurora': C.aurora,
    '--rn-gold': C.gold,
    '--rn-gold-soft': C.goldSoft,
    '--rn-text': C.text,
    '--rn-muted': C.textMuted,
    '--rn-dim': C.textDim,
    '--rn-line': C.borderPrimary,
    '--rn-line-gold': C.borderGold,
  }
}

/**
 * One destination: a router link ({ to, state, onNavigate }).
 * `onNavigate` replaces a plain click (the href still serves new-tab
 * clicks); `onDone` closes whatever menu holds the item.
 */
function NavItem({ item, className, onDone, children, ...rest }) {
  return (
    <Link
      to={item.to}
      state={item.state}
      className={className}
      aria-current={item.active ? 'page' : undefined}
      onClick={e => {
        if (item.onNavigate && isPlainClick(e)) { e.preventDefault(); item.onNavigate() }
        onDone?.()
      }}
      {...rest}
    >
      {children}
    </Link>
  )
}

function HamburgerIcon({ open }) {
  return (
    <span className={`rn-burger-icon${open ? ' is-open' : ''}`} aria-hidden="true">
      <span /><span /><span />
    </span>
  )
}

const accent = item => (item.accent ? { '--rn-primary': item.accent, '--rn-primary-soft': `color-mix(in srgb, ${item.accent} 12%, transparent)` } : undefined)
// A place's own sign: a stroked icon, or a realm's rune in its colour
const Sign = ({ item }) => (item.rune ? <span className="rn-rune">{item.rune}</span> : <Icon name={item.icon} />)

/**
 * Props:
 *   C              the page's palette
 *   name, runes    "Alfheim", "ᚨᛚᚠᚺᛖᛁᛗ"
 *   Emblem, Tree   its emblem and tree glyph components
 *   home           where the emblem leads: { to, state?, label }
 *   links          the pages on the bar: [{ key, label, icon, to, state?, onNavigate?, active? }]
 *   menu           { label, groups: [{ key, label, note?, items }] }; its items
 *                  also have a `note`, and may have { rune, accent } for an icon
 *   isCompact      below 1024px
 *   searchLabel    "Search anime"
 *   searchField    (mobile, inputRef) → the search field; without one the
 *                  search opens the command bar (CommandBar.jsx)
 */
export default function NavBar({ C, name, runes, Emblem, Tree, home, links, menu, isCompact, searchLabel, searchField }) {
  const location = useLocation()

  // Open menus belong to the page they were opened on: any navigation
  // (a link, a search, Back) closes them, as does crossing the breakpoint
  const [menuAt, setMenuAt] = useState(null)
  const [openAt, setOpenAt] = useState(null)
  const menuOpen = isCompact && menuAt === location.key
  useKeyboardRoom(menuOpen)
  const panelOpen = !isCompact && openAt === location.key
  const closeMenu = () => setMenuAt(null)
  const closePanel = () => setOpenAt(null)
  // Crossing the breakpoint forgets both, so neither comes back when the
  // window is resized back across it
  const [compactAt, setCompactAt] = useState(isCompact)
  if (compactAt !== isCompact) {
    setCompactAt(isCompact)
    setMenuAt(null)
    setOpenAt(null)
  }

  // The bar firms up once the page scrolls under it
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > 12)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const { groups } = menu
  const menuActive = groups.some(g => g.items.some(i => i.active))
  const solid = scrolled || menuOpen || panelOpen

  // ── Menu panel (desktop) ──────────────────────────────────────────────────
  const megaId = useId()
  const megaRef = useRef(null)
  const megaBtnRef = useRef(null)
  const focusFirstRef = useRef(false)

  useEffect(() => {
    if (!panelOpen) return undefined
    if (focusFirstRef.current) { focusFirstRef.current = false; megaItemsIn(megaRef.current)[0]?.focus() }
    const onDown = e => { if (!megaRef.current?.contains(e.target)) setOpenAt(null) }
    const onKey = e => {
      if (e.key === 'Escape' && !e.defaultPrevented) { setOpenAt(null); megaBtnRef.current?.focus() }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [panelOpen])

  const onMegaBtnKey = e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (panelOpen) megaItemsIn(megaRef.current)[0]?.focus()
      else { focusFirstRef.current = true; setOpenAt(location.key) }
    }
  }
  // Up/Down (and Home/End) move through the entries
  const onMegaKey = e => {
    const items = megaItemsIn(megaRef.current)
    const i = items.indexOf(document.activeElement)
    const go = n => { e.preventDefault(); items[(n + items.length) % items.length]?.focus() }
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i < 0 ? items.length - 1 : i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(items.length - 1)
  }

  // ── Phone/tablet panel ────────────────────────────────────────────────────
  // Focus moves into the panel on open (the panel itself, so the phone
  // keyboard stays down; the search button focuses the field instead), Tab
  // stays inside it and the menu button, Escape closes it, the page behind
  // stops scrolling, and focus returns to the menu button afterwards. The
  // command bar closes it: it opens on top and owns the keyboard.
  const panelId = useId()
  const menuBtnRef = useRef(null)
  const panelRef = useRef(null)
  const panelSearchRef = useRef(null)
  const focusSearchRef = useRef(false)
  useEffect(() => {
    if (!menuOpen) return undefined
    const btn = menuBtnRef.current
    const panel = panelRef.current
    if (focusSearchRef.current) { focusSearchRef.current = false; panelSearchRef.current?.focus({ preventScroll: true }) }
    else panel?.focus({ preventScroll: true })
    const savedOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const close = () => setMenuAt(null)
    const onKey = e => {
      // Ctrl+K / Cmd+K opens the command bar over the menu
      if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || '').toLowerCase() === 'k') { close(); return }
      // Handled already (Escape inside the search dropdown closes only the
      // dropdown), or meant for a dialog open on top
      if (e.defaultPrevented || document.activeElement?.closest?.('[aria-modal="true"]')) return
      if (e.key === 'Escape') { close(); return }
      if (e.key !== 'Tab' || !panel) return
      const nodes = [btn, ...panel.querySelectorAll('a[href], button:not([disabled]):not([tabindex="-1"]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        .filter(n => n && n.getClientRects().length > 0)
      if (!nodes.length) return
      const first = nodes[0]
      const last = nodes[nodes.length - 1]
      const at = document.activeElement
      if (!nodes.includes(at)) { e.preventDefault(); (e.shiftKey ? last : first).focus() }
      else if (e.shiftKey && at === first) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    window.addEventListener('ygg:pick', close)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('ygg:pick', close)
      document.body.style.overflow = savedOverflow
      const at = document.activeElement
      if (btn?.isConnected && (!at || at === document.body || panel?.contains(at))) btn.focus({ preventScroll: true })
    }
  }, [menuOpen])

  // The search button: open the menu and focus its field in the same tap,
  // so phones raise the on-screen keyboard
  const openSearch = () => {
    if (!searchField) { closeMenu(); openCommandBar(); return }
    if (!menuOpen) {
      // The panel's opening effect focuses the field too (not the panel)
      focusSearchRef.current = true
      flushSync(() => setMenuAt(location.key))
    }
    panelSearchRef.current?.focus({ preventScroll: true })
  }

  const tree = (
    <>
      <Tree size={15} />
      <span className="rn-tree-label">Yggdrasil</span>
    </>
  )
  return (
    <div className="rn" style={navVars(C)}>
      <nav className={`rn-bar${solid ? ' is-solid' : ''}${isCompact ? ' is-compact' : ''}`} aria-label={`${name} navigation`}>
        <NavItem item={home} className="rn-logo" aria-label={home.label} onDone={closeMenu}>
          <Emblem size={isCompact ? 22 : 24} color={C.gold} style={{ filter: `drop-shadow(0 0 6px ${C.gold}66)` }} />
          <span className="rn-logo-text">
            <span className="rn-logo-name">{name.toUpperCase()}</span>
            {!isCompact && <span className="rn-logo-runes" aria-hidden="true">{runes}</span>}
          </span>
        </NavItem>

        {/* Pages (desktop) */}
        {!isCompact && (
          <div className={`rn-links${links.length ? '' : ' is-alone'}`}>
            {links.map(item => (
              <span key={item.key} className="rn-link-wrap">
                <NavItem item={item} className={`rn-link${item.active ? ' is-active' : ''}`}>{item.label}</NavItem>
                <span className="rn-sep" aria-hidden="true" />
              </span>
            ))}
            <div
              ref={megaRef}
              className="rn-discover"
              // Focus moving elsewhere (Tab) closes it; a click inside that
              // lands on no focusable thing (relatedTarget null) doesn't, and
              // clicks outside are handled by the pointerdown listener
              onBlur={e => { if (panelOpen && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) closePanel() }}
            >
              <button
                ref={megaBtnRef}
                type="button"
                className={`rn-link rn-discover-btn${menuActive ? ' is-active' : ''}${panelOpen ? ' is-open' : ''}`}
                aria-expanded={panelOpen}
                aria-controls={megaId}
                onClick={() => setOpenAt(panelOpen ? null : location.key)}
                onKeyDown={onMegaBtnKey}
              >
                {menu.label}
                <Icon name="chevron" size={10} strokeWidth={2.4} />
                {menuActive && <span className="rn-sr">(current section)</span>}
              </button>
              {panelOpen && (
                <div id={megaId} className="rn-mega" onKeyDown={onMegaKey}>
                  {groups.map(g => (
                    <div key={g.key} className="rn-mega-group" role="group" aria-labelledby={`${megaId}-${g.key}`}>
                      <div id={`${megaId}-${g.key}`} className="rn-group-label">
                        <span>{g.label}</span>
                        {g.note && <span className="rn-group-note">{g.note}</span>}
                      </div>
                      {g.items.map(item => (
                        <NavItem key={item.key} item={item} className={`rn-mega-item${item.active ? ' is-active' : ''}`} style={accent(item)} onDone={closePanel}>
                          <span className="rn-mega-icon"><Sign item={item} /></span>
                          <span className="rn-mega-text">
                            <span className="rn-mega-label">{item.label}</span>
                            <span className="rn-mega-note">{item.note}</span>
                          </span>
                        </NavItem>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Search, Yggdrasil and the profile (desktop); search, menu and
            the profile (phones) — the profile always at the far right */}
        <div className="rn-actions">
          {!isCompact && (searchField ? searchField(false) : (
            <button type="button" className="rn-search-look" onClick={openCommandBar} aria-keyshortcuts="Control+K Meta+K">
              <Icon name="search" size={15} strokeWidth={1.8} />
              <span>{searchLabel}…</span>
              <kbd className="rn-search-kbd" aria-hidden="true">{commandShortcutLabel()}</kbd>
            </button>
          ))}
          {!isCompact && (
            <Link to="/" className="rn-btn rn-tree" aria-label="Return to Yggdrasil" title="Yggdrasil">{tree}</Link>
          )}
          {isCompact && (
            <button type="button" className="rn-btn rn-search-open" onClick={openSearch} aria-label={searchLabel} aria-controls={searchField ? panelId : undefined}>
              <Icon name="search" size={19} strokeWidth={1.8} />
            </button>
          )}
          {isCompact && (
            <button
              ref={menuBtnRef}
              type="button"
              className={`rn-btn rn-burger${menuOpen ? ' is-open' : ''}`}
              onClick={() => setMenuAt(menuOpen ? null : location.key)}
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              aria-controls={panelId}
            >
              <HamburgerIcon open={menuOpen} />
            </button>
          )}
          <ProfileIcon glow={C.primary} size={isCompact ? 44 : 36} />
        </div>
      </nav>

      {menuOpen && (
        <>
          <div className="rn-scrim" onClick={closeMenu} aria-hidden="true" />
          <div ref={panelRef} id={panelId} className="rn-panel" role="dialog" aria-label={`${name} menu`} tabIndex={-1}>
            <div className="rn-panel-inner">
              {searchField?.(true, panelSearchRef)}

              <ul className="rn-mlist">
                {links.map(item => (
                  <li key={item.key}>
                    <NavItem item={item} className={`rn-mrow${item.active ? ' is-active' : ''}`} onDone={closeMenu}>
                      <Icon name={item.icon} size={18} />
                      {item.label}
                    </NavItem>
                  </li>
                ))}
              </ul>

              <div className="rn-mgroups">
                {groups.map(g => (
                  <div key={g.key} className="rn-mgroup" role="group" aria-labelledby={`${panelId}-${g.key}`}>
                    <div id={`${panelId}-${g.key}`} className="rn-group-label">
                      <span>{g.label}</span>
                      {g.note && <span className="rn-group-note">{g.note}</span>}
                    </div>
                    {g.items.map(item => (
                      <NavItem key={item.key} item={item} className={`rn-tile${item.active ? ' is-active' : ''}`} style={accent(item)} onDone={closeMenu}>
                        <span className="rn-tile-icon"><Sign item={item} /></span>
                        <span className="rn-tile-label">{item.label}</span>
                      </NavItem>
                    ))}
                  </div>
                ))}
              </div>

              <Link to="/" className="rn-tree-block" onClick={closeMenu}>{tree}</Link>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
