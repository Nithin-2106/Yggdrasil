import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { infoHref } from '../../components/featureTheme'
import { isoDay } from '../../utils/releaseDates'
import { yearOf } from './model'
import { realmOf } from './people'
import { BACK, CROSS, Ico, ON, Poster, calm } from './parts'

const standing = t => {
  if (t.status === 'Completed') return t.my ? `★ ${t.my.toFixed(1)}` : 'Finished'
  if (t.status) return t.status.startsWith('Plan') ? 'Planned' : t.status
  return t.d > isoDay() ? 'Coming' : t.film ? 'Film' : 'Series'
}

/** Their films and series from first to newest; the ones you finished are lit. */
export default function Journey({ titles, hidden = [], onHide }) {
  const road = useRef(null), [editing, setEditing] = useState(false)
  const list = titles.filter(t => !hidden.includes(t.k)), done = list.filter(t => t.status === 'Completed').length
  const away = titles.length - list.length
  const go = n => road.current.scrollBy({ left: n * road.current.clientWidth * .8, behavior: calm() })
  if (!titles.length) return null
  return (
    <section className="lg-journey" aria-label="Journey">
      <header>
        <h3>Journey</h3><small><b>{done}</b> of {list.length} finished</small>
        <span>
          {away > 0 && editing && <button type="button" className="ip-link" onClick={() => onHide(null)}>Show {away} hidden</button>}
          <button type="button" className="ip-link" aria-pressed={editing} onClick={() => setEditing(v => !v)}>{editing ? 'Done' : 'Hide titles'}</button>
          <button type="button" className="lg-x" aria-label="Earlier titles" onClick={() => go(-1)}><Ico d={BACK} /></button>
          <button type="button" className="lg-x" aria-label="Later titles" onClick={() => go(1)}><Ico d={ON} /></button>
        </span>
      </header>
      <ol ref={road} tabIndex={0} aria-label="Their films and series, first to newest">
        {list.map((t, i) => {
          const to = !editing && infoHref(t.realm || realmOf(t), t.id, t.film ? 'movie' : 'tv'), Box = to ? Link : 'span'
          return (
            <li key={t.k} className={t.status === 'Completed' ? 'is-done' : t.status?.startsWith('Plan') ? 'is-plan' : ''}>
              <time>{yearOf(t) !== yearOf(list[i - 1] || { d: '' }) ? yearOf(t) : ''}</time><i aria-hidden="true" />
              <Box {...(to && { to })} className="lg-stop"><Poster t={t} />{!editing && <b title={t.t}>{t.t}</b>}</Box>
              {editing && <><button type="button" className="lg-hide" aria-label={`Hide ${t.t}`} onClick={() => onHide(t)}><Ico d={CROSS} /></button><b>{t.t}</b></>}
              <small>{standing(t)}</small>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
