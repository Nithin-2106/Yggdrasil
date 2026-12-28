// The third and fourth tabs: the people whose work you score highest, and
// where you and everyone else part ways. Both need each title's credits.
import { Link } from 'react-router-dom'
import { REALM_META, entryHref } from '../../components/featureTheme'
import { Card } from '../../components/info/Carving'
import { Cover } from '../../components/SagaShell'
import SerpentScore from '../../components/score/SerpentScore'
import { isTmdbRealm } from '../../utils/tmdbRules'
import { MIN_RATED, creditCoverage, crowdSentence, fmtScore, plural, ratingOf } from './tasteModel'
import { Star } from './Picks'
import { LOOK } from './look'

const SOURCE_NAME = { al: 'AniList', tmdb: 'TMDB' }
const signed = x => { const r = Math.round(x * 10) / 10; return `${r > 0 ? '+' : r < 0 ? '−' : ''}${fmtScore(Math.abs(r))}` }

/** How the reading of the credits is going, for the realms shown. */
function progress(cred, realm) {
  const sources = (realm === 'all' ? ['al', 'tmdb'] : isTmdbRealm(realm) ? ['tmdb'] : ['al']).map(k => ({ name: SOURCE_NAME[k], ...cred[k] }))
  const loading = sources.filter(s => s.state === 'loading')
  return {
    busy: loading.length > 0, done: loading.reduce((n, s) => n + s.done, 0), total: loading.reduce((n, s) => n + s.total, 0),
    offline: sources.some(s => s.state === 'offline'), bad: sources.filter(s => s.state === 'failed' || s.state === 'partial'),
  }
}
function Status({ busy, done, total, offline, bad, retry }) {
  if (busy) return <p className="or-status" role="status">Reading the credits of your rated titles, {done} of {total}</p>
  if (offline) return <p className="or-status" role="status">You’re offline, so this shows only what is already on this device.</p>
  if (!bad.length) return null
  return (
    <div className="or-alert" role="alert">
      <span>Couldn’t read {bad.some(s => s.state === 'partial') ? 'some of the' : 'the'} credits from {bad.map(s => s.name).join(' or ')}.</span>
      <button type="button" className="ip-btn" onClick={retry}>Try again</button>
    </div>
  )
}

export function People({ creators, entries, cred, realm }) {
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

export function Crowd({ crowd, cred, realm }) {
  const how = progress(cred, realm)
  if (!crowd.ready) return (
    <Card look={LOOK} title="You and the crowd" rune="ᚹ">
      {!how.busy && !how.offline && <Status {...how} retry={cred.retry} />}
      <p className="ip-note">{how.busy ? 'Reading community scores…' : how.offline ? 'Community scores need a connection.' : how.bad.length ? 'Too few community scores came through to compare yours with.' : `This needs ${MIN_RATED} rated titles that have a community score.`}</p>
    </Card>
  )
  const up = crowd.above.slice(0, 5), down = crowd.below.slice(0, 5)
  return (
    <>
      <Status {...how} retry={cred.retry} />
      <div className="ip-scores or-sums">
        <div><p><b>{Math.round(crowd.agree * 100)}%</b><small>of your scores are within a point of the crowd’s</small></p></div>
        <div><p><b>{signed(crowd.offset)}</b><small>{crowdSentence(crowd.offset).replace(/ on average/, '')}</small></p></div>
        <div><p><b>{crowd.n}</b><small>titles compared, with AniList’s and TMDB’s scores</small></p></div>
      </div>
      <div className="or-halves">
        <Card look={LOOK} title="You liked these more" rune="ᚹ"><Takes rows={up} none="Nothing scored 1.5 or more above the crowd." /></Card>
        <Card look={LOOK} title="You liked these less" rune="ᚾ"><Takes rows={down} none="Nothing scored 1.5 or more below the crowd." /></Card>
      </div>
      {crowd.byGenre.length > 0 && (
        <Card look={LOOK} title="Genres where you differ" rune="ᚱ">
          <ul className="or-lean">
            {crowd.byGenre.slice(0, 6).map(g => (
              <li key={g.genre}>
                <span>{g.genre}<small>{plural(g.n, 'title')}</small></span>
                <span className="or-scale" aria-hidden="true"><i style={g.offset > 0 ? { left: '50%', width: `${Math.min(50, g.offset * 16)}%` } : { right: '50%', width: `${Math.min(50, -g.offset * 16)}%` }} /></span>
                <b>{signed(g.offset)}</b>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  )
}
function Takes({ rows, none }) {
  if (!rows.length) return <p className="ip-note">{none}</p>
  return (
    <table className="or-takes">
      <thead><tr><th scope="col">Title</th><th scope="col">Crowd</th><th scope="col">You</th></tr></thead>
      <tbody>
        {rows.map(({ e, you, crowd, diff }) => {
          const href = entryHref(e.__type, e), what = <><Cover src={e.coverImage} realm={e.__type} /><span><b>{e.title}</b><small><i style={{ color: REALM_META[e.__type].accent }}>{REALM_META[e.__type].sub}</i>{e.year ? ` · ${e.year}` : ''} · {signed(diff)}</small></span></>
          return <tr key={e._id || e.title}><th scope="row">{href ? <Link to={href}>{what}</Link> : <span>{what}</span>}</th><td><Star />{fmtScore(crowd)}</td><td><SerpentScore rating={you} /></td></tr>
        })}
      </tbody>
    </table>
  )
}
