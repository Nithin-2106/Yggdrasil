// What other sites say, under the scores at the top of a title's page: IMDb,
// and beside it MyDramaList (typed in by you) or Rotten Tomatoes, if either.
import { useEffect, useRef, useState } from 'react'
import { rememberFocus } from '../../utils/rememberFocus'
import ForYou from './ForYou'
import { fetchRatings, readScore, readVotes, useMdl, votesText } from '../../utils/ratings'

const Out = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6" /></svg>
const Mark = ({ children }) => <span className="ip-mark" aria-hidden="true">{children}</span>
const Score = ({ n }) => <b>{n.toFixed(1)}<em> / 10</em></b>

function Cell({ mark, name, children, note, mine, onClick }) {
  const inside = <><Mark>{mark}</Mark><span>{children}<small>{note}</small><ForYou score={mine} /></span></>
  return onClick ? <button type="button" onClick={onClick}>{inside}</button> : <div role="group" aria-label={name}>{inside}</div>
}

function MdlForm({ rating, onSave, onClose }) {
  const [score, setScore] = useState(rating ? rating.score.toFixed(1) : ''), [votes, setVotes] = useState(rating?.votes ? rating.votes.toLocaleString('en') : '')
  const [error, setError] = useState(null), [busy, setBusy] = useState(false)
  const first = useRef(null), second = useRef(null)
  useEffect(() => { first.current.focus(); first.current.select() }, [])

  const send = async next => {
    setBusy(true); setError(null)
    try { await onSave(next) } catch (err) {
      setBusy(false)
      setError({ text: err.response?.data?.message || 'Couldn’t save it. Check your connection and try again.' })
    }
  }
  const submit = e => {
    e.preventDefault()
    if (busy) return
    const s = readScore(score), v = readVotes(votes)
    if (s === null) { setError({ at: 'score', text: 'Type a rating from 1 to 10, like 8.6' }); first.current.focus(); return }
    if (v === null) { setError({ at: 'votes', text: 'Type the votes as a number, like 45,210 or 45k' }); second.current.focus(); return }
    send({ score: s, votes: v })
  }
  const field = (at, set) => ({
    autoComplete: 'off', 'aria-describedby': 'ip-mdl-error', 'aria-invalid': error?.at === at || undefined,
    onChange: e => { set(e.target.value); setError(null) },
  })
  return (
    <form id="ip-mdl" className="ip-mdl-form" onSubmit={submit} noValidate onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
      <label>MDL rating<input ref={first} {...field('score', setScore)} value={score} inputMode="decimal" maxLength={4} placeholder="8.6" /></label>
      <label className="is-votes"><span>Votes <i>(optional)</i></span><input ref={second} {...field('votes', setVotes)} value={votes} maxLength={11} placeholder="45,210" /></label>
      <button className="ip-btn" disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
      {rating && <button type="button" className="ip-mdl-del" disabled={busy} onClick={() => send(null)}>Remove</button>}
      <p id="ip-mdl-error" role="alert">{error?.text}</p>
    </form>
  )
}

/** more: { kind, id, title, beside: 'mdl' | 'rt' | none, whole: a season, which IMDb rates with its series, uid, signIn }; forYou: useForYou.js */
export default function Ratings({ more: { kind, id, title, beside, whole, uid, signIn }, forYou }) {
  const [got, setGot] = useState(null), [tries, setTries] = useState(0), [typing, setTyping] = useState(false)
  const mdl = useMdl(beside === 'mdl' ? uid : null, `${kind}:${id}`), opener = useRef(null)
  useEffect(() => {
    if (!uid) return undefined
    let live = true
    fetchRatings(kind, id).then(r => { if (live) setGot(r) }, () => { if (live) setGot({ state: 'down' }) })
    return () => { live = false }
  }, [uid, kind, id, tries])

  // What a cell says while there is no number to show
  const word = (w, note, onClick) => ({ children: <b className="ip-plain">{w}</b>, note, onClick })
  const cell = (value, show, note, from) => {
    if (!uid) return word('Sign in', `to see ${from}`, signIn)
    if (!got) return word('Looking…', from)
    if (got.state === 'down') return word('Try again', `Couldn’t load ${from}`, () => { setGot(null); setTries(n => n + 1) })
    if (got.state === 'off') return word('Not set up', from)
    return value ? { children: show(value), note: note(value) } : word('No rating', from)
  }
  const { rating } = mdl
  const close = () => { setTyping(false); opener.current?.giveBack() }
  const press = () => {
    if (!uid) signIn()
    else if (mdl.state === 'failed') mdl.retry()
    else if (typing) close()
    else { opener.current = rememberFocus(); setTyping(true) }
  }

  return (
    <div className="ip-more" id="ip-more" aria-live="polite">
      <Cell mark="IMDb" name="IMDb" mine={got?.imdb && forYou('imdb', got.imdb.score)} {...cell(got?.imdb, r => <Score n={r.score} />, r => [r.votes ? votesText(r.votes) : 'IMDb', whole && 'the whole series'].filter(Boolean).join(' · '), 'IMDb')} />
      {beside === 'rt' && <Cell mark="RT" name="Rotten Tomatoes" {...cell(got?.rt != null && { rt: got.rt }, r => <b>{r.rt}%</b>, () => 'Rotten Tomatoes', 'Rotten Tomatoes')} />}
      {beside === 'mdl' && (
        <div className="ip-mdl">
          <button
            type="button" aria-expanded={uid && mdl.state === 'ready' ? typing : undefined} aria-controls={typing ? 'ip-mdl' : undefined} disabled={!!uid && mdl.state === 'loading'}
            aria-label={rating ? `MyDramaList rating: ${rating.score.toFixed(1)} out of 10${rating.votes ? `, ${votesText(rating.votes)}` : ''}, added by you. Change it` : undefined}
            onClick={press}
          >
            <Mark>MDL</Mark>
            {rating
              ? <span><Score n={rating.score} /><small>{rating.votes ? votesText(rating.votes) : 'Added by you'}</small><ForYou score={forYou('mdl', rating.score)} /></span>
              : <span><b className="ip-plain">{uid && mdl.state === 'failed' ? 'Try again' : 'Add rating'}</b><small>{uid && mdl.state === 'failed' ? 'Couldn’t load yours' : 'MyDramaList'}</small></span>}
          </button>
          <a href={`https://mydramalist.com/search?q=${encodeURIComponent(title)}`} target="_blank" rel="noopener noreferrer" aria-label={`Look up ${title} on MyDramaList (opens a new tab)`} title="Open on MDL"><Out /></a>
        </div>
      )}
      {uid && typing && <MdlForm key={uid} rating={rating} onClose={close} onSave={async next => { await mdl.save(next); close() }} />}
    </div>
  )
}
