// Analytics: your year as a row of runestones on a moor at dusk, then the rest
// of the numbers behind your lists and history, by realm and time range.
import { useEffect, useMemo, useState } from 'react'
import axios from 'axios'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import SagaShell, { Columns, Cover, RealmSwitch } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import { REALM_KEYS, REALM_META, entryHref } from '../../components/featureTheme'
import { fetchHistoryYear, dayKey } from '../../utils/history'
import { fullDate } from '../../utils/display'
import { radioKeys } from '../../utils/radioKeys'
import {
  backlogOf, buildStones, decadeColumns, fameOf, genresOf, groupBy, kindOf, minutesFor, overview,
  progressOf, repeatsOf, scoreColumns, statusCounts, stoneColumns, tagsOf, totalOf,
} from './analyticsModel'
import './Analytics.css'

const RANGES = [['year', 'This year'], ['12m', 'Last 12 months'], ['all', 'All time']]
const RANGE_WORDS = { year: 'This year', '12m': 'In the last twelve months', all: 'In all' }
const NO_EVENTS = []
const fmt = n => Math.round(n).toLocaleString()
const count = (n, one, many = `${one}s`) => `${fmt(n)} ${Math.round(n) === 1 ? one : many}`
const unitOf = realm => (realm === 'manga' ? 'chapter' : 'episode')

function Choice({ options, value, onChange, label }) {
  return (
    <div className="sg-seg" role="radiogroup" aria-label={label} onKeyDown={radioKeys}>
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} tabIndex={value === k ? 0 : -1} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  )
}

function Title({ e, children, big }) {
  const href = entryHref(e.__type, e)
  const inner = <><Cover src={e.coverImage} realm={e.__type} /><span className="an-title-t"><b>{e.title}</b><span>{children}</span></span></>
  const props = { className: `an-title${big ? ' is-big' : ''}`, style: { '--c': REALM_META[e.__type].accent } }
  return href ? <Link to={href} {...props}>{inner}</Link> : <div {...props}>{inner}</div>
}

// ── the stones ──────────────────────────────────────────────────────────────
function Stones({ stones, metric, isCompact }) {
  const columns = useMemo(() => stoneColumns(stones, metric), [stones, metric])
  const [picked, setPicked] = useState(null)
  const latest = columns.map(c => c.value > 0).lastIndexOf(true)
  const at = picked ?? (latest < 0 ? columns.length - 1 : latest)
  const col = columns[at]
  const { finished } = stones[at]
  const shown = finished.slice(0, isCompact ? 4 : 7)
  return (
    <>
      <Columns
        data={isCompact && columns.length <= 12 ? columns.map(c => ({ ...c, label: c.label.slice(0, columns.length > 6 && !/^\d/.test(c.label) ? 1 : 4) })) : columns}
        label={metric === 'hours' ? 'Hours by month' : 'Titles finished'} unit={metric === 'hours' ? 'hours' : 'finished'}
        picked={at} onPick={setPicked} height={isCompact ? 200 : 330}
      />
      <div className="an-read" aria-live="polite">
        <div>
          <h2>{col.full}</h2>
          {col.value > 0 ? (
            <ul className="an-layers">
              {col.parts.filter(p => p.value > 0).map(p => (
                <li key={p.key} style={{ '--c': p.color }}>{REALM_META[p.key].name}<b>{metric === 'hours' ? (p.value < 1 ? 'under an hour' : count(p.value, 'hour')) : p.value}</b></li>
              ))}
            </ul>
          ) : <p className="sg-note">{metric === 'hours' ? 'Nothing logged.' : 'Nothing finished.'}</p>}
        </div>
        {finished.length > 0 && (
          <div>
            <h3>{count(finished.length, 'title')} finished</h3>
            <ul className="an-row">
              {shown.map(e => {
                const href = entryHref(e.__type, e)
                const cover = <Cover src={e.coverImage} realm={e.__type} />
                return <li key={`${e.__type}:${e._id}`}>{href ? <Link to={href} aria-label={e.title} title={e.title}>{cover}</Link> : cover}</li>
              })}
              {finished.length > shown.length && <li className="an-rest">+{finished.length - shown.length}</li>}
            </ul>
          </div>
        )}
      </div>
    </>
  )
}

// ── bars ────────────────────────────────────────────────────────────────────
function Bars({ rows, limit = 8, score = true }) {
  const shown = rows.slice(0, limit)
  const max = Math.max(1, ...shown.map(r => r.value))
  return (
    <table className="an-bars">
      <thead><tr><th scope="col"><span className="sg-sr">Name</span></th><th scope="col">Titles</th>{score && <th scope="col">Your score</th>}</tr></thead>
      <tbody>
        {shown.map(r => (
          <tr key={r.label}>
            <th scope="row"><span>{r.label}</span><i style={{ width: `${(r.value / max) * 100}%` }} /></th>
            <td>{r.value}</td>
            {score && <td>{r.score == null ? '–' : r.score.toFixed(1)}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function StatusBar({ name, counts }) {
  const total = counts.reduce((n, c) => n + c.n, 0)
  if (!total) return null
  const some = counts.filter(c => c.n)
  return (
    <div className="an-status">
      {name && <h3>{name}<span>{count(total, 'title')}</span></h3>}
      <div role="img" aria-label={`${name || 'Titles'}: ${some.map(c => `${c.label} ${c.n}`).join(', ')}`}>
        {some.map(c => <i key={c.key} style={{ flexGrow: c.n, background: c.color }} title={`${c.label}: ${c.n}`} />)}
      </div>
    </div>
  )
}

/** The last 53 weeks, one square a day. */
function Days({ days, unit, units }) {
  const [on, setOn] = useState(null)
  const weeks = useMemo(() => {
    const end = new Date(); end.setHours(12, 0, 0, 0)
    const start = new Date(end); start.setDate(start.getDate() - 7 * 52 - start.getDay())
    const out = []
    let i = 0
    for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) (out[Math.floor(i++ / 7)] ||= []).push({ key: dayKey(d), date: new Date(d) })
    return out
  }, [])
  // Only the days drawn: older events are loaded too
  const drawn = weeks.flat().map(d => days.get(d.key)).filter(Boolean)
  const max = Math.max(1, ...drawn.map(v => v.units || v.events))
  const level = v => (v ? Math.max(1, Math.ceil(((v.units || v.events) / max) * 4)) : 0)
  const total = drawn.reduce((s, v) => s + v.units, 0)
  const cur = on && days.get(on.key)
  return (
    <>
      <div className="an-days" role="img" aria-label={`${count(total, unit, units)} logged in the last year`} onMouseLeave={() => setOn(null)}>
        {weeks.map((w, i) => {
          const first = w.find(d => d.date.getDate() === 1)
          return (
            <div key={i}>
              {w.map(d => <i key={d.key} data-l={level(days.get(d.key))} onMouseEnter={() => setOn(d)} />)}
              {first && <span aria-hidden="true">{first.date.toLocaleDateString(undefined, { month: 'short' })}</span>}
            </div>
          )
        })}
      </div>
      <p className="an-days-read">
        {on ? <><b>{fullDate(on.date)}</b> {cur?.units ? count(cur.units, unit, units) : cur ? 'a change to your lists' : 'nothing logged'}</>
          : <><b>{count(total, unit, units)}</b> logged in the last year. Brighter squares are busier days.</>}
      </p>
    </>
  )
}

// ── the page ────────────────────────────────────────────────────────────────
export default function AnalyticsPage() {
  const { user, loading: authLoading } = useAuth()
  const isCompact = useIsCompact()
  usePageTitle('Analytics')
  const [data, setData] = useState({})
  // Whose data is loaded, so switching accounts shows loading, not old numbers
  const [loadedFor, setLoadedFor] = useState(null)
  const [failed, setFailed] = useState([]) // realms whose list failed to load
  const [attempt, setAttempt] = useState(0)
  const [histOf, setHistOf] = useState({ key: null, events: [], more: false })
  const [realm, setRealm] = useState('all')
  const [range, setRange] = useState('12m')
  const [wanted, setMetric] = useState('hours')

  const userKey = user ? (user.id ?? user._id ?? user.email ?? 'user') : null
  const hist = histOf.key === userKey ? histOf.events : NO_EVENTS
  const loading = authLoading || loadedFor !== userKey || histOf.key !== userKey

  useEffect(() => {
    if (!userKey) return undefined
    let live = true
    Promise.allSettled(REALM_KEYS.map(k => axios.get(`/api/media/${k}`))).then(rs => {
      if (!live) return
      setData(Object.fromEntries(rs.map((r, i) => [REALM_KEYS[i], r.status === 'fulfilled' && Array.isArray(r.value.data) ? r.value.data : []])))
      setFailed(REALM_KEYS.filter((_, i) => rs[i].status === 'rejected'))
      setLoadedFor(userKey)
    })
    fetchHistoryYear().catch(() => ({ events: [], more: false }))
      .then(r => { if (live) setHistOf({ key: userKey, ...r }) })
    return () => { live = false }
  }, [userKey, attempt])
  const retry = () => { setLoadedFor(null); setHistOf({ key: null, events: [], more: false }); setAttempt(n => n + 1) }

  const entries = useMemo(() => (realm === 'all' ? REALM_KEYS : [realm]).flatMap(t => (data[t] || []).map(e => ({ ...e, __type: t }))), [data, realm])
  const events = useMemo(() => hist.filter(e => realm === 'all' || e.realm === realm), [hist, realm])
  const s = useMemo(() => overview({ entries, events, range }), [entries, events, range])
  const stones = useMemo(() => buildStones({ entries, events, range }), [entries, events, range])
  const backlog = useMemo(() => backlogOf({ entries, events }), [entries, events])
  const fame = useMemo(() => fameOf(entries), [entries])
  const genres = useMemo(() => groupBy(entries, genresOf), [entries])
  const kinds = useMemo(() => groupBy(entries, kindOf), [entries])
  const tags = useMemo(() => groupBy(entries, tagsOf), [entries])
  const scores = useMemo(() => scoreColumns(entries), [entries])
  const decades = useMemo(() => decadeColumns(entries), [entries])

  if (!authLoading && !user) return <Navigate to="/profile" replace state={{ from: '/analytics' }} />

  const where = realm === 'all' ? 'your lists' : REALM_META[realm].name
  const loadFailed = realm === 'all' ? failed.length === REALM_KEYS.length : failed.includes(realm)
  const empty = !entries.length
  const ready = !loading && !loadFailed && !empty
  // Hours come from history, which reaches back about a year; before that
  // there are only finish dates
  const hasHours = range !== 'all' && s.hours != null
  const metric = hasHours ? wanted : 'finished'
  const partial = histOf.more && hist.length > 0 && range !== '12m' && (range === 'all' || new Date(hist[hist.length - 1].at) > new Date(new Date().getFullYear(), 0, 1))
  const loved = genres.filter(g => g.rated >= 2).sort((a, b) => b.score - a.score)[0]
  const favourite = scores.reduce((a, b) => (b.value > a.value ? b : a))
  const unit = realm === 'all' ? 'episode or chapter' : unitOf(realm)
  const units = realm === 'all' ? 'episodes and chapters' : `${unitOf(realm)}s`

  return (
    <SagaShell className="an">
      <div className="sg-place an-moor">
        <Scene place="moor" />
        <section className="an-hero" aria-labelledby="an-title">
          <h1 id="an-title">
            {loading ? 'Reading the stones…'
              : loadFailed ? <>Couldn’t load {where}</>
              : empty ? <>Nothing carved in {realm === 'all' ? 'any realm' : where} yet</>
              : (
                <>
                  {RANGE_WORDS[range]} you {s.hours != null && <>spent <em>{count(s.hours, 'hour')}</em> and </>}finished <em>{count(s.finished, 'title')}</em>.
                </>
              )}
          </h1>
          {!loading && loadFailed && <><p className="sg-note">Your data is safe; the connection failed.</p><p className="an-start"><button type="button" className="sg-btn is-solid" onClick={retry}>Try again</button></p></>}
          {!loading && !loadFailed && empty && (
            <>
              <p className="sg-note">Add a title and its first mark is made here.</p>
              <p className="an-start">{REALM_KEYS.filter(k => realm === 'all' || realm === k).map(k => <Link key={k} className="sg-btn" to={REALM_META[k].path}>Open {REALM_META[k].name}</Link>)}</p>
            </>
          )}
          <div className="an-controls">
            <RealmSwitch value={realm} onChange={setRealm} />
            <Choice label="Time range" options={RANGES} value={range} onChange={setRange} />
          </div>
        </section>
        {ready && (
          <section className="an-stones" aria-label={metric === 'hours' ? 'Your hours, month by month' : `Titles finished, ${range === 'all' ? 'year by year' : 'month by month'}`}>
            {hasHours
              ? <Choice label="What the stones show" options={[['hours', 'Hours'], ['finished', 'Titles finished']]} value={metric} onChange={setMetric} />
              : <p className="sg-note">{stones.length ? `Titles finished${range === 'all' ? ', year by year' : ''}.` : 'Finish a title and its stone is raised here.'}</p>}
            {stones.length > 0 && <Stones key={`${realm}:${range}:${metric}`} stones={stones} metric={metric} isCompact={isCompact} />}
          </section>
        )}
      </div>

      {!loading && !loadFailed && realm === 'all' && failed.length > 0 && (
        <div className="sg-alert" role="alert">
          <span>Couldn’t load {failed.map(k => REALM_META[k].name).join(' and ')}, so these numbers leave {failed.length > 1 ? 'them' : 'it'} out.</span>
          <button type="button" className="sg-btn" onClick={retry}>Try again</button>
        </div>
      )}

      {ready && (
        <>
          <section className="sg-board" aria-labelledby="an-numbers">
            <h2 id="an-numbers" className="sg-sr">In numbers</h2>
            <dl className="an-numbers">
              {realm !== 'manga' && <div><dt>{s.episodes === 1 ? 'episode' : 'episodes'} logged</dt><dd>{fmt(s.episodes)}</dd></div>}
              {(realm === 'all' || realm === 'manga') && <div><dt>{s.chapters === 1 ? 'chapter' : 'chapters'} logged</dt><dd>{fmt(s.chapters)}</dd></div>}
              <div><dt>{s.activeDays === 1 ? 'day' : 'days'} with activity</dt><dd>{s.activeDays}</dd></div>
              <div><dt>{s.streak === 1 ? 'day' : 'days'} in a row now, {s.longestStreak} at best</dt><dd>{s.streak}</dd></div>
              {s.averageDays != null && <div><dt>{s.averageDays === 1 ? 'day' : 'days'} to finish a title, on average</dt><dd>{s.averageDays}</dd></div>}
            </dl>
            {partial && <p className="sg-note an-partial">Your loaded history begins {fullDate(hist[hist.length - 1].at)}. Hours for all time are estimated from your lists.</p>}
          </section>

          <div className="an-two is-wide">
            <section className="sg-board" aria-labelledby="an-stand">
              <h2 id="an-stand">Where things stand</h2>
              <div className="an-statuses">
                {realm === 'all'
                  ? REALM_KEYS.map(k => <StatusBar key={k} name={REALM_META[k].name} counts={statusCounts((data[k] || []).map(e => ({ ...e, __type: k })))} />)
                  : <StatusBar counts={statusCounts(entries)} />}
              </div>
              <ul className="an-key">{statusCounts(entries).map(c => <li key={c.key} style={{ '--c': c.color }}>{c.label} <b>{c.n}</b></li>)}</ul>
            </section>
            <section className="sg-board" aria-labelledby="an-wait">
              <h2 id="an-wait">Still waiting</h2>
              {backlog.planned > 0
                ? <p className="an-say"><b>{count(backlog.planned, 'title')}</b> planned, about <b>{count(backlog.hours, 'hour')}</b>.{backlog.weeks && <> At your recent pace, that’s <b>{count(backlog.weeks, 'week')}</b>.</>}</p>
                : <p className="an-say">Nothing planned. Your list is clear.</p>}
              {backlog.stalled.length > 0 && (
                <>
                  <h3>Untouched for a month</h3>
                  <div className="an-list">
                    {backlog.stalled.slice(0, 3).map(({ e, days }) => (
                      <Title key={`${e.__type}:${e._id}`} e={e}>{progressOf(e)}{totalOf(e) ? ` of ${totalOf(e)}` : ''} {unitOf(e.__type)}s, left {days} days ago</Title>
                    ))}
                  </div>
                </>
              )}
            </section>
          </div>

          <div className="an-two">
            <section className="sg-board" aria-labelledby="an-scores">
              <h2 id="an-scores">How you score</h2>
              {s.rated > 0 ? (
                <>
                  <p className="an-say">You average <b>{s.mean.toFixed(1)}</b> across {count(s.rated, 'rated title')}. Your middle score is <b>{s.median}</b>, and you give <b>{favourite.label}</b> most often.</p>
                  <Columns data={scores} label="How many titles got each score" unit="titles" height={isCompact ? 170 : 240} />
                </>
              ) : <p className="an-say">Rate a title to see how you score.</p>}
            </section>
            <section className="sg-board" aria-labelledby="an-genres">
              <h2 id="an-genres">Genres</h2>
              {genres.length > 0 ? (
                <>
                  {loved && <p className="an-say">You rate <b>{loved.label}</b> highest, at <b>{loved.score.toFixed(1)}</b>. <Link to="/oracle">Ask the Oracle why</Link></p>}
                  <Bars rows={genres} />
                </>
              ) : <p className="an-say">No genres recorded yet.</p>}
            </section>
          </div>

          {fame.top.length > 0 && (
            <section className="sg-board" aria-labelledby="an-fame">
              <h2 id="an-fame">Hall of fame</h2>
              <ol className="an-fame">
                {fame.top.map(e => <li key={`${e.__type}:${e._id}`}><Title e={e} big><em>{e.rating}</em> in {REALM_META[e.__type].name}</Title></li>)}
              </ol>
              <div className="an-feats">
                {fame.longest && <div><h3>Longest finished</h3><Title e={fame.longest}>{count(minutesFor(fame.longest) / 60, 'hour')}</Title></div>}
                {fame.repeat && <div><h3>Most revisited</h3><Title e={fame.repeat}>{count(repeatsOf(fame.repeat), 'more time')}</Title></div>}
                {fame.fastest && <div><h3>Quickest pace</h3><Title e={fame.fastest.e}>{count(progressOf(fame.fastest.e), unitOf(fame.fastest.e.__type))} in {count(fame.fastest.days, 'day')}</Title></div>}
              </div>
            </section>
          )}

          <section className="sg-board" aria-labelledby="an-days">
            <h2 id="an-days">Day by day</h2>
            {s.byDay.size ? <Days days={s.byDay} unit={unit} units={units} /> : <p className="an-say">Every episode or chapter you log lights a square here.</p>}
          </section>

          <div className="an-two">
            {decades.length > 0 && (
              <section className="sg-board" aria-labelledby="an-eras">
                <h2 id="an-eras">Eras</h2>
                <Columns data={decades} label="Titles by the decade they came out" unit="titles" height={isCompact ? 150 : 200} />
              </section>
            )}
            <section className="sg-board" aria-labelledby="an-kinds">
              <h2 id="an-kinds">What you follow</h2>
              <Bars rows={kinds} />
            </section>
          </div>
          {tags.length > 0 && (
            <section className="sg-board" aria-labelledby="an-tags">
              <h2 id="an-tags">Your tags</h2>
              <ul className="an-tags">{tags.slice(0, 16).map(t => <li key={t.label}>{t.label}<b>{t.value}</b>{t.score != null && <span>{t.score.toFixed(1)} average</span>}</li>)}</ul>
            </section>
          )}
        </>
      )}
    </SagaShell>
  )
}
