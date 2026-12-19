// The one navbar shared by the three realms (Alfheim, Valhalla, Midgard).
// Every realm renders the same blueprint; only the palette (`C`), fonts,
// name, runes and emblem differ, passed in as props and turned into CSS
// variables (RealmNav.css).
//
// Desktop (1024px and up), one 68px glass bar:
//   [emblem + realm name]   Dashboard · Browse · My List · Discover ▾   [search] [Ctrl K] [profile] [tree]
// "Discover" opens a two-column panel: Explore (Rankings, Top this season,
// Compare) and Your saga (For You, History, Your taste, Pick for me).
// Phones and tablets: emblem + name, command, profile and a menu button that
// opens a panel with the search field, the three main pages, the six extras
// as a two-column grid of tiles, and the way back to Yggdrasil.
//
// The search field is the realm's own (each realm keeps its recent-searches
// logic), rendered through `renderSearch(mobile)` inside <NavSearchField>,
// so its size and place are identical in every realm.
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import ProfileIcon from './ProfileIcon'
import { useAuth } from '../context/AuthContext'
import { openCommandBar, openPickForMe, commandShortcutLabel } from '../utils/globalUi'
import { compareHref, readCompareSet } from '../utils/compare'
import './RealmNav.css'

// ── Icons (24px grid, stroked in currentColor) ──────────────────────────────
const ICON_PATHS = {
  dashboard: <><path d="M4 10.5 12 4l8 6.5" /><path d="M6 9v10h12V9" /><path d="M10 19v-5h4v5" /></>,
  browse:    <><circle cx="12" cy="12" r="8.5" /><path d="m15.5 8.5-2 5-5 2 2-5z" /></>,
  myList:    <><path d="M7 3.5h10a1 1 0 0 1 1 1V20l-6-3.6L6 20V4.5a1 1 0 0 1 1-1z" /><path d="M9.5 8h5M9.5 11h3.5" /></>,
  rankings:  <><path d="M9 20V9h6v11" /><path d="M3.5 20v-6H9M15 20v-8h5.5v8" /><path d="M2.5 20h19" /><path d="m12 3.2.9 1.8 2 .3-1.45 1.4.35 2-1.8-.95-1.8.95.35-2L9.1 5.3l2-.3z" /></>,
  season:    <><path d="M3 18h18" /><path d="M7 18a5 5 0 0 1 10 0" /><path d="M12 6.5V9M5.3 9.8l1.6 1.6M18.7 9.8l-1.6 1.6M2.5 14.5h2M19.5 14.5h2" /><path d="M8 21h8" /></>,
  trending:  <><path d="M3.5 17 9.5 11l3.5 3.5L20.5 7" /><path d="M15 7h5.5v5.5" /><path d="M3.5 21h17" /></>,
  compare:   <><path d="M12 4v16M8 20h8" /><path d="M5 7h14" /><path d="M5 7 2.5 13a3 3 0 0 0 5 0z" /><path d="m19 7-2.5 6a3 3 0 0 0 5 0z" /></>,
  forYou:    <><path d="M12 3.5 13.9 9l5.6 1.9-5.6 1.9L12 18.5l-1.9-5.7L4.5 10.9 10.1 9z" /><path d="M18.5 16.5v4M16.5 18.5h4" /></>,
  history:   <><path d="M4 12a8 8 0 1 0 2.4-5.7" /><path d="M4 4v3.5h3.5" /><path d="M12 8v4.2l2.8 1.8" /></>,
  taste:     <path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z" />,
  pick:      <><rect x="4" y="4" width="16" height="16" rx="3.5" /><circle cx="9" cy="9" r=".9" fill="currentColor" /><circle cx="15" cy="15" r=".9" fill="currentColor" /><circle cx="15" cy="9" r=".9" fill="currentColor" /><circle cx="9" cy="15" r=".9" fill="currentColor" /><circle cx="12" cy="12" r=".9" fill="currentColor" /></>,
  command:   <><rect x="3" y="5" width="18" height="14" rx="3" /><path d="m7 10 3 2-3 2M12.5 14.5H17" /></>,
  search:    <><circle cx="10.5" cy="10.5" r="6.5" /><path d="M15.5 15.5 21 21" /></>,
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

// The Discover panel's six entries, in order
const megaItemsIn = el => [...(el?.querySelectorAll('.rn-mega-item') || [])]

// A plain left click (not a new-tab click) can be handled in the app
const isPlainClick = e => e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented

// The realm palette as CSS variables (same idea as featureTheme's themeVars)
function navVars(C, FONT) {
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
    '--rn-display': FONT.display,
    '--rn-deco': FONT.deco,
    '--rn-story': FONT.story,
  }
}

/**
 * One destination: a router link ({ to, state, onNavigate }) or an action
 * ({ action, popup }). `onNavigate` replaces a plain click (the href still
 * serves new-tab clicks); `onDone` closes whatever menu holds the item.
 */
function NavItem({ item, className, onDone, children, ...rest }) {
  if (item.action) {
    return (
      <button type="button" className={className} aria-haspopup={item.popup} onClick={() => { onDone?.(); item.action() }} {...rest}>
        {children}
      </button>
    )
  }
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

/**
 * The realm's search field, the same size and place in every realm.
 * `inputProps` (value, onChange, onKeyDown, aria-label, placeholder…) go
 * on the <input>;
 * `wrapProps` on the element holding the input and the recent-searches
 * menu (`children`).
 */
export function NavSearchField({ mobile = false, onSubmit, inputProps, wrapProps, children }) {
  return (
    <div {...wrapProps} className={`rn-search${mobile ? ' is-mobile' : ''}`}>
      <div className="rn-search-field">
        <button type="button" className="rn-search-btn" onClick={onSubmit} aria-label="Search">
          <Icon name="search" size={mobile ? 17 : 15} strokeWidth={1.8} />
        </button>
        <input
          type="search"
          className="rn-search-input"
          autoComplete="off"
          enterKeyHint="search"
          {...inputProps}
        />
      </div>
      {children}
    </div>
  )
}

/**
 * Props:
 *   C, FONT        the realm's theme
 *   realmKey       'anime' | 'manga' | 'drama' (Compare, Pick for me)
 *   name, runes    "Alfheim", "ᚨᛚᚠᚺᛖᛁᛗ"
 *   Emblem, Tree   the realm's emblem and tree glyph components
 *   links          { dashboard, browse, myList, rankings, season } as
 *                  { to, state?, onNavigate? }; season may add label/note/icon
 *   active         'dashboard' | 'browse' | 'myList' | 'rankings' | 'season' | 'compare' | null
 *   navState       router state for the realm's own links (Midgard's back flag)
 *   isCompact      below 1024px
 *   renderSearch   mobile => the realm's <NavSearchField>
 */
export default function RealmNav({ C, FONT, realmKey, name, runes, Emblem, Tree, links, active, navState, isCompact, renderSearch }) {
  const navigate = useNavigate()
  const location = useLocation()
  const { user, loading } = useAuth()
  const signedOut = !loading && !user
  const here = location.pathname + location.search

  // Open menus belong to the page they were opened on: any navigation
  // (a link, a search, Back) closes them, as does crossing the breakpoint
  const [menuAt, setMenuAt] = useState(null)
  const [discoverAt, setDiscoverAt] = useState(null)
  const menuOpen = isCompact && menuAt === location.key
  const discoverOpen = !isCompact && discoverAt === location.key
  const closeMenu = () => setMenuAt(null)
  const closeDiscover = () => setDiscoverAt(null)
  // Crossing the breakpoint forgets both, so neither comes back when the
  // window is resized back across it
  const [compactAt, setCompactAt] = useState(isCompact)
  if (compactAt !== isCompact) {
    setCompactAt(isCompact)
    setMenuAt(null)
    setDiscoverAt(null)
  }

  // The bar firms up once the page scrolls under it
  const [scrolled, setScrolled] = useState(() => typeof window !== 'undefined' && window.scrollY > 12)
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // ── Destinations ──────────────────────────────────────────────────────────
  const own = item => ({ ...item, state: item.state ?? navState })
  const primary = [
    { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', ...own(links.dashboard) },
    { key: 'browse',    label: 'Browse',    icon: 'browse',    ...own(links.browse) },
    { key: 'myList',    label: 'My List',   icon: 'myList',    ...own(links.myList) },
  ]
  const explore = [
    { key: 'rankings', label: 'Rankings', note: 'Top rated, popular and trending', icon: 'rankings', ...own(links.rankings) },
    { key: 'season', label: 'Top this season', note: 'The best of the airing season', icon: 'season', ...own(links.season) },
    {
      key: 'compare', label: 'Compare', note: 'Up to three titles side by side', icon: 'compare',
      // Opens with whatever was being compared in this tab
      to: compareHref(realmKey, readCompareSet(realmKey)), state: navState,
      onNavigate: () => navigate(compareHref(realmKey, readCompareSet(realmKey)), { state: navState }),
    },
  ]
  // For You, History, Your taste and Pick for me need an account: signed out, each one
  // goes to sign-in, which brings you back afterwards
  const signInFor = from => ({ to: '/profile', state: { from } })
  const saga = [
    { key: 'forYou', label: 'For You', note: 'Picks drawn from your ratings', icon: 'forYou',
      ...(signedOut ? signInFor('/for-you') : { to: '/for-you' }) },
    { key: 'history', label: 'History', note: 'Everything you watched and read', icon: 'history',
      ...(signedOut ? signInFor('/history') : { to: '/history' }) },
    { key: 'taste', label: 'Your taste', note: 'The creators and stories you love', icon: 'taste',
      ...(signedOut ? signInFor('/taste') : { to: '/taste' }) },
    { key: 'pick', label: 'Pick for me', note: 'A random title from your plans', icon: 'pick',
      ...(signedOut ? signInFor(here) : { action: () => openPickForMe({ realm: realmKey }), popup: 'dialog' }) },
  ]
  for (const item of [...primary, ...explore]) item.active = item.key === active
  const groups = [
    { key: 'explore', label: 'Explore', items: explore },
    { key: 'saga', label: 'Your saga', note: signedOut ? 'Sign in' : null, items: saga },
  ]
  const discoverActive = explore.some(i => i.active)
  const solid = scrolled || menuOpen || discoverOpen
  const shortcut = commandShortcutLabel()

  // ── Discover panel (desktop) ──────────────────────────────────────────────
  const discoverId = useId()
  const discoverRef = useRef(null)
  const discoverBtnRef = useRef(null)
  const focusFirstRef = useRef(false)

  useEffect(() => {
    if (!discoverOpen) return undefined
    if (focusFirstRef.current) { focusFirstRef.current = false; megaItemsIn(discoverRef.current)[0]?.focus() }
    const onDown = e => { if (!discoverRef.current?.contains(e.target)) setDiscoverAt(null) }
    const onKey = e => {
      if (e.key === 'Escape' && !e.defaultPrevented) { setDiscoverAt(null); discoverBtnRef.current?.focus() }
    }
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [discoverOpen])

  const onDiscoverBtnKey = e => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      if (discoverOpen) megaItemsIn(discoverRef.current)[0]?.focus()
      else { focusFirstRef.current = true; setDiscoverAt(location.key) }
    }
  }
  // Up/Down (and Home/End) move through the six entries
  const onMegaKey = e => {
    const items = megaItemsIn(discoverRef.current)
    const i = items.indexOf(document.activeElement)
    const go = n => { e.preventDefault(); items[(n + items.length) % items.length]?.focus() }
    if (e.key === 'ArrowDown') go(i + 1)
    else if (e.key === 'ArrowUp') go(i < 0 ? items.length - 1 : i - 1)
    else if (e.key === 'Home') go(0)
    else if (e.key === 'End') go(items.length - 1)
  }

  // ── Phone/tablet panel ────────────────────────────────────────────────────
  // Focus moves into the panel on open (the panel itself, so the phone
  // keyboard stays down), Tab stays inside it and the menu button, Escape
  // closes it, the page behind stops scrolling, and focus returns to the
  // menu button afterwards. The command bar and Pick for me close it: they
  // open on top and own the keyboard from then on.
  const panelId = useId()
  const menuBtnRef = useRef(null)
  const panelRef = useRef(null)
  useEffect(() => {
    if (!menuOpen) return undefined
    const btn = menuBtnRef.current
    const panel = panelRef.current
    panel?.focus({ preventScroll: true })
    const savedOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const close = () => setMenuAt(null)
    const onKey = e => {
      // Ctrl+K / Cmd+K opens the command bar over the menu
      if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key || '').toLowerCase() === 'k') { close(); return }
      // Handled already (Escape inside the search field's recent list closes
      // only that list), or meant for a dialog open on top
      if (e.defaultPrevented || document.activeElement?.closest?.('[aria-modal="true"]')) return
      if (e.key === 'Escape') { close(); return }
      if (e.key !== 'Tab' || !panel) return
      const nodes = [btn, ...panel.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])')]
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
    window.addEventListener('ygg:command', close)
    window.addEventListener('ygg:pick', close)
    return () => {
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('ygg:command', close)
      window.removeEventListener('ygg:pick', close)
      document.body.style.overflow = savedOverflow
      const at = document.activeElement
      if (btn?.isConnected && (!at || at === document.body || panel?.contains(at))) btn.focus({ preventScroll: true })
    }
  }, [menuOpen])

  const tree = (
    <>
      <Tree size={15} />
      <span className="rn-tree-label">Yggdrasil</span>
    </>
  )

  return (
    <div className="rn" style={navVars(C, FONT)}>
      <nav className={`rn-bar${solid ? ' is-solid' : ''}${isCompact ? ' is-compact' : ''}`} aria-label={`${name} navigation`}>
        {/* Realm mark: back to the Dashboard */}
        <NavItem item={primary[0]} className="rn-logo" aria-label={`${name} dashboard`} aria-current={undefined} onDone={closeMenu}>
          <Emblem size={isCompact ? 22 : 24} color={C.gold} style={{ filter: `drop-shadow(0 0 6px ${C.gold}66)` }} />
          <span className="rn-logo-text">
            <span className="rn-logo-name">{name.toUpperCase()}</span>
            {!isCompact && <span className="rn-logo-runes" aria-hidden="true">{runes}</span>}
          </span>
        </NavItem>

        {/* Pages (desktop) */}
        {!isCompact && (
          <div className="rn-links">
            {primary.map(item => (
              <span key={item.key} className="rn-link-wrap">
                <NavItem item={item} className={`rn-link${item.active ? ' is-active' : ''}`}>{item.label}</NavItem>
                <span className="rn-sep" aria-hidden="true" />
              </span>
            ))}
            <div
              ref={discoverRef}
              className="rn-discover"
              // Focus moving elsewhere (Tab) closes it; a click inside that
              // lands on no focusable thing (relatedTarget null) doesn't, and
              // clicks outside are handled by the pointerdown listener
              onBlur={e => { if (discoverOpen && e.relatedTarget && !e.currentTarget.contains(e.relatedTarget)) closeDiscover() }}
            >
              <button
                ref={discoverBtnRef}
                type="button"
                className={`rn-link rn-discover-btn${discoverActive ? ' is-active' : ''}${discoverOpen ? ' is-open' : ''}`}
                aria-expanded={discoverOpen}
                aria-controls={discoverId}
                onClick={() => setDiscoverAt(discoverOpen ? null : location.key)}
                onKeyDown={onDiscoverBtnKey}
              >
                Discover
                <Icon name="chevron" size={10} strokeWidth={2.4} />
                {discoverActive && <span className="rn-sr">(current section)</span>}
              </button>
              {discoverOpen && (
                <div id={discoverId} className="rn-mega" onKeyDown={onMegaKey}>
                  {groups.map(g => (
                    <div key={g.key} className="rn-mega-group" role="group" aria-labelledby={`${discoverId}-${g.key}`}>
                      <div id={`${discoverId}-${g.key}`} className="rn-group-label">
                        <span>{g.label}</span>
                        {g.note && <span className="rn-group-note">{g.note}</span>}
                      </div>
                      {g.items.map(item => (
                        <NavItem key={item.key} item={item} className={`rn-mega-item${item.active ? ' is-active' : ''}`} onDone={closeDiscover}>
                          <span className="rn-mega-icon"><Icon name={item.icon} size={18} /></span>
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

        {/* Search, command bar, profile, Yggdrasil / menu button */}
        <div className="rn-actions">
          {!isCompact && <div className="rn-search-slot">{renderSearch(false)}</div>}
          <button
            type="button"
            className="rn-btn rn-cmd"
            onClick={() => openCommandBar()}
            aria-label="Open the command bar (Ctrl K)"
            aria-keyshortcuts="Control+K Meta+K"
            title={`Command bar (${shortcut})`}
          >
            <Icon name="command" size={isCompact ? 18 : 16} strokeWidth={1.8} />
            {!isCompact && <kbd className="rn-kbd" aria-hidden="true">{shortcut}</kbd>}
          </button>
          <ProfileIcon borderColor={C.borderGold} size={isCompact ? 44 : 34} />
          {!isCompact && (
            <Link to="/" className="rn-btn rn-tree" aria-label="Return to Yggdrasil" title="Yggdrasil">{tree}</Link>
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
        </div>
      </nav>

      {menuOpen && (
        <>
          <div className="rn-scrim" onClick={closeMenu} aria-hidden="true" />
          <div ref={panelRef} id={panelId} className="rn-panel" role="dialog" aria-label={`${name} menu`} tabIndex={-1}>
            <div className="rn-panel-inner">
              {renderSearch(true)}

              <ul className="rn-mlist">
                {primary.map(item => (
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
                      <NavItem key={item.key} item={item} className={`rn-tile${item.active ? ' is-active' : ''}`} onDone={closeMenu}>
                        <span className="rn-tile-icon"><Icon name={item.icon} size={18} /></span>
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
