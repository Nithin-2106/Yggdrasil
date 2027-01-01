// The one navbar of the whole app: in the realms (RealmNav.jsx) and on the
// pages about you (AsgardNav.jsx). Both give it a name, an emblem, their
// colours (`C`, turned into the CSS variables of NavBar.css) and their links.
//
// Desktop (1024px and up), one 68px glass bar:
//   [emblem + name]  links · menu ▾   …   [search  Ctrl K] [tree Yggdrasil] [profile]
// The menu opens a two-column panel; it is lit while one of its pages is
// the current one.
//
// Phones and tablets (below 1024px) have bars of their own: nav/PhoneNav.jsx.
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import ProfileIcon from './ProfileIcon'
import NavItem from './nav/NavItem'
import PhoneNav from './nav/PhoneNav'
import { Icon, Sign } from './nav/icons'
import { commandShortcutLabel, openCommandBar } from '../utils/globalUi'
import './NavBar.css'

// The menu panel's entries, in order
const megaItemsIn = el => [...(el?.querySelectorAll('.rn-mega-item') || [])]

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

const accent = item => (item.accent ? { '--rn-primary': item.accent, '--rn-primary-soft': `color-mix(in srgb, ${item.accent} 12%, transparent)` } : undefined)
/**
 * Props:
 *   C              the page's palette
 *   name, runes    "Alfheim", "ᚨᛚᚠᚺᛖᛁᛗ"
 *   Emblem, Tree   its emblem and tree glyph components
 *   home           where the emblem leads: { to, state?, label }
 *   links          the pages on the bar: [{ key, label, icon, to, state?, onNavigate?, active? }]
 *   menu           { label, groups: [{ key, label, note?, items }] }; its items
 *                  also have a `note`, and may have { rune, accent } for an icon
 *   phone          { tabs, more? }: the phone's bottom bar (PhoneNav.jsx)
 *   isCompact      below 1024px
 *   searchLabel    "Search anime"
 *   searchField    (mobile, inputRef) → the search field; without one the
 *                  search opens the command bar (CommandBar.jsx)
 */
export default function NavBar({ C, name, runes, Emblem, Tree, home, links, menu, phone, isCompact, searchLabel, searchField }) {
  const location = useLocation()

  // An open menu belongs to the page it was opened on: any navigation (a
  // link, a search, Back) closes it, as does crossing the breakpoint
  const [openAt, setOpenAt] = useState(null)
  const panelOpen = !isCompact && openAt === location.key
  const closePanel = () => setOpenAt(null)
  // Crossing it forgets the menu, so it doesn't come back when the window is
  // resized back across it
  const [compactAt, setCompactAt] = useState(isCompact)
  if (compactAt !== isCompact) {
    setCompactAt(isCompact)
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
  const solid = scrolled || panelOpen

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

  if (isCompact) return <PhoneNav style={navVars(C)} {...{ C, name, Emblem, Tree, searchLabel, searchField }} {...phone} solid={scrolled} />

  return (
    <div className="rn" style={navVars(C)}>
      <nav className={`rn-bar${solid ? ' is-solid' : ''}`} aria-label={`${name} navigation`}>
        <NavItem item={home} className="rn-logo" aria-label={home.label}>
          <Emblem size={24} color={C.gold} style={{ filter: `drop-shadow(0 0 6px ${C.gold}66)` }} />
          <span className="rn-logo-text">
            <span className="rn-logo-name">{name.toUpperCase()}</span>
            <span className="rn-logo-runes" aria-hidden="true">{runes}</span>
          </span>
        </NavItem>

        {/* Pages */}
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

        {/* Search, Yggdrasil and the profile */}
        <div className="rn-actions">
          {searchField ? searchField(false) : (
            <button type="button" className="rn-search-look" onClick={openCommandBar} aria-keyshortcuts="Control+K Meta+K">
              <Icon name="search" size={15} strokeWidth={1.8} />
              <span>{searchLabel}…</span>
              <kbd className="rn-search-kbd" aria-hidden="true">{commandShortcutLabel()}</kbd>
            </button>
          )}
          <Link to="/" className="rn-btn rn-tree" aria-label="Return to Yggdrasil" title="Yggdrasil"><Tree size={15} /><span className="rn-tree-label">Yggdrasil</span></Link>
          <ProfileIcon glow={C.primary} size={36} />
        </div>
      </nav>
    </div>
  )
}
