// The third tab: the people whose work you score highest. It needs each
// title's credits.
import { Link } from 'react-router-dom'
import { Card } from '../../components/info/Carving'
import { Cover } from '../../components/SagaShell'
import SerpentScore from '../../components/score/SerpentScore'
import { isTmdbRealm } from '../../utils/tmdbRules'
import { creditCoverage, plural, ratingOf } from './tasteModel'
import { progress } from './progress'
import Status from './Status'
import { LOOK } from './look'

export default function People({ creators, entries, cred, realm }) {
  const how = progress(cred, realm), covered = creditCoverage(entries, cred.credits)
  const nobody = what => (how.busy ? 'Reading the credits…' : how.offline && !covered ? 'This needs a connection.' : what)
  const groups = [
    (realm === 'all' || realm === 'anime') && ['Studios', 'ᛒ', creators.studios, 'No studio has two anime you rated yet.'],
    [realm === 'manga' ? 'Authors and artists' : 'Directors and writers', 'ᚨ', creators.makers, 'No one has two titles you rated yet.'],
    (realm === 'all' || isTmdbRealm(realm)) && ['Actors', 'ᛗ', creators.cast, 'No lead actor has two titles you rated yet.'],
  ].filter(Boolean)
  return (
    <>
      <Status {...how} retry={cred.retry} />
      <div className={`or-people is-${groups.length}`}>
        {groups.map(([title, rune, rows, empty]) => (
          <Card key={title} look={LOOK} title={title} rune={rune}>
            {rows.length ? <ol className="or-folk">{rows.slice(0, 5).map((r, i) => <Person key={r.key} r={r} first={!i} />)}</ol> : <p className="ip-note">{nobody(empty)}</p>}
          </Card>
        ))}
      </div>
      <p className="or-aside">Ranked by your scores, from people with two or more titles you rated.</p>
    </>
  )
}
function Person({ r, first }) {
  const role = r.role && !r.role.startsWith('as ') ? `${r.role} · ` : ''
  return (
    <li className={first ? 'is-first' : undefined}>
      {first && <div className="or-fan" aria-hidden="true">{[...r.entries].sort((a, b) => ratingOf(b) - ratingOf(a)).slice(0, 4).map(e => <Cover key={e._id || e.title} src={e.coverImage} realm={e.__type} />)}</div>}
      <p>{r.href ? <Link to={r.href}>{r.label}</Link> : <b>{r.label}</b>}<small>{role}{plural(r.n, 'title')}</small></p>
      <SerpentScore rating={Math.round(r.avg * 10) / 10} />
    </li>
  )
}
