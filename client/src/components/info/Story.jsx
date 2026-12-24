// The synopsis and tags beside the plain facts
import { useState } from 'react'
import Section from './Section'

const LONG = 700, FEW = 14

export default function Story({ view: { look, synopsis, facts = [], tags } }) {
  const [open, setOpen] = useState(false)
  const [spoilers, setSpoilers] = useState(false)
  const [allTags, setAllTags] = useState(false)
  const shownFacts = facts.filter(f => f && f.value)
  const list = tags?.list || []
  const hidden = list.filter(t => t.spoiler).length
  const visible = list.filter(t => spoilers || !t.spoiler)
  if (!synopsis?.text && !shownFacts.length && !list.length) return null
  const long = synopsis?.text?.length > LONG
  return (
    <div className="nf-two">
      {(synopsis?.text || list.length > 0) && (
        <Section look={look} title="The story" rune="ᚱ">
          {synopsis?.text ? (
            <>
              {synopsis.lang && <p className="nf-note">In the original language: there is no English text yet.</p>}
              <p className={`nf-story${long && !open ? ' is-cut' : ''}`} lang={synopsis.lang}>{synopsis.text}</p>
              {long && <button type="button" className="nf-more" aria-expanded={open} onClick={() => setOpen(o => !o)}>{open ? 'Show less' : 'Read it all'}</button>}
            </>
          ) : <p className="nf-note">No synopsis has been written for this one yet.</p>}
          {list.length > 0 && (
            <div className="nf-tagbox">
              <h4>{tags.label}</h4>
              <ul className="nf-tags">
                {(allTags ? visible : visible.slice(0, FEW)).map(t => <li key={t.name} className={t.spoiler ? 'is-spoiler' : undefined}>{t.name}</li>)}
                {visible.length > FEW && <li className="is-act"><button type="button" aria-expanded={allTags} onClick={() => setAllTags(a => !a)}>{allTags ? 'Fewer' : `${visible.length - FEW} more`}</button></li>}
                {hidden > 0 && <li className="is-act"><button type="button" aria-pressed={spoilers} onClick={() => setSpoilers(s => !s)}>{spoilers ? 'Hide' : 'Show'} {hidden} spoiler{hidden > 1 ? 's' : ''}</button></li>}
              </ul>
            </div>
          )}
        </Section>
      )}
      {shownFacts.length > 0 && (
        <Section look={look} title="At a glance" rune="ᚲ">
          <dl className="nf-facts">{shownFacts.map(f => <div key={f.label}><dt>{f.label}</dt><dd>{f.value}</dd></div>)}</dl>
        </Section>
      )}
    </div>
  )
}
