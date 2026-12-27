// What it is about, its genres and tags; and the plain facts
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card } from './Carving'

const LONG = 430, FEW = 8

const Names = ({ people }) => people.map((p, i) => (
  <span key={`${p.name}-${i}`}>{i > 0 && ', '}{p.to ? <Link to={p.to}>{p.name}</Link> : p.name}{p.role && <small> ({p.role})</small>}</span>
))

function Tags({ list }) {
  const [all, setAll] = useState(false)
  const [spoilers, setSpoilers] = useState(false)
  const hidden = list.filter(t => t.spoiler).length
  const visible = list.filter(t => spoilers || !t.spoiler)
  const shown = all ? visible : visible.slice(0, FEW)
  return (
    <>
      {shown.map((t, i) => <span key={t.name} className={t.spoiler ? 'is-spoiler' : undefined}>{i > 0 && ', '}{t.name}</span>)}
      {visible.length > FEW && <> <button type="button" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? 'Fewer' : `+${visible.length - FEW} more`}</button></>}
      {hidden > 0 && (all || visible.length <= FEW) && <> <button type="button" aria-pressed={spoilers} onClick={() => setSpoilers(s => !s)}>{spoilers ? 'Hide' : 'Show'} {hidden} spoiler{hidden > 1 ? 's' : ''}</button></>}
    </>
  )
}

export function Story({ view: { look, synopsis, genres = [], tags = [] } }) {
  const [open, setOpen] = useState(false)
  const text = synopsis?.text, long = text?.length > LONG
  return (
    <Card look={look} title="Story" rune="ᚱ">
      {synopsis?.lang && <p className="ip-note">In the original language: there is no English text yet.</p>}
      {text ? <p className={`ip-story${long && !open ? ' is-cut' : ''}`} lang={synopsis.lang}>{text}</p> : <p className="ip-note">No synopsis has been written for this one yet.</p>}
      {long && <button type="button" className="ip-link" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Show less' : 'Read more'}</button>}
      {genres.length + tags.length > 0 && (
        <dl className="ip-rows">
          {genres.length > 0 && <div><dt>Genres</dt><dd>{genres.map((g, i) => <span key={g.label}>{i > 0 && ', '}{g.to ? <Link to={g.to} title={`Find more ${g.label}`}>{g.label}</Link> : g.label}</span>)}</dd></div>}
          {tags.length > 0 && <div><dt>Tags</dt><dd><Tags list={tags} /></dd></div>}
        </dl>
      )}
    </Card>
  )
}

/** facts: [{ label, value } or { label, people: [{ name, to, role }] }], empty ones left out */
export function Details({ view: { look, facts } }) {
  const shown = facts.filter(f => f.value || f.people?.length)
  if (!shown.length) return null
  return (
    <Card look={look} title="Details" rune="ᛚ">
      <dl className="ip-facts">{shown.map(f => <div key={f.label}><dt>{f.label}</dt><dd>{f.people ? <Names people={f.people} /> : f.value}</dd></div>)}</dl>
    </Card>
  )
}
