// /oracle: reads your scores across every realm, tells you what to
// watch or read next, and shows what it saw in them.
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import SagaShell, { RealmSwitch } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { MIN_RATED, creatorRanks, crowdModel, entriesFor, headline, overview, plural } from './tasteModel'
import { loadCredits } from './tasteCredits'
import StarMap from './StarMap'
import Picks from './Picks'
import Reading from './Reading'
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

  const ready = !!lists
  const missing = ready ? failed.filter(k => realm === 'all' || k === realm) : []
  const lost = missing.length > 0 && !entries.length
  return (
    <SagaShell className="or">
      <section className={`sg-place or-hero${ready && seen.enough ? '' : ' is-quiet'}`} aria-labelledby="or-title">
        <Scene place="well" />
        <div>
          <h1 id="or-title">
            {!ready ? 'The Oracle is reading your scores…'
              : lost ? 'The Oracle couldn’t read your lists'
              : seen.enough ? words.map((p, i) => (p.em ? <em key={i} className={/\s/.test(p.em) ? undefined : 'is-word'}>{p.em}</em> : <span key={i}>{p.text}</span>))
              : entries.length ? 'Rate a few more titles and the Oracle can read you' : 'The Oracle knows you by what you watch and read'}
          </h1>
          {ready && !lost && (seen.enough
            ? <p className="sg-note">Read from {plural(seen.n, 'title')} you scored.</p>
            : (
              <>
                <p className="sg-note">{entries.length ? `You’ve scored ${seen.n} so far. It needs at least ${MIN_RATED}.` : `Add titles to your lists and score at least ${MIN_RATED} of them.`}</p>
                <p className="or-start">{REALM_KEYS.filter(k => realm === 'all' || k === realm).map(k => <Link key={k} className="sg-btn" to={`${REALM_META[k].path}?page=${entries.length ? 'My%20List' : 'Archive'}`}>{entries.length ? 'Open' : 'Explore'} {REALM_META[k].name}</Link>)}</p>
              </>
            ))}
          <RealmSwitch value={realm} onChange={setRealm} />
        </div>
        {ready && seen.enough && <StarMap entries={entries} prior={seen.mean} realm={realm} compact={compact} />}
      </section>

      {missing.length > 0 && (
        <div className="sg-alert" role="alert">
          <span>Couldn’t load your {missing.map(k => REALM_META[k].name).join(' and ')} list. Your data is safe.</span>
          <button type="button" className="sg-btn" onClick={retry}>Try again</button>
        </div>
      )}
      {ready && entries.length > 0 && <Picks lists={lists} uid={uid} realm={realm} compact={compact} />}
      {ready && seen.enough && (
        <Reading entries={entries} overview={seen} creators={creators} crowd={crowd} credits={cred.credits} status={cred} realm={realm} onRetryCredits={cred.retry} />
      )}
    </SagaShell>
  )
}
