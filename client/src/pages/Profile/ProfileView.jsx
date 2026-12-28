// Your page: your shield above the high seat of your hall and what you've
// gathered in numbers. Under it, what you're in the middle of and did lately,
// the doors to the four realms, your Top 10s, and the way to all that is yours.
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { flushOutbox, getOfflineStatus, subscribeOffline } from '../../utils/offline'
import { fetchHistory, describeEvent } from '../../utils/history'
import { relativeTime } from '../../utils/display'
import { REALM_KEYS, REALM_META, entryHref, filmWord, infoHref } from '../../components/featureTheme'
import { Cover } from '../../components/SagaShell'
import { Card } from '../../components/info/Carving'
import { Roof } from '../../components/mylist/MyListControls'
import { progressOf } from '../../components/mylist/listModel'
import { SMALL_GROOVE, smallSerpent } from '../../components/score/serpent'
import Scene from '../../components/saga/Scene'
import Shield from '../../components/saga/Shield'
import Door from '../../components/saga/Door'
import { daysOf } from '../Chronicle/chronicleModel'
import { Note } from './AuthParts'
import Favourites from './Favourites'
import { LOOK, VARS } from './look'
import '../../components/info/InfoView.css'
import '../../components/mylist/MyList.css'
import './ProfileView.css'

const PAGES = [
  { to: '/chronicle', name: 'Chronicle', text: 'What you watched and read, day by day', d: 'M4 4h24M7 4v22M25 4v22M11 9h10M11 14h10M11 19h10M11 24l2.5 4M16 24v4M21 24l-2.5 4' },
  { to: '/oracle', name: 'Oracle', text: 'Your taste, and what to pick up next', d: 'M4 22a12 4.5 0 1 0 24 0a12 4.5 0 1 0-24 0M9 22a7 2 0 1 0 14 0M16 3v11M10.5 8.5h11M12.5 5l7 7M19.5 5l-7 7' },
  { to: '/analytics', name: 'Analytics', text: 'Your hours, scores and habits in numbers', d: 'M3 28h26M5 28l1-9 3-2 2 2v9M13 28V7l3-3 4 2v22M22 28V14l3-2 3 3v13' },
  { to: '/review', name: 'Year in Review', text: 'The best of each year you’ve tracked', d: 'M10 5h12v7a6 6 0 0 1-12 0zM10 7H5c0 5 2 7 5.5 7M22 7h5c0 5-2 7-5.5 7M16 18v6M11 28h10M12 24h8' },
]
const titles = n => `${n.toLocaleString()} ${n === 1 ? 'title' : 'titles'}`

/** "Episode 4 of 12", "Chapter 30", or what it is before the start. */
function whereAt(realm, e) {
  const unit = realm === 'manga' ? e.chapters : e.episodes
  if (e.tmdbKind === 'movie') return `${filmWord(realm)}, not finished`
  if (!unit?.current) return 'Not begun yet'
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
    <div className="hs-out">
      <button type="button" className={`ip-btn${here ? ' is-danger' : ''}`} onClick={leave} onBlur={disarmHere}>
        <span aria-live="polite">{here ? 'Tap again to sign out' : 'Sign out'}</span>
      </button>
      <button type="button" className="ip-link" onClick={leaveAll} onBlur={disarmAll} disabled={state === 'busy'}>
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

/** Your way through a title, as a serpent that has swum that far. */
function Serpent({ pct }) {
  const s = pct >= 1 ? smallSerpent(pct) : null
  return (
    <svg className="hs-serpent" viewBox="14 10 372 28" aria-hidden="true">
      <path className="is-groove" d={SMALL_GROOVE} />
      {s && <><path className="is-skin" d={s.skin} /><path className="is-head" d={s.head} /></>}
    </svg>
  )
}

const tint = realm => ({ '--c': REALM_META[realm].accent })
const Realm = ({ realm }) => <span className="hs-realm"><i aria-hidden="true">{REALM_META[realm].rune}</i>{REALM_META[realm].name}</span>

/** What you've gathered, in five numbers. */
function Sums({ entries }) {
  const having = status => entries.filter(e => status.includes(e.status)).length
  const scores = entries.map(e => Number(e.rating)).filter(n => n > 0)
  const cells = [
    [entries.length, entries.length === 1 ? 'title gathered' : 'titles gathered'],
    [having(['Completed']), 'finished'],
    [having(['Watching', 'Reading']), 'under way'],
    [having(['Plan to Watch', 'Plan to Read']), 'planned'],
    scores.length > 0 && [(scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1), 'your average score'],
  ].filter(Boolean)
  return <div className="ip-scores hs-sums">{cells.map(([n, what]) => <div key={what}><p><b>{n.toLocaleString()}</b><small>{what}</small></p></div>)}</div>
}

function UnderWay({ titles }) {
  return (
    <Card look={LOOK} title="In the middle of" rune="ᚹ">
      {titles.length ? (
        <ul className="hs-now">
          {titles.map(({ realm, e }) => {
            const pct = progressOf(e)?.pct
            return (
              <li key={`${realm}:${e._id}`} style={tint(realm)}>
                <Link to={entryHref(realm, e) || `${REALM_META[realm].path}?page=My%20List`}>
                  <Cover src={e.coverImage} realm={realm} />
                  <span className="hs-what"><Realm realm={realm} /><b>{e.title}</b><small>{whereAt(realm, e)}</small>{pct != null && <Serpent pct={pct} />}</span>
                </Link>
              </li>
            )
          })}
        </ul>
      ) : <p className="ip-note">Nothing under way just now. Step through a door below and begin something.</p>}
    </Card>
  )
}

/** The line that says most about a day with a title: what you watched or read of it. */
const told = t => t.events.find(e => e.kind === 'progress') || t.events[0]

function Lately({ titles }) {
  return (
    <Card look={LOOK} title="Lately" rune="ᚱ" end={titles.length > 0 && <Link className="ip-link" to="/chronicle">Chronicle</Link>}>
      {titles.length ? (
        <ol className="hs-lately">
          {titles.map(t => {
            const to = infoHref(t.realm, t.externalId, t.tmdbKind), inner = <><Cover src={t.coverImage} realm={t.realm} /><span><b>{t.title}</b><small>{t.finished ? 'Finished it' : describeEvent(told(t))}, {relativeTime(t.events[0].at)}</small></span></>
            return <li key={`${t.key}:${t.events[0]._id}`} style={tint(t.realm)}>{to ? <Link to={to}>{inner}</Link> : <div>{inner}</div>}</li>
          })}
        </ol>
      ) : <p className="ip-note">What you watch and read is noted here, newest first.</p>}
    </Card>
  )
}

function Realms({ lists }) {
  return (
    <Card look={LOOK} title="Your realms" rune="ᛖ">
      <ul className="hs-realms">
        {REALM_KEYS.map(k => {
          const m = REALM_META[k], mine = lists[k], n = status => mine.filter(e => e.status === status).length
          return (
            <li key={k} style={tint(k)}>
              <Link to={m.path} aria-label={`Enter ${m.name}, ${m.sub.toLowerCase()}${mine ? `, ${titles(mine.length)}` : ''}`}>
                <Door id={m.path.slice(1)} />
                <span aria-hidden="true">
                  <b>{m.name}</b><small>{m.sub}</small>
                  {mine && <span className="hs-facts">{[[m.active, m.active], ['Completed', 'Finished'], [m.plan, 'Planned']].map(([s, word]) => <span key={s}>{word}<em>{n(s).toLocaleString()}</em></span>)}</span>}
                  {mine === null && <small>Couldn’t load your list</small>}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </Card>
  )
}

export default function ProfileView() {
  const { user } = useAuth()
  usePageTitle('Your profile')
  const [lists, setLists] = useState({}) // realm → entries, as each one arrives (null: couldn't load)
  const [lately, setLately] = useState(null) // days of titles; false when it couldn't load
  const [open, setOpen] = useState(false) // whether others can see your public page
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let live = true
    REALM_KEYS.forEach(k => {
      axios.get(`/api/media/${k}`)
        .then(res => (Array.isArray(res.data) ? res.data : null), () => null)
        .then(list => { if (live) setLists(l => ({ ...l, [k]: list })) })
    })
    fetchHistory({ limit: 60 }).then(r => daysOf(r.events), () => false).then(d => { if (live) setLately(d) })
    axios.get('/api/account/summary').then(r => { if (live) setOpen(!!r.data?.isPublic) }, () => {})
    return () => { live = false }
  }, [attempt])
  const retry = () => { setLists({}); setLately(null); setAttempt(n => n + 1) }

  const known = REALM_KEYS.filter(k => lists[k])
  const failed = REALM_KEYS.filter(k => lists[k] === null)
  const settled = known.length + failed.length === REALM_KEYS.length
  const all = useMemo(() => REALM_KEYS.flatMap(k => lists[k] || []), [lists])
  const homes = known.filter(k => lists[k].length)
  const where = homes.length === 1 ? REALM_META[homes[0]].name : `${['', '', 'two', 'three', 'four'][homes.length]} realms`
  const first = Math.min(...all.map(e => new Date(e.createdAt).getTime()).filter(Boolean))
  const since = Number.isFinite(first) && new Date(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  const now = useMemo(() => REALM_KEYS
    .flatMap(k => (lists[k] || []).filter(e => e.status === REALM_META[k].active).map(e => ({ realm: k, e })))
    .sort((a, b) => new Date(b.e.updatedAt || 0) - new Date(a.e.updatedAt || 0))
    .slice(0, 6), [lists])
  const last = useMemo(() => (lately ? lately.flatMap(d => d.titles).slice(0, 5) : []), [lately])

  return (
    <div className="hs-page ip" style={VARS}>
      <section className="hs-hero" aria-labelledby="yp-title">
        <Scene place="hall" />
        <Shield name={user.username} />
        <h1 id="yp-title">{user.username}</h1>
        <p className="hs-words" role="status">
          {!settled ? 'Counting what you’ve gathered…'
            : failed.length === REALM_KEYS.length ? 'Couldn’t load your lists. Your data is safe; the connection failed.'
            : all.length ? <>Gathering stories in {where}{since && <> since <em>{since}</em></>}.</>
            : failed.length ? 'Some of your lists couldn’t be loaded.'
            : 'Your hall stands ready. Step through a door and add your first title.'}
        </p>
        <div className="hs-acts">
          {settled && failed.length === REALM_KEYS.length && <button type="button" className="ip-btn" onClick={retry}>Try again</button>}
          <Link className="ip-btn" to="/account">Account settings</Link>
          {open && <Link className="ip-btn" to={`/u/${encodeURIComponent(user.username)}`}>Your public page</Link>}
        </div>
      </section>

      {settled && failed.length > 0 && failed.length < REALM_KEYS.length && (
        <div className="hs-alert" role="alert">
          <span>Couldn’t load {failed.map(k => REALM_META[k].name).join(' and ')}{all.length > 0 && `, so these numbers leave ${failed.length > 1 ? 'them' : 'it'} out`}.</span>
          <button type="button" className="ip-btn" onClick={retry}>Try again</button>
        </div>
      )}

      <Roof />
      <div className="hs-hall">
        {settled && all.length > 0 && <Sums entries={all} />}
        {settled && all.length > 0 && (
          <div className="hs-cols">
            <UnderWay titles={now} />
            {lately !== false && lately !== null && <Lately titles={last} />}
          </div>
        )}
        <Realms lists={lists} />
        <div className="hs-cols">
          <Favourites />
          <div className="hs-stack">
            <Card look={LOOK} title="Your pages" rune="ᚲ">
              <ul className="hs-pages">
                {PAGES.map(p => (
                  <li key={p.to}>
                    <Link to={p.to}>
                      <svg viewBox="0 0 32 32" aria-hidden="true"><path d={p.d} /></svg>
                      <span><b>{p.name}</b><small>{p.text}</small></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
            <Card look={LOOK} title="Account" rune="ᚨ">
              <p className="ip-note hs-signed">Signed in as <strong>{user.email}</strong></p>
              <SignOut />
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
