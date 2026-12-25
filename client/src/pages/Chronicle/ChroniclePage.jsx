// /chronicle: everything you've watched and read. A year at a time, this
// one first (?year= for an earlier one): the year as a tapestry of days on the
// wall of the longhouse, and its story month by month, which you can prune
// line by line. This year also shows what you did on this date before.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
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
  // `more`: there are events older than these
  const [{ events, more }, setStory] = useState({ events: null, more: false })
  const [first, setFirst] = useState(null)
  const [failed, setFailed] = useState(false) // an older page didn't load
  const [error, setError] = useState('')
  const [realm, setRealm] = useState('all')
  const [limit, setLimit] = useState(DAYS)

  const load = useCallback(() => {
    setError('')
    fetchHistoryYear()
      .then(r => { setStory({ events: r.events, more: r.more }); setFirst(r.first) })
      .catch(() => setError('Couldn’t load your chronicle. Check your connection and try again.'))
  }, [])
  const uid = user?.id
  useEffect(() => { if (uid) load() }, [uid, load]) // eslint-disable-line react-hooks/set-state-in-effect

  // The year being shown, among those your story covers
  const [params, setParams] = useSearchParams()
  const thisYear = new Date().getFullYear()
  const oldestAt = first || events?.at(-1)?.at
  const firstYear = oldestAt ? Math.min(thisYear, new Date(oldestAt).getFullYear()) : thisYear
  const wanted = Number(params.get('year'))
  const year = Number.isInteger(wanted) && wanted >= firstYear && wanted < thisYear ? wanted : thisYear
  const now = year === thisYear

  // Events load newest first: older pages follow until the whole year is here
  const lastAt = events?.at(-1)?.at
  const whole = !!events && (!more || (!!lastAt && new Date(lastAt) < new Date(year, 0, 1)))
  useEffect(() => {
    if (!events || whole || failed) return undefined
    let live = true
    fetchHistory({ before: lastAt, limit: 500 })
      .then(r => {
        if (!live) return
        // Only onto the page it follows: the list may have been read again since
        setStory(s => (s.events.at(-1)?.at === lastAt ? { events: [...s.events, ...r.events], more: r.more && r.events.length > 0 } : s))
      })
      .catch(() => { if (live) setFailed(true) })
    return () => { live = false }
  }, [events, whole, failed, lastAt])

  const mine = useMemo(() => (events || []).filter(e => realm === 'all' || e.realm === realm), [events, realm])
  const shown = useMemo(() => mine.filter(e => new Date(e.at).getFullYear() === year), [mine, year])
  const days = useMemo(() => yearDays(shown, year), [shown, year])
  const sums = useMemo(() => ({ ...totals(shown), active: days.filter(d => d.events).length }), [shown, days])
  // A run that is still going may have begun last year
  const streak = useMemo(() => summariseHistory(now ? mine : shown), [now, mine, shown])
  const story = useMemo(() => timeline(shown, limit), [shown, limit])
  const past = useMemo(() => (now ? onThisDay(mine) : []), [now, mine])

  const loomRef = useRef(null)
  const jump = useRef(false)
  const goTo = (y, andLook) => {
    if (y < firstYear || y > thisYear) return
    jump.current = !!andLook
    setLimit(DAYS)
    setFailed(false)
    setParams(y === thisYear ? {} : { year: String(y) }, { replace: true })
  }
  // From the foot of one year's story, up to the next tapestry
  useEffect(() => {
    if (!jump.current) return
    jump.current = false
    loomRef.current?.scrollIntoView({ block: 'start' })
    loomRef.current?.querySelector('h2')?.focus({ preventScroll: true })
  }, [year])

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/chronicle' }} />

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
      setStory(s => ({ ...s, events: s.events.filter(x => x._id !== ev._id) }))
    } catch {
      setError('Couldn’t remove that line. Please try again.')
    }
  }

  const has = shown.length > 0
  const oldest = story.dayCount <= limit ? story.months.at(-1) : null
  const never = !more && !mine.length // nothing in any year
  const from = realm === 'all' ? '' : ` from ${REALM_META[realm].name}`
  return (
    <SagaShell className="ch">
      <section className="sg-place ch-hero" aria-labelledby="ch-title">
        <Scene place="loom" />
        <div className="ch-intro">
          <h1 id="ch-title" className="sg-title">Chronicle</h1>
          {!events && !error && <p className="sg-note" role="status">Opening your chronicle…</p>}
          {events && !whole && !failed && <p className="sg-note" role="status">Opening {year}…</p>}
          {(whole || failed) && (has ? (
            <>
              <p className="ch-lede">
                {now ? 'So far this year' : `In ${year}`} you kept your story going on <b>{sums.active}</b> {sums.active === 1 ? 'day' : 'days'}
                {amountText(sums) && <>: <b>{amountText(sums)}</b></>}
                {sums.finished > 0 && <>, with <b>{sums.finished}</b> {sums.finished === 1 ? 'title' : 'titles'} finished</>}.
              </p>
              <p className="ch-streak">
                {now && streak.current > 1 ? <><b>{streak.current} days</b> in a row right now. </> : null}
                {now ? 'Your longest run is' : 'Your longest run that year was'} <b>{streak.longest} {streak.longest === 1 ? 'day' : 'days'}</b>.
              </p>
            </>
          ) : (
            <p className="ch-lede">
              {!never ? `Nothing${from} in ${year}${now ? ' yet' : ''}.`
                : realm === 'all' ? 'Your story starts with the next thing you watch or read. Update a title in any realm and that day appears here.'
                  : `Nothing${from} yet. Update a title there and that day appears here.`}
            </p>
          ))}
          <RealmSwitch value={realm} onChange={setRealm} />
          {whole && now && !has && <p className="ch-start">{Object.entries(REALM_META).filter(([k]) => realm === 'all' || realm === k).map(([k, m]) => <Link key={k} className="sg-btn" to={`${m.path}?page=My%20List`}>Open {m.name}</Link>)}</p>}
        </div>
        {events ? (
          <div ref={loomRef} className="ch-hung">
            <div className="ch-years" role="group" aria-label="Year">
              <YearStep to={year - 1} on={year > firstYear} onGo={goTo} d="M15 5l-7 7 7 7" />
              <h2 tabIndex={-1} aria-live="polite">{year}</h2>
              <YearStep to={year + 1} on={!now} onGo={goTo} d="M9 5l7 7-7 7" />
            </div>
            <YearTapestry key={`${realm}${year}`} year={year} days={days} onOpenDay={openDay} compact={compact} />
          </div>
        ) : <div className="ch-loom-wait" aria-hidden="true" />}
      </section>

      {error && <div className="sg-alert" role="alert"><span>{error}</span>{!events && <button type="button" className="sg-btn" onClick={load}>Try again</button>}</div>}
      {failed && !whole && <div className="sg-alert" role="alert"><span>Couldn’t load all of {year}. Check your connection and try again.</span><button type="button" className="sg-btn" onClick={() => setFailed(false)}>Try again</button></div>}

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

      {(has || year > firstYear) && (
        <section className="ch-story" aria-label={`Your story in ${year}, newest first`}>
          {story.months.map(m => (
            <section key={m.key} className="sg-board ch-month" aria-labelledby={`m-${m.key}`}>
              <header>
                <h2 id={`m-${m.key}`}>{m.date.toLocaleDateString(undefined, { month: 'long' })} <span>{m.date.getFullYear()}</span></h2>
                {/* the oldest month's sums wait until all of it is loaded */}
                {(whole || m !== oldest) && <p>{[amountText(m), m.finished ? `${m.finished} finished` : ''].filter(Boolean).join(', ')}</p>}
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
          {story.dayCount > limit
            ? <p className="ch-older"><button type="button" className="sg-btn" onClick={() => setLimit(n => n + DAYS)}>Show older days</button></p>
            : whole && year > firstYear && <p className="ch-older"><button type="button" className="sg-btn" onClick={() => goTo(year - 1, true)}>Go back to {year - 1}</button></p>}
        </section>
      )}
    </SagaShell>
  )
}

// An arrow to the year before or after; it stays (dimmed) where there is none
function YearStep({ to, on, onGo, d }) {
  return (
    <button type="button" aria-disabled={!on} aria-label={on ? `Show ${to}` : `Nothing for ${to}`} title={on ? String(to) : undefined} onClick={() => on && onGo(to)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
    </button>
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
