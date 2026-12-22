// /history — everything you've watched and read, day by day: a year-long
// activity calendar, streaks, "on this day", and a timeline you can prune.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { fetchHistory, fetchHistoryYear, deleteHistoryEvent, describeEvent, summariseHistory, groupByDay, mergeRuns, dayKey, unitsOf } from '../../utils/history'
import { fullDate } from '../../utils/display'
import WorldBackdrop, { Knot, NAME_RUNES } from '../../components/WorldBackdrop'
import { themeVars, WORLD_THEME, REALM_META, infoHref } from '../../components/featureTheme'
import { I } from '../../components/FeatureIcons'
import '../Profile/Profile.css'
import './Account.css'
import '../../components/Features.css'
import './Explore.css'
import { radioKeys } from '../../utils/radioKeys'

const FILTERS = [['all', 'All realms'], ['anime', 'Alfheim'], ['manga', 'Valhalla'], ['drama', 'Midgard']]
const WEEKS = 53
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function dayLabel(date) {
  const today = dayKey(new Date())
  const y = new Date(); y.setDate(y.getDate() - 1)
  const k = dayKey(date)
  if (k === today) return 'Today'
  if (k === dayKey(y)) return 'Yesterday'
  return date.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: new Date().getFullYear() === date.getFullYear() ? undefined : 'numeric' })
}

const LINES = 300 // timeline lines shown at a time

// 53 weeks of days ending today, Monday-first columns.
function buildCalendar(days) {
  const end = new Date(); end.setHours(12, 0, 0, 0)
  const start = new Date(end)
  start.setDate(start.getDate() - (WEEKS - 1) * 7 - ((end.getDay() + 6) % 7))
  const cols = []
  const values = []
  let cursor = new Date(start)
  for (let w = 0; w < WEEKS; w++) {
    const col = []
    for (let d = 0; d < 7; d++) {
      const k = dayKey(cursor)
      const info = days.get(k)
      const v = info ? Math.max(info.units, info.events ? 1 : 0) : 0
      const future = cursor > end
      col.push({ key: k, date: new Date(cursor), v, events: info?.events || 0, units: info?.units || 0, future })
      if (v && !future) values.push(v)
      cursor.setDate(cursor.getDate() + 1)
    }
    cols.push(col)
  }
  values.sort((a, b) => a - b)
  const q = p => values.length ? values[Math.min(values.length - 1, Math.floor(p * values.length))] : 1
  const steps = [q(0.25), q(0.5), q(0.8)]
  const level = v => (!v ? 0 : v <= steps[0] ? 1 : v <= steps[1] ? 2 : v <= steps[2] ? 3 : 4)
  const months = []
  cols.forEach((col, i) => {
    const first = col.find(c => c.date.getDate() === 1)
    if (first) months.push({ col: i, label: MONTHS[first.date.getMonth()] })
  })
  // Only the days drawn: older events are loaded too
  const active = cols.flat().filter(c => c.v && !c.future)
  const busiest = active.reduce((best, c) => (c.units > (best?.units || 0) ? c : best), null)
  return { cols, level, months, activeDays: active.length, busiest }
}

export default function HistoryPage() {
  const { user, loading } = useAuth()
  const navigate = useNavigate()
  usePageTitle('History')
  const [events, setEvents] = useState(null)
  const [more, setMore] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [filter, setFilter] = useState('all')
  const [armed, setArmed] = useState(null)
  const calRef = useRef(null)
  const [lines, setLines] = useState(LINES)

  const load = () => {
    setError('')
    fetchHistoryYear()
      .then(r => { setEvents(r.events); setMore(r.more) })
      .catch(() => setError('Couldn’t load your history. Please try again.'))
  }
  useEffect(() => { if (user) load() }, [user?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const shown = useMemo(() => (events || []).filter(e => filter === 'all' || e.realm === filter), [events, filter])
  // The timeline draws a few hundred lines at a time: first what's already
  // loaded, then older pages from the server
  const loadOlder = async () => {
    if (!events?.length) return
    setLines(n => n + LINES)
    if (shown.length > lines + LINES || !more) return
    setBusy(true)
    try {
      const r = await fetchHistory({ before: events[events.length - 1].at, limit: 300 })
      setEvents(ev => [...ev, ...r.events])
      setMore(r.more)
    } catch {
      setError('Couldn’t load older history.')
    } finally {
      setBusy(false)
    }
  }

  const stats = useMemo(() => summariseHistory(shown), [shown])
  const cal = useMemo(() => buildCalendar(stats.days), [stats])
  const groups = useMemo(() => groupByDay(mergeRuns(shown.slice(0, lines))), [shown, lines])
  const onThisDay = useMemo(() => {
    const now = new Date()
    return mergeRuns(shown.filter(e => {
      const d = new Date(e.at)
      return d.getFullYear() < now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate()
    })).slice(0, 6)
  }, [shown])
  // Start the calendar scrolled to today on narrow screens.
  useEffect(() => {
    const el = calRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [cal])

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/history' }} />

  const remove = async ev => {
    if (armed !== ev._id) { setArmed(ev._id); return }
    setArmed(null)
    try {
      await deleteHistoryEvent(ev._id)
      setEvents(list => list.filter(x => x._id !== ev._id))
    } catch {
      setError('Couldn’t remove that line. Please try again.')
    }
  }

  const monthCols = Object.fromEntries(cal.months.map(m => [m.col, m.label]))
  const unitWord = filter === 'manga' ? 'chapters' : filter === 'all' ? 'episodes and chapters' : 'episodes'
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
        <section className="yp-panel is-wide" aria-labelledby="hist-title">
          <div className="yp-panel-in">
            <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
            <div className="yp-head">
              <p className="yp-kicker">The Well of Urðr</p>
              <h1 className="yp-title" id="hist-title">Your History</h1>
              <div className="yr-years" role="radiogroup" onKeyDown={radioKeys} aria-label="Realm">
                {FILTERS.map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={filter === v} className={filter === v ? 'is-on' : ''} onClick={() => setFilter(v)}>{l}</button>)}
              </div>
              <div className="yp-braid" aria-hidden="true" />
            </div>

            <div className="ya-body yf" style={themeVars(WORLD_THEME)}>
              {error && (
                <div className="ya-form">
                  <div className="yp-error" role="alert"><span>{error}</span></div>
                  {!events && <div className="ya-row-end"><button type="button" className="ya-btn is-ghost" onClick={load}>Try again</button></div>}
                </div>
              )}
              {!events && !error && <p className="ya-progress" role="status">Drawing from the well…</p>}

              {events && (
                <>
                  <div className="yr-stats xh-stats">
                    <div className="yr-stat"><span className="yr-stat-v">{stats.current}</span><span className="yr-stat-l">Day streak</span></div>
                    <div className="yr-stat"><span className="yr-stat-v">{stats.longest}</span><span className="yr-stat-l">Longest streak</span></div>
                    <div className="yr-stat"><span className="yr-stat-v">{stats.episodes.toLocaleString()}</span><span className="yr-stat-l">Episodes</span></div>
                    <div className="yr-stat"><span className="yr-stat-v">{stats.chapters.toLocaleString()}</span><span className="yr-stat-l">Chapters</span></div>
                    <div className="yr-stat"><span className="yr-stat-v">{stats.finished}</span><span className="yr-stat-l">Finished</span></div>
                  </div>

                  <section className="ya-card" aria-labelledby="hist-cal">
                    <header className="ya-card-h">
                      <span className="ya-card-rune" aria-hidden="true">ᛃ</span>
                      <div>
                        <h2 id="hist-cal">The last year</h2>
                        <p>{cal.activeDays} active {cal.activeDays === 1 ? 'day' : 'days'}{cal.busiest ? ` · busiest ${fullDate(cal.busiest.date)} (${cal.busiest.units} ${unitWord})` : ''}</p>
                      </div>
                    </header>
                    <div className="xh-cal-scroll" ref={calRef}>
                      <div className="xh-cal" role="img" aria-label={`Activity calendar: ${cal.activeDays} active days in the last year.`}>
                        <div className="xh-cal-months" aria-hidden="true">
                          {cal.cols.map((_, i) => <span key={i}>{monthCols[i] || ''}</span>)}
                        </div>
                        <div className="xh-cal-grid">
                          {cal.cols.map((col, i) => (
                            <div key={i} className="xh-cal-col">
                              {col.map(c => (
                                <span
                                  key={c.key}
                                  className={`xh-cell l${c.future ? 'x' : cal.level(c.v)}`}
                                  title={c.future ? '' : `${fullDate(c.date)}: ${c.events ? `${c.units ? `${c.units} ${unitWord}, ` : ''}${c.events} ${c.events === 1 ? 'change' : 'changes'}` : 'nothing logged'}`}
                                />
                              ))}
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="xh-legend" aria-hidden="true"><span>Less</span>{[0, 1, 2, 3, 4].map(l => <span key={l} className={`xh-cell l${l}`} />)}<span>More</span></div>
                  </section>

                  {onThisDay.length > 0 && (
                    <section className="ya-card" aria-labelledby="hist-otd">
                      <header className="ya-card-h"><span className="ya-card-rune" aria-hidden="true">ᛇ</span><div><h2 id="hist-otd">On this day</h2><p>In years gone by.</p></div></header>
                      <ul className="xh-rows">{onThisDay.map(ev => <EventRow key={ev._id} ev={ev} showYear />)}</ul>
                    </section>
                  )}

                  <section className="ya-card" aria-labelledby="hist-tl">
                    <header className="ya-card-h"><span className="ya-card-rune" aria-hidden="true">ᛞ</span><div><h2 id="hist-tl">Timeline</h2><p>Every change you saved, newest first.</p></div></header>
                    {groups.length === 0 && (
                      <p className="yf-empty">
                        Your history starts now. Every episode, chapter, status change and rating you save from today is kept here.
                        {' '}<Link to="/alfheim?page=My%20List">Open a list</Link>
                      </p>
                    )}
                    {groups.map(g => (
                      <div key={g.key} className="xh-day">
                        <h3 className="xh-day-h">
                          <span>{dayLabel(g.date)}</span>
                          <b>{g.events.reduce((n, e) => n + unitsOf(e), 0) || ''}</b>
                        </h3>
                        <ul className="xh-rows">
                          {g.events.map(ev => (
                            <EventRow key={ev._id} ev={ev} armed={armed === ev._id} onRemove={ev.merged ? null : () => remove(ev)} onBlur={() => setArmed(a => (a === ev._id ? null : a))} />
                          ))}
                        </ul>
                      </div>
                    ))}
                    {(more || shown.length > lines) && (
                      <div className="ya-row-end" style={{ justifyContent: 'center' }}>
                        <button type="button" className="ya-btn is-ghost" disabled={busy} onClick={loadOlder}>{busy ? 'Loading…' : 'Load older'}</button>
                      </div>
                    )}
                  </section>
                </>
              )}
              <p className="ya-foot-link"><Link to="/analytics">See your Analytics</Link></p>
            </div>
            <div className="yp-foot" aria-hidden="true">{NAME_RUNES}</div>
          </div>
        </section>
      </main>
    </div>
  )
}

function EventRow({ ev, armed, onRemove, onBlur, showYear }) {
  const m = REALM_META[ev.realm] || REALM_META.anime
  const href = infoHref(ev.realm, ev.externalId, ev.tmdbKind)
  const time = new Date(ev.at)
  return (
    <li className="xh-row" style={{ '--accent': m.accent }}>
      <span className="xh-cover">{ev.coverImage ? <img src={ev.coverImage} alt="" loading="lazy" /> : <span aria-hidden="true">{m.rune}</span>}</span>
      <span className="xh-txt">
        {href ? <Link to={href}>{ev.title}</Link> : <strong>{ev.title}</strong>}
        <span><i aria-hidden="true">{m.rune}</i> {describeEvent(ev)}</span>
      </span>
      <time dateTime={time.toISOString()} title={fullDate(time)}>
        {showYear ? time.getFullYear() : time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
      </time>
      {onRemove && (
        <button type="button" className={`yf-icon-btn${armed ? ' is-armed' : ''}`} onClick={onRemove} onBlur={onBlur}
          aria-label={armed ? 'Tap again to remove this line' : `Remove “${describeEvent(ev)}” for ${ev.title} from your history`}
          title={armed ? 'Tap again to remove' : 'Remove from history'}>{I.x}</button>
      )}
    </li>
  )
}
