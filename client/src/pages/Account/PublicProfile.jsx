// /u/:username: the page others see of someone who made their profile public.
// Their hall, what they've gathered in numbers, their Top 10s and the four
// realms. Read only, and works signed out.
import { useEffect, useRef, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { LISTS, listName } from '../../utils/legends'
import { personHref } from '../../components/legends/personHref'
import { radioKeys } from '../../utils/radioKeys'
import { REALM_KEYS, REALM_META, entryHref } from '../../components/featureTheme'
import SagaShell, { Cover } from '../../components/SagaShell'
import { Card, Doorway } from '../../components/info/Carving'
import { Roof } from '../../components/mylist/MyListControls'
import Scene from '../../components/saga/Scene'
import Shield from '../../components/saga/Shield'
import Realms from '../Profile/Realms'
import { LOOK, VARS } from '../Profile/look'
import '../../components/info/InfoView.css'
import '../../components/mylist/MyList.css'
import '../Profile/Profile.css'
import '../Profile/ProfileView.css'
import './PublicProfile.css'

const BOARDS = [
  ['anime', null, 'Anime'], ['manga', null, 'Manga'],
  ['drama', 'Korean', 'Korean dramas'], ['drama', 'Chinese', 'Chinese dramas'], ['drama', 'Japanese', 'Japanese dramas'],
  ['screen', 'Series', 'Series'], ['screen', 'Movies', 'Movies'],
  // People, when its owner chose to show them; they belong to the realm that has their work
  ...LISTS.map(k => [k.startsWith('English') ? 'screen' : 'drama', k, listName(k), 'legends']),
]
const titles = n => `${n.toLocaleString()} ${n === 1 ? 'title' : 'titles'}`
const sum = list => list.reduce((a, b) => a + b, 0)

/** The Top 10s that have something in them, each in its own order. */
const boardsOf = top10 => BOARDS
  .map(([realm, part, name, group = realm]) => ({
    realm, name, group, key: part || realm,
    entries: [...((part ? top10?.[group]?.[part] : top10?.[group]) || [])].sort((a, b) => a.position - b.position),
  }))
  .filter(b => b.entries.length)

/** The sign of a realm, for the gable over its best title. */
const signOf = realm => function Sign({ size, color }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><text className="pp-sign" x="12" y="19" textAnchor="middle" fill={color}>{REALM_META[realm].rune}</text></svg>
}
const LOOKS = Object.fromEntries(REALM_KEYS.map(k => [k, { ...LOOK, Emblem: signOf(k) }]))

function TopTens({ boards }) {
  const [at, setAt] = useState(boards[0]?.key)
  const board = boards.find(b => b.key === at) || boards[0]
  if (!board) return <Card look={LOOK} title="Top 10s" rune="ᛏ"><p className="ip-note">No Top 10s hang here yet.</p></Card>
  const { realm, entries, group } = board
  return (
    <Card look={LOOK} title="Top 10s" rune="ᛏ">
      {boards.length > 1 && (
        <div className="pp-boards" role="radiogroup" aria-label="Top 10 of" onKeyDown={radioKeys}>
          {boards.map(b => (
            <button key={b.key} type="button" role="radio" aria-checked={b === board} tabIndex={b === board ? 0 : -1} style={{ '--c': REALM_META[b.realm].accent }} onClick={() => setAt(b.key)}>
              <Cover src={b.entries[0].coverImage} realm={b.realm} />
              <span><small>{b.group === 'legends' ? 'Legends' : REALM_META[b.realm].name}</small><b>{b.name}</b></span>
            </button>
          ))}
        </div>
      )}
      <ol className="pp-top" key={board.key} style={{ '--c': REALM_META[realm].accent }} aria-label={`Top 10: ${board.name}`}>
        {entries.map((e, i) => {
          const href = group === 'legends' ? personHref(board.key, e.tmdbId) : entryHref(realm, e)
          const inner = (
            <>
              {i ? <Cover src={e.coverImage} realm={realm} /> : <Doorway look={LOOKS[realm]} cover={{ src: e.coverImage }} title="" />}
              <i>{e.position}</i>
              <span><b>{e.title}</b>{e.year && <small>{e.year}</small>}</span>
            </>
          )
          return <li key={e.position} value={e.position}>{href ? <Link to={href}>{inner}</Link> : <div>{inner}</div>}</li>
        })}
      </ol>
    </Card>
  )
}

/** Everything gathered, in up to five numbers. */
function Sums({ stats }) {
  const all = REALM_KEYS.map(k => stats[k]).filter(Boolean)
  const episodes = Math.round(sum(['anime', 'drama', 'screen'].map(k => stats[k]?.progress || 0)))
  const chapters = Math.round(stats.manga?.progress || 0)
  const rated = sum(all.map(s => s.rated || 0))
  const total = sum(all.map(s => s.total))
  const cells = [
    [total, total === 1 ? 'title gathered' : 'titles gathered'],
    [sum(all.map(s => s.finished || 0)), 'finished'],
    episodes > 0 && [episodes, episodes === 1 ? 'episode watched' : 'episodes watched'],
    chapters > 0 && [chapters, chapters === 1 ? 'chapter read' : 'chapters read'],
    rated > 0 && [(sum(all.map(s => (s.meanRating || 0) * (s.rated || 0))) / rated).toFixed(1), 'average score'],
  ].filter(Boolean)
  return <div className="ip-scores hs-sums">{cells.map(([n, what]) => <div key={what}><p><b>{n.toLocaleString()}</b><small>{what}</small></p></div>)}</div>
}

/** Hands the page's address on: the phone's own share sheet, or the clipboard. */
function Share({ name }) {
  const [said, setSaid] = useState('')
  const timer = useRef(null)
  useEffect(() => () => clearTimeout(timer.current), [])
  const say = text => { setSaid(text); clearTimeout(timer.current); timer.current = setTimeout(() => setSaid(''), 2500) }
  const share = async () => {
    const url = `${window.location.origin}/u/${encodeURIComponent(name)}`
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) await navigator.share({ title: `${name}’s Saga`, url })
      else { await navigator.clipboard.writeText(url); say('Link copied') }
    } catch (err) {
      if (err?.name !== 'AbortError') say('Couldn’t copy the link')
    }
  }
  return <button type="button" className="ip-btn" onClick={share}><span aria-live="polite">{said || 'Share this page'}</span></button>
}

const facts = (k, s) => [
  ['Titles', s.total], ['Finished', s.finished || 0],
  [k === 'manga' ? 'Chapters' : 'Episodes', Math.round(s.progress)],
  s.meanRating != null && ['Average', s.meanRating],
].filter(Boolean)

/** The hall itself, with what is said in it. */
function Hall({ name, title, children, acts }) {
  return (
    <section className="hs-hero" aria-labelledby="pp-title">
      <Scene place="hall" />
      {name && <Shield name={name} />}
      <h1 id="pp-title">{title}</h1>
      <p className="hs-words" role="status">{children}</p>
      {acts && <div className="hs-acts">{acts}</div>}
    </section>
  )
}

export default function PublicProfile() {
  const { username } = useParams()
  const { user, loading } = useAuth()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  usePageTitle(data ? `${data.username}’s Saga` : 'Profile')

  useEffect(() => {
    let live = true
    setData(null); setError('')
    axios.get(`/api/u/${encodeURIComponent(username)}`)
      .then(r => { if (live) setData(r.data) })
      .catch(err => { if (live) setError(err?.response?.status === 404 ? 'missing' : 'failed') })
    return () => { live = false }
  }, [username, attempt])

  const page = body => <SagaShell className="yp"><div className="hs-page pp ip" style={VARS}>{body}</div></SagaShell>
  const home = <Link className="ip-btn" to="/">Go to Yggdrasil</Link>
  if (error === 'missing') return page(<Hall title="No such hall" acts={home}>This profile doesn’t exist, or its owner keeps it private.</Hall>)
  if (error) return page(<Hall title="The doors are stuck" acts={<><button type="button" className="ip-btn" onClick={() => setAttempt(n => n + 1)}>Try again</button>{home}</>}>Couldn’t load this profile. Check your connection.</Hall>)
  if (!data) return page(<Hall name={username} title={username}>Opening the hall…</Hall>)

  const { stats } = data
  const mine = user?.username?.toLowerCase() === data.username.toLowerCase()
  const homes = REALM_KEYS.filter(k => stats[k]?.total)
  const where = homes.length === 1 ? REALM_META[homes[0]].name : `${['', '', 'two', 'three', 'four'][homes.length]} realms`
  const since = data.joined && new Date(data.joined).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
  return page(
    <>
      <Hall name={data.username} title={data.username} acts={<><Share name={data.username} />{mine && <Link className="ip-btn" to="/account">Account settings</Link>}</>}>
        {homes.length ? <>Gathering stories in {where}</> : 'A new hall, still waiting for its first story'}{since && <> since <em>{since}</em></>}.
      </Hall>
      <Roof />
      <div className="hs-hall">
        {homes.length > 0 && <Sums stats={stats} />}
        {mine && <p className="pp-mine">This is the page others see. Your lists, notes, history and email aren’t on it.</p>}
        <TopTens key={data.username} boards={boardsOf(data.top10)} />
        <Realms title="The four realms" about={k => (stats[k]?.total ? { say: titles(stats[k].total), facts: facts(k, stats[k]) } : { note: 'Nothing here yet' })} />
        {!mine && !loading && (
          <section className="ip-card pp-own" aria-labelledby="pp-own">
            <LOOK.Filigree color={LOOK.C.gold} size={15} opacity={0.62} inset={5} />
            <div>
              <h2 id="pp-own">{user ? 'And your own hall?' : 'Raise a hall of your own'}</h2>
              <p className="ip-note">{user ? 'Pick your Top 10s, make your profile public, and send your link back.' : 'Keep every anime, manga, drama, series and movie of yours in one place.'}</p>
            </div>
            <div className="hs-acts">
              <Link className="ip-btn is-main" to="/profile" state={{ create: true }}>{user ? 'Your profile' : 'Create an account'}</Link>
              {!user && <Link className="ip-btn" to="/">Look around first</Link>}
            </div>
          </section>
        )}
      </div>
    </>,
  )
}
