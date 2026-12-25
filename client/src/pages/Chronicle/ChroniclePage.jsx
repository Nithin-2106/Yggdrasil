// /chronicle: everything you've watched and read. The last year as a tapestry
// of days on the wall of the longhouse, what you did on this date in earlier
// years, and the story itself, month by month, which you can prune line by line.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { fetchHistory, fetchHistoryYear, deleteHistoryEvent, describeEvent, summariseHistory, dayKey } from '../../utils/history'
import { fullDate } from '../../utils/display'
import { useIsCompact } from '../../hooks/useMediaQuery'
import SagaShell, { RealmSwitch, Cover } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import { REALM_META, infoHref } from '../../components/featureTheme'
import YearTapestry from './YearTapestry'
import { amountText, onThisDay, timeline, totals, yearDays } from './chronicleModel'
import './Chronicle.css'

const DAYS = 21 // days of the story shown at a time

function dayName(date) {
  const now = new Date()
  if (dayKey(date) === dayKey(now)) return 'Today'
  if (dayKey(date) === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return 'Yesterday'
  return date.toLocaleDateString(undefined, { weekday: 'long' })
}

export default function ChroniclePage() {
  const { user, loading } = useAuth()
  usePageTitle('Chronicle')
  const compact = useIsCompact()
  const [events, setEvents] = useState(null)
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [realm, setRealm] = useState('all')
  const [limit, setLimit] = useState(DAYS)

  const load = useCallback(() => {
    setError('')
    fetchHistoryYear()
      .then(r => { setEvents(r.events); setMore(r.more) })
      .catch(() => setError('Couldn’t load your chronicle. Check your connection and try again.'))
  }, [])
  const uid = user?.id
  useEffect(() => { if (uid) load() }, [uid, load]) // eslint-disable-line react-hooks/set-state-in-effect

  const shown = useMemo(() => (events || []).filter(e => realm === 'all' || e.realm === realm), [events, realm])
  const days = useMemo(() => yearDays(shown), [shown])
  const year = useMemo(() => {
    const first = days[0].key
    return { ...totals(shown.filter(e => dayKey(e.at) >= first)), active: days.filter(d => d.events).length }
  }, [shown, days])
  const streak = useMemo(() => summariseHistory(shown), [shown])
  const story = useMemo(() => timeline(shown, limit), [shown, limit])
  const past = useMemo(() => onThisDay(shown), [shown])

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/chronicle' }} />

  // First what's already loaded, then older pages from the server
  const showOlder = async () => {
    setLimit(n => n + DAYS)
    if (story.dayCount > limit + DAYS || !more) return
    setBusy(true)
    setError('')
    try {
      // Keeps going until there's something from the realm being shown
      let last = events[events.length - 1]?.at
      for (let page = 0; page < 5; page++) {
        const r = await fetchHistory({ before: last, limit: 500 })
        setEvents(ev => [...ev, ...r.events])
        setMore(r.more)
        last = r.events[r.events.length - 1]?.at
        if (!r.more || !last || r.events.some(e => realm === 'all' || e.realm === realm)) break
      }
    } catch {
      setError('Couldn’t load older days. Please try again.')
    } finally {
      setBusy(false)
    }
  }
  const openDay = key => {
    const i = story.dayIndex(key)
    if (i < 0) return
    if (i >= limit) flushSync(() => setLimit(i + 7))
    const el = document.getElementById(`day-${key}`)
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el?.scrollIntoView({ behavior: calm || i > 40 ? 'auto' : 'smooth', block: 'start' })
    el?.focus({ preventScroll: true })
  }
  const remove = async ev => {
    try {
      await deleteHistoryEvent(ev._id)
      setEvents(list => list.filter(x => x._id !== ev._id))
    } catch {
      setError('Couldn’t remove that line. Please try again.')
    }
  }

  const has = shown.length > 0
  const oldest = story.dayCount <= limit ? story.months.at(-1) : null
  return (
    <SagaShell className="ch">
      <section className="sg-place ch-hero" aria-labelledby="ch-title">
        <Scene place="loom" />
        <div className="ch-intro">
          <h1 id="ch-title" className="sg-title">Chronicle</h1>
          {!events && !error && <p className="sg-note" role="status">Opening your chronicle…</p>}
          {events && (has ? (
            <>
              <p className="ch-lede">
                {year.active > 0
                  ? <>Over the last year you kept your story going on <b>{year.active}</b> {year.active === 1 ? 'day' : 'days'}</>
                  : 'Nothing in the last year, but your older story is below'}
                {amountText(year) && <>: <b>{amountText(year)}</b></>}
                {year.finished > 0 && <>, with <b>{year.finished}</b> {year.finished === 1 ? 'title' : 'titles'} finished</>}.
              </p>
              <p className="ch-streak">
                {streak.current > 1 ? <><b>{streak.current} days</b> in a row right now. </> : null}
                Your longest run is <b>{streak.longest} {streak.longest === 1 ? 'day' : 'days'}</b>.
              </p>
            </>
          ) : (
            <p className="ch-lede">
              {realm === 'all'
                ? 'Your story starts with the next thing you watch or read. Update a title in any realm and that day appears here.'
                : `Nothing from ${REALM_META[realm].name} ${more ? 'in the last year' : 'yet'}. Update a title there and that day appears here.`}
            </p>
          ))}
          <RealmSwitch value={realm} onChange={setRealm} />
          {events && !has && <p className="ch-start">{Object.entries(REALM_META).filter(([k]) => realm === 'all' || realm === k).map(([k, m]) => <Link key={k} className="sg-btn" to={`${m.path}?page=My%20List`}>Open {m.name}</Link>)}</p>}
        </div>
        {events ? <YearTapestry key={realm} days={days} onOpenDay={openDay} compact={compact} /> : <div className="ch-loom-wait" aria-hidden="true" />}
      </section>

      {error && <div className="sg-alert" role="alert"><span>{error}</span>{!events && <button type="button" className="sg-btn" onClick={load}>Try again</button>}</div>}

      {past.length > 0 && (
        <section className="sg-board ch-past" aria-labelledby="ch-past">
          <h2 id="ch-past">On this day</h2>
          <ul>
            {past.slice(0, 4).map(t => (
              <li key={`${t.years}:${t.key}`}>
                <Cover src={t.coverImage} realm={t.realm} />
                <p><span>{t.years === 1 ? 'A year ago' : `${t.years} years ago`}</span><Title t={t} />{t.events.map(describeEvent).join(', ')}</p>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(has || more) && (
        <section className="ch-story" aria-label="Your story, newest first">
          {story.months.map(m => (
            <section key={m.key} className="sg-board ch-month" aria-labelledby={`m-${m.key}`}>
              <header>
                <h2 id={`m-${m.key}`}>{m.date.toLocaleDateString(undefined, { month: 'long' })} <span>{m.date.getFullYear()}</span></h2>
                {/* the oldest month's sums wait until all of it is loaded */}
                {!(more && m === oldest) && <p>{[amountText(m), m.finished ? `${m.finished} finished` : ''].filter(Boolean).join(', ')}</p>}
              </header>
              <ol>
                {m.days.map(d => (
                  <li key={d.key} id={`day-${d.key}`} className="ch-date" tabIndex={-1}>
                    <h3 aria-label={fullDate(d.date)}><b>{d.date.getDate()}</b><span>{dayName(d.date)}</span></h3>
                    <ul>{d.titles.map(t => <Entry key={t.key} t={t} onRemove={remove} />)}</ul>
                  </li>
                ))}
              </ol>
            </section>
          ))}
          {(more || story.dayCount > limit) && (
            <p className="ch-older"><button type="button" className="sg-btn" disabled={busy} onClick={showOlder}>{busy ? 'Loading…' : 'Show older days'}</button></p>
          )}
        </section>
      )}
    </SagaShell>
  )
}

function Title({ t }) {
  const href = infoHref(t.realm, t.externalId, t.tmdbKind)
  return href ? <Link to={href} className="ch-title">{t.title}</Link> : <strong className="ch-title">{t.title}</strong>
}

function Entry({ t, onRemove }) {
  const [armed, setArmed] = useState(null)
  return (
    <li className={`ch-entry${t.finished ? ' is-finished' : ''}`} style={{ '--c': REALM_META[t.realm]?.accent }}>
      <Cover src={t.coverImage} realm={t.realm} />
      <div>
        <Title t={t} />
        <ul>
          {t.events.map(ev => (
            <li key={ev._id}>
              <span className={ev.kind === 'status' && ev.to === 'Completed' ? 'is-end' : undefined} title={new Date(ev.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}>{describeEvent(ev)}</span>
              {!ev.merged && (
                <button
                  type="button" className={armed === ev._id ? 'is-armed' : ''} onBlur={() => setArmed(null)}
                  onClick={() => (armed === ev._id ? onRemove(ev) : setArmed(ev._id))}
                  aria-label={armed === ev._id ? 'Press again to remove this line' : `Remove “${describeEvent(ev)}” for ${t.title}`}
                >
                  {armed === ev._id ? 'Remove?' : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>}
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    </li>
  )
}
