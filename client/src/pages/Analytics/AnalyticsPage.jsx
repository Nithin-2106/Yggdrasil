import { useState, useEffect, useMemo, useRef } from 'react'
import axios from 'axios'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import ProfileIcon from '../../components/ProfileIcon'
import Counter from '../../components/Counter'
import WorldBackdrop, { Knot } from '../../components/WorldBackdrop'
import './Analytics.css'

const API = { anime: '/api/media/anime', manga: '/api/media/manga', drama: '/api/media/drama' }

// Rough, clearly-labeled watch/read-time estimates — not exact.
// Multiplied by (1 + rewatch/reread count) so repeat passes count toward hours.
const AVG_MINUTES = { anime: 24, manga: 5, drama: 65 }
// A film is one long sitting, not one 24-minute episode.
const MOVIE_MINUTES = { anime: 100, drama: 115 }

// Each realm's own colour, as used inside it; "All" is the tree's gold.
const REALMS = [
  { key: 'all',   type: null,    label: 'All Realms', short: 'All',      rune: 'ᛃ', color: '#E9C46A' },
  { key: 'anime', type: 'anime', label: 'Alfheim',    short: 'Alfheim',  rune: 'ᚨ', color: '#7DF2C4', sub: 'Anime' },
  { key: 'manga', type: 'manga', label: 'Valhalla',   short: 'Valhalla', rune: 'ᚹ', color: '#FF9F5A', sub: 'Manga' },
  { key: 'drama', type: 'drama', label: 'Midgard',    short: 'Midgard',  rune: 'ᛗ', color: '#5CC8FF', sub: 'Drama' },
]

// Fixed per-status colors — same across every realm and the All Realms view,
// so the donut legend stays consistent no matter which tab is active.
// Validated as a categorical set on the dark surface (adjacent pairs, CVD-safe).
const STATUS_DEFS = [
  { label: 'Watching',      match: ['watching', 'reading', 'current'],            rune: 'ᛒ', color: '#3A8FD9' },
  { label: 'Completed',     match: ['completed'],                                 rune: 'ᚲ', color: '#2FA872' },
  { label: 'On Hold',       match: ['on hold', 'paused'],                         rune: 'ᛁ', color: '#C08A1E' },
  { label: 'Dropped',       match: ['dropped'],                                   rune: 'ᛞ', color: '#D94F63' },
  { label: 'Plan to Watch', match: ['plan to watch', 'planning', 'plan to read'], rune: 'ᛈ', color: '#9B7BEA' },
]

const MONTH_ABBR = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

// ── Field resolvers ─────────────────────────────────────────────────────────
// Confirmed against Drama.ts: drama uses `rewatchCount` + `episodes.current`,
// same shape as Anime. Manga is the only realm with a different field name.
function rewatchFor(e) {
  if (e.__type === 'manga') return e.rereadCount || 0
  return e.rewatchCount || 0
}

function progressUnitsFor(e) {
  if (e.__type === 'manga') return e.chapters?.current || 0
  return e.episodes?.current || 0
}

function normalizedStatus(s) {
  return (s || '').toLowerCase().trim()
}

// Local-calendar YYYY-MM-DD key (toISOString would give the UTC date instead)
function ymd(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

function prettyDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number)
  return `${d} ${MONTH_ABBR[m - 1]} ${y}`
}

const Icon = {
  tree: <svg className="ya-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22V9" /><path d="M12 13l-4-3M12 11l4-3M12 16l-5 2M12 16l5 2" /><circle cx="12" cy="6" r="3" /></svg>,
}

// ── Building blocks ─────────────────────────────────────────────────────────
function Panel({ title, rune, note, className = '', i = 0, children }) {
  return (
    <section className={`ya-panel ${className}`} style={{ '--i': i }} aria-label={title}>
      <div className="ya-panel-in">
        <Knot pos="tl" /><Knot pos="br" />
        {title && (
          <div className="ya-panel-h">
            <span className="ya-stone" aria-hidden="true"><span>{rune}</span></span>
            <h2>{title}</h2>
            {note && <p>{note}</p>}
          </div>
        )}
        {children}
      </div>
    </section>
  )
}

function Empty({ children }) {
  return <p className="ya-empty">{children}</p>
}

function StatTile({ label, value, rune, suffix, note, isCompact, i }) {
  return (
    <div className="ya-panel ya-tile" style={{ '--i': i }}>
      <div className="ya-panel-in">
        <Knot pos="tl" /><Knot pos="br" />
        <span className="ya-tile-rune" aria-hidden="true">{rune}</span>
        <div className="ya-tile-val">
          <Counter
            value={value} fontSize={isCompact ? 30 : 40} padding={4} gap={1}
            horizontalPadding={0} borderRadius={0} gradientHeight={0}
            textColor="#E8F4F0" fontWeight={700}
            counterStyle={{ fontFamily: '"Cinzel", serif' }}
          />
          {suffix && <small>{suffix}</small>}
        </div>
        <span className="ya-tile-label">{label}</span>
        {note && <span className="ya-tile-note">{note}</span>}
      </div>
    </div>
  )
}

// ── Horizontal bars (genres) ────────────────────────────────────────────────
function BarList({ data, color, emptyText, limit }) {
  const items = limit ? data.slice(0, limit) : data
  if (!items.length) return <Empty>{emptyText}</Empty>
  const max = Math.max(...items.map(([, v]) => v), 1)
  return (
    <ul className="ya-bars">
      {items.map(([label, count], i) => (
        <li key={label} className="ya-bar-row" title={`${label}: ${count}`}>
          <span className="ya-bar-label">{label}</span>
          <span className="ya-bar-track" aria-hidden="true">
            <span className="ya-bar-fill" style={{ display: 'block', width: `${(count / max) * 100}%`, '--bc': color, '--i': i }} />
          </span>
          <span className="ya-bar-val ya-num">{count}</span>
        </li>
      ))}
    </ul>
  )
}

// ── Realm split ─────────────────────────────────────────────────────────────
function RealmSplit({ data }) {
  const total = data.reduce((s, r) => s + r.count, 0)
  const max = Math.max(...data.map(r => r.count), 1)
  return (
    <div className="ya-split">
      {data.map((r, i) => (
        <div key={r.key} className="ya-split-row" style={{ '--bc': r.color }}>
          <span className="ya-split-rune" aria-hidden="true">{r.rune}</span>
          <div>
            <div className="ya-split-name">
              <span>{r.label}</span>
              <em>{total ? Math.round((r.count / total) * 100) : 0}%</em>
            </div>
            <div className="ya-bar-track" aria-hidden="true">
              <span className="ya-bar-fill" style={{ display: 'block', width: `${(r.count / max) * 100}%`, '--i': i }} />
            </div>
          </div>
          <b className="ya-num">{r.count}</b>
        </div>
      ))}
    </div>
  )
}

// ── Status donut, with a legend that doubles as its hover control ──────────
function StatusDonut({ data }) {
  const [on, setOn] = useState(null)
  const total = data.reduce((s, d) => s + d.value, 0)
  if (!total) return <Empty>No status data yet.</Empty>

  const R = 74, W = 30
  const circ = 2 * Math.PI * R
  const gap = data.length > 1 ? 3 : 0 // a hairline of surface between slices
  const slices = []
  let offset = 0
  for (const d of data) {
    const len = (d.value / total) * circ
    slices.push({ ...d, dash: Math.max(len - gap, 0.5), offset: -offset })
    offset += len
  }
  const active = data.find(d => d.label === on)

  return (
    <div className="ya-donut-wrap">
      <div className="ya-donut">
        <svg viewBox="0 0 200 200" role="img" aria-label={data.map(d => `${d.label} ${d.value}`).join(', ')}>
          <circle cx="100" cy="100" r={R} stroke="rgba(255,255,255,0.04)" strokeWidth={W} />
          {slices.map(s => (
            <circle
              key={s.label}
              cx="100" cy="100" r={R}
              stroke={s.color}
              strokeWidth={on === s.label ? W + 6 : W}
              strokeDasharray={`${s.dash} ${circ - s.dash}`}
              strokeDashoffset={s.offset}
              className={on && on !== s.label ? 'is-dim' : ''}
              onMouseEnter={() => setOn(s.label)}
              onMouseLeave={() => setOn(null)}
              onClick={() => setOn(o => (o === s.label ? null : s.label))}
            />
          ))}
        </svg>
        <div className="ya-donut-mid" aria-hidden="true">
          <b className="ya-num">{active ? active.value : total}</b>
          <span>{active ? active.label : 'Entries'}</span>
        </div>
      </div>
      <ul className={`ya-legend${on ? ' has-on' : ''}`}>
        {data.map(d => (
          <li key={d.label}>
            <button
              type="button"
              className={`ya-legend-row${on === d.label ? ' is-on' : ''}`}
              style={{ '--sc': d.color }}
              onMouseEnter={() => setOn(d.label)}
              onMouseLeave={() => setOn(null)}
              onFocus={() => setOn(d.label)}
              onBlur={() => setOn(null)}
            >
              <span className="ya-swatch" aria-hidden="true" />
              <span className="ya-legend-name">{d.label}</span>
              <b className="ya-num">{d.value}</b>
              <em className="ya-num">{Math.round((d.value / total) * 100)}%</em>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Left/Right (and Home/End) move a chart's highlighted point.
function stepKeys(e, setOn, count) {
  const moves = { ArrowRight: 1, ArrowLeft: -1 }
  if (e.key in moves) {
    e.preventDefault()
    setOn(o => (o == null ? 0 : Math.min(count - 1, Math.max(0, o + moves[e.key]))))
  } else if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault()
    setOn(e.key === 'Home' ? 0 : count - 1)
  } else if (e.key === 'Escape') {
    setOn(null)
  }
}

// ── Rating distribution — area curve with a hover crosshair ────────────────
function RatingCurve({ data, accent }) {
  const [on, setOn] = useState(null)
  const total = data.reduce((s, [, v]) => s + v, 0)
  if (!total) return <Empty>No ratings yet.</Empty>

  const max = Math.max(...data.map(([, v]) => v), 1)
  const W = 560, H = 330, padX = 22, top = 30, bottom = 36
  const stepX = (W - padX * 2) / (data.length - 1)
  const pts = data.map(([label, v], i) => ({
    x: padX + i * stepX,
    y: top + (1 - v / max) * (H - top - bottom),
    label, v,
  }))
  const line = pts.map((p, i) => `${i ? 'L' : 'M'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')
  const area = `${line} L ${pts.at(-1).x} ${H - bottom} L ${pts[0].x} ${H - bottom} Z`
  const peak = pts.reduce((a, b) => (b.v > a.v ? b : a))
  const hit = on != null ? pts[on] : null

  return (
    <div className="ya-plot" onMouseLeave={() => setOn(null)} tabIndex={0} onKeyDown={e => stepKeys(e, setOn, pts.length)} onBlur={() => setOn(null)} aria-label="Ratings chart — use the arrow keys to read each score">
      {hit && (
        <div className="ya-tip" style={{ left: `${(hit.x / W) * 100}%`, top: `${(hit.y / H) * 100}%`, marginTop: -10 }}>
          Rated <b>{hit.label}</b> · {hit.v} {hit.v === 1 ? 'title' : 'titles'}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Ratings: ${data.map(([l, v]) => `${l} rated ${v}`).join(', ')}`}>
        <defs>
          <linearGradient id="ya-rating-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={accent} stopOpacity="0.35" />
            <stop offset="100%" stopColor={accent} stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0.5, 1].map(f => (
          <line key={f} className="ya-gridline" x1={padX} x2={W - padX} y1={top + (1 - f) * (H - top - bottom)} y2={top + (1 - f) * (H - top - bottom)} />
        ))}
        <line className="ya-gridline" x1={padX} x2={W - padX} y1={H - bottom} y2={H - bottom} />
        <path d={area} fill="url(#ya-rating-fill)" />
        <path d={line} fill="none" stroke={accent} strokeWidth="3" strokeLinejoin="round" />
        {hit && <line x1={hit.x} x2={hit.x} y1={top - 6} y2={H - bottom} stroke="rgba(243,220,149,0.5)" strokeDasharray="3 4" />}
        {pts.map((p, i) => (
          <g key={p.label}>
            <circle cx={p.x} cy={p.y} r={on === i ? 8 : 5.5} fill="#08141a" stroke={accent} strokeWidth="3" />
            <text className="ya-axis" x={p.x} y={H - 10} textAnchor="middle" style={{ fontSize: 15 }}>{p.label}</text>
            {/* wide invisible hit area per score */}
            <rect x={p.x - stepX / 2} y={0} width={stepX} height={H} fill="transparent" onMouseEnter={() => setOn(i)} onClick={() => setOn(i)} />
          </g>
        ))}
        {!hit && peak.v > 0 && (
          <text x={peak.x} y={peak.y - 14} textAnchor="middle" fontSize="16" fontWeight="700" fill="#E8F4F0" fontFamily='"Cinzel", serif'>{peak.v}</text>
        )}
      </svg>
    </div>
  )
}

// ── Release years — thin columns with a hover tooltip ──────────────────────
function YearColumns({ data, accent }) {
  const [on, setOn] = useState(null)
  if (!data.length) return <Empty>No release year data yet.</Empty>

  const first = Number(data[0][0]), last = Number(data.at(-1)[0])
  const counts = Object.fromEntries(data)
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i)
  const max = Math.max(...data.map(([, v]) => v), 1)
  const W = 1000, H = 200, top = 14, bottom = 26
  const slot = W / years.length
  const bw = Math.max(Math.min(slot - 2, 26), 2)
  const tickEvery = years.length > 40 ? 10 : years.length > 16 ? 5 : years.length > 8 ? 2 : 1
  const hit = on != null ? { year: years[on], v: counts[years[on]] || 0, x: on * slot + slot / 2 } : null

  return (
    <div className="ya-plot" onMouseLeave={() => setOn(null)} tabIndex={0} onKeyDown={e => stepKeys(e, setOn, years.length)} onBlur={() => setOn(null)} aria-label="Release years chart — use the arrow keys to read each year">
      {hit && (
        <div className="ya-tip" style={{ left: `${(hit.x / W) * 100}%`, top: 0 }}>
          <b>{hit.year}</b> · {hit.v} {hit.v === 1 ? 'title' : 'titles'}
        </div>
      )}
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height: 200 }} className={`ya-cols${hit ? ' has-on' : ''}`} role="img" aria-label={`Titles by release year, ${first} to ${last}`}>
        <line className="ya-gridline" x1="0" x2={W} y1={H - bottom} y2={H - bottom} vectorEffect="non-scaling-stroke" />
        {years.map((y, i) => {
          const v = counts[y] || 0
          const h = (v / max) * (H - top - bottom)
          const x = i * slot + (slot - bw) / 2
          return (
            <g key={y}>
              {v > 0 && <rect className={`ya-col${on === i ? ' is-on' : ''}`} x={x} y={H - bottom - h} width={bw} height={h} rx="2" fill={accent} />}
              <rect x={i * slot} y="0" width={slot} height={H} fill="transparent" onMouseEnter={() => setOn(i)} onClick={() => setOn(i)} />
            </g>
          )
        })}
      </svg>
      <div style={{ position: 'relative', height: 16, marginTop: -16 }} aria-hidden="true">
        {years.map((y, i) => (i % tickEvery === 0 || i === years.length - 1) && (
          <span key={y} className="ya-axis" style={{ position: 'absolute', left: `${((i + 0.5) / years.length) * 100}%`, transform: 'translateX(-50%)', fontSize: 10, color: 'rgba(214,228,222,.46)' }}>{y}</span>
        ))}
      </div>
    </div>
  )
}

// ── Activity heatmap ──────────────────────────────────────────────────────────
function buildHeatmapWeeks(countsByDate) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  // 52 full weeks ending with this one — a year, not 53+ weeks.
  const start = new Date(today)
  start.setDate(start.getDate() - start.getDay() - 51 * 7) // Sunday, 51 weeks back

  const weeks = []
  const cur = new Date(start)
  while (cur <= today) {
    const week = []
    for (let d = 0; d < 7; d++) {
      const dateStr = ymd(cur)
      week.push({
        date: new Date(cur),
        dateStr,
        count: countsByDate[dateStr] || 0,
        future: cur > today,
      })
      cur.setDate(cur.getDate() + 1)
    }
    weeks.push(week)
  }
  return weeks
}

function levelFor(count) {
  if (count <= 0) return 0
  if (count === 1) return 1
  if (count <= 3) return 2
  if (count <= 6) return 3
  return 4
}

function ActivityHeatmap({ countsByDate }) {
  const weeks = useMemo(() => buildHeatmapWeeks(countsByDate), [countsByDate])
  const [tooltip, setTooltip] = useState(null)
  // On a narrow screen the grid scrolls sideways; open it on the latest
  // weeks (today) rather than the oldest.
  const scrollRef = useRef(null)
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [weeks])
  const yearTotal = weeks.reduce((s, w) => s + w.reduce((t, d) => t + d.count, 0), 0)

  // Keyboard: focus the grid, then Left/Right move a day, Up/Down a week,
  // Home/End jump to the first day / today. The reading shows below.
  const days = useMemo(() => weeks.flat().filter(d => !d.future), [weeks])
  const onKey = e => {
    const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: 7, ArrowUp: -7 }
    let i = tooltip ? days.findIndex(d => d.dateStr === tooltip.dateStr) : days.length - 1
    if (e.key in moves) i = tooltip ? i + moves[e.key] : days.length - 1
    else if (e.key === 'Home') i = 0
    else if (e.key === 'End') i = days.length - 1
    else if (e.key === 'Escape') { setTooltip(null); return }
    else return
    e.preventDefault()
    setTooltip(days[Math.max(0, Math.min(days.length - 1, i))])
  }

  const monthLabels = []
  let lastMonth = null
  for (const week of weeks) {
    const firstOfMonth = week.find(d => d.date.getDate() <= 7)
    const m = firstOfMonth ? firstOfMonth.date.getMonth() : null
    if (m === null || m === lastMonth) { monthLabels.push(''); continue }
    lastMonth = m
    monthLabels.push(MONTH_ABBR[m])
  }

  return (
    <div>
      <div className="ya-heat-scroll" ref={scrollRef}>
        <div
          className="ya-heat ya-plot"
          role="img"
          tabIndex={0}
          onKeyDown={onKey}
          onBlur={() => setTooltip(null)}
          aria-label={`${yearTotal} titles added in the last 52 weeks. Use the arrow keys to read each day.`}
        >
          {weeks.map((week, wi) => [
            <span key={`m${wi}`} className="ya-heat-month">{monthLabels[wi]}</span>,
            ...week.map((day, di) => (
              <span
                key={`${wi}-${di}`}
                className={`ya-cell${day.future ? ' is-future' : ''}${tooltip?.dateStr === day.dateStr ? ' is-on' : ''}`}
                data-l={day.future ? undefined : levelFor(day.count)}
                onMouseEnter={() => !day.future && setTooltip(day)}
                onMouseLeave={() => setTooltip(null)}
                onClick={() => !day.future && setTooltip(day)}
              />
            )),
          ])}
        </div>
      </div>

      <div className="ya-heat-foot">
        <span>Less</span>
        {[0, 1, 2, 3, 4].map(l => <span key={l} className="ya-cell" data-l={l} aria-hidden="true" />)}
        <span>More</span>
        <output aria-live="polite">
          {tooltip
            ? `${tooltip.count} added · ${prettyDate(tooltip.dateStr)}`
            : `${yearTotal} added in the last 52 weeks`}
        </output>
      </div>
    </div>
  )
}

// ── Main page ─────────────────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth()
  const navigate = useNavigate()
  const isCompact = useIsCompact()
  usePageTitle('Analytics')

  const [data, setData]           = useState({ anime: [], manga: [], drama: [] })
  const [loadedFor, setLoadedFor] = useState(null)
  const [filter, setFilter]       = useState('all')
  // Realms whose list failed to load. Shown as an error with Retry — before,
  // a failure was swapped for an empty list and read "Nothing tracked yet".
  const [failed, setFailed]       = useState([])
  const [attempt, setAttempt]     = useState(0)

  // Track which user the current data belongs to, so switching accounts shows
  // the loading state instead of the previous user's numbers.
  const userKey = user ? (user.id ?? user._id ?? user.email ?? 'user') : null
  const loading = loadedFor !== userKey

  useEffect(() => {
    if (!userKey) return
    let cancelled = false
    const keys = ['anime', 'manga', 'drama']
    Promise.allSettled(keys.map(k => axios.get(API[k]))).then(results => {
      if (cancelled) return
      const next = {}
      const bad = []
      results.forEach((r, i) => {
        next[keys[i]] = r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data : []
        if (r.status === 'rejected') bad.push(keys[i])
      })
      setData(next)
      setFailed(bad)
      setLoadedFor(userKey)
    })
    return () => { cancelled = true }
  }, [userKey, attempt])

  const retry = () => {
    setLoadedFor(null)
    setAttempt(n => n + 1)
  }

  const realmIndex = REALMS.findIndex(r => r.key === filter)
  const activeRealm = REALMS[realmIndex]

  const entries = useMemo(() => {
    const types = filter === 'all' ? ['anime', 'manga', 'drama'] : [filter]
    return types.flatMap(t => data[t].map(e => ({ ...e, __type: t })))
  }, [data, filter])

  const stats = useMemo(() => {
    const rated = entries.filter(e => e.rating)
    const totalMinutes = entries.reduce((sum, e) => {
      const passes = 1 + rewatchFor(e)
      if (e.format === 'Movie' && MOVIE_MINUTES[e.__type]) {
        const watched = progressUnitsFor(e) > 0 || normalizedStatus(e.status) === 'completed'
        return sum + (watched ? MOVIE_MINUTES[e.__type] * passes : 0)
      }
      return sum + progressUnitsFor(e) * AVG_MINUTES[e.__type] * passes
    }, 0)
    return {
      total: entries.length,
      hours: Math.round(totalMinutes / 60),
      avgRating: rated.length ? +(rated.reduce((s, e) => s + e.rating, 0) / rated.length).toFixed(1) : 0,
      rated: rated.length,
    }
  }, [entries])

  const statusCounts = useMemo(() => {
    return STATUS_DEFS.map(def => ({
      ...def,
      count: entries.filter(e => def.match.includes(normalizedStatus(e.status))).length,
    }))
  }, [entries])

  const statusPieData = useMemo(
    () => statusCounts.filter(s => s.count > 0).map(s => ({ label: s.label, value: s.count, color: s.color })),
    [statusCounts]
  )

  const countsByDate = useMemo(() => {
    const counts = {}
    entries.forEach(e => {
      if (!e.createdAt) return
      const key = ymd(new Date(e.createdAt))
      counts[key] = (counts[key] || 0) + 1
    })
    return counts
  }, [entries])

  const tagData = useMemo(() => {
    const m = new Map()
    entries.forEach(e => (e.customTags || []).forEach(t => {
      const k = String(t).trim().toLowerCase()
      if (!k) return
      const s = m.get(k) || { n: 0, sum: 0, rated: 0 }
      s.n += 1
      if (e.rating) { s.sum += e.rating; s.rated += 1 }
      m.set(k, s)
    }))
    return [...m.entries()]
      .sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0]))
      .map(([t, s]) => [`#${t}${s.rated ? ` · avg ${(s.sum / s.rated).toFixed(1)}` : ''}`, s.n])
  }, [entries])

  const genreData = useMemo(() => {
    const counts = {}
    entries.forEach(e => (e.genres || []).forEach(g => { counts[g] = (counts[g] || 0) + 1 }))
    return Object.entries(counts).sort((a, b) => b[1] - a[1])
  }, [entries])

  const ratingData = useMemo(() => {
    const counts = {}
    let any = false
    // Half ratings (7.5) get their own point instead of being rounded up,
    // whenever any rating in view uses one.
    const halves = entries.some(e => e.rating && e.rating % 1 !== 0)
    const step = halves ? 0.5 : 1
    entries.forEach(e => {
      if (e.rating) { any = true; const r = Math.round(e.rating / step) * step; counts[r] = (counts[r] || 0) + 1 }
    })
    if (!any) return []
    return Array.from({ length: Math.round(9 / step) + 1 }, (_, i) => 1 + i * step).map(r => [String(r), counts[r] || 0])
  }, [entries])

  const realmSplitData = useMemo(() => {
    if (filter !== 'all') return []
    return REALMS.filter(r => r.type).map(r => ({ ...r, count: data[r.type]?.length || 0 }))
  }, [filter, data])

  const yearData = useMemo(() => {
    const counts = {}
    // Ignore impossible years (a typo like 20245 once made this chart build
    // tens of thousands of columns and froze the page).
    const maxYear = new Date().getFullYear() + 5
    entries.forEach(e => {
      const y = Number(e.year)
      if (Number.isInteger(y) && y >= 1900 && y <= maxYear) counts[y] = (counts[y] || 0) + 1
    })
    return Object.entries(counts).sort((a, b) => Number(a[0]) - Number(b[0]))
  }, [entries])

  const onThisDay = useMemo(() => {
    const now = new Date()
    const mmdd = `${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
    return entries
      .filter(e => e.createdAt)
      .filter(e => {
        const d = new Date(e.createdAt)
        if (d.getFullYear() === now.getFullYear()) return false
        const key = `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
        return key === mmdd
      })
      .map(e => ({ ...e, yearsAgo: now.getFullYear() - new Date(e.createdAt).getFullYear() }))
  }, [entries])

  // Checking the sign-in can take a few seconds on a slow connection — show
  // the page's loading state rather than a blank screen.
  if (authLoading) {
    return (
      <div className="ya">
        <WorldBackdrop />
        <main className="ya-main">
          <div className="ya-grid" aria-busy="true" aria-label="Loading your analytics" style={{ paddingTop: 96 }}>
            <div className="ya-span-12 ya-hero">
              {[0, 1, 2].map(i => <div key={i} className="ya-skel" style={{ height: 150 }} />)}
            </div>
            <div className="ya-span-12 ya-skel" style={{ height: 300 }} />
          </div>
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
              <p>Sign in to see the saga of everything you track, drawn from all three realms.</p>
              <button type="button" className="ya-rune-btn" onClick={() => navigate('/profile', { state: { from: '/analytics' } })}>
                <span className="ya-orn" aria-hidden="true" /><span>Sign In</span><span className="ya-orn" aria-hidden="true" />
              </button>
            </div>
          </section>
        </div>
      </div>
    )
  }

  // The stylesheet picks a one-row (laptop) or 2×2 (phone) glide.
  const glide = { '--pos': realmIndex, '--col': realmIndex % 2, '--row': Math.floor(realmIndex / 2) }

  return (
    <div className="ya" style={{ '--accent': activeRealm.color }}>
      <WorldBackdrop />

      <header className="ya-bar">
        <div className="ya-brand">
          <span className="ya-brand-seal" aria-hidden="true">ᛊ</span>
          <b>Analytics</b>
        </div>
        <button type="button" className="ya-home" onClick={() => navigate('/')} aria-label="Back to Yggdrasil">
          {Icon.tree}<span>Yggdrasil</span>
        </button>
        <ProfileIcon borderColor="rgba(201,168,76,0.45)" size={isCompact ? 32 : 36} />
      </header>

      <main className="ya-main">
        <div className="ya-head">
          <p className="ya-kicker">Across the Three Realms</p>
          <h1 className="ya-title">Analytics</h1>
          <p className="ya-sub">The saga of everything you have watched and read</p>
          <div className="ya-braid" aria-hidden="true" />

          <div className="ya-realms" role="group" aria-label="Show realm">
            <span className="ya-realms-glide" style={glide} aria-hidden="true" />
            {REALMS.map(r => (
              <button
                key={r.key}
                type="button"
                className="ya-realm"
                style={{ '--c': r.color }}
                aria-pressed={filter === r.key}
                onClick={() => setFilter(r.key)}
              >
                <span aria-hidden="true">{r.rune}</span>{isCompact ? r.short : r.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="ya-grid" aria-busy="true" aria-label="Loading your analytics">
            <div className="ya-span-12 ya-hero">
              {[0, 1, 2].map(i => <div key={i} className="ya-skel" style={{ height: 150 }} />)}
            </div>
            <div className="ya-span-7 ya-skel" style={{ height: 300 }} />
            <div className="ya-span-5 ya-skel" style={{ height: 300 }} />
            <div className="ya-span-12 ya-skel" style={{ height: 220 }} />
          </div>
        ) : (filter === 'all' ? failed.length === 3 : failed.includes(filter)) ? (
          <section className="ya-panel ya-none" role="alert">
            <div className="ya-panel-in">
              <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
              <span className="ya-none-rune" aria-hidden="true">ᚾ</span>
              <h2>Couldn't load {filter === 'all' ? 'your lists' : `${activeRealm.label}`}</h2>
              <p>Your data is safe — the connection failed. Try again in a moment.</p>
              <button type="button" className="ya-rune-btn" onClick={retry}>
                <span className="ya-orn" aria-hidden="true" /><span>Retry</span><span className="ya-orn" aria-hidden="true" />
              </button>
            </div>
          </section>
        ) : entries.length === 0 ? (
          <section className="ya-panel ya-none">
            <div className="ya-panel-in">
              <Knot pos="tl" /><Knot pos="tr" /><Knot pos="bl" /><Knot pos="br" />
              <span className="ya-none-rune" aria-hidden="true">{activeRealm.rune}</span>
              <h2>Nothing tracked in {activeRealm.label} yet</h2>
              <p>Add a title and its tale will be told here.</p>
            </div>
          </section>
        ) : (
          <>
            {filter === 'all' && failed.length > 0 && (
              <div className="ya-warn" role="alert">
                <span>
                  Couldn't load {failed.map(k => REALMS.find(r => r.key === k)?.label || k).join(' and ')} — these numbers leave {failed.length > 1 ? 'them' : 'it'} out.
                </span>
                <button type="button" className="ya-warn-btn" onClick={retry}>Retry</button>
              </div>
            )}
            <div className="ya-grid">
              <div className="ya-span-12">
                <div className="ya-hero">
                  <StatTile label="Total Entries" value={stats.total} rune={activeRealm.rune} isCompact={isCompact} i={0} />
                  <StatTile label="Hours Tracked" value={stats.hours} suffix="hrs" note="estimated" rune="ᛚ" isCompact={isCompact} i={1} />
                  <StatTile label="Avg Rating" value={stats.avgRating} suffix="/10" note={`from ${stats.rated} rated`} rune="ᛏ" isCompact={isCompact} i={2} />
                </div>
                <div className="ya-status">
                  {statusCounts.map((s, i) => (
                    <div key={s.label} className="ya-chip" style={{ '--sc': s.color, '--i': i }}>
                      <span className="ya-chip-mark" aria-hidden="true">{s.rune}</span>
                      <b className="ya-num">{s.count}</b>
                      <span>{s.label}</span>
                    </div>
                  ))}
                </div>
              </div>

              <Panel title="Status Breakdown" rune="ᚲ" note="hover to trace" className={filter === 'all' ? 'ya-span-7' : 'ya-span-12'} i={3}>
                <StatusDonut data={statusPieData} />
              </Panel>

              {filter === 'all' && (
                <Panel title="Realm Split" rune="ᛃ" className="ya-span-5" i={4}>
                  <RealmSplit data={realmSplitData} />
                </Panel>
              )}

              <Panel title="Genre Breakdown" rune="ᚱ" note="top ten" className="ya-span-6" i={5}>
                <BarList data={genreData} color={activeRealm.color} emptyText="No genre data yet." limit={10} />
              </Panel>

              <Panel title="Rating Distribution" rune="ᛏ" note="your scores, 1 to 10" className="ya-span-6" i={6}>
                <RatingCurve data={ratingData} accent={activeRealm.color} />
              </Panel>

              {tagData.length > 0 && (
                <Panel title="Tags & Moods" rune="ᛚ" note="your own tags · count and your average score" className="ya-span-12" i={7}>
                  <div className="ya-tagbars"><BarList data={tagData} color={activeRealm.color} emptyText="No tags yet." limit={12} /></div>
                </Panel>
              )}

              <Panel title="Release Year" rune="ᛇ" note="when your titles first aired" className="ya-span-12" i={7}>
                <YearColumns data={yearData} accent={activeRealm.color} />
              </Panel>

              <Panel title="Activity" rune="ᛊ" note="when titles were added to your lists · last 52 weeks" className="ya-span-12" i={8}>
                <ActivityHeatmap countsByDate={countsByDate} />
              </Panel>

              {onThisDay.length > 0 && (
                <Panel title="On This Day" rune="ᛞ" className="ya-span-12" i={9}>
                  <ul className="ya-days">
                    {onThisDay.map((e, i) => (
                      <li key={e._id || i}>
                        <span>{e.title || 'Untitled'}</span>
                        <em>added {e.yearsAgo} {e.yearsAgo === 1 ? 'year' : 'years'} ago</em>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
