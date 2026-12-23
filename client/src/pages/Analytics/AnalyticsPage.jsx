// Analytics, "The Saga Ledger": what you have watched and read, built from
// your lists and your watch/read history, by realm and time range.
import { useCallback, useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import ProfileIcon from '../../components/ProfileIcon'
import Counter from '../../components/Counter'
import WorldBackdrop, { Knot } from '../../components/WorldBackdrop'
import { fetchHistoryYear, summariseHistory, dayKey, unitsOf } from '../../utils/history'
import { calendarDate, fullDate } from '../../utils/display'
import { REALM_KEYS, entryHref } from '../../components/featureTheme'
import './Analytics.css'

const AVG_MINUTES = { anime: 24, manga: 5, drama: 65, screen: 45 }
const MOVIE_MINUTES = { anime: 100, drama: 115, screen: 110 }

const REALMS = [
  { key: 'all', label: 'All Realms', short: 'All', rune: 'ᛃ', color: '#E9C46A' },
  { key: 'anime', label: 'Alfheim', short: 'Alfheim', rune: 'ᚨ', color: '#7DF2C4', unit: 'episodes', plan: 'Plan to Watch' },
  { key: 'manga', label: 'Valhalla', short: 'Valhalla', rune: 'ᚹ', color: '#FF9F5A', unit: 'chapters', plan: 'Plan to Read' },
  { key: 'drama', label: 'Midgard', short: 'Midgard', rune: 'ᛗ', color: '#5CC8FF', unit: 'episodes', plan: 'Plan to Watch' },
  { key: 'screen', label: 'Jotunheim', short: 'Jotunheim', rune: 'ᚦ', color: '#B59BFF', unit: 'episodes', plan: 'Plan to Watch' },
]
// Status colours checked for colour-blind readers
const STATUS = [
  { key: 'active', label: 'In progress', match: ['watching', 'reading'], color: '#3A8FD9' },
  { key: 'done', label: 'Completed', match: ['completed'], color: '#2FA872' },
  { key: 'hold', label: 'On Hold', match: ['on hold'], color: '#C08A1E' },
  { key: 'drop', label: 'Dropped', match: ['dropped'], color: '#D94F63' },
  { key: 'plan', label: 'Planned', match: ['plan to watch', 'plan to read'], color: '#9B7BEA' },
]
const RANGES = [
  { key: 'year', label: 'This year' },
  { key: '12m', label: 'Last 12 months' },
  { key: 'all', label: 'All time' },
]
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAY = 86400000
const Icon = {
  tree: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V9" /><path d="M12 13l-4-3M12 11l4-3M12 16l-5 2M12 16l5 2" /><circle cx="12" cy="6" r="3" /></svg>,
}

const statusOf = e => STATUS.find(s => s.match.includes(String(e.status || '').toLowerCase()))?.key || 'plan'
const progressOf = e => (e.__type === 'manga' ? e.chapters?.current : e.episodes?.current) || 0
const totalOf = e => (e.__type === 'manga' ? e.chapters?.total : e.episodes?.total) || null
const repeatsOf = e => (e.__type === 'manga' ? e.rereadCount : e.rewatchCount) || 0
const isFilm = e => e.format === 'Movie' || e.tmdbKind === 'movie'
function minutesFor(e, units = progressOf(e)) {
  if (isFilm(e) && MOVIE_MINUTES[e.__type]) return (units > 0 || statusOf(e) === 'done') ? MOVIE_MINUTES[e.__type] : 0
  return units * AVG_MINUTES[e.__type]
}
const fmt = n => Math.round(n).toLocaleString()
const realmOf = k => REALMS.find(r => r.key === k)

function rangeStart(range, now = new Date()) {
  if (range === 'year') return new Date(now.getFullYear(), 0, 1)
  // Whole months, the same twelve as the bars
  if (range === '12m') return new Date(now.getFullYear(), now.getMonth() - 11, 1)
  return null
}
const finishedAt = e => calendarDate(e.dateCompleted)

// ── Small pieces ────────────────────────────────────────────────────────────
function Panel({ title, rune, note, className = '', children, id }) {
  return (
    <section className={`ya-panel yz-panel ${className}`} aria-labelledby={id}>
      <div className="ya-panel-in">
        <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
        <header className="ya-panel-h">
          <span className="yz-rune" aria-hidden="true">{rune}</span>
          <h2 id={id}>{title}</h2>
          {note && <p>{note}</p>}
        </header>
        {children}
      </div>
    </section>
  )
}

function Stat({ label, value, suffix, note, rune, isCompact }) {
  return (
    <div className="yz-stat">
      <span className="yz-stat-rune" aria-hidden="true">{rune}</span>
      <div className="yz-stat-val">
        <Counter
          value={value} fontSize={isCompact ? 28 : 38} padding={4} gap={1}
          horizontalPadding={0} borderRadius={0} gradientHeight={0}
          textColor="#E8F4F0" fontWeight={700}
          counterStyle={{ fontFamily: '"Cinzel", serif' }}
        />
        {suffix && <small>{suffix}</small>}
      </div>
      <div className="yz-stat-label">{label}</div>
      {note && <div className="yz-stat-note">{note}</div>}
    </div>
  )
}

/** Vertical bars with a hover/focus readout (one series, one axis). */
function Columns({ data, color, label, unit = '', emptyText }) {
  const [on, setOn] = useState(null)
  const max = Math.max(1, ...data.map(d => d.value))
  if (!data.some(d => d.value)) return <p className="yz-empty">{emptyText}</p>
  const active = on != null ? data[on] : null
  return (
    <div className="yz-cols-wrap">
      <output className="yz-readout" aria-live="polite">
        {active ? <><b>{active.value}</b> {unit} · {active.full || active.label}</> : <span>Hover a bar to read it</span>}
      </output>
      <div
        className="yz-cols"
        role="img"
        aria-label={`${label}: ${data.map(d => `${d.full || d.label} ${d.value}`).join(', ')}`}
        style={{ '--c': color, '--n': data.length }}
        onMouseLeave={() => setOn(null)}
      >
        {data.map((d, i) => (
          <div key={d.label + i} className={`yz-col${on === i ? ' is-on' : ''}`} onMouseEnter={() => setOn(i)}>
            <div className="yz-col-bar" style={{ height: `${(d.value / max) * 100}%` }} />
            <span className="yz-col-x">{d.label}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

/** Horizontal bars: label, bar, count; optional score marker on the right. */
function Bars({ rows, color, limit = 8, score = false, emptyText }) {
  if (!rows.length) return <p className="yz-empty">{emptyText}</p>
  const max = Math.max(1, ...rows.map(r => r.value))
  return (
    <ul className="yz-bars" style={{ '--c': color }}>
      {rows.slice(0, limit).map(r => (
        <li key={r.label}>
          <span className="yz-bars-l" title={r.label}>{r.label}</span>
          <span className="yz-bars-track"><span className="yz-bars-fill" style={{ width: `${(r.value / max) * 100}%` }} /></span>
          <span className="yz-bars-n ya-num">{r.value}</span>
          {score && <span className={`yz-bars-s ya-num${r.score == null ? ' is-none' : ''}`} title="Your average score">{r.score == null ? '—' : r.score.toFixed(1)}</span>}
        </li>
      ))}
    </ul>
  )
}

/** One stacked bar of statuses, with a legend that names every part. */
function StatusBar({ counts, label }) {
  const total = counts.reduce((s, c) => s + c.n, 0)
  if (!total) return null
  return (
    <div className="yz-sbar">
      <div className="yz-sbar-head"><span>{label}</span><span className="ya-num">{total}</span></div>
      <div className="yz-sbar-track" role="img" aria-label={`${label}: ${counts.filter(c => c.n).map(c => `${c.label} ${c.n}`).join(', ')}`}>
        {counts.filter(c => c.n).map(c => (
          <span key={c.key} style={{ flexGrow: c.n, background: c.color }} title={`${c.label}: ${c.n}`} />
        ))}
      </div>
    </div>
  )
}

/** Last 53 weeks of real activity (episodes/chapters logged per day). */
function Heatmap({ days, color, unit }) {
  const [on, setOn] = useState(null)
  const weeks = useMemo(() => {
    const end = new Date(); end.setHours(12, 0, 0, 0)
    const start = new Date(end); start.setDate(start.getDate() - 7 * 52 - start.getDay())
    const out = []
    let i = 0
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
      const w = Math.floor(i++ / 7)
      ;(out[w] ||= []).push({ key: dayKey(d), date: new Date(d) })
    }
    return out
  }, [])
  // Only the days drawn: older events are loaded too
  const drawn = weeks.flat().map(d => days.get(d.key)).filter(Boolean)
  const max = Math.max(1, ...drawn.map(v => v.units || v.events))
  const level = n => (!n ? 0 : n <= max * 0.25 ? 1 : n <= max * 0.5 ? 2 : n <= max * 0.75 ? 3 : 4)
  const total = drawn.reduce((s, v) => s + v.units, 0)
  const cur = on && days.get(on.key)
  return (
    <div className="yz-heat" style={{ '--c': color }}>
      <div className="yz-heat-scroll">
        <div className="yz-heat-grid" onMouseLeave={() => setOn(null)} role="img" aria-label={`${total} ${unit} logged in the last year`}>
          {weeks.map((w, i) => (
            <div key={i} className="yz-heat-week">
              {w.map(d => {
                const v = days.get(d.key)
                return <span key={d.key} className="yz-heat-cell" data-l={level(v ? v.units || v.events : 0)} onMouseEnter={() => setOn(d)} />
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="yz-heat-foot">
        <span>Less</span>{[0, 1, 2, 3, 4].map(l => <span key={l} className="yz-heat-cell" data-l={l} aria-hidden="true" />)}<span>More</span>
        <output aria-live="polite">
          {on ? `${cur ? `${cur.units} ${unit}` : 'Nothing logged'} · ${on.date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}` : `${fmt(total)} ${unit} logged in the last year`}
        </output>
      </div>
    </div>
  )
}

function TitleCard({ e, children }) {
  const href = entryHref(e.__type, e)
  const inner = (
    <>
      {e.coverImage ? <img src={e.coverImage} alt="" loading="lazy" /> : <span className="yz-card-blank" />}
      <span className="yz-card-text">
        <span className="yz-card-title">{e.title}</span>
        <span className="yz-card-meta">{children}</span>
      </span>
    </>
  )
  return href ? <Link to={href} className="yz-card">{inner}</Link> : <div className="yz-card">{inner}</div>
}

// ── Page ────────────────────────────────────────────────────────────────────
const NO_EVENTS = []

export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const isCompact = useIsCompact()
  usePageTitle('Analytics')

  const [data, setData] = useState({})
  // Whose data is loaded, so switching accounts shows loading, not old numbers
  const [loadedFor, setLoadedFor] = useState(null)
  const [failed, setFailed] = useState([]) // realms whose list failed to load
  const [attempt, setAttempt] = useState(0)
  // History events (empty when unavailable) and whose they are, like loadedFor
  const [histOf, setHistOf] = useState({ key: null, events: [], more: false })
  const [realm, setRealm] = useState('all')
  const [range, setRange] = useState('12m')
  const [now] = useState(() => Date.now())

  const userKey = user ? (user.id ?? user._id ?? user.email ?? 'user') : null
  const hist = histOf.key === userKey ? histOf.events : NO_EVENTS
  const loading = loadedFor !== userKey || histOf.key !== userKey

  useEffect(() => {
    if (!userKey) return undefined
    let live = true
    Promise.allSettled(REALM_KEYS.map(k => axios.get(`/api/media/${k}`))).then(rs => {
      if (!live) return
      const next = {}
      const bad = []
      rs.forEach((r, i) => {
        next[REALM_KEYS[i]] = r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data : []
        if (r.status === 'rejected') bad.push(REALM_KEYS[i])
      })
      setData(next)
      setFailed(bad)
      setLoadedFor(userKey)
    })
    fetchHistoryYear().catch(() => ({ events: [], more: false }))
      .then(r => { if (live) setHistOf({ key: userKey, ...r }) })
    return () => { live = false }
  }, [userKey, attempt])

  const retry = () => { setLoadedFor(null); setHistOf({ key: null, events: [], more: false }); setAttempt(n => n + 1) }

  const R = realmOf(realm)
  const unit = realm === 'manga' ? 'chapters' : realm === 'all' ? 'episodes & chapters' : 'episodes'

  const entries = useMemo(() => {
    const types = realm === 'all' ? REALM_KEYS : [realm]
    return types.flatMap(t => (data[t] || []).map(e => ({ ...e, __type: t })))
  }, [data, realm])

  const events = useMemo(() => hist.filter(e => realm === 'all' || e.realm === realm), [hist, realm])
  // Minutes a logged change took. Films count as films, not one episode.
  const films = useMemo(() => new Set(entries.filter(isFilm).map(e => String(e._id))), [entries])
  const minutesOf = useCallback(ev => {
    const units = unitsOf(ev)
    if (units > 0 && MOVIE_MINUTES[ev.realm] && (ev.tmdbKind === 'movie' || films.has(String(ev.entryId)))) return MOVIE_MINUTES[ev.realm]
    return units * (AVG_MINUTES[ev.realm] || 24)
  }, [films])
  const from = rangeStart(range)
  const inRange = d => !from || (d && d >= from)

  const s = useMemo(() => {
    const rated = entries.filter(e => e.rating)
    const scores = rated.map(e => e.rating).sort((a, b) => a - b)
    const mean = scores.length ? scores.reduce((a, b) => a + b, 0) / scores.length : 0
    const median = scores.length ? (scores.length % 2 ? scores[(scores.length - 1) / 2] : (scores[scores.length / 2 - 1] + scores[scores.length / 2]) / 2) : 0
    const counts = Object.fromEntries(STATUS.map(st => [st.key, 0]))
    entries.forEach(e => { counts[statusOf(e)]++ })
    const minutes = entries.reduce((sum, e) => sum + minutesFor(e) * (1 + repeatsOf(e)), 0)
    const finished = entries.filter(e => statusOf(e) === 'done')
    const finishedInRange = finished.filter(e => inRange(finishedAt(e)))
    // Range-based time comes from history when there is some; else the list estimate
    const rangeEvents = events.filter(ev => inRange(new Date(ev.at)))
    const rangeMinutes = rangeEvents.reduce((sum, ev) => sum + minutesOf(ev), 0)
    const rangeDays = new Set(rangeEvents.map(ev => dayKey(ev.at))).size
    const summary = summariseHistory(events)
    return { rated, scores, mean, median, counts, minutes, finished, finishedInRange, rangeEvents, rangeMinutes, rangeDays, summary }
  }, [entries, events, minutesOf, range]) // eslint-disable-line react-hooks/exhaustive-deps

  // Completions per month across the chosen range (12 bars, or by year for all time)
  const pace = useMemo(() => {
    const now = new Date()
    if (range === 'all') {
      const years = {}
      s.finished.forEach(e => { const d = finishedAt(e); if (d) years[d.getFullYear()] = (years[d.getFullYear()] || 0) + 1 })
      const ks = Object.keys(years).map(Number).sort((a, b) => a - b)
      if (!ks.length) return []
      const out = []
      for (let y = ks[0]; y <= now.getFullYear(); y++) out.push({ label: String(y).slice(2), full: String(y), value: years[y] || 0 })
      return out.map(o => ({ ...o, label: `’${o.label}` }))
    }
    const startMonth = range === 'year' ? new Date(now.getFullYear(), 0, 1) : new Date(now.getFullYear(), now.getMonth() - 11, 1)
    const out = []
    for (let d = new Date(startMonth); d <= now; d.setMonth(d.getMonth() + 1)) {
      const y = d.getFullYear(), m = d.getMonth()
      out.push({ label: MONTHS[m].slice(0, isCompact ? 1 : 3), full: `${MONTHS[m]} ${y}`, value: s.finished.filter(e => { const f = finishedAt(e); return f && f.getFullYear() === y && f.getMonth() === m }).length })
    }
    return out
  }, [s.finished, range, isCompact])

  const genres = useMemo(() => {
    const m = new Map()
    entries.forEach(e => (e.genres || []).forEach(g => {
      const r = m.get(g) || { n: 0, sum: 0, rated: 0 }
      r.n++; if (e.rating) { r.sum += e.rating; r.rated++ }
      m.set(g, r)
    }))
    const rows = [...m.entries()].map(([label, r]) => ({ label, value: r.n, score: r.rated ? r.sum / r.rated : null, rated: r.rated }))
    const loved = rows.filter(r => r.rated >= 2).sort((a, b) => b.score - a.score)[0]
    return { rows: rows.sort((a, b) => b.value - a.value || a.label.localeCompare(b.label)), loved }
  }, [entries])

  const scoreCols = useMemo(() => {
    const c = Array.from({ length: 10 }, (_, i) => ({ label: String(i + 1), value: 0 }))
    s.scores.forEach(v => { c[Math.min(9, Math.max(0, Math.round(v) - 1))].value++ })
    return c
  }, [s.scores])
  const mode = scoreCols.reduce((a, b) => (b.value > a.value ? b : a), scoreCols[0])

  const decades = useMemo(() => {
    const m = {}
    const maxY = new Date().getFullYear() + 3
    entries.forEach(e => { const y = Number(e.year); if (y >= 1900 && y <= maxY) { const d = Math.floor(y / 10) * 10; m[d] = (m[d] || 0) + 1 } })
    return Object.keys(m).map(Number).sort((a, b) => a - b).map(d => ({ label: `${String(d).slice(2)}s`, full: `${d}s`, value: m[d] }))
  }, [entries])

  const kinds = useMemo(() => {
    const m = {}
    entries.forEach(e => {
      const k = e.__type === 'anime' ? (e.format === 'Movie' ? 'Anime film' : e.format === 'Series' ? 'Anime series' : `Anime ${e.format || ''}`.trim())
        : e.__type === 'manga' ? (e.type || 'Manga')
        : e.__type === 'screen' ? `English ${e.format === 'Special' ? 'TV movie' : isFilm(e) ? 'movie' : 'series'}`
        : `${e.type || 'Drama'}${isFilm(e) ? ' film' : ''}`
      m[k] = (m[k] || 0) + 1
    })
    return Object.entries(m).map(([label, value]) => ({ label, value })).sort((a, b) => b.value - a.value)
  }, [entries])

  const tags = useMemo(() => {
    const m = new Map()
    entries.forEach(e => (e.customTags || []).forEach(t => {
      const k = String(t).trim().toLowerCase().replace(/\s+/g, ' ')
      if (!k) return
      const r = m.get(k) || { n: 0, sum: 0, rated: 0 }
      r.n++; if (e.rating) { r.sum += e.rating; r.rated++ }
      m.set(k, r)
    }))
    return [...m.entries()].map(([k, r]) => ({ label: `#${k}`, value: r.n, score: r.rated ? r.sum / r.rated : null })).sort((a, b) => b.value - a.value)
  }, [entries])

  const backlog = useMemo(() => {
    const planned = entries.filter(e => statusOf(e) === 'plan')
    const planMinutes = planned.reduce((sum, e) => {
      if (isFilm(e)) return sum + (MOVIE_MINUTES[e.__type] || 100)
      const t = totalOf(e)
      return sum + (t ? t * AVG_MINUTES[e.__type] : 12 * AVG_MINUTES[e.__type])
    }, 0)
    const weeklyMinutes = s.summary.activeDays ? (events.filter(ev => now - new Date(ev.at) < 90 * DAY).reduce((sum, ev) => sum + minutesOf(ev), 0) / 13) : 0
    const stalled = entries
      .filter(e => statusOf(e) === 'active' && e.updatedAt && now - new Date(e.updatedAt) > 30 * DAY)
      .sort((a, b) => new Date(a.updatedAt) - new Date(b.updatedAt))
    const onHold = entries.filter(e => statusOf(e) === 'hold')
    return { planned, planMinutes, weeksToClear: weeklyMinutes > 0 ? Math.ceil(planMinutes / weeklyMinutes) : null, stalled, onHold }
  }, [entries, events, minutesOf, s.summary.activeDays, now])

  const fame = useMemo(() => {
    const top = [...s.rated].sort((a, b) => b.rating - a.rating || progressOf(b) - progressOf(a)).slice(0, 6)
    const longest = [...s.finished].sort((a, b) => minutesFor(b) - minutesFor(a))[0]
    const repeat = [...entries].filter(e => repeatsOf(e) > 0).sort((a, b) => repeatsOf(b) - repeatsOf(a))[0]
    const speed = s.finished
      .filter(e => e.dateStarted && e.dateCompleted)
      .map(e => ({ e, days: Math.max(1, Math.round((new Date(e.dateCompleted) - new Date(e.dateStarted)) / DAY) + 1) }))
    const fastest = speed.filter(x => progressOf(x.e) >= 6).sort((a, b) => progressOf(b.e) / b.days - progressOf(a.e) / a.days)[0]
    const avgDays = speed.length ? Math.round(speed.reduce((a, b) => a + b.days, 0) / speed.length) : null
    return { top, longest, repeat, fastest, avgDays }
  }, [s.rated, s.finished, entries])

  if (authLoading || (user && loading)) {
    return (
      <div className="ya"><WorldBackdrop />
        <main className="ya-main yz-main" aria-busy="true" aria-label="Loading your analytics">
          <div className="yz-skel" style={{ height: 220, marginTop: 96 }} />
          <div className="yz-skel" style={{ height: 320, marginTop: 20 }} />
        </main>
      </div>
    )
  }
  if (!user) {
    return (
      <div className="ya">
        <WorldBackdrop />
        <div className="ya-gate">
          <section className="ya-panel">
            <div className="ya-panel-in">
              <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
              <span className="ya-none-rune" aria-hidden="true">ᛊ</span>
              <h1>Analytics</h1>
              <p>Sign in to see the saga of everything you track, drawn from every realm.</p>
              <button type="button" className="ya-rune-btn" onClick={() => navigate('/profile', { state: { from: '/analytics' } })}>
                <span className="ya-orn" aria-hidden="true" /><span>Sign In</span><span className="ya-orn" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>
    )
  }
  const loadFailed = realm === 'all' ? failed.length === REALM_KEYS.length : failed.includes(realm)

  const rangeLabel = RANGES.find(r => r.key === range).label.toLowerCase()
  // Only about a year of history is read, so "all time" says where it starts
  const loggedNote = histOf.more && hist.length && (!from || new Date(hist[hist.length - 1].at) > from) ? `since ${fullDate(hist[hist.length - 1].at)}` : rangeLabel
  const hoursRange = s.rangeEvents.length ? s.rangeMinutes / 60 : null
  const totalHours = s.minutes / 60
  const statusCounts = STATUS.map(st => ({ ...st, n: s.counts[st.key] }))
  const perRealmStatus = REALM_KEYS.map(k => ({
    realm: realmOf(k),
    counts: STATUS.map(st => ({ ...st, n: (data[k] || []).filter(e => statusOf({ ...e, __type: k }) === st.key).length })),
  }))
  const empty = entries.length === 0

  return (
    <div className="ya yz" style={{ '--accent': R.color }}>
      <WorldBackdrop />
      <header className="ya-bar">
        <div className="ya-brand"><span className="ya-brand-seal" aria-hidden="true">ᛊ</span><b>Analytics</b></div>
        <button type="button" className="ya-home" onClick={() => navigate('/')} aria-label="Back to Yggdrasil">{Icon.tree}<span>Yggdrasil</span></button>
        <ProfileIcon borderColor="rgba(201,168,76,0.45)" size={isCompact ? 32 : 36} />
      </header>

      <main className="ya-main yz-main">
        {/* ── Chronicle: the headline in words, then the key numbers ── */}
        <section className="yz-chronicle" aria-labelledby="yz-h1">
          <p className="ya-kicker">The Saga Ledger</p>
          <h1 id="yz-h1" className="yz-h1">
            {loadFailed ? <>Couldn&rsquo;t load {realm === 'all' ? 'your lists' : R.label}</> : empty ? <>Nothing tracked in {R.label} yet</> : (
              <>
                {fmt(entries.length)} titles across {realm === 'all' ? 'four realms' : R.label}.{' '}
                <em>{s.finishedInRange.length}</em> finished {range === 'all' ? 'in all' : rangeLabel}
                {hoursRange != null && range !== 'all' ? <>, about <em>{fmt(hoursRange)}</em> hours spent</> : null}.
              </>
            )}
          </h1>

          <div className="yz-controls">
            <div className="yz-seg" role="group" aria-label="Realm">
              {REALMS.map(r => (
                <button key={r.key} type="button" aria-pressed={realm === r.key} style={{ '--c': r.color }} onClick={() => setRealm(r.key)}>
                  <span aria-hidden="true">{r.rune}</span>{isCompact ? r.short : r.label}
                </button>
              ))}
            </div>
            <div className="yz-seg is-small" role="group" aria-label="Time range">
              {RANGES.map(r => (
                <button key={r.key} type="button" aria-pressed={range === r.key} onClick={() => setRange(r.key)}>{r.label}</button>
              ))}
            </div>
          </div>

          {loadFailed && (
            <div className="yz-state" role="alert">
              <p>Your data is safe; the connection failed. Try again in a moment.</p>
              <button type="button" className="ya-rune-btn" onClick={retry}>
                <span className="ya-orn" aria-hidden="true" /><span>Retry</span><span className="ya-orn" aria-hidden="true" />
              </button>
            </div>
          )}
          {!loadFailed && empty && <p className="yz-state">Add a title and its tale will be told here.</p>}
          {!loadFailed && !empty && realm === 'all' && failed.length > 0 && (
            <div className="ya-warn yz-warn" role="alert">
              <span>Couldn&rsquo;t load {failed.map(k => realmOf(k).label).join(' and ')}; these numbers leave {failed.length > 1 ? 'them' : 'it'} out.</span>
              <button type="button" className="ya-warn-btn" onClick={retry}>Retry</button>
            </div>
          )}

          {!empty && !loadFailed && (
            <div className="yz-stats">
              <Stat isCompact={isCompact} rune="ᚲ" label="Finished" value={s.finishedInRange.length} note={range === 'all' ? `of ${entries.length} tracked` : rangeLabel} />
              <Stat isCompact={isCompact} rune="ᛚ" label="Hours" value={Math.round(range === 'all' || hoursRange == null ? totalHours : hoursRange)} note={range === 'all' || hoursRange == null ? 'estimated, all time' : `logged ${rangeLabel}`} />
              <Stat isCompact={isCompact} rune="ᛏ" label="Mean score" value={+s.mean.toFixed(1)} suffix="/10" note={`${s.rated.length} rated`} />
              <Stat isCompact={isCompact} rune="ᛊ" label="Day streak" value={s.summary.current} note={`longest ${s.summary.longest}`} />
            </div>
          )}
        </section>

        {!empty && !loadFailed && (
          <div className="ya-grid yz-grid">
            {/* ── Pace ── */}
            <Panel id="yz-pace" title="Pace" rune="ᚱ" note={range === 'all' ? 'titles finished per year' : 'titles finished per month'} className="ya-span-8">
              <Columns data={pace} color={R.color} unit="finished" label="Titles finished" emptyText="Finish dates appear here once you complete titles." />
            </Panel>
            <Panel id="yz-logged" title="Logged" rune="ᛞ" note={loggedNote} className="ya-span-4">
              {s.rangeEvents.length ? (
                <div className="yz-logged">
                  {realm !== 'manga' && <div><b className="ya-num">{fmt(s.rangeEvents.filter(e => e.realm !== 'manga').reduce((a, e) => a + unitsOf(e), 0))}</b><span>episodes watched</span></div>}
                  {(realm === 'all' || realm === 'manga') && <div><b className="ya-num">{fmt(s.rangeEvents.filter(e => e.realm === 'manga').reduce((a, e) => a + unitsOf(e), 0))}</b><span>chapters read</span></div>}
                  <div><b className="ya-num">{s.rangeDays}</b><span>days with activity</span></div>
                  {fame.avgDays != null && <div><b className="ya-num">{fame.avgDays}</b><span>days, average start to finish</span></div>}
                </div>
              ) : <p className="yz-empty">Your history fills this in as you log episodes and chapters.</p>}
            </Panel>

            {/* ── Activity ── */}
            <Panel id="yz-act" title="Activity" rune="ᛊ" note={`${unit} you logged, day by day`} className="ya-span-12">
              {s.summary.days.size ? <Heatmap days={s.summary.days} color={R.color} unit={realm === 'manga' ? 'chapters' : realm === 'all' ? 'episodes & chapters' : 'episodes'} />
                : <p className="yz-empty">No activity logged yet. Every episode or chapter you save appears here.</p>}
            </Panel>

            {/* ── Where your lists stand ── */}
            <Panel id="yz-status" title="Where things stand" rune="ᛁ" note="by status" className="ya-span-7">
              <div className="yz-sbars">
                {realm === 'all'
                  ? perRealmStatus.map(p => <StatusBar key={p.realm.key} label={p.realm.label} counts={p.counts} />)
                  : <StatusBar label={R.label} counts={statusCounts} />}
              </div>
              <ul className="yz-legend">
                {statusCounts.map(c => <li key={c.key}><span style={{ background: c.color }} />{c.label}<b className="ya-num">{c.n}</b></li>)}
              </ul>
            </Panel>
            <Panel id="yz-backlog" title="Backlog" rune="ᛈ" note="what’s waiting" className="ya-span-5">
              <div className="yz-backlog">
                <div><b className="ya-num">{backlog.planned.length}</b><span>planned</span></div>
                <div><b className="ya-num">{fmt(backlog.planMinutes / 60)}</b><span>hours to clear</span></div>
                <div><b className="ya-num">{backlog.weeksToClear ?? '—'}</b><span>{backlog.weeksToClear ? `${backlog.weeksToClear === 1 ? 'week' : 'weeks'} at your pace` : 'log more to estimate'}</span></div>
              </div>
              {backlog.stalled.length > 0 && (
                <>
                  <h3 className="yz-h3">Untouched for a month</h3>
                  <div className="yz-cards is-small">
                    {backlog.stalled.slice(0, 3).map(e => (
                      <TitleCard key={e._id} e={e}>{progressOf(e)}{totalOf(e) ? ` / ${totalOf(e)}` : ''} · last {Math.round((now - new Date(e.updatedAt)) / DAY)} days ago</TitleCard>
                    ))}
                  </div>
                </>
              )}
            </Panel>

            {/* ── Taste ── */}
            <Panel id="yz-genres" title="Taste" rune="ᚷ" note="genres · count and your average score" className="ya-span-7">
              {genres.loved && <p className="yz-callout">You rate <b>{genres.loved.label}</b> highest, averaging <b>{genres.loved.score.toFixed(1)}</b>.</p>}
              <Bars rows={genres.rows} color={R.color} score emptyText="No genres recorded yet." />
              <Link to="/oracle" className="yz-more">Ask the Oracle about your taste<span aria-hidden="true"> →</span></Link>
            </Panel>
            <Panel id="yz-scores" title="Your scores" rune="ᛏ" note="1 to 10" className="ya-span-5">
              <Columns data={scoreCols} color={R.color} unit="titles" label="Scores" emptyText="Rate titles to see how you score." />
              {s.scores.length > 0 && (
                <div className="yz-trio">
                  <div><b className="ya-num">{s.mean.toFixed(1)}</b><span>mean</span></div>
                  <div><b className="ya-num">{s.median}</b><span>median</span></div>
                  <div><b className="ya-num">{mode.label}</b><span>most given</span></div>
                </div>
              )}
            </Panel>

            {/* ── Hall of fame ── */}
            {fame.top.length > 0 && (
              <Panel id="yz-fame" title="Hall of fame" rune="ᛉ" note="your highest scores" className="ya-span-12">
                <div className="yz-cards is-fame">
                  {fame.top.map((e, i) => (
                    <TitleCard key={e._id || i} e={e}><span className="yz-medal">#{i + 1}</span> ★ {e.rating} · {realmOf(e.__type).label}</TitleCard>
                  ))}
                </div>
                <div className="yz-feats">
                  {fame.longest && <div><span>Longest finished</span><TitleCard e={fame.longest}>{fmt(minutesFor(fame.longest) / 60)} hours</TitleCard></div>}
                  {fame.repeat && <div><span>Most revisited</span><TitleCard e={fame.repeat}>{repeatsOf(fame.repeat)}× again</TitleCard></div>}
                  {fame.fastest && <div><span>Quickest pace</span><TitleCard e={fame.fastest.e}>{progressOf(fame.fastest.e)} {fame.fastest.e.__type === 'manga' ? 'chapters' : 'episodes'} in {fame.fastest.days} {fame.fastest.days === 1 ? 'day' : 'days'}</TitleCard></div>}
                </div>
              </Panel>
            )}

            {/* ── Eras and kinds ── */}
            <Panel id="yz-eras" title="Eras" rune="ᛇ" note="when your titles came out" className="ya-span-6">
              <Columns data={decades} color={R.color} unit="titles" label="Titles by decade" emptyText="No release years recorded." />
            </Panel>
            <Panel id="yz-kinds" title="What you follow" rune="ᛗ" note="by kind" className="ya-span-6">
              <Bars rows={kinds} color={R.color} emptyText="Nothing here yet." />
            </Panel>

            {tags.length > 0 && (
              <Panel id="yz-tags" title="Tags & moods" rune="ᛚ" note="your own tags · count and average score" className="ya-span-12">
                <Bars rows={tags} color={R.color} score limit={10} emptyText="" />
              </Panel>
            )}
          </div>
        )}
      </main>
    </div>
  )
}
