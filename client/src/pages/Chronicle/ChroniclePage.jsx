// /chronicle: everything you've watched and read, a year at a time (?year=, this
// one first). The year hangs on the longhouse wall as a tapestry of days;
// under it, one month of it day by day, what you finished, and the titles that
// kept you company longest.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { usePageTitle } from '../../hooks/usePageTitle'
import { fetchHistory, fetchHistoryYear, deleteHistoryEvent, describeEvent, summariseHistory, dayKey } from '../../utils/history'
import { useIsCompact } from '../../hooks/useMediaQuery'
import BackToTop from '../../components/BackToTop'
import SagaShell, { RealmSwitch, Cover } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import Tabs from '../../components/info/Tabs'
import { useTab } from '../../components/info/useTab'
import { Roof } from '../../components/mylist/MyListControls'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import YearTapestry from './YearTapestry'
import { Companions, Days, Finished, Step } from './Story'
import { companions, daysOf, monthsOf, onThisDay, totals, yearDays } from './chronicleModel'
import { VARS } from './look'
import '../../components/info/InfoView.css'
import '../../components/profile/Profile.css'
import '../../components/mylist/MyList.css'
import './Chronicle.css'

const NONE = []

function dayName(date) {
  const now = new Date()
  if (dayKey(date) === dayKey(now)) return 'Today'
  if (dayKey(date) === dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1))) return 'Yesterday'
  return date.toLocaleDateString(undefined, { weekday: 'long' })
}
const count = (n, one) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`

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
  const byDay = useMemo(() => new Map(daysOf(shown).map(d => [d.key, d])), [shown])
  const months = useMemo(() => monthsOf(shown, year), [shown, year])
  const titles = useMemo(() => companions(shown), [shown])
  const sums = useMemo(() => ({ ...totals(shown), active: days.filter(d => d.events).length }), [shown, days])
  // The run you are on may have begun last year; the longest is this year's
  const streak = useMemo(() => {
    const { current } = summariseHistory(now ? mine : shown)
    return { current, longest: Math.max(summariseHistory(shown).longest, now ? current : 0) }
  }, [now, mine, shown])
  // This day in the years that aren't loaded
  const [older, setOlder] = useState(NONE)
  const pastFrom = now && whole && more && !!lastAt ? new Date(lastAt).getFullYear() : null
  useEffect(() => {
    if (!pastFrom) return undefined
    let live = true
    const today = new Date(), years = Array.from({ length: Math.max(0, pastFrom - firstYear + 1) }, (_, i) => pastFrom - i)
    Promise.all(years.map(y => fetchHistory({ before: new Date(y, today.getMonth(), today.getDate() + 1).toISOString(), limit: 50 }).then(r => r.events, () => [])))
      .then(all => { if (live) setOlder(all.flat()) })
    return () => { live = false }
  }, [pastFrom, firstYear])
  const past = useMemo(() => {
    if (!now) return []
    const unloaded = more ? older.filter(e => new Date(e.at) < new Date(lastAt) && (realm === 'all' || e.realm === realm)) : []
    return onThisDay([...mine, ...unloaded])
  }, [now, mine, older, more, lastAt, realm])

  // The month being read: the one asked for, or the latest with something in it
  const asked = params.has('month') ? Number(params.get('month')) - 1 : -1
  const month = months[asked]?.events.length ? asked : months.findLastIndex(m => m.events.length)

  const tabs = [
    { key: 'days', rune: 'ᛞ', label: compact ? 'Days' : 'Day by day' },
    { key: 'finished', rune: 'ᛏ', label: 'Finished', count: titles.filter(t => t.done).length },
    { key: 'titles', rune: 'ᛒ', label: compact ? 'Titles' : 'Longest companions' },
  ]
  const { open, openTab, panel } = useTab(tabs)

  const change = set => setParams(prev => { const next = new URLSearchParams(prev); set(next); return next }, { replace: true })
  const jump = useRef(null) // the id of what to bring into view once it is drawn
  const [, setJumps] = useState(0)
  const lookAt = id => { jump.current = id; setJumps(n => n + 1) }
  const goTo = (y, andLook) => {
    if (y < firstYear || y > thisYear) return
    if (andLook) lookAt('ch-years')
    setFailed(false)
    change(p => { p.delete('month'); if (y === thisYear) p.delete('year'); else p.set('year', String(y)) })
  }
  const goToMonth = (m, look) => {
    if (look) lookAt(look)
    change(p => { p.delete('tab'); p.set('month', String(m + 1)) })
  }
  const openDay = key => goToMonth(Number(key.slice(5, 7)) - 1, `day-${key}`)
  useEffect(() => {
    if (!jump.current) return
    const el = document.getElementById(jump.current)
    if (!el) return
    jump.current = null
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' })
    ;(el.querySelector('[data-focus]') || el).focus({ preventScroll: true })
  })

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/chronicle' }} />

  const remove = async ev => {
    setError('')
    try {
      await deleteHistoryEvent(ev._id)
      setStory(s => ({ ...s, events: s.events.filter(x => x._id !== ev._id) }))
    } catch {
      setError('Couldn’t remove that line. Please try again.')
    }
  }

  const has = shown.length > 0
  const never = !more && !mine.length // nothing in any year
  const from = realm === 'all' ? '' : ` from ${REALM_META[realm].name}`
  const story = { months, month, byDay, year, whole, past, firstYear, goToMonth, goTo, remove, compact }
  return (
    <SagaShell className="ch">
      <div className="ch-page ip" style={VARS}>
        <section className="ch-hero" aria-labelledby="ch-title">
          <div className="ch-land"><Scene place="loom" /></div>
          <div className="ch-say">
            <h1 id="ch-title">Chronicle</h1>
            {!events && !error && <p className="ch-words" role="status">Opening your chronicle…</p>}
            {events && !whole && !failed && <p className="ch-words" role="status">Opening {year}…</p>}
            {(whole || failed) && (has ? (
              <p className="ch-words">
                {now ? 'So far this year' : `In ${year}`} you kept your story going on <em>{count(sums.active, 'day')}</em>
                {now && streak.current > 1 ? <>, and <em>{streak.current} in a row</em> right now</> : ''}.
              </p>
            ) : whole && (
              <p className="ch-words">
                {!never ? `Nothing${from} in ${year}${now ? ' yet' : ''}.`
                  : realm === 'all' ? 'Your story starts with the next thing you watch or read. Update a title in any realm and that day appears here.'
                    : `Nothing${from} yet. Update a title there and that day appears here.`}
              </p>
            ))}
            <RealmSwitch value={realm} onChange={setRealm} />
            {whole && now && !has && <p className="ch-start">{REALM_KEYS.filter(k => realm === 'all' || realm === k).map(k => <Link key={k} className="ip-btn" to={`${REALM_META[k].path}?page=My%20List`}>Open {REALM_META[k].name}</Link>)}</p>}
          </div>
          {events && (
            <div className="ch-years" id="ch-years" role="group" aria-label="Year">
              <Step to={year - 1} on={year > firstYear} onGo={goTo} back />
              <h2 tabIndex={-1} data-focus aria-live="polite">{year}</h2>
              <Step to={year + 1} on={!now} onGo={goTo} />
            </div>
          )}
          {events ? (
            <div className="ch-hung">
              <YearTapestry key={`${realm}${year}`} year={year} days={days} onOpenDay={openDay} compact={compact}>
                {(day, said) => <TheDay day={day} said={said} titles={byDay.get(day.key)?.titles || []} onOpen={openDay} />}
              </YearTapestry>
            </div>
          ) : <div className="ch-loom-wait" aria-hidden="true" />}
        </section>

        {error && <div className="ch-alert" role="alert"><span>{error}</span>{!events && <button type="button" className="ip-btn" onClick={load}>Try again</button>}</div>}
        {failed && !whole && <div className="ch-alert" role="alert"><span>Couldn’t load all of {year}. Check your connection and try again.</span><button type="button" className="ip-btn" onClick={() => setFailed(false)}>Try again</button></div>}

        {/* once all of the year is here, so its numbers are never half counted */}
        {has ? (whole || failed) && (
          <>
            <Roof />
            <div className="ch-hall" id="ch-hall" tabIndex={-1}>
              <Sums sums={sums} streak={streak} now={now} />
              <Tabs label={`Your story in ${year}`} tabs={tabs} open={open} phone={compact} counts onOpen={openTab} />
              <div className="ip-panel" id="ip-panel" role="tabpanel" aria-labelledby={`ip-tab-${open}`} tabIndex={-1} ref={panel}>
                {open === 'days' && <Days {...story} />}
                {open === 'finished' && <Finished key={`${realm}${year}`} titles={titles.filter(t => t.done)} year={year} now={now} />}
                {open === 'titles' && <Companions key={`${realm}${year}`} titles={titles} now={now} />}
              </div>
            </div>
          </>
        ) : whole && year > firstYear && <p className="ch-older"><button type="button" className="ip-btn" onClick={() => goTo(year - 1)}>Go back to {year - 1}</button></p>}
      </div>
      <BackToTop style={{ '--bt-c': VARS['--yf-gold'], '--bt-bg': VARS['--yf-surface'] }} />
    </SagaShell>
  )
}

/** The year in a few numbers. */
function Sums({ sums, streak, now }) {
  const cells = [
    [sums.active, sums.active === 1 ? 'day with a story' : 'days with a story'],
    sums.episodes ? [sums.episodes, `${sums.episodes === 1 ? 'episode' : 'episodes'}${sums.movies ? `, and ${count(sums.movies, 'movie')}` : ''}`] : sums.movies > 0 && [sums.movies, sums.movies === 1 ? 'movie' : 'movies'],
    sums.chapters > 0 && [sums.chapters, sums.chapters === 1 ? 'chapter' : 'chapters'],
    [sums.finished, sums.finished === 1 ? 'title finished' : 'titles finished'],
    [streak.longest, `${streak.longest === 1 ? 'day' : 'days'} in ${now ? 'this' : 'that'} year’s longest run`],
  ].filter(Boolean)
  return <div className="ip-scores ch-sums">{cells.map(([n, what]) => <div key={what}><p><b>{n.toLocaleString()}</b><small>{what}</small></p></div>)}</div>
}

/** What the chosen day holds, on a board beside the cloth. */
function TheDay({ day, said, titles, onOpen }) {
  return (
    <div className="ch-day">
      <p className="ch-day-at"><b>{day.date.getDate()}</b><span>{day.date.toLocaleDateString(undefined, { month: 'long' })}<small>{dayName(day.date)}</small></span></p>
      <p className="ch-day-sum">{said}</p>
      <ul>
        {titles.slice(0, 3).map(t => (
          <li key={t.key} style={{ '--c': REALM_META[t.realm]?.accent }}><Cover src={t.coverImage} realm={t.realm} /><p><b>{t.title}</b><small>{t.finished ? <i>Finished</i> : describeEvent(t.events[0])}</small></p></li>
        ))}
      </ul>
      {titles.length > 3 && <p className="ch-day-more">and {titles.length - 3} more</p>}
      <button type="button" className={`ip-btn is-main${day.events ? '' : ' is-off'}`} onClick={() => onOpen(day.key)}>Open this day</button>
    </div>
  )
}
