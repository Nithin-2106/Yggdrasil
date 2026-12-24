// /u/:username — a read-only public profile: totals and Top 10s for
// accounts that turned "Public profile" on. Works signed out.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import { usePageTitle } from '../../hooks/usePageTitle'
import SagaShell, { Cover } from '../../components/SagaShell'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import '../Profile/Profile.css'
import './Account.css'
import { radioKeys } from '../../utils/radioKeys'

const TABS = { drama: ['Korean', 'Chinese', 'Japanese'], screen: ['Series', 'Movies'] }
const plural = (n, one) => (n === 1 ? one : `${one}s`)

function RealmBlock({ realm, stats, top10 }) {
  const m = REALM_META[realm]
  const tabs = TABS[realm]
  const [tab, setTab] = useState(() => tabs?.find(t => top10?.[t]?.length) || tabs?.[0])
  const entries = (tabs ? top10?.[tab] : top10) || []
  const done = stats.byStatus?.Completed || 0
  const progress = Math.round(stats.progress)
  return (
    <section style={{ '--c': m.accent }} aria-labelledby={`ypp-${realm}`}>
      <header className="ypp-head">
        <h2 id={`ypp-${realm}`}>{m.name}</h2>
        <p>
          <b>{stats.total}</b> {plural(stats.total, 'title')}, <b>{done}</b> finished, <b>{progress.toLocaleString()}</b> {plural(progress, m.unit.slice(0, -1))}
          {stats.meanRating != null && <>, rated <b>{stats.meanRating}</b> on average</>}
        </p>
      </header>
      {tabs && (
        <div className="sg-seg" role="radiogroup" onKeyDown={radioKeys} aria-label="Top 10 of">
          {tabs.map(t => (
            <button key={t} type="button" role="radio" aria-checked={tab === t} tabIndex={tab === t ? 0 : -1} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
      )}
      {entries.length ? (
        <ol className="ypp-top">
          {entries.map(e => <li key={e.position}><Cover src={e.coverImage} realm={realm} /><b>{e.position}</b><span>{e.title}</span></li>)}
        </ol>
      ) : <p className="sg-note">No Top 10 here yet.</p>}
    </section>
  )
}

export default function PublicProfile() {
  const { username } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [broken, setBroken] = useState(false) // the picture's link
  usePageTitle(data ? `${data.username}’s Saga` : 'Profile')

  useEffect(() => {
    let live = true
    setData(null); setError(''); setBroken(false)
    axios.get(`/api/u/${encodeURIComponent(username)}`)
      .then(r => { if (live) setData(r.data) })
      .catch(err => { if (live) setError(err?.response?.status === 404 ? 'missing' : 'failed') })
    return () => { live = false }
  }, [username])

  const joined = data?.joined ? new Date(data.joined).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : ''
  const total = data ? REALM_KEYS.reduce((n, k) => n + (data.stats[k]?.total || 0), 0) : 0

  return (
    <SagaShell className={`yp${data ? '' : ' is-plain'}`}>
      {data && (
        <picture className="yp-tree" aria-hidden="true">
          <source media="(max-width: 720px)" srcSet="/landing/yggdrasil_mobile.webp" />
          <img src="/landing/yggdrasil.webp" alt="" />
        </picture>
      )}
      {error ? (
        <section className="ypp-none">
          <h1>{error === 'missing' ? 'No such profile' : 'Couldn’t load this profile'}</h1>
          <p className="yp-sub">{error === 'missing' ? 'It doesn’t exist, or its owner keeps it private.' : 'Check your connection and try again.'}</p>
          <Link className="sg-btn is-solid" to="/">Go to Yggdrasil</Link>
        </section>
      ) : !data ? <p className="yp-wait" role="status">Opening the profile…</p> : (
        <>
          <section className="yp-hero" aria-labelledby="ypp-title">
            <div className="yp-face" aria-hidden="true">
              {data.profileImage && !broken
                ? <img src={data.profileImage} alt="" onError={() => setBroken(true)} />
                : <span>{data.username[0]?.toUpperCase()}</span>}
            </div>
            <h1 id="ypp-title">{data.username}</h1>
            <p className="yp-sub"><b>{total} {plural(total, 'title')}</b> gathered across the four realms{joined ? ` since ${joined}` : ''}.</p>
          </section>
          {REALM_KEYS.filter(k => data.stats[k]).map(k => <RealmBlock key={k} realm={k} stats={data.stats[k]} top10={data.top10[k]} />)}
          <section className="ypp-none"><Link className="sg-btn is-solid" to="/">Start your own on Yggdrasil</Link></section>
        </>
      )}
    </SagaShell>
  )
}
