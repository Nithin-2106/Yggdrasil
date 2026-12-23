// What your scores say about you: the people you trust, where you and the
// crowd part ways, what suits you best, what you return to, and what you
// have barely tried.
import { Link } from 'react-router-dom'
import { REALM_META, entryHref } from '../../components/featureTheme'
import { isTmdbRealm } from '../../utils/tmdbRules'
import { Cover } from '../../components/SagaShell'
import {
  MIN_RATED, blindSpots, blindSpotSentence, capitalise, comfortModel, creditCoverage, crowdSentence, fmtScore,
  genreCrowdSentence, plural, ratingOf, repeatsOf, sweetSpots, tagSentence,
} from './tasteModel'

const sourcesOf = realm => (realm === 'all' ? ['al', 'tmdb'] : isTmdbRealm(realm) ? ['tmdb'] : ['al'])
const SOURCE_NAME = { al: 'AniList', tmdb: 'TMDB' }

function Name({ e }) {
  const href = entryHref(e.__type, e)
  return href ? <Link to={href} className="or-name">{e.title}</Link> : <strong className="or-name">{e.title}</strong>
}

function Section({ id, title, note, className = '', children }) {
  return (
    <section className={className} aria-labelledby={id}>
      <header className="or-head"><h2 id={id}>{title}</h2>{note && <p>{note}</p>}</header>
      {children}
    </section>
  )
}

// ── creators ────────────────────────────────────────────────────────────────
function Makers({ title, rows, empty }) {
  const [best, ...others] = rows
  const named = r => (r.href ? <Link to={r.href}>{r.label}</Link> : r.label)
  return (
    <div className="or-makers">
      <h3>{title}</h3>
      {best ? (
        <>
          <div className="or-best">
            <div className="or-fan" aria-hidden="true">
              {[...best.entries].sort((a, b) => ratingOf(b) - ratingOf(a)).slice(0, 4).map(e => <Cover key={e._id || e.title} src={e.coverImage} realm={e.__type} />)}
            </div>
            <p className="or-best-name">{named(best)}</p>
            <p>You average <b>{fmtScore(best.avg)}</b> across {plural(best.n, 'title')}{best.role && !best.role.startsWith('as ') ? ` (${best.role.toLowerCase()})` : ''}.</p>
          </div>
          <ol start={2}>
            {others.slice(0, 4).map(r => <li key={r.key}><span>{named(r)}</span><small>{plural(r.n, 'title')}</small><b>{fmtScore(r.avg)}</b></li>)}
          </ol>
        </>
      ) : <p className="sg-note">{empty}</p>}
    </div>
  )
}

// ── you and the crowd ───────────────────────────────────────────────────────
function Takes({ rows, from }) {
  const at = v => `${((v - from) / (10 - from)) * 100}%`
  return (
    <ul className="or-takes">
      {rows.map(({ e, you, crowd }) => (
        <li key={e._id || e.title} style={{ '--c': REALM_META[e.__type].accent }}>
          <Cover src={e.coverImage} realm={e.__type} />
          <div>
            <Name e={e} />
            <span className="sg-sr">You gave it {fmtScore(you)}, the crowd {fmtScore(crowd)}.</span>
            <div className="or-track" aria-hidden="true">
              <i style={{ left: at(Math.min(you, crowd)), right: `calc(100% - ${at(Math.max(you, crowd))})` }} />
              <span className="is-crowd" style={{ left: at(crowd) }}><em>{fmtScore(crowd)}</em></span>
              <span className="is-you" style={{ left: at(you) }}><em>{fmtScore(you)}</em></span>
            </div>
          </div>
        </li>
      ))}
    </ul>
  )
}

export default function Reading({ entries, overview, creators, crowd, credits, status, realm, onRetryCredits }) {
  const prior = overview.mean
  const spots = sweetSpots(entries, { prior }).filter(s => s.best)
  const comfort = comfortModel(entries, { prior })
  const blind = blindSpots(entries, { prior })
  const coverage = creditCoverage(entries, credits)

  const sources = sourcesOf(realm).map(k => ({ name: SOURCE_NAME[k], ...status[k] }))
  const loading = sources.filter(s => s.state === 'loading')
  const offline = sources.some(s => s.state === 'offline')
  const bad = sources.filter(s => s.state === 'failed' || s.state === 'partial')
  const busy = loading.length > 0
  const nobody = what => (busy ? 'Reading the credits…' : offline && !coverage.have ? 'This needs a connection.' : what)

  const takes = crowd.ready ? [...crowd.above.slice(0, 3), ...crowd.below.slice(0, 3).reverse()] : []
  const from = Math.max(0, Math.floor(Math.min(9, ...takes.flatMap(t => [t.you, t.crowd]))) - 1)

  return (
    <>
      <Section id="or-makers" title="The ones you trust" note={`Ranked by your scores, from people with two or more titles you rated.`}>
        {busy && <p className="or-status" role="status">Reading the credits of your rated titles, {loading.reduce((n, s) => n + s.done, 0)} of {loading.reduce((n, s) => n + s.total, 0)}</p>}
        {!busy && offline && <p className="or-status" role="status">You’re offline, so this shows only the credits already on this device.</p>}
        {!busy && !offline && bad.length > 0 && (
          <div className="sg-alert" role="alert">
            <span>Couldn’t read {bad.some(s => s.state === 'partial') ? 'some of the' : 'the'} credits from {bad.map(s => s.name).join(' or ')}.</span>
            <button type="button" className="sg-btn" onClick={onRetryCredits}>Try again</button>
          </div>
        )}
        <div className="or-cols">
          {(realm === 'all' || realm === 'anime') && <Makers title="Studios" rows={creators.studios} empty={nobody('No studio has two anime you rated yet.')} />}
          <Makers title={realm === 'manga' ? 'Authors and artists' : 'Directors and writers'} rows={creators.makers} empty={nobody('No one has two titles you rated yet.')} />
          {(realm === 'all' || isTmdbRealm(realm)) && <Makers title="Actors" rows={creators.cast} empty={nobody('No lead actor has two titles you rated yet.')} />}
        </div>
      </Section>

      <Section id="or-crowd" title="You and the crowd" note={crowd.ready ? crowdSentence(crowd.offset) : undefined}>
        {crowd.ready ? (
          <div className="or-crowd">
            {takes.length > 0 ? (
              <div>
                <p className="or-key" aria-hidden="true"><span className="is-you">You</span><span className="is-crowd">The crowd</span></p>
                <Takes rows={takes} from={from} />
              </div>
            ) : <p className="sg-note">You haven’t scored anything 1.5 or more away from the crowd.</p>}
            <div className="or-aside">
              <p className="or-big">{Math.round(crowd.agree * 100)}%</p>
              <p>of your scores land within a point of the crowd, over {plural(crowd.n, 'title')}.</p>
              {crowd.byGenre.length > 0 && <ul>{crowd.byGenre.slice(0, 3).map(g => <li key={g.genre}>{genreCrowdSentence(g)}</li>)}</ul>}
            </div>
          </div>
        ) : <p className="sg-note">{busy ? 'Reading community scores…' : offline ? 'Community scores need a connection.' : `This needs ${MIN_RATED} rated titles that have a community score.`}</p>}
      </Section>

      <Section id="or-spots" title="What suits you best">
        {spots.length ? (
          <ul className="or-spots">
            {spots.map(s => (
              <li key={s.key}>
                <h3>{s.title}</h3>
                <ol>{s.rows.slice(0, 4).map(r => <li key={r.key}><span>{capitalise(r.label)}</span><b>{fmtScore(r.avg)}</b></li>)}</ol>
              </li>
            ))}
          </ul>
        ) : <p className="sg-note">Rate titles of different lengths and years, two or more of each, to see what suits you.</p>}
      </Section>

      <div className="or-pair">
        <Section id="or-return" title="What you return to">
          {comfort.rewatched.length > 0 ? (
            <ul className="or-returns">
              {comfort.rewatched.slice(0, 4).map(e => (
                <li key={e._id || e.title}><Cover src={e.coverImage} realm={e.__type} /><Name e={e} /><p>{repeatsOf(e) === 1 ? 'Once more' : `${repeatsOf(e)} more times`}</p></li>
              ))}
            </ul>
          ) : <p className="sg-note">Nothing rewatched or reread yet. Log a repeat on a title and it appears here.</p>}
          {comfort.tags.length > 0 && <ul className="or-said">{comfort.tags.slice(0, 3).map(t => <li key={t.key}>{tagSentence(t)}</li>)}</ul>}
        </Section>
        <Section id="or-blind" title="Barely explored">
          {blind.length ? (
            <ul className="or-blind">
              {blind.map(b => (
                <li key={`${b.realm}:${b.genre}`} style={{ '--c': REALM_META[b.realm].accent }}>
                  <p>{blindSpotSentence(b)}</p>
                  {b.href && <Link className="sg-btn" to={b.href}>Explore {b.genre}</Link>}
                </li>
              ))}
            </ul>
          ) : <p className="sg-note">No hidden favourites: the genres you score highly are ones you already know well.</p>}
        </Section>
      </div>
    </>
  )
}
