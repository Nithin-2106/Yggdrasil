// The navbar of the pages about you: Oracle, Chronicle, Analytics, Legends, Account
// and your profile. They belong to no realm, so they are Asgard, the seat from
// which Odin sees all of them. The same bar as in a realm (NavBar.jsx), with
// Realms ▾ where a realm has Discover. Its colours are the page's own.
import { useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import { useIsCompact } from '../hooks/useMediaQuery'
import { REALM_META } from './featureTheme'
import NavBar from './NavBar'

const C = {
  bg: 'var(--sg-bg)', surface: 'color-mix(in srgb, var(--wood) 80%, var(--sg-bg))',
  primary: 'var(--sg-accent)', primarySoft: 'color-mix(in srgb, var(--sg-accent) 12%, transparent)', aurora: 'var(--sg-accent)',
  gold: '#f0c987', goldSoft: 'rgba(240,201,135,.13)', text: '#f4ecdc', textMuted: '#c3baae', textDim: '#998f86',
  borderPrimary: 'color-mix(in srgb, var(--sg-accent) 22%, transparent)', borderGold: 'rgba(214,176,112,.36)',
}

// Hlidskjalf, the high seat: a gabled roof over the bridge that leads to it
function HighSeat({ size, color, style }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, fill: 'none', stroke: color, strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round', ...style }} aria-hidden="true">
      <path d="M4 10.500 13.500 2.500M20 10.500 10.500 2.500M6.500 9v6M17.500 9v6M9.500 15v-3.500a2.500 2.500 0 0 1 5 0V15" />
      <path d="M2 20c2.800-3.300 6-5 10-5s7.200 1.700 10 5M6 21.500c1.700-1.700 3.600-2.600 6-2.600s4.300.9 6 2.600" />
    </svg>
  )
}

function Tree({ size }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" style={{ flexShrink: 0, fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round' }} aria-hidden="true">
      <path d="M12 22V10M12 14l-4-3M12 12l4-3M12 17l-3 3M12 17l3 3" /><path d="M12 3c-4 0-7 2.400-7 5.400 0 1.600 1 2.900 2.600 3.600M12 3c4 0 7 2.400 7 5.400 0 1.600-1 2.900-2.600 3.600" />
    </svg>
  )
}

const PAGES = [['oracle', 'Oracle'], ['chronicle', 'Chronicle'], ['analytics', 'Analytics'], ['legends', 'Legends']]
const realm = key => { const m = REALM_META[key]; return { key, label: m.name, note: m.sub, rune: m.rune, accent: m.accent, to: m.path } }
const REALMS = {
  label: 'Realms',
  groups: [
    { key: 'drawn', label: 'Anime and manga', items: [realm('anime'), realm('manga')] },
    { key: 'filmed', label: 'Series and films', items: [realm('drama'), realm('screen')] },
  ],
}

export default function AsgardNav() {
  const { user, loading } = useAuth()
  const { pathname } = useLocation()
  const isCompact = useIsCompact()
  // Someone signed out has no pages of their own yet
  const links = user || loading ? PAGES.map(([key, label]) => ({ key, label, icon: key, to: `/${key}`, active: pathname === `/${key}` })) : []
  return (
    <NavBar
      C={C} name="Asgard" runes="ᚨᛊᚷᚨᚱᛞ" Emblem={HighSeat} Tree={Tree} isCompact={isCompact}
      home={{ to: '/profile', label: user ? 'Asgard, your profile' : 'Asgard, sign in' }}
      links={links} menu={REALMS} searchLabel="Search"
    />
  )
}
