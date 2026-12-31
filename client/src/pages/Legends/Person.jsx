import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Card, Doorway } from '../../components/info/Carving'
import SerpentScore from '../../components/score/SerpentScore'
import { infoHref } from '../../components/featureTheme'
import { personHref } from '../../components/legends/personHref'
import { addToPlan } from '../../utils/quickAdd'
import { tmdbPosterProps } from '../../utils/display'
import { LOOK, useHall } from './look'
import { birthday, count, day, journeyOf, nextFor, what } from './model'
import { asItem, realmOf } from './people'
import { titlesFor } from './epithets'
import Journey from './Journey'
import PhotoPicker from './PhotoPicker'
import { Dlg, Ico, PLUS, Poster, TICK } from './parts'

const LONGEST = 36
/** Ready-made titles, each from one of their roles, or your own words. */
function TitlePicker({ id, value, saved, ours, onPick, close }) {
  const [own, setOwn] = useState(ours.some(([t]) => t === value) ? '' : value)
  const take = t => { if (t !== saved) onPick(t); close() } // (one the page picked itself can be kept)
  return (
    <Dlg title={`A title for ${useHall().name(id)}`} close={close}>
      {ours.length > 0 && <ul className="lg-titles">{ours.map(([t, role]) => <li key={t}><button type="button" aria-pressed={t === value} onClick={() => take(t)}><b>{t}</b><small>For {role}</small>{t === value && <Ico d={TICK} />}</button></li>)}</ul>}
      <form className="lg-line" onSubmit={e => { e.preventDefault(); if (own.trim()) take(own.trim()) }}>
        <label><span>{ours.length ? 'Or write your own' : 'Write your own'}</span><input value={own} maxLength={LONGEST} placeholder={`Up to ${LONGEST} letters`} onChange={e => setOwn(e.target.value)} /></label>
        <button type="submit" className="ip-btn" disabled={!own.trim()}>Use it</button>
      </form>
      {value && <button type="button" className="ip-link" onClick={() => take('')}>Show no title</button>}
    </Dlg>
  )
}

/** One line about them, kept a moment after you stop writing. */
function Note({ value, onSave }) {
  const [text, setText] = useState(value), timer = useRef(0), late = useRef(null)
  const send = useRef(onSave)
  useEffect(() => { send.current = onSave })
  const flush = () => { clearTimeout(timer.current); if (late.current != null) { send.current(late.current); late.current = null } }
  useEffect(() => flush, []) // leaving keeps it, too
  return (
    <label className="lg-note"><span>Why you love them</span>
      <input value={text} maxLength={120} placeholder="One line, just for you" onBlur={flush}
        onChange={e => { const v = e.target.value; setText(v); late.current = v.trim(); clearTimeout(timer.current); timer.current = setTimeout(flush, 900) }} />
    </label>
  )
}

function Next({ person, mine, kept, onKept, say }) {
  const [busy, setBusy] = useState(''), list = nextFor(person, mine, kept)
  const plan = async t => {
    if (busy) return
    setBusy(t.k); onKept(t.k)
    try { await addToPlan(realmOf(t), asItem(t), { kind: t.film ? 'movie' : 'tv' }) } catch (err) { say(err.message) } finally { setBusy('') }
  }
  if (!list.length) return <p className="ip-note">You’ve already seen or planned everything well known.</p>
  return (
    <ul className="lg-rows">
      {list.map(t => {
        const to = infoHref(realmOf(t), t.id, t.film ? 'movie' : 'tv')
        return (
          <li className="lg-row" key={t.k}>
            <Link to={to} tabIndex={-1} aria-hidden="true"><Poster t={t} /></Link>
            <p><Link to={to}><b>{t.t}</b></Link><small>{what(t)}<em>★ {t.s.toFixed(1)}</em></small></p>
            {t.status ? <Link to={to} className="lg-plan is-on" aria-label={`${t.t} is in your plan`}><Ico d={TICK} /></Link>
              : <button type="button" className="lg-plan" disabled={!!busy} aria-label={`Plan to watch ${t.t}`} onClick={() => plan(t)}><Ico d={PLUS} /></button>}
          </li>
        )
      })}
    </ul>
  )
}

const born = from => from.split(',').map(s => s.trim()).filter(Boolean).slice(-2).join(', ')

/**
 * person: TMDB's record, or undefined; lost: it couldn't be loaded; own: what
 * you keep of them; rank: their seat, none on the bench.
 */
export default function Person({ id, listKey, person, lost, onRetry, own = {}, rank, mine, kept, onKept, onSet, onPhoto, onHide, onBench, onSeat, onDrop, say }) {
  const hall = useHall(), a = hall.about(id), b = birthday(person), title = hall.title(id)
  const [choosing, setChoosing] = useState(false), [open, setOpen] = useState('')
  const role = a.done.find(t => t.k === own.best) || a.done[0]
  const journey = useMemo(() => (person ? journeyOf(person, mine) : []), [person, mine])
  const facts = person ? [
    b && ['Age', b.age], b && ['Birthday', b.days ? b.date : `${b.date}, today`],
    person.died && person.born && ['Born', day(person.born)], person.died && ['Died', day(person.died)],
    person.from && ['From', born(person.from)],
  ].filter(Boolean) : []
  const page = personHref(listKey, id)
  return (
    <Card look={LOOK} title={hall.name(id)} rune="ᛗ" aside={person?.aka} end={<span className="lg-rank">{rank ? <>No. <b>{rank}</b></> : 'On the bench'}</span>}>
      <div className="lg-person">
        <div className="lg-portrait"><Doorway look={LOOK} cover={hall.photo(id) ? tmdbPosterProps(hall.photo(id), '220px') : null} title={hall.name(id)} /><button type="button" className="ip-link" onClick={() => setOpen('photo')}>Change photo</button></div>
        <div className="lg-know">
          {rank <= 3 && <div className="lg-epithet"><q>{title || 'No title yet'}</q><button type="button" className="ip-link" onClick={() => setOpen('title')}>{title ? 'Change title' : 'Choose a title'}</button></div>}
          {facts.length > 0 && <dl>{facts.map(([w, v]) => <div key={w}><dt>{w}</dt><dd>{v}</dd></div>)}</dl>}
          <div className="lg-so"><SerpentScore rating={a.avg ? Math.round(a.avg * 10) / 10 : 0} blank="–" /><p><b>{count(a.done.length, 'title')} finished</b><small>{a.planned.length ? `${a.planned.length} planned · ` : ''}{a.avg ? 'your average score' : 'nothing scored yet'}</small></p></div>
          {role && (
            <div className="lg-best">
              <h3>Best role</h3>
              <div className="lg-row"><Poster t={role} /><p><b>{role.t}</b><small>{role.role ? `as ${role.role}` : what(role)}</small>{role.my > 0 && <small className="is-gold">You gave it {role.my}</small>}</p>
                {a.done.length > 1 && <button type="button" className="ip-link" aria-expanded={choosing} onClick={() => setChoosing(v => !v)}>{choosing ? 'Close' : 'Change'}</button>}</div>
              {choosing && <ul className="lg-choose">{a.done.slice(0, 16).map(t => <li key={t.k}><button type="button" aria-pressed={t === role} title={t.t} aria-label={t.t} onClick={() => { if (t !== role) onSet({ best: t.k }); setChoosing(false) }}><Poster t={t} /></button></li>)}</ul>}
            </div>
          )}
          <Note value={own.note || ''} onSave={note => onSet({ note })} />
          <div className="lg-acts">
            <Link className="ip-btn" to={page}>Open their page</Link>
            {rank ? <button type="button" className="ip-btn" onClick={onBench}>Move to the bench</button> : <><button type="button" className="ip-btn" onClick={onSeat}>Give a seat</button><button type="button" className="ip-btn" onClick={onDrop}>Remove</button></>}
          </div>
        </div>
        <div className="lg-next">
          <h3>Watch next</h3>
          {person ? <Next person={person} mine={mine} kept={kept} onKept={onKept} say={say} />
            : lost ? <p className="ip-note">Their films and series couldn’t be loaded. <button type="button" className="ip-link" onClick={onRetry}>Try again</button></p>
            : <p className="ip-note" role="status">Looking through their work…</p>}
        </div>
        <Journey titles={journey} hidden={own.hidden} onHide={onHide} />
      </div>
      {open === 'title' && <TitlePicker id={id} value={title} saved={own.title} ours={titlesFor(id, a.done.length ? a.done : person?.titles)} onPick={t => onSet({ title: t })} close={() => setOpen('')} />}
      {open === 'photo' && <PhotoPicker id={id} person={person} onPick={onPhoto} close={() => setOpen('')} />}
    </Card>
  )
}
