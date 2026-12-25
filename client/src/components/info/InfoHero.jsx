// The top of a title's page: its art, poster, names and scores, and what you
// can do with it
import { Link } from 'react-router-dom'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import SerpentScore from '../score/SerpentScore'
import { ratingLabel } from '../../utils/display'

const Play = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l11-6.5z" fill="currentColor" stroke="none" /></svg>
const Scales = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v16M8 20h8M5 7h14M5 7l-3 7a3.2 3.2 0 0 0 6 0zM19 7l-3 7a3.2 3.2 0 0 0 6 0z" /></svg>
const Ship = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 15c1 3 4 5 9 5s8-2 9-5c-3 1.2-6 1.6-9 1.6S6 16.2 3 15zM12 16.5V3M12 4.5c4 1 5.5 4.5 4.5 8.5H7.5C9 10 9 7 7.5 4.5z" /></svg>
const Quill = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>

function Stat({ label, children, note }) {
  return <div className="nf-stat"><dt>{label}</dt><dd>{children}{note && <small>{note}</small>}</dd></div>
}

// Your own score, beside everyone else's; it opens the form to change it
function MyScore({ mine: { entry, onOpen } }) {
  const { rating } = entry
  return (
    <div className="nf-stat nf-my"><dt>My score</dt><dd>
      <button type="button" onClick={onOpen} aria-label={rating ? `My score: ${rating} out of 10, ${ratingLabel(rating)}. Change it` : 'Give it a score'}>
        <SerpentScore rating={rating} blank="?" /><span>{rating ? ratingLabel(rating) : 'Rate it'}</span>
      </button>
    </dd></div>
  )
}

function ListButton({ mine }) {
  const { state, entry, status, onOpen, onRetry } = mine
  // Still checking your list: "Add" never flashes before your entry arrives
  if (state === 'checking') return <div className="cv-btn nf-wait" role="status" aria-label="Checking your list" />
  if (state === 'failed') return (
    <div className="nf-failed" role="alert"><span>Couldn’t check your list</span><button type="button" className="cv-btn" onClick={onRetry}>Retry</button></div>
  )
  if (state === 'out') return <button type="button" className="cv-btn is-main" onClick={onOpen}>+ Add to My List</button>
  return (
    <button type="button" className="cv-btn nf-mine" style={{ '--sc': status?.color }} onClick={onOpen}>
      <span aria-hidden="true">{status?.rune}</span>{entry.status} · Edit<Quill />
    </button>
  )
}

export default function InfoHero({ view, onTrailer }) {
  const { look, art, cover, badges, title, year, subtitles = [], crowd, numbers = [], genres = [], credits = [], mine, compareTo, storyTo } = view
  const { C, Emblem, Filigree } = look
  // On a phone your score stands beside the poster, in sight at once
  const phone = useMediaQuery('(max-width: 860px)')
  const score = mine.state === 'in' && <MyScore mine={mine} />
  return (
    <header className={`nf-hero${phone && score ? ' has-score' : ''}`}>
      {art?.src && <div className={`nf-art${art.soft ? ' is-soft' : ''}`} aria-hidden="true"><img src={art.src} alt="" /></div>}
      <div className="nf-veil" aria-hidden="true" />
      <Filigree color={C.gold} size={18} opacity={0.65} inset={12} />

      <div className="nf-poster">
        {cover?.src ? <img {...cover} alt={title} /> : <span className="nf-nocover"><Emblem size={44} color={C.textDim} strokeWidth={1.2} /></span>}
        <Filigree color={C.gold} size={14} opacity={0.8} />
      </div>

      {phone && score && <dl className="nf-beside">{score}</dl>}

      <div className="nf-main">
        <ul className="nf-badges">
          {badges.map(b => <li key={b.text} style={b.color ? { '--bc': b.color } : undefined} className={b.live ? 'is-live' : undefined}>{b.text}</li>)}
        </ul>
        <div>
          <h2>{title}{year && <span> ({year})</span>}</h2>
          {[...new Set(subtitles)].filter(s => s.toLowerCase() !== title.toLowerCase()).map((s, i) => <p key={s} className={i ? 'nf-native' : 'nf-alt'}>{s}</p>)}
        </div>
        {((!phone && score) || crowd?.score || numbers.length > 0) && <dl className="nf-stats">
          {!phone && score}
          {crowd?.score && <Stat label={crowd.from} note={crowd.note}><b className="nf-score"><span aria-hidden="true">★</span> {crowd.score}</b><i>/10</i></Stat>}
          {numbers.map(n => <Stat key={n.label} label={n.label}><b>{n.value}</b></Stat>)}
        </dl>}
        {genres.length > 0 && <ul className="nf-genres" aria-label="Genres">{genres.map(g => <li key={g.label}>{g.to ? <Link to={g.to} title={`Find more ${g.label}`}>{g.label}</Link> : <span>{g.label}</span>}</li>)}</ul>}
        {credits.filter(c => c.people.length).map(c => (
          <p key={c.label} className="nf-credit"><span>{c.label}</span>{c.people.map((p, i) => (
            <span key={`${p.name}-${i}`}>{i > 0 && <i aria-hidden="true">·</i>}{p.to ? <Link to={p.to}>{p.name}</Link> : p.name}{p.role && <small> {p.role}</small>}</span>
          ))}</p>
        ))}
        <div className="nf-acts">
          <ListButton mine={mine} />
          {onTrailer && <button type="button" className="cv-btn" onClick={onTrailer}><Play />Trailer</button>}
          <Link className="cv-btn" to={compareTo}><Scales />Compare</Link>
          {storyTo && <Link className="cv-btn" to={storyTo}><Ship />Story map</Link>}
        </div>
      </div>
    </header>
  )
}
