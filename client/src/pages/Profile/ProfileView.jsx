// Your page: your name under the World Tree, the four realms as paintings,
// what you're in the middle of, and the way to everything that is yours.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { flushOutbox, getOfflineStatus, subscribeOffline } from '../../utils/offline'
import { REALM_KEYS, REALM_META, entryHref } from '../../components/featureTheme'
import { Cover } from '../../components/SagaShell'
import { Note } from './AuthParts'

const ART = {
  anime: '/landing/alfheim_thumb.webp',
  manga: '/landing/valhalla_thumb.webp',
  drama: '/landing/midgard_thumb.webp',
  // Midgard's painting until Jotunheim has its own
  screen: '/landing/midgard_thumb.webp',
}
const PAGES = [
  { to: '/chronicle', name: 'Chronicle', text: 'What you watched and read, day by day', c: '#f0b46a' },
  { to: '/oracle', name: 'Oracle', text: 'Your taste, and what to pick up next', c: '#cdd9ff' },
  { to: '/analytics', name: 'Analytics', text: 'Your hours, scores and habits in numbers', c: '#f0907a' },
  { to: '/review', name: 'Year in Review', text: 'The best of each year you’ve tracked', c: '#a5e3a8' },
]
const titles = n => `${n.toLocaleString()} ${n === 1 ? 'title' : 'titles'}`

/** "Episode 4 of 12", "Chapter 30", or the realm's name before the start. */
function whereAt(realm, e) {
  const unit = realm === 'manga' ? e.chapters : e.episodes
  if (!unit?.current || e.tmdbKind === 'movie') return REALM_META[realm].name
  return `${realm === 'manga' ? 'Chapter' : 'Episode'} ${unit.current}${unit.total ? ` of ${unit.total}` : ''}`
}

/** A button that asks for a second press, so a stray tap can't sign you out. */
function useArmed(ms) {
  const [armed, setArmed] = useState(false)
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const arm = () => {
    setArmed(true)
    clearTimeout(timer.current)
    // iPhones don't fire blur on tap, so it also lets go by itself
    timer.current = setTimeout(() => setArmed(false), ms)
  }
  const disarm = () => { clearTimeout(timer.current); setArmed(false) }
  return [armed, arm, disarm]
}

function SignOut() {
  const { logout, logoutEverywhere } = useAuth()
  const navigate = useNavigate()
  // Changes the server doesn't have yet are lost on sign-out: say so first
  const { pending } = useSyncExternalStore(subscribeOffline, getOfflineStatus)
  const ms = pending ? 9000 : 3500
  const [here, armHere, disarmHere] = useArmed(ms)
  const [all, armAll, disarmAll] = useArmed(ms)
  const [state, setState] = useState('idle') // idle | busy | failed

  const leave = () => {
    if (!here) { armHere(); flushOutbox(); return }
    logout()
    navigate('/')
  }
  const leaveAll = async () => {
    if (!all) { setState('idle'); armAll(); flushOutbox(); return }
    disarmAll()
    setState('busy')
    try {
      await logoutEverywhere()
      navigate('/')
    } catch {
      setState('failed')
    }
  }
  return (
    <div className="yp-out">
      <button type="button" className={`sg-btn${here ? ' is-danger' : ''}`} onClick={leave} onBlur={disarmHere}>
        <span aria-live="polite">{here ? 'Tap again to sign out' : 'Sign out'}</span>
      </button>
      <button type="button" className="yp-link" onClick={leaveAll} onBlur={disarmAll} disabled={state === 'busy'}>
        <span aria-live="polite">
          {all ? 'Tap again to sign out on every device'
            : state === 'busy' ? 'Signing out…'
            : state === 'failed' ? 'Couldn’t reach the server. Try again'
            : 'Sign out on all devices'}
        </span>
      </button>
      {pending > 0 && (here || all) && (
        <Note>{pending === 1 ? '1 change hasn’t' : `${pending} changes haven’t`} been saved to your account yet. Signing out now loses {pending === 1 ? 'it' : 'them'}.</Note>
      )}
    </div>
  )
}

export default function ProfileView() {
  const { user } = useAuth()
  usePageTitle('Your profile')
  const [lists, setLists] = useState({}) // realm → entries, as each one arrives
  // A profile-picture link that no longer works falls back to the initial.
  const [avatarBroken, setAvatarBroken] = useState(false)

  useEffect(() => {
    let live = true
    REALM_KEYS.forEach(k => {
      axios.get(`/api/media/${k}`)
        .then(res => { if (live && Array.isArray(res.data)) setLists(l => ({ ...l, [k]: res.data })) })
        .catch(() => {})
    })
    return () => { live = false }
  }, [])

  const known = REALM_KEYS.filter(k => lists[k])
  const total = known.reduce((n, k) => n + lists[k].length, 0)
  const now = useMemo(() => REALM_KEYS
    .flatMap(k => (lists[k] || []).filter(e => e.status === REALM_META[k].active).map(e => ({ realm: k, e })))
    .sort((a, b) => new Date(b.e.updatedAt || 0) - new Date(a.e.updatedAt || 0))
    .slice(0, 6), [lists])

  return (
    <>
      <section className="yp-hero" aria-labelledby="yp-title">
        <div className="yp-face">
          {user.profileImage && !avatarBroken
            ? <img src={user.profileImage} alt="" onError={() => setAvatarBroken(true)} />
            : <span aria-hidden="true">{(user.username?.[0] ?? '?').toUpperCase()}</span>}
        </div>
        <h1 id="yp-title">{user.username}</h1>
        <p className="yp-sub" aria-live="polite">
          {known.length < REALM_KEYS.length ? 'Counting what you’ve gathered…'
            : total ? <><b>{titles(total)}</b> gathered across the four realms.</>
            : 'Your tree is planted. Step into a realm and add the first title.'}
        </p>
      </section>

      <section aria-labelledby="yp-realms">
        <h2 id="yp-realms">Your realms</h2>
        <ul className="yp-realms">
          {REALM_KEYS.map(k => {
            const m = REALM_META[k]
            return (
              <li key={k}>
                <Link
                  to={m.path} style={{ '--c': m.accent }}
                  aria-label={`Enter ${m.name}, ${m.sub.toLowerCase()}${lists[k] ? `, ${titles(lists[k].length)}` : ''}`}
                >
                  <img src={ART[k]} alt="" loading="lazy" />
                  <span className="yp-realm" aria-hidden="true">
                    <b>{m.name}</b>
                    <span>{m.sub}</span>
                    <span className="yp-count">{lists[k] ? titles(lists[k].length) : ' '}</span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </section>

      {now.length > 0 && (
        <section aria-labelledby="yp-now">
          <h2 id="yp-now">In the middle of</h2>
          <ul className="yp-now">
            {now.map(({ realm, e }) => {
              const href = entryHref(realm, e) || `${REALM_META[realm].path}?page=My%20List`
              return (
                <li key={`${realm}:${e._id}`} style={{ '--c': REALM_META[realm].accent }}>
                  <Link to={href}>
                    <Cover src={e.coverImage} realm={realm} />
                    <b>{e.title}</b>
                    <span>{whereAt(realm, e)}</span>
                  </Link>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      <div className="yp-pair">
        <section aria-labelledby="yp-pages">
          <h2 id="yp-pages">Your story</h2>
          <ul className="yp-pages">
            {PAGES.map(p => (
              <li key={p.to} style={{ '--c': p.c }}>
                <Link to={p.to}>
                  <b>{p.name}</b><span>{p.text}</span>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="yp-account" aria-labelledby="yp-account">
          <h2 id="yp-account">Account</h2>
          <p className="sg-note">Signed in as <strong>{user.email}</strong></p>
          <p className="sg-note">Change your name, picture or password, share your profile, or back up your lists.</p>
          <Link className="sg-btn is-solid" to="/account">Account settings</Link>
          <SignOut />
        </section>
      </div>
    </>
  )
}
