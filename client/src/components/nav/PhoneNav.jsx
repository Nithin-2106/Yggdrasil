// The navbar of phones and tablets (below 1024px), two slim see-through bars:
//   top     [emblem + name ▾]  …  [profile]: the name opens the four doors
//   bottom  two pages · Search · two more pages, or one and "More"
// Both slide away while you scroll down and return when you scroll up.
// NavBar.css lists the classes on <html> the rest of the app goes by.
import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { justRestored } from '../../hooks/useScrollMemory'
import { openCommandBar } from '../../utils/globalUi'
import { preload } from '../../utils/pages'
import { REALM_META } from '../featureTheme'
import ProfileIcon from '../ProfileIcon'
import { Icon, Sign } from './icons'
import Layer from './Layer'
import NavItem, { isPlainClick } from './NavItem'
import alfheim from './door-alfheim.webp'
import jotunheim from './door-jotunheim.webp'
import midgard from './door-midgard.webp'
import valhalla from './door-valhalla.webp'

const DOORS = [['anime', alfheim], ['manga', valhalla], ['drama', midgard], ['screen', jotunheim]]
const root = typeof document !== 'undefined' ? document.documentElement : null

/** Puts the bars away while you scroll down, and the bottom one while a keyboard is up. */
function useBarsOutOfTheWay(pageKey) {
  useLayoutEffect(() => {
    root.classList.add('has-dock')
    return () => root.classList.remove('has-dock', 'nav-away', 'nav-typing')
  }, [])
  // A new page starts with both
  useLayoutEffect(() => { root.classList.remove('nav-away') }, [pageKey])
  useEffect(() => {
    let last = window.scrollY, width = window.innerWidth, tallest = window.innerHeight
    const onScroll = () => {
      const y = window.scrollY, by = y - last, back = justRestored()
      if (Math.abs(by) < 8) return
      last = y
      // Coming back to a page jumps to where you were: that isn't scrolling
      if (back || by > window.innerHeight * .8 || document.body.style.overflow === 'hidden') return
      const foot = y + window.innerHeight > document.documentElement.scrollHeight - 60
      root.classList.toggle('nav-away', by > 0 && y > 90 && !foot)
    }
    const onResize = () => {
      if (window.innerWidth !== width) { width = window.innerWidth; tallest = 0 }
      tallest = Math.max(tallest, window.innerHeight)
      root.classList.toggle('nav-typing', window.innerHeight < tallest * .75 && !!document.activeElement?.matches('input, textarea, [contenteditable="true"]'))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onResize)
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onResize) }
  }, [])
}

// The dragon heads the braid ends in
const Head = ({ side }) => (
  <svg className={`rn-beast is-${side}`} viewBox="0 0 42 16" aria-hidden="true">
    <path d="M42 6.500C34 6.500 31 3 24 3c-6 0-9 2-11 4.500L4 8.500c-2 .3-2 2.600 0 2.800l7-.3-5 2.700c3 1 7 .3 9.500-1.700 2.500-2 5-3 9-2.500 6 .8 10 0 17.500-3" />
    <path d="M17 3.600C15.500 1.500 13 .9 10.500 1.300c2 .7 3 1.900 3.600 3.700" /><circle cx="16.500" cy="6.800" r=".8" />
  </svg>
)

/**
 * Props, besides NavBar's own:
 *   tabs   the four pages around Search: [{ key, label, icon | rune, to, active? }];
 *          with `more`, three of them
 *   more   what "More" holds: [{ key, label?, note?, items }]
 */
export default function PhoneNav({ style, C, name, Emblem, Tree, tabs, more, searchLabel, searchField, solid }) {
  const location = useLocation()
  const { user, loading } = useAuth()
  const id = useId(), searchRef = useRef(null)
  // What is open belongs to the page it was opened on: any navigation closes it
  const [layer, setLayer] = useState(null)
  const open = layer?.at === location.key ? layer.kind : null
  const show = kind => setLayer({ kind, at: location.key })
  const close = () => setLayer(null)
  useBarsOutOfTheWay(location.pathname + location.search)

  const look = () => {
    if (!searchField) { openCommandBar(); return }
    // Opened and focused in the same tap, so the phone raises its keyboard
    flushSync(() => show('search'))
    searchRef.current?.focus({ preventScroll: true })
  }
  // The page you are on: its tab takes you back to the top of it
  const toTop = e => {
    if (!isPlainClick(e)) return
    e.preventDefault()
    window.scrollTo({ top: 0, behavior: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' })
  }
  const tab = item => (
    <NavItem key={item.key} item={item} className={`rn-tab${item.active ? ' is-active' : ''}`} {...(item.active && { onClick: toTop })}>
      <Sign item={item} size={20} />{item.label}
    </NavItem>
  )
  const inMore = !!more?.some(g => g.items.some(i => i.active))
  const at = [...tabs.slice(0, 2), null, ...tabs.slice(2), ...(more ? [{ active: inMore }] : [])].findIndex(t => t?.active)
  const signedOut = !loading && !user

  return (
    <div className="rn" style={style}>
      <header className={`rn-bar is-compact${solid ? ' is-solid' : ''}`}>
        <button type="button" className="rn-logo rn-who" onClick={() => show('realms')} aria-label={`${name}, change realm`} aria-haspopup="dialog" aria-expanded={open === 'realms'}>
          <Emblem size={22} color={C.gold} />
          <span className="rn-logo-name">{name}</span>
          <Icon name="chevron" size={15} strokeWidth={2} />
        </button>
        <ProfileIcon glow={C.primary} size={34} />
      </header>

      <nav className="rn-dock" aria-label={`${name} navigation`}>
        <Head side="left" /><Head side="right" />
        {at >= 0 && <span className="rn-gem" style={{ '--at': at }} aria-hidden="true"><i /></span>}
        {tabs.slice(0, 2).map(tab)}
        <button type="button" className="rn-tab" onClick={look} aria-label={searchLabel} aria-haspopup="dialog"><Icon name="search" size={20} />Search</button>
        {tabs.slice(2).map(tab)}
        {more && (
          <button type="button" className={`rn-tab${inMore ? ' is-active' : ''}`} onClick={() => show('more')} aria-haspopup="dialog" aria-expanded={open === 'more'}>
            <Icon name="more" size={20} />More
          </button>
        )}
      </nav>

      {open === 'realms' && (
        <Layer key="realms" id={`${id}r`} label="Change realm" onClose={close}>
          <h2>Change realm</h2>
          <div className="rn-doors">
            {DOORS.map(([key, src]) => {
              const m = REALM_META[key], here = m.name === name
              return (
                <Link key={key} to={m.path} className={`rn-door${here ? ' is-active' : ''}`} style={{ '--c': m.accent }} aria-current={here ? 'true' : undefined} onPointerDown={() => preload(m.path)} onClick={close}>
                  <img src={src} alt="" width="200" height="366" />
                  <b>{m.name}</b><small>{m.sub}</small>
                </Link>
              )
            })}
          </div>
          <div className="rn-ways">
            <Link to={signedOut ? '/profile' : '/oracle'} state={signedOut ? { from: '/oracle' } : undefined} className="rn-way" aria-current={name === 'Asgard' ? 'true' : undefined} onClick={close}><Seat />Asgard</Link>
            <Link to="/" className="rn-way" onClick={close}><Tree size={21} />Yggdrasil</Link>
          </div>
        </Layer>
      )}

      {open === 'more' && (
        <Layer key="more" id={`${id}m`} label="More" onClose={close}>
          <h2>More</h2>
          {more.map(g => (
            <div key={g.key} className={`rn-more${g.items.length > 1 ? ' is-many' : ''}`} role="group" aria-label={g.label}>
              {g.items.length > 1 && <p>{g.label}{g.note && <span>{g.note}</span>}</p>}
              {g.items.map(item => (
                <NavItem key={item.key} item={item} className={`rn-way${item.active ? ' is-active' : ''}`} onDone={close}>
                  <Sign item={item} size={22} /><span>{item.label}{g.items.length < 2 && <small>{item.note}</small>}</span>
                </NavItem>
              ))}
            </div>
          ))}
        </Layer>
      )}

      {open === 'search' && (
        <Layer key="search" id={`${id}s`} label={searchLabel} full focusRef={searchRef} onClose={close}>
          {searchField(true, searchRef)}
          <button type="button" className="rn-cancel" onClick={close}>Cancel</button>
        </Layer>
      )}
    </div>
  )
}

/** Hlidskjalf, the high seat of Asgard: a gabled roof over the bridge that leads to it. */
export function Seat({ size = 22, color = 'currentColor' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, fill: 'none', stroke: color, strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }} aria-hidden="true">
      <path d="M4 10.500 13.500 2.500M20 10.500 10.500 2.500M6.500 9v6M17.500 9v6M9.500 15v-3.500a2.500 2.500 0 0 1 5 0V15" />
      <path d="M2 20c2.800-3.300 6-5 10-5s7.200 1.700 10 5M6 21.500c1.700-1.700 3.600-2.600 6-2.600s4.300.9 6 2.600" />
    </svg>
  )
}
