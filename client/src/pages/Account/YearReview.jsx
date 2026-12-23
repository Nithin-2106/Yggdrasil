// /review — "Your saga of <year>": what you finished, rated and added in a
// year, built from your own lists (nothing new is stored).
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { ratingColor, ratingLabel, calendarDate } from '../../utils/display'
import WorldBackdrop, { Knot, NAME_RUNES } from '../../components/WorldBackdrop'
import '../Profile/Profile.css'
import './Account.css'
import { radioKeys } from '../../utils/radioKeys'

const REALMS = [
  { id: 'anime', name: 'Alfheim', sub: 'Anime', rune: 'ᚨ', accent: '#9ff5dc', unit: 'episodes', path: '/alfheim', idKey: 'anilistId' },
  { id: 'manga', name: 'Valhalla', sub: 'Manga', rune: 'ᛏ', accent: '#f3c969', unit: 'chapters', path: '/valhalla', idKey: 'anilistId' },
  { id: 'drama', name: 'Midgard', sub: 'Dramas', rune: 'ᛗ', accent: '#7cc4ff', unit: 'episodes', path: '/midgard', idKey: 'tmdbId' },
  { id: 'screen', name: 'Jotunheim', sub: 'Series & movies', rune: 'ᚦ', accent: '#b59bff', unit: 'episodes', path: '/jotunheim', idKey: 'tmdbId' },
]
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

const yearOf = d => (d ? new Date(d).getFullYear() : null)
const progressOf = e => (e.episodes?.current ?? e.chapters?.current ?? 0)
const totalOf = e => (e.episodes?.total ?? e.chapters?.total ?? null)

function infoLink(realm, e) {
  const id = e[realm.idKey]
  if (!id) return null
  const kind = realm.idKey === 'tmdbId' && e.tmdbKind === 'movie' ? '&kind=movie' : ''
  return `${realm.path}?page=Info&id=${id}${kind}`
}

// Everything the page shows for one year.
function summarise(lists, year) {
  const finished = []
  const added = []
  const months = Array(12).fill(0)
  const genres = new Map()
  const perRealm = {}
  let progress = { episodes: 0, chapters: 0 }

  for (const realm of REALMS) {
    const list = lists[realm.id] || []
    const done = list.filter(e => e.status === 'Completed' && yearOf(calendarDate(e.dateCompleted)) === year)
    const fresh = list.filter(e => yearOf(e.createdAt) === year)
    perRealm[realm.id] = { finished: done.length, added: fresh.length }
    for (const e of done) {
      finished.push({ ...e, realm })
      months[calendarDate(e.dateCompleted).getMonth()]++
      // A finished title counts in full (its total, else what was logged).
      progress[realm.unit] += totalOf(e) ?? progressOf(e)
      for (const g of e.genres || []) genres.set(g, (genres.get(g) || 0) + 1)
    }
    for (const e of fresh) added.push({ ...e, realm })
  }

  const rated = finished.filter(e => typeof e.rating === 'number')
  const favourites = [...rated].sort((a, b) => b.rating - a.rating || new Date(b.dateCompleted) - new Date(a.dateCompleted)).slice(0, 5)
  const topGenres = [...genres.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6)
  const busiest = months.indexOf(Math.max(...months))
  return {
    finished, added, months, perRealm, progress, favourites, topGenres,
    busiest: months[busiest] > 0 ? busiest : null,
    meanRating: rated.length ? Math.round((rated.reduce((n, e) => n + e.rating, 0) / rated.length) * 10) / 10 : null,
  }
}

function Stat({ label, value }) {
  return (
    <div className="yr-stat">
      <span className="yr-stat-v">{value}</span>
      <span className="yr-stat-l">{label}</span>
    </div>
  )
}

export default function YearReview() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  const [lists, setLists] = useState(null)
  const [error, setError] = useState('')
  const [year, setYear] = useState(() => new Date().getFullYear())
  usePageTitle(`Your ${year} in Review`)

  const load = () => {
    setError(''); setLists(null)
    Promise.all(REALMS.map(r => axios.get(`/api/media/${r.id}`).then(res => [r.id, Array.isArray(res.data) ? res.data : []])))
      .then(pairs => setLists(Object.fromEntries(pairs)))
      .catch(() => setError('Couldn’t load your lists. Please try again.'))
  }
  useEffect(() => { if (user) load() }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Every year with something finished or added, newest first; always
  // includes this year.
  const years = useMemo(() => {
    const set = new Set([new Date().getFullYear()])
    for (const list of Object.values(lists || {})) {
      for (const e of list) {
        const a = yearOf(e.createdAt); const c = e.status === 'Completed' ? yearOf(calendarDate(e.dateCompleted)) : null
        if (a) set.add(a); if (c) set.add(c)
      }
    }
    return [...set].sort((a, b) => b - a)
  }, [lists])

  const s = useMemo(() => (lists ? summarise(lists, year) : null), [lists, year])

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/review' }} />

  const maxMonth = s ? Math.max(1, ...s.months) : 1

  return (
    <div className="yp">
      <WorldBackdrop />
      <header className="yp-top">
        <button type="button" className="yp-back" onClick={() => navigate('/profile')}>
          <svg className="yp-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /><path d="M8 12h12" /></svg>
          <span>Your Legend</span>
        </button>
        <span className="yp-top-runes" aria-hidden="true">{NAME_RUNES}</span>
      </header>
      <main className="yp-main">
        <section className="yp-panel is-wide" aria-labelledby="yr-title">
          <div className="yp-panel-in">
            <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
            <div className="yp-head">
              <p className="yp-kicker">Year in Review</p>
              <h1 className="yp-title" id="yr-title">Your Saga of {year}</h1>
              {years.length > 1 && (
                <div className="yr-years" role="radiogroup" onKeyDown={radioKeys} aria-label="Year">
                  {years.map(y => (
                    <button key={y} type="button" role="radio" aria-checked={y === year} className={y === year ? 'is-on' : ''} onClick={() => setYear(y)}>{y}</button>
                  ))}
                </div>
              )}
              <div className="yp-braid" aria-hidden="true" />
            </div>

            <div className="ya-body">
              {error && (
                <div className="ya-form">
                  <div className="yp-error" role="alert"><span>{error}</span></div>
                  <div className="ya-row-end"><button type="button" className="ya-btn is-ghost" onClick={load}>Try again</button></div>
                </div>
              )}
              {!s && !error && <p className="ya-progress" role="status">Gathering the year’s tales…</p>}

              {s && s.finished.length === 0 && s.added.length === 0 && (
                <section className="ya-card yr-empty">
                  <p className="ya-p">Nothing finished or added in {year} yet. Mark titles Completed with a finish date and they’ll appear here.</p>
                </section>
              )}

              {s && (s.finished.length > 0 || s.added.length > 0) && (
                <>
                  <div className="yr-stats">
                    <Stat label="Finished" value={s.finished.length} />
                    <Stat label="Episodes" value={s.progress.episodes.toLocaleString()} />
                    <Stat label="Chapters" value={s.progress.chapters.toLocaleString()} />
                    <Stat label="Avg rating" value={s.meanRating ?? '—'} />
                  </div>

                  <section className="ya-card" aria-labelledby="yr-realms">
                    <header className="ya-card-h"><span className="ya-card-rune" aria-hidden="true">ᚱ</span><div><h2 id="yr-realms">Across the realms</h2></div></header>
                    <div className="yr-realms">
                      {REALMS.map(r => (
                        <div key={r.id} className="yr-realm" style={{ '--accent': r.accent }}>
                          <span className="yr-realm-rune" aria-hidden="true">{r.rune}</span>
                          <span className="yr-realm-name">{r.name}</span>
                          <span className="yr-realm-n"><b>{s.perRealm[r.id].finished}</b> finished</span>
                          <span className="yr-realm-n"><b>{s.perRealm[r.id].added}</b> added</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {s.favourites.length > 0 && (
                    <section className="ya-card" aria-labelledby="yr-fav">
                      <header className="ya-card-h"><span className="ya-card-rune" aria-hidden="true">ᛋ</span><div><h2 id="yr-fav">Favourites of the year</h2><p>Your highest-rated finishes.</p></div></header>
                      <ol className="yr-favs">
                        {s.favourites.map((e, i) => {
                          const href = infoLink(e.realm, e)
                          const inner = (
                            <>
                              <span className="yr-fav-rank">{i + 1}</span>
                              <span className="yr-fav-cover">{e.coverImage ? <img src={e.coverImage} alt="" loading="lazy" /> : null}</span>
                              <span className="yr-fav-txt"><span className="yr-fav-t">{e.title}</span><span className="yr-fav-m"><span style={{ color: e.realm.accent }}>{e.realm.name}</span> · <span style={{ color: ratingColor(e.rating) }} title={ratingLabel(e.rating)}>{e.rating}/10</span></span></span>
                            </>
                          )
                          return <li key={`${e.realm.id}-${e._id}`}>{href ? <Link to={href}>{inner}</Link> : <div>{inner}</div>}</li>
                        })}
                      </ol>
                    </section>
                  )}

                  {s.finished.length > 0 && (
                    <section className="ya-card" aria-labelledby="yr-months">
                      <header className="ya-card-h">
                        <span className="ya-card-rune" aria-hidden="true">ᛃ</span>
                        <div><h2 id="yr-months">Month by month</h2><p>{s.busiest != null ? `Busiest: ${MONTHS[s.busiest]}` : ''}</p></div>
                      </header>
                      <div className="yr-months" role="img" aria-label={`Titles finished per month: ${s.months.map((n, i) => `${MONTHS[i]} ${n}`).join(', ')}`}>
                        {s.months.map((n, i) => (
                          <div key={i} className="yr-month" title={`${MONTHS[i]}: ${n}`}>
                            <span className="yr-bar"><span style={{ height: `${(n / maxMonth) * 100}%` }} /></span>
                            <span className="yr-month-n">{n || ''}</span>
                            <span className="yr-month-l">{MONTHS[i][0]}</span>
                          </div>
                        ))}
                      </div>
                    </section>
                  )}

                  {s.topGenres.length > 0 && (
                    <section className="ya-card" aria-labelledby="yr-genres">
                      <header className="ya-card-h"><span className="ya-card-rune" aria-hidden="true">ᚷ</span><div><h2 id="yr-genres">Genres you lived in</h2></div></header>
                      <ul className="yr-genres">
                        {s.topGenres.map(([g, n]) => <li key={g}><span>{g}</span><b>{n}</b></li>)}
                      </ul>
                    </section>
                  )}
                </>
              )}
              <p className="ya-foot-link"><Link to="/analytics">See all-time Analytics</Link></p>
            </div>
            <div className="yp-foot" aria-hidden="true">{NAME_RUNES}</div>
          </div>
        </section>
      </main>
    </div>
  )
}
