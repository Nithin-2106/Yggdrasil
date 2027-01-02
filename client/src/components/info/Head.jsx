// The top of a title's page: its names, everyone's score beside yours, and
// what you can do with it
import { useState } from 'react'
import { Link } from 'react-router-dom'
import SerpentScore from '../score/SerpentScore'
import { ratingLabel } from '../../utils/display'
import ForYou from './ForYou'
import Ratings from './Ratings'

const icon = d => () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
const Play = icon('M8 5.5v13l11-6.5z')
const Scales = icon('M12 4v16M8 20h8M5 7h14M5 7l-3 7a3.2 3.2 0 0 0 6 0zM19 7l-3 7a3.2 3.2 0 0 0 6 0z')
const Ship = icon('M3 15c1 3 4 5 9 5s8-2 9-5c-3 1.2-6 1.6-9 1.6S6 16.2 3 15zM12 16.5V3M12 4.5c4 1 5.5 4.5 4.5 8.5H7.5C9 10 9 7 7.5 4.5z')
const Quill = icon('M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4')
const Star = ({ blank }) => <svg className={`ip-star${blank ? ' is-blank' : ''}`} viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.5l-6 3.3 1.3-6.7-5-4.6 6.8-.8z" /></svg>

export function Title({ view: { title, subtitles = [], meta, accent } }) {
  const names = [...new Set(subtitles)].filter(s => s && s.toLowerCase() !== title.toLowerCase())
  return (
    <div className="ip-title">
      <h1 className={title.length > 24 ? 'is-long' : undefined}>{title}</h1>
      {names.map(s => <p key={s} className="ip-native">{s}</p>)}
      <ul className="ip-meta" style={{ '--ip-tc': accent }}>
        {meta.filter(Boolean).map(m => <li key={m.text || m}>{m.live ? <span className="is-live">{m.text}</span> : m}</li>)}
      </ul>
      <div className="ip-rule" aria-hidden="true" />
    </div>
  )
}

const short = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 0 })

/** crowd: { from, score, votes }; forYou(site, score): see ForYou; your score opens the form to change it; `more` (Ratings.jsx) opens below */
export function Scores({ crowd, more, forYou, mine: { state, entry, onOpen }, phone }) {
  const [open, setOpen] = useState(false)
  const { from, score, votes } = crowd, rating = state === 'in' && entry.rating
  const count = votes > 0 && (phone && votes > (more ? 9999 : 99999) ? short.format(votes) : votes.toLocaleString())
  const crowds = (
    <>
      <Star blank={!score} />
      <span>{score ? <b>{score}<em> / 10</em></b> : <b className="ip-word">No score yet</b>}<small>{[from, count && `${count} ${votes === 1 ? 'vote' : 'votes'}`].filter(Boolean).join(' · ')}</small><ForYou score={forYou(from === 'AniList' ? 'al' : 'tmdb', score)} /></span>
    </>
  )
  return (
    <div className={`ip-scores${more ? ' has-more' : ''}`}>
      {more
        ? (
          <button type="button" aria-expanded={open} aria-controls={open ? 'ip-more' : undefined} title="Other ratings" onClick={() => setOpen(o => !o)}>
            {crowds}
            <svg className="yf-i ip-chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" /></svg>
          </button>
        )
        : <div>{crowds}</div>}
      <button type="button" onClick={onOpen} disabled={state === 'checking' || state === 'failed'} aria-label={rating ? `My score: ${rating} out of 10, ${ratingLabel(rating)}. Change it` : 'Give it a score'}>
        <SerpentScore rating={rating} blank="?" />
        <span><b className="ip-word">{rating ? ratingLabel(rating) : 'Not rated'}</b><small>My score</small></span>
      </button>
      {more && open && <Ratings more={more} forYou={forYou} />}
    </div>
  )
}

function ListButton({ mine: { state, entry, onOpen, onRetry } }) {
  // Still checking your list: "Add" never flashes before your entry arrives
  if (state === 'checking') return <div className="ip-btn is-main is-wait" role="status" aria-label="Checking your list" />
  if (state === 'failed') return <div className="ip-failed" role="alert">Couldn’t check your list<button type="button" className="ip-btn" onClick={onRetry}>Try again</button></div>
  if (state === 'out') return <button type="button" className="ip-btn is-main" onClick={onOpen}>+ Add to My List</button>
  return <button type="button" className="ip-btn is-main" onClick={onOpen} aria-label={`${entry.status} · Edit my entry`}><Quill />Edit my entry</button>
}

export function Acts({ view: { mine, compareTo, storyTo }, onTrailer }) {
  return (
    <div className="ip-acts">
      <ListButton mine={mine} />
      <div>
        {onTrailer && <button type="button" className="ip-btn is-small" onClick={onTrailer}><Play />Trailer</button>}
        {storyTo && <Link className="ip-btn is-small" to={storyTo}><Ship />Story map</Link>}
        <Link className="ip-btn is-small" to={compareTo}><Scales />Compare</Link>
      </div>
    </div>
  )
}
