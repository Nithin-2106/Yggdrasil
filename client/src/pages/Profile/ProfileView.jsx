// Your page: your shield above the high seat of your hall, the doors to the
// four realms, what you're in the middle of, and the way to all that is yours.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { flushOutbox, getOfflineStatus, subscribeOffline } from '../../utils/offline'
import { REALM_KEYS, REALM_META, entryHref } from '../../components/featureTheme'
import { Cover } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import Shield from '../../components/saga/Shield'
import Door from '../../components/saga/Door'
import { Note } from './AuthParts'

const PAGES = [
  { to: '/chronicle', name: 'Chronicle', text: 'What you watched and read, day by day', d: 'M4 4h24M7 4v22M25 4v22M11 9h10M11 14h10M11 19h10M11 24l2.5 4M16 24v4M21 24l-2.5 4' },
  { to: '/oracle', name: 'Oracle', text: 'Your taste, and what to pick up next', d: 'M4 22a12 4.5 0 1 0 24 0a12 4.5 0 1 0-24 0M9 22a7 2 0 1 0 14 0M16 3v11M10.5 8.5h11M12.5 5l7 7M19.5 5l-7 7' },
  { to: '/analytics', name: 'Analytics', text: 'Your hours, scores and habits in numbers', d: 'M3 28h26M5 28l1-9 3-2 2 2v9M13 28V7l3-3 4 2v22M22 28V14l3-2 3 3v13' },
  { to: '/review', name: 'Year in Review', text: 'The best of each year you’ve tracked', d: 'M10 5h12v7a6 6 0 0 1-12 0zM10 7H5c0 5 2 7 5.5 7M22 7h5c0 5-2 7-5.5 7M16 18v6M11 28h10M12 24h8' },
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
  const [lists, setLists] = useState({}) // realm → entries, as each one arrives (null: couldn't load)

  useEffect(() => {
    let live = true
    REALM_KEYS.forEach(k => {
      axios.get(`/api/media/${k}`)
        .then(res => (Array.isArray(res.data) ? res.data : null), () => null)
        .then(list => { if (live) setLists(l => ({ ...l, [k]: list })) })
    })
    return () => { live = false }
  }, [])

  const known = REALM_KEYS.filter(k => lists[k])
  const failed = REALM_KEYS.filter(k => lists[k] === null).length
  const total = known.reduce((n, k) => n + lists[k].length, 0)
  const now = useMemo(() => REALM_KEYS
    .flatMap(k => (lists[k] || []).filter(e => e.status === REALM_META[k].active).map(e => ({ realm: k, e })))
    .sort((a, b) => new Date(b.e.updatedAt || 0) - new Date(a.e.updatedAt || 0))
    .slice(0, 6), [lists])

  return (
    <>
      <section className="sg-place yp-hero" aria-labelledby="yp-title">
        <Scene place="hall" />
        <Shield src={user.profileImage} name={user.username} />
        <h1 id="yp-title" className="sg-title">{user.username}</h1>
        <p className="yp-sub" aria-live="polite">
          {known.length + failed < REALM_KEYS.length ? 'Counting what you’ve gathered…'
            : failed ? `Couldn’t load ${failed === REALM_KEYS.length ? 'your lists' : 'all of your lists'}. Check your connection and reload the page.`
            : total ? <><b>{titles(total)}</b> gathered across the four realms.</>
            : 'Your hall stands ready. Step through a door and add your first title.'}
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
                  <Door id={m.path.slice(1)} />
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
        <section className="sg-board" aria-labelledby="yp-now">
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
        <section className="sg-board" aria-labelledby="yp-pages">
          <h2 id="yp-pages">Your story</h2>
          <ul className="yp-pages">
            {PAGES.map(p => (
              <li key={p.to}>
                <Link to={p.to}>
                  <svg viewBox="0 0 32 32" aria-hidden="true"><path d={p.d} /></svg>
                  <b>{p.name}</b><span>{p.text}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section className="sg-board yp-account" aria-labelledby="yp-account">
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
