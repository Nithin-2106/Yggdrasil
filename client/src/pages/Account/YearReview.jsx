// /review — "Your <year>": what you finished, rated and added in a
// year, built from your own lists (nothing new is stored).
import { useEffect, useMemo, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { calendarDate } from '../../utils/display'
import { isFilm } from '../Analytics/analyticsModel'
import SagaShell, { Columns, Cover } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import { REALM_KEYS, REALM_META, entryHref } from '../../components/featureTheme'
import '../Profile/Profile.css'
import './Account.css'
import { radioKeys } from '../../utils/radioKeys'

const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2024, m, 1).toLocaleDateString(undefined, { month: 'long' }))
const count = (n, one) => `${n.toLocaleString()} ${n === 1 ? one : `${one}s`}`

const yearOf = d => (d ? new Date(d).getFullYear() : null)
const progressOf = e => (e.episodes?.current ?? e.chapters?.current ?? 0)
const totalOf = e => (e.episodes?.total ?? e.chapters?.total ?? null)

// Everything the page shows for one year.
function summarise(lists, year) {
  const finished = []
  const added = []
  const months = Array(12).fill(0)
  const genres = new Map()
  const perRealm = {}
  let progress = { episodes: 0, chapters: 0 }

  for (const realm of REALM_KEYS) {
    const list = lists[realm] || []
    const done = list.filter(e => e.status === 'Completed' && yearOf(calendarDate(e.dateCompleted)) === year)
    const fresh = list.filter(e => yearOf(e.createdAt) === year)
    perRealm[realm] = { finished: done.length, added: fresh.length }
    for (const e of done) {
      finished.push({ ...e, realm })
      months[calendarDate(e.dateCompleted).getMonth()]++
      // A finished title counts in full (its total, else what was logged);
      // a movie isn't an episode
      if (!isFilm(e)) progress[REALM_META[realm].unit] += totalOf(e) ?? progressOf(e)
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

export default function YearReview() {
  const { user, loading } = useAuth()
  const isCompact = useIsCompact()
  const [lists, setLists] = useState(null)
  const [error, setError] = useState('')
  const [year, setYear] = useState(() => new Date().getFullYear())
  usePageTitle(`Your ${year} in Review`)

  const load = () => {
    setError(''); setLists(null)
    Promise.all(REALM_KEYS.map(k => axios.get(`/api/media/${k}`).then(res => [k, Array.isArray(res.data) ? res.data : []])))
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

  const some = s && (s.finished.length > 0 || s.added.length > 0)
  const [first, ...others] = s?.favourites || []

  return (
    <SagaShell className="yp">
      <section className="sg-place yr-hero" aria-labelledby="yr-title">
        <Scene place="moor" />
        <h1 id="yr-title" className="sg-title">Your {year}</h1>
        {years.length > 1 && (
          <div className="sg-seg" role="radiogroup" onKeyDown={radioKeys} aria-label="Year">
            {years.map(y => (
              <button key={y} type="button" role="radio" aria-checked={y === year} tabIndex={y === year ? 0 : -1} onClick={() => setYear(y)}>{y}</button>
            ))}
          </div>
        )}
        {error && <div className="sg-alert" role="alert"><span>{error}</span><button type="button" className="sg-btn" onClick={load}>Try again</button></div>}
        {!s && !error && <p className="yp-sub" role="status">Gathering the year…</p>}
        {s && !some && <p className="yp-sub">Nothing finished or added in {year} yet. Mark titles Completed with a finish date and they’ll appear here.</p>}
        {some && !s.finished.length && <p className="yp-sub">You added <b>{count(s.added.length, 'title')}</b> and haven’t finished one yet.</p>}
        {some && s.finished.length > 0 && (
          <p className="yp-sub">
            You finished <b>{count(s.finished.length, 'title')}</b>{s.progress.episodes > 0 && <>, <b>{count(s.progress.episodes, 'episode')}</b></>}{s.progress.chapters > 0 && <>, <b>{count(s.progress.chapters, 'chapter')}</b></>}
            {s.meanRating != null && <>, and rated them <b>{s.meanRating}</b> on average</>}.
            {s.busiest != null && <> {MONTHS[s.busiest]} was your busiest month, with {count(s.months[s.busiest], 'title')} finished.</>}
          </p>
        )}
        {some && s.finished.length > 0 && (
          <Columns data={s.months.map((value, i) => ({ value, full: MONTHS[i], label: isCompact ? MONTHS[i][0] : MONTHS[i].slice(0, 3) }))} label={`Titles finished each month of ${year}`} unit="finished" height={isCompact ? 160 : 240} />
        )}
      </section>

      {some && (
        <>
          {first && (
            <section className="sg-board" aria-labelledby="yr-fav">
              <h2 id="yr-fav">Favourites of the year</h2>
              <ol className="yr-favs">
                {[first, ...others].map((e, i) => {
                  const href = entryHref(e.realm, e)
                  const inner = <><Cover src={e.coverImage} realm={e.realm} /><b>{e.title}</b><span><em>{e.rating}</em> in {REALM_META[e.realm].name}</span></>
                  return <li key={`${e.realm}-${e._id}`} className={i ? undefined : 'is-first'}>{href ? <Link to={href}>{inner}</Link> : <div>{inner}</div>}</li>
                })}
              </ol>
            </section>
          )}
          <div className="yp-pair">
            <section className="sg-board" aria-labelledby="yr-realms">
              <h2 id="yr-realms">Across the realms</h2>
              <ul className="yr-realms">
                {REALM_KEYS.map(k => (
                  <li key={k} style={{ '--c': REALM_META[k].accent }}><b>{REALM_META[k].name}</b><span><strong>{s.perRealm[k].finished}</strong> finished</span><span><strong>{s.perRealm[k].added}</strong> added</span></li>
                ))}
              </ul>
            </section>
            {s.topGenres.length > 0 && (
              <section className="sg-board" aria-labelledby="yr-genres">
                <h2 id="yr-genres">Genres you lived in</h2>
                <ul className="yr-realms is-genres">{s.topGenres.map(([g, n]) => <li key={g}><b>{g}</b><span>{count(n, 'title')}</span></li>)}</ul>
              </section>
            )}
          </div>
        </>
      )}
      <section><Link className="sg-btn" to="/analytics">See all of Analytics</Link></section>
    </SagaShell>
  )
}
