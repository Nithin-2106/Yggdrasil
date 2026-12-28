// The second tab: your genres in the sky and in order, what suits you best,
// and what you go back to.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { REALM_META, entryHref } from '../../components/featureTheme'
import { Card } from '../../components/info/Carving'
import { Cover } from '../../components/SagaShell'
import { MIN_RATED, capitalise, comfortModel, fmtScore, plural, repeatsOf, sweetSpots } from './tasteModel'
import StarMap from './StarMap'
import { starsOf } from './stars'
import { LOOK } from './look'

/** A score as a bar from nothing to ten. */
const Bar = ({ at }) => <span className="or-bar" aria-hidden="true"><i style={{ width: `${Math.max(0, Math.min(100, at * 10))}%` }} /></span>

// In a column, 9.0 lines up with 8.5
const tenth = x => (x >= 9.95 ? '10' : x.toFixed(1))

export default function Taste({ entries, seen, realm, compact }) {
  const [near, setNear] = useState(null)
  if (!seen.enough) return <Card look={LOOK} title="Your taste" rune="ᚷ"><p className="ip-note">Score at least {MIN_RATED} titles and your taste appears here.</p></Card>
  const prior = seen.mean
  const stars = starsOf(entries, prior, realm, compact ? 8 : 11)
  const lit = stars.find(s => s.key === near) || stars.reduce((a, b) => (!a || b.avg > a.avg ? b : a), null)
  const spots = sweetSpots(entries, { prior }).filter(s => s.best)
  const comfort = comfortModel(entries, { prior })
  return (
    <>
      {lit && (
        <Card look={LOOK} title="Your genres" rune="ᚷ">
          <div className="or-genres">
            <StarMap stars={stars} lit={lit} onNear={setNear} prior={prior} realm={realm} compact={compact} />
            <ol className="or-ranks">
              {[...stars].sort((a, b) => b.avg - a.avg || b.n - a.n).map(s => (
                <li key={s.key} className={s === lit ? 'is-lit' : undefined} onPointerEnter={() => setNear(s.key)}>
                  {s.href ? <Link to={s.href} tabIndex={-1}>{s.label}</Link> : <span>{s.label}</span>}
                  <Bar at={s.avg} /><small>{plural(s.n, 'title')}</small><b>{tenth(s.avg)}</b>
                </li>
              ))}
            </ol>
          </div>
        </Card>
      )}
      <Card look={LOOK} title="What suits you best" rune="ᚢ">
        {spots.length ? (
          <ul className="or-spots">
            {spots.map(s => (
              <li key={s.key}>
                <h3>{s.title}</h3>
                <ol>{s.rows.slice(0, 4).map(r => <li key={r.key}><span>{capitalise(r.label)}</span><b>{tenth(r.avg)}</b></li>)}</ol>
              </li>
            ))}
          </ul>
        ) : <p className="ip-note">Rate titles of different lengths and years, two or more of each, to see what suits you.</p>}
      </Card>
      <Card look={LOOK} title="What you return to" rune="ᛖ">
        {comfort.rewatched.length > 0 ? (
          <ul className="or-returns">
            {comfort.rewatched.slice(0, compact ? 6 : 8).map(e => {
              const href = entryHref(e.__type, e), again = repeatsOf(e) === 1 ? 'Once more' : `${repeatsOf(e)} more times`
              return (
                <li key={e._id || e.title} style={{ '--c': REALM_META[e.__type].accent }}>
                  {href ? <Link to={href}><Cover src={e.coverImage} realm={e.__type} /><b>{e.title}</b></Link> : <><Cover src={e.coverImage} realm={e.__type} /><b>{e.title}</b></>}
                  <small>{again}</small>
                </li>
              )
            })}
          </ul>
        ) : <p className="ip-note">Nothing rewatched or reread yet. Log a repeat on a title and it appears here.</p>}
        {comfort.tags.length > 0 && (
          <p className="or-tags">Your best tags {comfort.tags.slice(0, 4).map(t => <span key={t.key}>#{t.label} <b>{fmtScore(t.avg)}</b> <small>{plural(t.n, 'title')}</small></span>)}</p>
        )}
      </Card>
    </>
  )
}
