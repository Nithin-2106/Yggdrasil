// The frame around every page outside the realms (Profile, Chronicle, Oracle,
// Analytics, Account…): the beam to move between them, and the realm switch,
// covers and stones they share. Each page brings its own colours through
// `className` and its own drawn place (saga/Scene).
import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import ProfileIcon from './ProfileIcon'
import BackToTop from './BackToTop'
import { REALM_META } from './featureTheme'
import { radioKeys } from '../utils/radioKeys'
import '@fontsource/metamorphous/400.css'
import './sagaText.css'
import './carved.css'
import './SagaShell.css'

const PAGES = [['/chronicle', 'Chronicle'], ['/oracle', 'Oracle'], ['/analytics', 'Analytics']]
const REALMS = [['all', 'All realms'], ...Object.entries(REALM_META).map(([k, m]) => [k, m.name])]

export default function SagaShell({ className, children }) {
  const { user, loading } = useAuth()
  const atProfile = useLocation().pathname === '/profile'
  return (
    <div className={`sg ${className}`}>
      <header className="sg-bar">
        <Link to="/" className="sg-home" aria-label="Back to Yggdrasil">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V9M12 13l-4-3M12 11l4-3M12 16l-5 2M12 16l5 2" /><circle cx="12" cy="6" r="3" /></svg>
          <span>Yggdrasil</span>
        </Link>
        {/* Someone signed out has no pages of their own yet */}
        {user || loading ? (
          <nav aria-label="Your pages">
            {PAGES.map(([to, label]) => <NavLink key={to} to={to}>{label}</NavLink>)}
          </nav>
        ) : <span />}
        {atProfile ? <span /> : <ProfileIcon size={36} />}
      </header>
      <main className="sg-main">{children}</main>
      <BackToTop style={{ '--bt-c': 'var(--sg-accent)', '--bt-bg': 'var(--sg-bg)' }} />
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
        >{key !== 'all' && <i aria-hidden="true">{REALM_META[key].rune}</i>}{label}</button>
      ))}
    </div>
  )
}

/** A cover that falls back to its realm's rune when missing or broken. */
export function Cover({ src, srcSet, realm, className = '' }) {
  return (
    <span className={`sg-cover ${className}`} style={{ '--c': REALM_META[realm]?.accent }}>
      <i aria-hidden="true">{REALM_META[realm]?.rune}</i>
      {src && <img key={src} src={src} srcSet={srcSet} sizes={srcSet ? '300px' : undefined} alt="" loading="lazy" decoding="async" onError={e => { e.currentTarget.hidden = true }} onLoad={e => { e.currentTarget.hidden = false }} />}
    </span>
  )
}

/**
 * Upright columns, cut like standing stones, each with its number on top.
 * `data`: [{ label, full, value, parts? }]; `parts` ([{ key, value, color }])
 * splits a stone into layers. With `onPick` the stones can be chosen.
 */
export function Columns({ data, label, unit, picked, onPick, height = 220 }) {
  const [hover, setHover] = useState(null)
  const max = Math.max(1, ...data.map(d => d.value))
  const every = Math.ceil(data.length / 14) // long ranges name every few stones
  // A little is still something
  const amount = v => (v > 0 && v < 0.5 ? '<1' : Math.round(v).toLocaleString())
  const says = d => `${d.full || d.label}: ${amount(d.value)} ${unit}`
  const props = onPick
    ? { role: 'radiogroup', onKeyDown: radioKeys, 'aria-label': label }
    : { role: 'img', 'aria-label': `${label}. ${data.map(says).join(', ')}` }
  return (
    <div className={`sg-cols${data.length > 14 ? ' is-many' : ''}`} style={{ '--h': `${height}px` }} data-ground {...props}>
      {data.map((d, i) => {
        const on = onPick && picked === i
        const inner = (
          <>
            <b aria-hidden="true">{d.value > 0 && (data.length <= 14 || on || hover === i) ? amount(d.value) : ''}</b>
            <span className={`sg-stone${d.value > 0 ? '' : ' is-none'}`} style={{ height: `${(d.value / max) * 100}%` }}>
              {d.parts?.filter(p => p.value > 0).map(p => <i key={p.key} style={{ flexGrow: p.value, background: p.color }} />)}
            </span>
            <span className="sg-cols-x" aria-hidden="true">{i % every === 0 || on ? d.label : ''}</span>
          </>
        )
        const common = { key: d.full || d.label, title: says(d), onMouseEnter: () => setHover(i), onMouseLeave: () => setHover(null) }
        const { key, ...rest } = common
        return onPick
          ? <button key={key} type="button" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} aria-label={says(d)} onClick={() => onPick(i)} {...rest}>{inner}</button>
          : <div key={key} {...rest}>{inner}</div>
      })}
    </div>
  )
}
