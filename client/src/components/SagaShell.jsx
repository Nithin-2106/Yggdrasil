// The frame around Chronicle and Oracle: one quiet bar to move between your
// own pages, and the realm switch both pages use. Each page brings its own
// colours and background through `className`.
import { Link, NavLink } from 'react-router-dom'
import ProfileIcon from './ProfileIcon'
import { REALM_META } from './featureTheme'
import { radioKeys } from '../utils/radioKeys'
import './SagaShell.css'

const PAGES = [['/chronicle', 'Chronicle'], ['/oracle', 'Oracle'], ['/analytics', 'Analytics']]
const REALMS = [['all', 'All realms'], ...Object.entries(REALM_META).map(([k, m]) => [k, m.name])]

export default function SagaShell({ className, children }) {
  return (
    <div className={`sg ${className}`}>
      <header className="sg-bar">
        <Link to="/" className="sg-home" aria-label="Back to Yggdrasil">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V9M12 13l-4-3M12 11l4-3M12 16l-5 2M12 16l5 2" /><circle cx="12" cy="6" r="3" /></svg>
          <span>Yggdrasil</span>
        </Link>
        <nav aria-label="Your pages">
          {PAGES.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
        </nav>
        <ProfileIcon size={36} />
      </header>
      <main className="sg-main">{children}</main>
    </div>
  )
}

export function RealmSwitch({ value, onChange }) {
  return (
    <div className="sg-realms" role="radiogroup" aria-label="Realm" onKeyDown={radioKeys}>
      {REALMS.map(([key, label]) => (
        <button
          key={key} type="button" role="radio" aria-checked={value === key} tabIndex={value === key ? 0 : -1}
          style={{ '--c': REALM_META[key]?.accent || 'var(--sg-accent)' }} onClick={() => onChange(key)}
        >{key !== 'all' && <i aria-hidden="true" />}{label}</button>
      ))}
    </div>
  )
}

/** A cover that falls back to its realm's rune when missing or broken. */
export function Cover({ src, srcSet, realm, className = '' }) {
  return (
    <span className={`sg-cover ${className}`} style={{ '--c': REALM_META[realm]?.accent }}>
      <i aria-hidden="true">{REALM_META[realm]?.rune}</i>
      {src && <img src={src} srcSet={srcSet} sizes={srcSet ? '300px' : undefined} alt="" loading="lazy" decoding="async" onError={e => { e.currentTarget.hidden = true }} />}
    </span>
  )
}
