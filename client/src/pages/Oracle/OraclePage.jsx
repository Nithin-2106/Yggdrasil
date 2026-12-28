// /oracle: reads your scores across every realm. Its well shows you one title
// to watch or read next; under it, the rest of its picks and what it saw in
// your scores.
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { preload } from 'react-dom'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import SagaShell, { RealmSwitch } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import UndoToast, { useUndoToast } from '../../components/UndoToast'
import { Doorway } from '../../components/info/Carving'
import Tabs from '../../components/info/Tabs'
import { useTab } from '../../components/info/useTab'
import { Roof } from '../../components/mylist/MyListControls'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { MIN_RATED, creatorRanks, crowdModel, entriesFor, headline, overview, plural } from './tasteModel'
import { listed } from '../../utils/display'
import { loadCredits } from './tasteCredits'
import { useOracle } from './usePicks'
import { C, LOOK, VARS } from './look'
import Picks, { Star } from './Picks'
import Taste from './Taste'
import { Crowd, People } from './Company'
import '../../components/info/InfoView.css'
import '../../components/profile/Profile.css'
import '../../components/mylist/MyList.css'
import './Oracle.css'

const IDLE = { state: 'idle', done: 0, total: 0 }

/** Your lists; `failed` names the realms that didn't load. */
function useLists(uid) {
  const [state, setState] = useState({ uid: null })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!uid) return undefined
    let live = true
    Promise.allSettled(REALM_KEYS.map(k => axios.get(`/api/media/${k}`))).then(rs => {
      if (!live) return
      const ok = r => r.status === 'fulfilled' && Array.isArray(r.value.data)
      setState({
        uid,
        lists: Object.fromEntries(REALM_KEYS.map((k, i) => [k, ok(rs[i]) ? rs[i].value.data : []])),
        failed: REALM_KEYS.filter((_, i) => !ok(rs[i])),
      })
    })
    return () => { live = false }
  }, [uid, attempt])
  const { lists, failed } = state.uid === uid ? state : {}
  return { lists, failed, retry: () => setAttempt(n => n + 1) }
}

/** Credits and community scores of everything you rated, in every realm. */
function useCredits(uid, lists) {
  const [state, setState] = useState({ uid: null, credits: {}, al: IDLE, tmdb: IDLE })
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!uid || !lists) return undefined
    let live = true
    loadCredits(uid, entriesFor(lists, 'all'), u => setState({ uid, ...u }), () => live)
    return () => { live = false }
  }, [uid, lists, attempt])
  const retry = () => setAttempt(n => n + 1)
  // Opened offline: read them once the connection is back
  const waiting = state.uid === uid && (state.al.state === 'offline' || state.tmdb.state === 'offline')
  useEffect(() => {
    if (!waiting) return undefined
    window.addEventListener('online', retry, { once: true })
    return () => window.removeEventListener('online', retry)
  }, [waiting])
  return state.uid === uid ? { ...state, retry } : { credits: {}, al: IDLE, tmdb: IDLE, retry }
}

const TABS = [
  { key: 'next', rune: 'ᛈ', label: 'What comes next', short: 'Next' },
  { key: 'taste', rune: 'ᚷ', label: 'Your taste', short: 'Taste' },
  { key: 'people', rune: 'ᛗ', label: 'People you trust', short: 'People' },
  { key: 'crowd', rune: 'ᚹ', label: 'You and the crowd', short: 'Crowd' },
]

export default function OraclePage() {
  const { user, loading } = useAuth()
  const compact = useIsCompact()
  usePageTitle('Oracle')
  const uid = user ? String(user.id ?? user._id) : null
  const { lists, failed, retry } = useLists(uid)
  const cred = useCredits(uid, lists)
  const [realm, setRealm] = useState('all')

  const entries = useMemo(() => (lists ? entriesFor(lists, realm) : []), [lists, realm])
  const seen = useMemo(() => overview(entries), [entries])
  const creators = useMemo(() => creatorRanks(entries, cred.credits, { prior: seen.mean }), [entries, cred.credits, seen])
  const crowd = useMemo(() => crowdModel(entries, cred.credits), [entries, cred.credits])
  const words = useMemo(() => headline({ entries, crowd, creators, prior: seen.mean }), [entries, crowd, creators, seen])

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/oracle' }} />

  const missing = lists ? failed.filter(k => realm === 'all' || k === realm) : []
  const lost = missing.length > 0 && !entries.length
  const page = { entries, seen, creators, crowd, words, cred, realm, compact }
  return (
    <SagaShell className="or">
      <div className="or-page ip" style={VARS}>
        {lists && entries.length > 0
          ? <Reading {...page} lists={lists} uid={uid} onRealm={setRealm} alert={missing.length > 0 && <Missing realms={missing} retry={retry} />} />
          : (
            <Well onRealm={setRealm} realm={realm} title={!lists ? 'Reading your scores…' : lost ? 'The Oracle couldn’t read your lists' : 'It knows you by what you watch and read'}>
              {lost && <Missing realms={missing} retry={retry} />}
              {lists && !lost && <><p>Add titles to your lists and score at least {MIN_RATED} of them.</p><Start realm={realm} to="Archive" word="Explore" /></>}
            </Well>
          )}
      </div>
    </SagaShell>
  )
}

function Missing({ realms, retry }) {
  return (
    <div className="or-alert" role="alert">
      <span>Couldn’t load your {listed(realms.map(k => REALM_META[k].name))} {realms.length > 1 ? 'lists' : 'list'}. Your data is safe.</span>
      <button type="button" className="ip-btn" onClick={retry}>Try again</button>
    </div>
  )
}
const Start = ({ realm, to, word }) => (
  <p className="or-start">{REALM_KEYS.filter(k => realm === 'all' || k === realm).map(k => <Link key={k} className="ip-btn" to={`${REALM_META[k].path}?page=${encodeURIComponent(to)}`}>{word} {REALM_META[k].name}</Link>)}</p>
)

/** The seer's well, and what stands over it. */
function Well({ realm, onRealm, title, note, over, children }) {
  return (
    <section className={`or-well${over ? '' : ' is-quiet'}`} aria-labelledby="or-title">
      <div className="or-land"><Scene place="well" /></div>
      <div className="or-say">
        <h1 id="or-title">Oracle</h1>
        <p className="or-words">{title}</p>
        {note && <p className="or-from">{note}</p>}
        <RealmSwitch value={realm} onChange={onRealm} />
      </div>
      {over}
      {children && <div className="or-told">{children}</div>}
    </section>
  )
}

function Reading({ entries, seen, creators, crowd, words, cred, realm, compact, lists, uid, onRealm, alert }) {
  const undo = useUndoToast()
  const picks = useOracle(lists, uid, realm, undo)
  const tabs = compact ? TABS.map(t => ({ ...t, label: t.short })) : TABS
  const { open, openTab, panel } = useTab(tabs)
  // The one over the well: the best there is, until you ask for another
  const [asked, setAsked] = useState({ realm, key: null })
  const at = Math.max(0, asked.realm === realm ? picks.lined.findIndex(c => c.key === asked.key) : 0)
  const pick = picks.lined[at]
  // It stays when slower picks arrive
  if (pick && (asked.realm !== realm || asked.key !== pick.key)) setAsked({ realm, key: pick.key })
  const another = () => setAsked({ realm, key: picks.lined[(at + 1) % picks.lined.length].key })
  const hide = c => {
    if (c === pick) setAsked({ realm, key: picks.lined[at + 1]?.key ?? null })
    picks.act.onHide(c)
  }
  const act = { ...picks.act, onHide: hide }

  const say = seen.enough ? words.map((p, i) => (p.em ? <em key={i}>{p.em}</em> : <span key={i}>{p.text}</span>)) : 'Rate a few more titles and the Oracle can read you'
  const note = seen.enough ? `Read from ${plural(seen.n, 'title')} you scored` : `You’ve scored ${seen.n} so far. It needs at least ${MIN_RATED}.`
  return (
    <>
      <Well
        realm={realm} onRealm={onRealm} title={say} note={note}
        over={(pick || picks.waiting) && <Vision pick={pick} next={picks.lined[at + 1]} many={picks.lined.length > 1} another={another} {...act} />}
      >
        {!seen.enough && !pick && !picks.waiting && <Start realm={realm} to="My List" word="Open" />}
      </Well>
      {alert}
      <Roof />
      <div className="or-hall">
        <Tabs label="What the Oracle sees" tabs={tabs} open={open} phone={compact} onOpen={openTab} />
        <div className="ip-panel" id="ip-panel" role="tabpanel" aria-labelledby={`ip-tab-${open}`} tabIndex={-1} ref={panel}>
          {open === 'next' && <Picks picks={picks} pick={pick} act={act} entries={entries} seen={seen} realm={realm} compact={compact} />}
          {open === 'taste' && <Taste entries={entries} seen={seen} realm={realm} compact={compact} />}
          {open === 'people' && <People creators={creators} entries={entries} cred={cred} realm={realm} />}
          {open === 'crowd' && <Crowd crowd={crowd} cred={cred} realm={realm} />}
        </div>
      </div>
      <UndoToast {...undo.props} accent={C.gold} />
    </>
  )
}

const SIZE = '230px'

/** The Oracle's answer: one title, standing in its doorway over the water. */
function Vision({ pick: c, next, many, another, added, onAdd, onHide }) {
  if (!c) return <><div className="or-door is-wait" aria-hidden="true"><Doorway look={LOOK} title="" /></div><p className="or-told is-wait" role="status">Looking into the water…</p></>
  if (next?.cover) preload(next.cover, { as: 'image', imageSrcSet: next.srcSet, imageSizes: next.srcSet && SIZE }) // it opens at once
  const m = REALM_META[c.realm], state = added[c.key], problem = state && state !== 'busy' && state !== 'ok' ? state : ''
  return (
    <>
      <Link className="or-door" key={c.key} to={c.href} aria-label={`${c.title}, open in ${m.name}`}>
        <Doorway look={LOOK} cover={c.cover && { src: c.cover, srcSet: c.srcSet, sizes: c.srcSet && SIZE }} title="" />
      </Link>
      <div className="or-told" style={{ '--c': m.accent }}>
        <p className="or-eye">The well shows you</p>
        <h2><Link to={c.href}>{c.title}</Link></h2>
        <ul className="ip-meta"><li>{m.sub}</li>{c.year && <li>{c.year}</li>}{c.length && <li>{c.length}</li>}{c.score > 0 && <li><Star /> {c.score.toFixed(1)}</li>}</ul>
        <p className="or-why">Because you loved <b>{c.from}</b>{c.others > 0 && ` and ${c.others} more`}</p>
        <div className="or-do">
          {state === 'ok' ? <span className="or-in" role="status">In {m.plan}</span> : <button type="button" className="ip-btn is-main" disabled={state === 'busy'} onClick={() => onAdd(c)}>{state === 'busy' ? 'Adding…' : problem ? 'Try again' : m.plan}</button>}
          {many && <button type="button" className="ip-btn" onClick={another}>Ask again</button>}
          <button type="button" className="ip-btn or-no" onClick={() => onHide(c)} aria-label={`Don’t suggest ${c.title} again`}>Not for me</button>
        </div>
        {problem && <p className="or-problem" role="alert">{problem}</p>}
      </div>
    </>
  )
}
