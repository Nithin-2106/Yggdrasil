// The first tab: the rest of the picks, and beside them the same stories told
// in another realm and the genres you have barely tried.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import { REALM_META } from '../../components/featureTheme'
import { Card } from '../../components/info/Carving'
import { Cover } from '../../components/SagaShell'
import { isTmdbRealm } from '../../utils/tmdbRules'
import { blindSpots, fmtScore, plural } from './tasteModel'
import { LOOK } from './look'

export const Star = () => <svg className="pr-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.500l2.900 6.300 6.800.8-5 4.700 1.300 6.800L12 17.700 6 21.100l1.300-6.800-5-4.700 6.800-.8z" /></svg>

export default function Picks({ picks, pick, act, entries, seen, realm, compact }) {
  const page = useMediaQuery('(max-width: 639px)') ? 9 : 15
  const [shown, setShown] = useState({}) // how many, per realm
  const count = shown[realm] || page
  const rest = picks.lined.filter(c => c !== pick)
  const blind = seen.enough ? blindSpots(entries, { prior: seen.mean }) : []
  return (
    <div className="or-cols">
      <Card look={LOOK} title="More from the well" rune="ᛈ">
        {!picks.waiting && picks.failed.length > 0 && (
          <div className="or-alert" role="alert">
            <span>Couldn’t reach {[...new Set(picks.failed.map(r => (isTmdbRealm(r) ? 'TMDB' : 'AniList')))].join(' or ')} for {picks.failed.map(r => REALM_META[r].name).join(' and ')} picks.</span>
            <button type="button" className="ip-btn" onClick={picks.retry}>Try again</button>
          </div>
        )}
        {picks.waiting ? <ul className="or-grid" aria-busy="true" aria-label="Reading your ratings">{Array.from({ length: page }, (_, i) => <li key={i} className="sg-skel or-wait" />)}</ul>
          : rest.length ? <ul className="or-grid">{rest.slice(0, count).map(c => <Pick key={c.key} c={c} showRealm={realm === 'all'} {...act} />)}</ul>
          : !picks.failed.length && <p className="ip-note">{pick ? 'That’s the only one for now. Rate a few more titles and look again.' : picks.seeded ? 'Nothing new right now. Rate a few more titles and look again.' : 'Finish or rate a few titles and your picks appear here.'}</p>}
        {rest.length > count && <div className="ip-foot or-more"><button type="button" className="ip-link" onClick={() => setShown(s => ({ ...s, [realm]: count + page }))}>Show more picks</button></div>}
      </Card>
      {(picks.cross.length > 0 || blind.length > 0) && (
        <div className="or-side">
          {picks.cross.length > 0 && (
            <Card look={LOOK} title="Same story, other realm" rune="ᛞ">
              <ul className="or-list">
                {picks.cross.slice(0, compact ? 5 : 7).map(c => (
                  <li key={c.key} style={{ '--c': REALM_META[c.realm].accent }}>
                    <Link to={c.href} aria-label={`${c.title}, open in ${REALM_META[c.realm].name}`}><Cover src={c.cover} realm={c.realm} /></Link>
                    <p><Link to={c.href} tabIndex={-1}>{c.title}</Link><small>{c.realm === 'manga' ? 'Read it in' : 'Watch it in'} <i>{REALM_META[c.realm].name}</i></small><Problem state={act.added[c.key]} /></p>
                    <Plus c={c} {...act} />
                  </li>
                ))}
              </ul>
            </Card>
          )}
          {blind.length > 0 && (
            <Card look={LOOK} title="Barely explored" rune="ᚱ">
              <ul className="or-list is-blind">
                {blind.map(b => (
                  <li key={`${b.realm}:${b.genre}`} style={{ '--c': REALM_META[b.realm].accent }}>
                    <p>{b.href ? <Link to={b.href} aria-label={`Explore ${b.genre} in ${REALM_META[b.realm].name}`}>{b.genre}</Link> : <b>{b.genre}</b>}<small>Only {plural(b.count, 'title')} in <i>{REALM_META[b.realm].name}</i></small></p>
                    <span><Star />{fmtScore(b.avg)}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}
    </div>
  )
}

const isProblem = s => s && s !== 'busy' && s !== 'ok'
const Problem = ({ state }) => (isProblem(state) ? <small className="or-problem" role="alert">{state}</small> : null)

function Plus({ c, added, onAdd }) {
  const state = added[c.key], plan = REALM_META[c.realm].plan
  if (state === 'ok') return <span className="or-plus is-in" role="status" aria-label={`In ${plan}`}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg></span>
  return (
    <button type="button" className="or-plus" disabled={state === 'busy'} onClick={() => onAdd(c)} aria-label={`Add ${c.title} to ${plan}`} title={plan}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
    </button>
  )
}

function Pick({ c, showRealm, ...act }) {
  const m = REALM_META[c.realm]
  return (
    <li style={{ '--c': m.accent }}>
      <div className="or-art">
        <Link to={c.href} aria-label={`${c.title}, open in ${m.name}`}><Cover src={c.cover} srcSet={c.srcSet} realm={c.realm} />{c.score > 0 && <span className="or-score"><Star />{c.score.toFixed(1)}</span>}</Link>
        <Plus c={c} {...act} />
        {act.added[c.key] !== 'ok' && (
          <button type="button" className="or-hide" onClick={() => act.onHide(c)} aria-label={`Don’t suggest ${c.title} again`} title="Don’t suggest again">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        )}
      </div>
      <Link to={c.href} className="or-name" tabIndex={-1}>{c.title}</Link>
      <small className="is-what">{c.year}{c.year && ' · '}{showRealm ? <i>{c.realm === 'screen' ? c.length : m.sub}</i> : c.length}</small>
      <small className="is-like">Like {c.from}</small>
      <Problem state={act.added[c.key]} />
    </li>
  )
}
