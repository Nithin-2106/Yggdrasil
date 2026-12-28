// The four tabs under the stones: where your lists stand, how you score, what
// you follow, and your year day by day.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../../components/info/Carving'
import { Side } from '../../components/info/Tabs'
import { Columns, Cover } from '../../components/SagaShell'
import SerpentScore from '../../components/score/SerpentScore'
import { REALM_KEYS, REALM_META, entryHref } from '../../components/featureTheme'
import { fullDate } from '../../utils/display'
import {
  backlogOf, decadeColumns, fameOf, genresOf, groupBy, isFilm, kindOf, minutesFor, progressOf, repeatsOf,
  rhythmOf, scoreColumns, tagsOf, totalOf,
} from './analyticsModel'
import Tally from './Tally'
import { count, unitOf } from './words'
import { LOOK } from './look'

const idOf = e => `${e.__type}:${e._id}`

/** A title as a line: its cover, its name, and something about it. */
function Title({ e, children }) {
  const href = entryHref(e.__type, e)
  const inner = <><Cover src={e.coverImage} realm={e.__type} /><p><b>{e.title}</b><small>{children}</small></p></>
  const props = { className: 'an-title', style: { '--c': REALM_META[e.__type].accent } }
  return href ? <Link to={href} {...props}>{inner}</Link> : <div {...props}>{inner}</div>
}

const Facts = ({ rows }) => <dl className="an-facts">{rows.filter(Boolean).map(([what, n]) => <div key={what}><dt>{what}</dt><dd>{n}</dd></div>)}</dl>

// ── Where you stand ─────────────────────────────────────────────────────────
export function Standing({ entries, events, realm, failed }) {
  const backlog = useMemo(() => backlogOf({ entries, events }), [entries, events])
  const [all, setAll] = useState(false)
  const stalled = backlog.stalled.slice(0, all ? 20 : 3)
  return (
    <div className="an-cols">
      <Card look={LOOK} title="Where things stand" rune="ᛏ" aside={count(entries.length, 'title')}>
        <Tally realms={(realm === 'all' ? REALM_KEYS : [realm]).map(key => ({ key, entries: entries.filter(e => e.__type === key), failed: failed.includes(key) }))} />
      </Card>
      <Side>
        <Card look={LOOK} title="Still waiting" rune="ᛃ">
          {backlog.planned > 0
            ? <Facts rows={[['Planned', count(backlog.planned, 'title')], ['To get through them', `about ${count(backlog.hours, 'hour')}`], backlog.weeks && ['At your recent pace', count(backlog.weeks, 'week')]]} />
            : <p className="ip-note">Nothing planned. Your list is clear.</p>}
        </Card>
        {backlog.stalled.length > 0 && (
          <Card look={LOOK} title="Untouched for a month" rune="ᛁ">
            <div className="an-list">
              {stalled.map(({ e, days }) => (
                <Title key={idOf(e)} e={e}>{isFilm(e) ? 'Movie not finished' : `${progressOf(e)}${totalOf(e) ? ` of ${totalOf(e)}` : ''} ${unitOf(e.__type)}${(totalOf(e) || progressOf(e)) === 1 ? '' : 's'}`}, left {days} days ago</Title>
              ))}
            </div>
            {backlog.stalled.length > 3 && <div className="ip-foot an-foot"><button type="button" className="ip-link" aria-expanded={all} onClick={() => setAll(v => !v)}>{all ? 'Show fewer' : backlog.stalled.length > 20 ? 'Show the oldest 20' : `Show all ${backlog.stalled.length}`}</button></div>}
          </Card>
        )}
      </Side>
    </div>
  )
}

// ── How you score ───────────────────────────────────────────────────────────
export function Scores({ entries, s, phone }) {
  const scores = useMemo(() => scoreColumns(entries), [entries])
  const fame = useMemo(() => fameOf(entries), [entries])
  if (!s.rated) return <Card look={LOOK} title="How you score" rune="ᚨ"><p className="ip-note">Rate a title to see how you score.</p></Card>
  const favourite = scores.reduce((a, b) => (b.value > a.value ? b : a))
  const records = [
    fame.longest && ['Longest finished', fame.longest, count(minutesFor(fame.longest) / 60, 'hour')],
    fame.repeat && ['Most revisited', fame.repeat, count(repeatsOf(fame.repeat), 'more time')],
    fame.fastest && ['Quickest pace', fame.fastest.e, `${count(progressOf(fame.fastest.e), unitOf(fame.fastest.e.__type))} in ${count(fame.fastest.days, 'day')}`],
  ].filter(Boolean)
  return (
    <>
      <div className="an-cols is-even">
        <Card look={LOOK} title="How you score" rune="ᚨ" aside="titles for each score">
          <Columns data={scores} label="How many titles got each score" unit="titles" height={phone ? 150 : 214} />
        </Card>
        <Card look={LOOK} title="In short" rune="ᛚ">
          <Facts rows={[['Your average', s.mean.toFixed(1)], ['Your middle score', s.median], ['Given most often', favourite.label], ['Titles scored', `${s.rated.toLocaleString()} of ${entries.length.toLocaleString()}`]]} />
        </Card>
      </div>
      <Card look={LOOK} title="Hall of fame" rune="ᚹ" aside="your highest scores">
        <ol className="an-fame">
          {fame.top.map(e => {
            const href = entryHref(e.__type, e), inner = <><span><Cover src={e.coverImage} realm={e.__type} /><i><SerpentScore rating={e.rating} /></i></span><b>{e.title}</b></>
            return <li key={idOf(e)} style={{ '--c': REALM_META[e.__type].accent }}>{href ? <Link to={href}>{inner}</Link> : inner}<small>{REALM_META[e.__type].name}</small></li>
          })}
        </ol>
      </Card>
      {records.length > 0 && (
        <Card look={LOOK} title="Your records" rune="ᚱ">
          <ul className="an-records">{records.map(([what, e, how]) => <li key={what}><h3>{what}</h3><Title e={e}>{how}</Title></li>)}</ul>
        </Card>
      )}
    </>
  )
}

// ── What you follow ─────────────────────────────────────────────────────────
/** Groups of titles with a bar each, by how many there are or how you score them. */
function Bars({ rows, what }) {
  const [by, setBy] = useState('value')
  const [all, setAll] = useState(false)
  const max = Math.max(1, ...rows.map(r => r.value))
  // By score, groups with one rated title come after those with more
  const sorted = by === 'value' ? rows : [...rows].sort((a, b) => (b.rated > 1) - (a.rated > 1) || (b.score || 0) - (a.score || 0) || b.value - a.value)
  const head = (key, label) => (
    <th scope="col" aria-sort={by === key ? 'descending' : undefined}><button type="button" onClick={() => setBy(key)}>{label}<svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.500 3.500 5 7l3.500-3.500" /></svg></button></th>
  )
  return (
    <>
      <table className="an-bars">
        <thead><tr><th scope="col">{what}</th>{head('value', 'Titles')}{head('score', 'Your score')}</tr></thead>
        <tbody>
          {sorted.slice(0, all ? undefined : 8).map(r => (
            <tr key={r.label}>
              <th scope="row"><p>{r.label}</p><s aria-hidden="true"><u style={{ width: `${(by === 'value' ? r.value / max : (r.score || 0) / 10) * 100}%` }} /></s></th>
              <td>{r.value.toLocaleString()}</td>
              <td>{r.score == null ? '–' : r.score >= 9.95 ? '10' : r.score.toFixed(1)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 8 && <div className="ip-foot an-foot"><button type="button" className="ip-link" aria-expanded={all} onClick={() => setAll(v => !v)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button></div>}
    </>
  )
}

export function Follow({ entries, phone }) {
  const genres = useMemo(() => groupBy(entries, genresOf), [entries])
  const kinds = useMemo(() => groupBy(entries, kindOf), [entries])
  const tags = useMemo(() => groupBy(entries, tagsOf), [entries])
  const decades = useMemo(() => decadeColumns(entries), [entries])
  const loved = genres.filter(g => g.rated >= 2).sort((a, b) => b.score - a.score)[0]
  return (
    <div className="an-pairs">
      <div className="an-stack"><Card look={LOOK} title="Genres" rune="ᚷ">
        {genres.length > 0 ? (
          <>
            {loved && <p className="ip-note an-say">You rate <b>{loved.label}</b> highest, at <b>{loved.score.toFixed(1)}</b>. <Link to="/oracle?tab=taste">See your taste</Link></p>}
            <Bars rows={genres} what="Genre" />
          </>
        ) : <p className="ip-note">No genres recorded yet.</p>}
      </Card>
        {decades.length > 0 && <Card look={LOOK} title="Eras" rune="ᛇ" aside="when they came out"><Columns data={decades} label="Titles by the decade they came out" unit="titles" height={phone ? 120 : 140} /></Card>}
      </div>
      <div className="an-stack">
        <Card look={LOOK} title="Kinds of story" rune="ᚲ"><Bars rows={kinds} what="Kind" /></Card>
        {tags.length > 0 && <Card look={LOOK} title="Your tags" rune="ᚾ"><Bars rows={tags} what="Tag" /></Card>}
      </div>
    </div>
  )
}

// ── Day by day ──────────────────────────────────────────────────────────────
/** 53 weeks, one square a day; in two halves where one row would be too small. */
function Squares({ weeks, halves, on, onPick, label }) {
  const rows = halves ? [weeks.slice(0, 27), weeks.slice(27)] : [weeks]
  return (
    <div role="img" aria-label={label} onPointerLeave={e => e.pointerType === 'mouse' && onPick(null)}>
      {rows.map((row, r) => (
        <div key={r} className="an-days" style={{ '--n': halves ? 27 : 53 }}>
          {row.map(w => {
            const first = w.find(d => d.date.getDate() === 1)
            return (
              <div key={w[0].key}>
                {w.map(d => <i key={d.key} data-l={d.level} data-on={on === d ? '' : undefined} onPointerEnter={() => onPick(d)} onClick={() => onPick(d)} />)}
                {first && <span aria-hidden="true">{first.date.toLocaleDateString(undefined, { month: 'short' })}</span>}
              </div>
            )
          })}
        </div>
      ))}
    </div>
  )
}

export function Rhythm({ entries, events, realm, phone }) {
  const r = useMemo(() => rhythmOf({ entries, events }), [entries, events])
  const [on, setOn] = useState(null)
  const unit = realm === 'all' ? 'episode or chapter' : unitOf(realm)
  const units = realm === 'all' ? 'episodes and chapters' : `${unitOf(realm)}s`
  if (!r.units) return <Card look={LOOK} title="Your year, day by day" rune="ᛞ"><p className="ip-note">Every episode or chapter you log lights a square here.</p></Card>
  const logged = d => (d.units ? count(d.units, unit, units) : d.events ? 'a change to your lists' : 'nothing logged')
  const best = r.weekdays.reduce((a, b) => (b.value > a.value ? b : a))
  const day = d => d.date.toLocaleDateString(undefined, { weekday: 'long' })
  return (
    <>
      <Card look={LOOK} title="Your year, day by day" rune="ᛞ" aside={phone ? undefined : 'the last 53 weeks'}>
        <Squares weeks={r.weeks} halves={phone} on={on} onPick={setOn} label={`${count(r.units, unit, units)} logged in the last year`} />
        <div className="an-days-read">
          <p aria-live="polite">{on ? <><b>{fullDate(on.date)}</b>, {logged(on)}</> : <><b>{count(r.units, unit, units)}</b> logged in the last year</>}</p>
          <p className="an-scale" aria-hidden="true">Quiet {[0, 1, 2, 3, 4].map(l => <i key={l} data-l={l} />)} Busy</p>
        </div>
      </Card>
      <div className="an-pairs">
        <Card look={LOOK} title="Your week" rune="ᚹ" aside="days with something logged">
          <p className="ip-note an-say"><b>{day(best)}</b> is your day: you watched or read on <b>{best.value}</b> of the last {best.of}.</p>
          <Columns data={r.weekdays.map(d => ({ label: d.date.toLocaleDateString(undefined, { weekday: 'short' }), full: day(d), value: d.value }))} label="Days with something logged, by weekday" unit="days" height={phone ? 120 : 186} />
        </Card>
        <Card look={LOOK} title="Your busiest days" rune="ᚢ">
          <ol className="an-busy">
            {r.busiest.map(d => (
              <li key={d.key}><Link to={`/chronicle?year=${d.date.getFullYear()}&month=${d.date.getMonth() + 1}`}><b>{d.date.getDate()}</b><p>{d.date.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}<small>{logged(d)}</small></p><span>{d.minutes < 60 ? `${Math.round(d.minutes)} min` : count(d.minutes / 60, 'hour')}</span></Link></li>
            ))}
          </ol>
        </Card>
      </div>
    </>
  )
}
