// Your own record of a title, all in one place: your score on its shield, how
// far you are, your dates, where you watch it and what you wrote
import ScoreShield from '../mylist/ScoreShield'
import { ratingLabel, relativeTime, fullDate } from '../../utils/display'
import { safeHttpUrl } from '../../utils/safeUrl'
import { formatDate } from './infoFormat'

const Since = ({ at }) => <time dateTime={new Date(at).toISOString()} title={fullDate(at)}>{relativeTime(at)}</time>

function Platforms({ list }) {
  return list.map((p, i) => {
    const href = safeHttpUrl(p.url)
    return <span key={i}>{i > 0 && ', '}{href ? <a href={href} target="_blank" rel="noopener noreferrer" aria-label={`${p.name || new URL(href).hostname} (opens a new tab)`}>{p.name || new URL(href).hostname}<svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17L17 7M9 7h8v8" /></svg></a> : p.name}</span>
  })
}

export default function MyRecord({ mine }) {
  const { entry, status, progress, times, on } = mine
  const { rating, createdAt, updatedAt, platforms = [], tags = [], review } = entry
  const changed = createdAt && updatedAt && new Date(updatedAt) - new Date(createdAt) > 60_000
  const facts = [
    entry.dateStarted && ['Started', formatDate(entry.dateStarted)],
    entry.dateCompleted && ['Finished', formatDate(entry.dateCompleted)],
    times?.count > 0 && [times.label, `${times.count}×`],
    platforms.length > 0 && [on, <Platforms key="p" list={platforms} />],
    createdAt && ['Added', <Since key="a" at={createdAt} />],
    changed && ['Last changed', <Since key="c" at={updatedAt} />],
  ].filter(Boolean)
  return (
    <section className="cv-board nf-record" aria-label="My record" style={{ '--sc': status?.color }}>
      <div className="nf-rec-score">
        {rating ? <ScoreShield rating={rating} /> : <svg className="score-shield nf-unscored" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" /><circle cx="24" cy="24" r="12" /></svg>}
        <p><b>{rating ? ratingLabel(rating) : 'Not rated yet'}</b><span>My score</span></p>
      </div>
      <div className="nf-rec-main">
        <p className="nf-rec-status"><span aria-hidden="true">{status?.rune}</span>{entry.status}{progress && <b>{progress.label} {progress.text}</b>}</p>
        {progress?.pct != null && <div className="nf-bar" role="img" aria-label={`${Math.round(progress.pct)}% done`}><i style={{ width: `${progress.pct}%` }} /></div>}
        {facts.length > 0 && <dl>{facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        {tags.length > 0 && <ul className="nf-tags" aria-label="My tags">{tags.map(t => <li key={t}>{t}</li>)}</ul>}
      </div>
      {review && <blockquote className="nf-review" aria-label="My review">{review}</blockquote>}
    </section>
  )
}
