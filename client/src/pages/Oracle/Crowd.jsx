// The fourth tab: your scores beside everyone else's. Which site comes
// closest to your taste, what its ratings mean for you, and where you part.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { REALM_META, entryHref } from '../../components/featureTheme'
import { Card } from '../../components/info/Carving'
import { Cover } from '../../components/SagaShell'
import SerpentScore from '../../components/score/SerpentScore'
import { isTmdbRealm } from '../../utils/tmdbRules'
import { listed } from '../../utils/display'
import { SITES, VIEWS, forYou } from './siteScores'
import { progress } from './progress'
import { MIN_RATED, crowdSentence, fmtScore, plural } from './tasteModel'
import Status from './Status'
import { LOOK } from './look'

const SHOWN = 6
const signed = x => { const r = Math.round(x * 10) / 10; return `${r > 0 ? '+' : r < 0 ? '−' : ''}${fmtScore(Math.abs(r))}` }
const percent = x => `${Math.round(x * 100)}%`
const Mark = ({ site }) => <span className="or-mark">{SITES[site].mark}</span>

export default function Crowd({ crowd, cred, extra, realm }) {
  const how = progress(cred, realm)
  if (!crowd.ready) return (
    <Card look={LOOK} title="You and the crowd" rune="ᚹ">
      {!how.busy && !how.offline && <Status {...how} retry={cred.retry} />}
      <p className="ip-note">{how.busy ? 'Reading community scores…' : how.offline ? 'Community scores need a connection.' : how.bad.length ? 'Too few community scores came through to compare yours with.' : `This needs ${MIN_RATED} rated titles that have a community score.`}</p>
    </Card>
  )
  const { sites, byGenre } = crowd
  return (
    <>
      <Status {...how} retry={cred.retry} />
      {!how.busy && !how.offline && (realm === 'all' || isTmdbRealm(realm)) && <ImdbStatus extra={extra} />}
      <div className="ip-scores or-sums">
        <div><p><b>{percent(crowd.agree)}</b><small>of your scores are within a point of everyone else’s</small></p></div>
        <div><p><b>{signed(crowd.offset)}</b><small>{crowdSentence(crowd.offset)}</small></p></div>
        <div><p><b>{crowd.n}</b><small>titles compared, with {listed(crowd.from.map(s => SITES[s].mark))}</small></p></div>
      </div>
      {sites.length > 0 && <div className="or-trust"><Trust sites={sites} /><Means sites={sites} /></div>}
      <SideBySide key={realm} crowd={crowd} />
      {byGenre.length > 0 && (
        <Card look={LOOK} title="Genres where you differ" rune="ᚷ">
          <ul className="or-lean">
            {byGenre.slice(0, 6).map(g => (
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

function ImdbStatus({ extra: { state, done, total, over, retry } }) {
  if (state === 'loading' && done < total) return <p className="or-status" role="status">Looking up IMDb’s ratings, {done} of {total}</p>
  if (state === 'more') return <p className="or-status" role="status">IMDb’s ratings of {plural(over, 'more title')} will be looked up on your next visit.</p>
  if (state !== 'failed') return null
  return <div className="or-alert" role="alert"><span>Couldn’t look up all of IMDb’s ratings.</span><button type="button" className="ip-btn" onClick={retry}>Try again</button></div>
}

const leans = off => (Math.abs(off) < 0.05 ? 'Level with your scores' : `Rates ${fmtScore(Math.abs(off))} ${off > 0 ? 'higher' : 'lower'} than you`)

function Trust({ sites }) {
  const [best] = sites, many = sites.length > 1, gap = best.gap.toFixed(1)
  return (
    <Card look={LOOK} title={many ? 'Whose ratings to trust' : 'How close it comes'} rune="ᚹ">
      <p className="or-closest"><em>{SITES[best.site].name}</em>{many ? ` comes closest to your taste. It is usually ${gap} away from your own score.` : ` is usually ${gap} away from your own score.`}</p>
      <p className="or-gaps" aria-hidden="true"><span><i>Lower</i><i>You</i><i>Higher</i></span><span>Usual gap</span></p>
      <ol className="or-sites">
        {sites.map(({ site, n, off, gap: away, near }, i) => (
          <li key={site} className={many && !i ? 'is-best' : undefined}>
            <Mark site={site} />
            <span>{many && !i && <small>Closest to you</small>}<b>{leans(off)}</b><small>{plural(n, 'title')} · {percent(near)} within a point</small></span>
            <span className="or-line" aria-hidden="true"><i style={{ left: `${50 + Math.max(-48, Math.min(48, off * 32))}%` }} /></span>
            <b className="or-gap"><span className="score-sr">Usual gap </span>{away.toFixed(1)}</b>
          </li>
        ))}
      </ol>
    </Card>
  )
}

function Means({ sites }) {
  const [tenths, setTenths] = useState(85)
  const step = by => setTenths(t => Math.max(10, Math.min(100, t + by)))
  return (
    <Card look={LOOK} title="What a rating means for you" rune="ᛚ">
      <div className="or-step" role="group" aria-label="A site’s rating">
        <span>When a site says</span>
        <button type="button" onClick={() => step(-1)} disabled={tenths <= 10} aria-label="Lower">−</button>
        <output>{(tenths / 10).toFixed(1)}</output>
        <button type="button" onClick={() => step(1)} disabled={tenths >= 100} aria-label="Higher">+</button>
      </div>
      <ul className="or-means">{sites.map(({ site, off }) => <li key={site}><Mark site={site} /><span>you’d give it about</span><SerpentScore rating={forYou(tenths / 10, off)} /></li>)}</ul>
    </Card>
  )
}

function SideBySide({ crowd: { rows, from } }) {
  const [view, setView] = useState('far'), [all, setAll] = useState(false)
  const many = from.length > 1, views = VIEWS.filter(v => many || v.key !== 'split')
  const { only, order } = views.find(v => v.key === view) || views[0]
  const list = rows.filter(only).sort(order)
  return (
    <Card look={LOOK} title="Every rating side by side" rune="ᚱ">
      <div className="or-views" role="group" aria-label="Show">
        {views.map(v => <button key={v.key} type="button" aria-pressed={v.key === view} onClick={() => { setView(v.key); setAll(false) }}>{v.label}</button>)}
      </div>
      {list.length === 0 ? <p className="ip-note">{view === 'split' ? 'The sites mostly agree on your titles.' : 'Nothing here: you and the crowd mostly agree.'}</p> : (
        <>
          <p className="or-key">The small number is how far a site is above or below your score.{many && ' Gold is the closest.'}</p>
          <table className="or-takes">
            <thead><tr><th scope="col">Title</th>{from.map(s => <th key={s} scope="col">{SITES[s].mark}</th>)}<th scope="col">You</th></tr></thead>
            <tbody>{list.slice(0, all ? undefined : SHOWN).map(r => <Row key={`${r.e.__type}:${r.e._id || r.e.title}`} row={r} from={from} />)}</tbody>
          </table>
          {list.length > SHOWN && <button type="button" className="ip-btn or-all" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `Show all ${list.length}`}</button>}
        </>
      )}
    </Card>
  )
}
function Row({ row: { e, you, scores }, from }) {
  const { accent, sub } = REALM_META[e.__type], href = entryHref(e.__type, e)
  const offs = Object.values(scores).map(s => Math.abs(s - you)), nearest = offs.length > 1 ? Math.min(...offs) : -1
  const what = <><Cover src={e.coverImage} realm={e.__type} /><span><b>{e.title}</b><small><i style={{ color: accent }}>{sub}</i>{e.year ? ` · ${e.year}` : ''}</small></span></>
  return (
    <tr style={{ '--n': offs.length }}>
      <th scope="row">{href ? <Link to={href}>{what}</Link> : <span>{what}</span>}</th>
      {from.map(s => (s in scores
        ? <td key={s} data-site={SITES[s].mark} className={Math.abs(scores[s] - you) === nearest ? 'is-near' : undefined}>{scores[s].toFixed(1)}<small>{Math.abs(scores[s] - you) < 0.05 ? 'same' : signed(scores[s] - you)}</small></td>
        : <td key={s} className="is-none">–</td>))}
      <td className="is-you"><SerpentScore rating={you} /></td>
    </tr>
  )
}
