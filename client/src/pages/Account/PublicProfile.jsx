// /u/:username — a read-only public profile: totals and Top 10s for
// accounts that turned "Public profile" on. Works signed out.
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import axios from 'axios'
import { usePageTitle } from '../../hooks/usePageTitle'
import WorldBackdrop, { Knot, NAME_RUNES } from '../../components/WorldBackdrop'
import '../Profile/Profile.css'
import './Account.css'
import { radioKeys } from '../../utils/radioKeys'

const REALMS = [
  { id: 'anime', name: 'Alfheim', sub: 'Anime', rune: 'ᚨ', accent: '#9ff5dc', unit: 'episodes' },
  { id: 'manga', name: 'Valhalla', sub: 'Manga', rune: 'ᛏ', accent: '#f3c969', unit: 'chapters' },
  { id: 'drama', name: 'Midgard', sub: 'Dramas', rune: 'ᛗ', accent: '#7cc4ff', unit: 'episodes', tabs: ['Korean', 'Chinese', 'Japanese'] },
  { id: 'screen', name: 'Jotunheim', sub: 'Series & movies', rune: 'ᚦ', accent: '#b59bff', unit: 'episodes', tabs: ['Series', 'Movies'] },
]

function TopRow({ entries, accent }) {
  if (!entries?.length) return <p className="ya-p ya-small">No Top 10 yet.</p>
  return (
    <ol className="ypp-top" style={{ '--accent': accent }}>
      {entries.map(e => (
        <li key={e.position}>
          <span className="ypp-pos">{e.position}</span>
          <span className="ypp-cover">{e.coverImage ? <img src={e.coverImage} alt="" loading="lazy" /> : null}</span>
          <span className="ypp-title">{e.title}</span>
        </li>
      ))}
    </ol>
  )
}

function RealmBlock({ realm, stats, top10 }) {
  const { tabs } = realm
  const [tab, setTab] = useState(() => tabs?.find(t => top10?.[t]?.length) || tabs?.[0])
  const entries = tabs ? top10?.[tab] : top10
  return (
    <section className="ya-card" style={{ '--accent': realm.accent }} aria-labelledby={`ypp-${realm.id}`}>
      <header className="ya-card-h">
        <span className="ya-card-rune" aria-hidden="true" style={{ color: realm.accent }}>{realm.rune}</span>
        <div>
          <h2 id={`ypp-${realm.id}`}>{realm.name}</h2>
          <p>{realm.sub}</p>
        </div>
      </header>
      <dl className="ypp-stats">
        <div><dt>Titles</dt><dd>{stats.total}</dd></div>
        <div><dt>Completed</dt><dd>{stats.byStatus?.Completed || 0}</dd></div>
        <div><dt>{realm.unit === 'chapters' ? 'Chapters' : 'Episodes'}</dt><dd>{Math.round(stats.progress).toLocaleString()}</dd></div>
        <div><dt>Avg rating</dt><dd>{stats.meanRating ?? '—'}</dd></div>
      </dl>
      {tabs && (
        <div className="ya-seg is-small" role="radiogroup" onKeyDown={radioKeys} aria-label="Top 10 of">
          {tabs.map(t => (
            <button key={t} type="button" role="radio" aria-checked={tab === t} className={tab === t ? 'is-on' : ''} onClick={() => setTab(t)}>{t}</button>
          ))}
        </div>
      )}
      <TopRow entries={entries} accent={realm.accent} />
    </section>
  )
}

export default function PublicProfile() {
  const { username } = useParams()
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  usePageTitle(data ? `${data.username}’s Saga` : 'Profile')

  useEffect(() => {
    let live = true
    setData(null); setError('')
    axios.get(`/api/u/${encodeURIComponent(username)}`)
      .then(r => { if (live) setData(r.data) })
      .catch(err => { if (live) setError(err?.response?.status === 404 ? 'missing' : 'failed') })
    return () => { live = false }
  }, [username])

  const joined = data?.joined ? new Date(data.joined).toLocaleDateString(undefined, { month: 'long', year: 'numeric' }) : ''
  const total = data ? REALMS.reduce((n, r) => n + (data.stats[r.id]?.total || 0), 0) : 0

  return (
    <div className="yp">
      <WorldBackdrop />
      <header className="yp-top">
        <Link className="yp-back" to="/">
          <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /><path d="M8 12h12" /></svg>
          <span>Yggdrasil</span>
        </Link>
        <span className="yp-top-runes" aria-hidden="true">{NAME_RUNES}</span>
      </header>
      <main className="yp-main">
        <section className="yp-panel is-wide" aria-labelledby="ypp-title">
          <div className="yp-panel-in">
            <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
            {error ? (
              <div className="yp-head">
                <p className="yp-kicker">Keeper of Worlds</p>
                <h1 className="yp-title" id="ypp-title">{error === 'missing' ? 'No such saga' : 'The runes are silent'}</h1>
                <p className="yp-sub">{error === 'missing' ? 'This profile doesn’t exist or isn’t public.' : 'Couldn’t load this profile. Please try again.'}</p>
                <div className="yp-braid" aria-hidden="true" />
                <p className="ya-foot-link" style={{ padding: '22px 0 30px' }}><Link to="/">Return to Yggdrasil</Link></p>
              </div>
            ) : !data ? (
              <div className="yp-head" style={{ paddingBottom: 40 }}>
                <h1 className="yp-title" id="ypp-title">Profile</h1>
                <p className="ya-progress" role="status">Consulting the runes…</p>
              </div>
            ) : (
              <>
                <div className="yp-head">
                  <div className="ypp-avatar" aria-hidden="true">
                    {data.profileImage
                      ? <img src={data.profileImage} alt="" onError={e => { e.currentTarget.style.display = 'none' }} />
                      : null}
                    <span>{data.username[0]?.toUpperCase()}</span>
                  </div>
                  <p className="yp-kicker">The Saga of</p>
                  <h1 className="yp-title" id="ypp-title">{data.username}</h1>
                  <p className="yp-sub">{total} {total === 1 ? 'tale' : 'tales'} across the realms{joined ? ` · since ${joined}` : ''}</p>
                  <div className="yp-braid" aria-hidden="true" />
                </div>
                <div className="ya-body">
                  {REALMS.filter(r => data.stats[r.id]).map(r => <RealmBlock key={r.id} realm={r} stats={data.stats[r.id]} top10={data.top10[r.id]} />)}
                  <p className="ya-foot-link"><Link to="/">Start your own saga on Yggdrasil</Link></p>
                </div>
              </>
            )}
            <div className="yp-foot" aria-hidden="true">{NAME_RUNES}</div>
          </div>
        </section>
      </main>
    </div>
  )
}
