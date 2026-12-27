// Your own record of a title: a serpent that swims as far as you've come, a
// step on or back, your dates, where you watch it and what you wrote. (Your
// score stands beside everyone else's, at the top.)
import { useState } from 'react'
import { relativeTime, fullDate } from '../../utils/display'
import { safeHttpUrl } from '../../utils/safeUrl'
import { isOfflineId } from '../../utils/offline'
import { LINE_GROOVE, lineSerpent } from '../score/serpent'
import { Card, Stone } from './Carving'
import EntryHistory from './EntryHistory'
import { formatDate } from './infoFormat'

const LONG = 260

const Since = ({ at }) => <time dateTime={new Date(at).toISOString()} title={fullDate(at)}>{relativeTime(at)}</time>

function Platforms({ list }) {
  return list.map((p, i) => {
    const href = safeHttpUrl(p.url)
    return <span key={i}>{i > 0 && ', '}{href ? <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${p.name || new URL(href).hostname} (opens a new tab)`}>{p.name || new URL(href).hostname}<svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg></a> : p.name}</span>
  })
}

function Worm({ pct }) {
  const s = pct > 0 && lineSerpent(pct / 10)
  return (
    <svg className="ip-worm" viewBox="14 10 372 28" role="img" aria-label={`${pct}% done`}>
      <path className="is-groove" d={LINE_GROOVE} />
      {s && <><path className="is-skin" d={s.skin} /><path className="is-head" d={s.head} /></>}
    </svg>
  )
}

/** progress: see useProgress.js */
function Step({ progress: { unit, verb, season, current, total, canBack, canGo, step } }) {
  return (
    <div className="ip-step" role="group" aria-label={`My ${unit.toLowerCase()}`}>
      <button type="button" onClick={() => step(-1)} disabled={!canBack} aria-label={`One ${unit.toLowerCase()} back`}>−</button>
      <span aria-live="polite"><span>{unit} <b>{current}</b>{total ? ` of ${total}` : ''}</span>{season && <small>Season {season}</small>}</span>
      <button type="button" onClick={() => step(1)} disabled={!canGo} aria-label={`${verb} one more`}>+</button>
    </div>
  )
}

function Review({ text }) {
  const [open, setOpen] = useState(false)
  const long = text.length > LONG
  return (
    <>
      <blockquote className={`ip-review${long && !open ? ' is-cut' : ''}`} aria-label="My review">{text}</blockquote>
      {long && <button type="button" className="ip-link" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Show less' : 'Read it all'}</button>}
    </>
  )
}

export default function Record({ look, realm, mine }) {
  const { state, entry, status, progress, times, on } = mine
  const [history, setHistory] = useState(false)
  if (state !== 'in') return (
    <Card look={look} title="My record" rune="ᚹ">
      <p className="ip-note">{state === 'out' ? 'Not in your list yet. Once you add it, your progress and dates show here.' : state === 'failed' ? 'Your list couldn’t be read.' : 'Reading your list…'}</p>
    </Card>
  )
  const { createdAt, updatedAt, platforms = [], customTags: tags = [], review } = entry
  const changed = createdAt && updatedAt && new Date(updatedAt) - new Date(createdAt) > 60_000
  const more = [
    times.count > 0 && [times.label, `${times.count} ${times.count === 1 ? 'time' : 'times'}`],
    platforms.length > 0 && [on, <Platforms key="p" list={platforms} />],
    tags.length > 0 && ['My tags', tags.join(', ')],
    createdAt && ['Added', <Since key="a" at={createdAt} />],
    changed && ['Changed', <Since key="c" at={updatedAt} />],
  ].filter(Boolean)
  const kept = !isOfflineId(entry._id)
  return (
    <Card look={look} title="My record" rune="ᚹ" style={{ '--sc': status?.color }}
      end={kept && <button type="button" className="ip-link" aria-expanded={history} onClick={() => setHistory(h => !h)}>{history ? 'Hide history' : 'History'}</button>}>
      <p className="ip-status"><Stone rune={status?.rune} /><b>{entry.status}</b>{progress?.pct != null && <span>{progress.pct}%</span>}</p>
      {progress?.pct != null && <Worm pct={progress.pct} />}
      {progress && <Step progress={progress} />}
      <dl className="ip-when">
        <div><dt>Started</dt><dd>{formatDate(entry.dateStarted) || 'Not yet'}</dd></div>
        <div><dt>Finished</dt><dd>{formatDate(entry.dateCompleted) || 'Not yet'}</dd></div>
      </dl>
      {more.length > 0 && <dl className="ip-facts ip-mine">{more.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
      {review && <Review text={review} />}
      {kept && history && <EntryHistory realm={realm} entryId={entry._id} />}
    </Card>
  )
}
