// Compare, the same page in every realm (?page=Compare&ids=…): choose up to
// three titles, say what matters most, and get one to start with, why, and
// when another would suit you better. decide.js does the weighing.
//
//   realm, look    the realm's key, colours and ornaments (its look.js)
//   finder, adult  the Search page's finder, for picking titles
//   entries        your list, or null when signed out or still loading
//   signedIn
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { usePageTitle } from '../../hooks/usePageTitle'
import { COMPARE_MAX, compareToken, fetchCompare, parseCompareIds, writeCompareSet } from '../../utils/compare'
import { addToPlan, startEntry } from '../../utils/quickAdd'
import { listed } from '../../utils/display'
import { radioKeys } from '../../utils/radioKeys'
import { REALM_META, infoHref, themeVars } from '../featureTheme'
import SerpentScore from '../score/SerpentScore'
import { decide, differences, fromPlan, indexList, keyOf, MOODS } from './decide'
import TitlePicker from './TitlePicker'
import '../carved.css'
import '../Features.css'
import './Compare.css'

const NONE = []
const Cross = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
const Check = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
const Mind = () => <svg className="yf-i" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v8.500M12 18.500v.2" /></svg>
const Star = () => <svg className="cp-star" viewBox="0 0 24 24" role="img" aria-label="Best of these"><path d="M12 2l2.400 7.600L22 12l-7.600 2.400L12 22l-2.400-7.600L2 12l7.600-2.400z" /></svg>

function Cover({ t, look: { C, Emblem } }) {
  return t.cover ? <img src={t.cover} alt="" decoding="async" /> : <span className="cp-blank"><Emblem size={34} color={C.gold} strokeWidth={1} /></span>
}

export default function ComparePage({ realm, look, finder, adult = false, entries, signedIn }) {
  const meta = REALM_META[realm], manga = realm === 'manga'
  usePageTitle(`Compare · ${meta.name}`)
  const { C, RuneStone, KnotRule } = look
  const [params, setParams] = useSearchParams()
  const items = useMemo(() => parseCompareIds(realm, params.get('ids')), [realm, params])
  const tokens = items.map(i => compareToken(realm, i.id, i.kind)).join(',')
  const [facts, setFacts] = useState({}) // "kind:id" → title, kept as others come and go
  const [mood, setMood] = useState('taste')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => { writeCompareSet(realm, items) }, [realm, tokens]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    let live = true
    if (items.length) fetchCompare(realm, items).then(ts => { if (live) setFacts(f => ({ ...f, ...Object.fromEntries(ts.map(t => [keyOf(t), t])) })) })
    return () => { live = false }
  }, [realm, tokens, attempt]) // eslint-disable-line react-hooks/exhaustive-deps

  // Quick clicks before the address catches up build on the set last written
  const latest = useRef(items)
  useEffect(() => { latest.current = items }, [items])
  const setItems = next => {
    latest.current = next
    setParams(prev => {
      const p = new URLSearchParams(prev)
      if (next.length) p.set('ids', next.map(i => compareToken(realm, i.id, i.kind)).join(',')); else p.delete('ids')
      return p
    }, { replace: true })
  }
  const add = (...more) => {
    const fresh = more.filter((m, i) => !latest.current.some(o => keyOf(o) === keyOf(m)) && more.findIndex(o => keyOf(o) === keyOf(m)) === i)
    setItems([...latest.current, ...fresh.map(({ id, kind }) => ({ id: String(id), kind }))].slice(0, COMPARE_MAX))
  }
  // The button pressed goes away with its title, so the keyboard carries on from
  // the search field, or the heading once the comparison is full. A tap or click
  // moves nothing: on a phone that would bring the keyboard up.
  const page = useRef(null)
  const carryOn = e => { if (e?.detail === 0) setTimeout(() => (page.current?.querySelector('.cp-field input') || page.current?.querySelector('#cp-h'))?.focus()) }
  const pick = (item, e) => { add(item); carryOn(e) }
  const remove = (item, e) => { setItems(latest.current.filter(o => keyOf(o) !== keyOf(item))); carryOn(e) }

  const mine = entries || NONE
  const titles = useMemo(() => items.map(i => facts[keyOf(i)]).filter(Boolean), [items, facts])
  const ruling = useMemo(() => decide(titles, { realm, entries: mine, mood }), [titles, realm, mine, mood])
  const planned = useMemo(() => fromPlan(mine, { realm, plan: meta.plan, taken: items }), [mine, realm, meta, items])
  const taken = useMemo(() => new Set(items.map(keyOf)), [items])
  const owned = useMemo(() => new Set(indexList(mine, realm).keys()), [mine, realm])
  const free = COMPARE_MAX - items.length
  const waiting = titles.length < items.length
  const { cards, best, close, seen, personal } = ruling
  const verb = manga ? 'Read' : 'Watch'

  return (
    <section ref={page} className="yf cp" style={themeVars(C)} aria-labelledby="cp-h">
      <header className="cp-top">
        <h2 id="cp-h" className="cv-head" tabIndex={-1}>{items.length > 1 ? 'Which one first?' : `Can’t decide what to ${verb.toLowerCase()}?`}</h2>
        <p>{items.length > 1 ? 'Say what matters most, and here is the one to start with.' : 'Put two or three titles side by side. You’ll get one to start with, and the reasons why.'}</p>
      </header>

      <ul className="cp-slots">
        {items.map(i => {
          const t = facts[keyOf(i)]
          return (
            <li key={keyOf(i)} className={`cp-slot${best && t === best.t ? ' is-best' : ''}`}>
              {!t ? <span className="cp-wait" /> : t.error ? <span className="cp-blank" /> : <Cover t={t} look={look} />}
              <span className="cp-slot-name">
                {!t ? 'Loading…' : t.error ? <>Couldn’t load this title. <button type="button" onClick={() => { setFacts(f => ({ ...f, [keyOf(i)]: null })); setAttempt(n => n + 1) }}>Try again</button></> : <Link to={infoHref(realm, t.id, t.kind)}>{t.title}</Link>}
              </span>
              <button type="button" className="cp-x" onClick={e => remove(i, e)} aria-label={`Remove ${t?.title || 'this title'} from the comparison`}><Cross /></button>
            </li>
          )
        })}
        {free > 0 && (
          <li className="cp-slot is-free">
            <TitlePicker find={finder.find} adult={adult} taken={taken} owned={owned} onPick={pick} label={items.length ? 'Add another title' : 'Add a title'} />
          </li>
        )}
      </ul>

      {items.length < 2 && planned.length > 0 && (
        <Planned items={planned} free={free} look={look} plan={meta.plan} onAdd={add} started={items.length > 0} />
      )}
      {!items.length && !signedIn && <p className="cp-hint">Sign in and rate a few titles, and the choice is made for your taste, not everyone’s.</p>}

      {cards.length > 0 && (
        <>
          {items.length > 1 && (
            <div className="cp-moods" role="radiogroup" aria-label="What matters most right now?" onKeyDown={radioKeys}>
              <span aria-hidden="true">What matters most right now?</span>
              <div>
                {MOODS.map(m => (
                  <button key={m.key} type="button" role="radio" aria-checked={mood === m.key} tabIndex={mood === m.key ? 0 : -1} onClick={() => setMood(m.key)}>{m.label}</button>
                ))}
              </div>
            </div>
          )}

          {best && !waiting && (
            <article className="cp-best cv-board" aria-live="polite">
              <Link to={infoHref(realm, best.t.id, best.t.kind)} className="cp-best-cover" tabIndex={-1} aria-hidden="true"><Cover t={best.t} look={look} /></Link>
              <div className="cp-best-main">
                <p className="cp-ruling"><RuneStone rune="ᚱ" color={C.gold} size={26} />{seen ? `${verb} this one again` : close ? `Nearly a tie, but ${verb.toLowerCase()} this first` : `${verb} this first`}</p>
                <h3><Link to={infoHref(realm, best.t.id, best.t.kind)}>{best.t.title}</Link></h3>
                <Reasons card={best} />
                {best.t.about && <p className="cp-about">{best.t.about}</p>}
                <Act key={keyOf(best.t)} realm={realm} card={best} signedIn={signedIn} main />
              </div>
              {best.score != null && <Fit score={best.score} />}
            </article>
          )}

          {(!best || waiting) ? cards.map(c => <Other key={keyOf(c.t)} card={c} realm={realm} look={look} signedIn={signedIn} />) : (
            <div className="cp-others">
              {cards.filter(c => c !== best).map(c => <Other key={keyOf(c.t)} card={c} realm={realm} look={look} signedIn={signedIn} />)}
            </div>
          )}
          {best && !personal && <p className="cp-hint">{signedIn ? 'Rate at least three titles and this will weigh your own taste too.' : 'Sign in and rate a few titles, and this will weigh your own taste too.'}</p>}

          {cards.length > 1 && <Table cards={cards} best={best} realm={realm} look={{ C, RuneStone, KnotRule }} />}
        </>
      )}
    </section>
  )
}

function Planned({ items, free, look, plan, onAdd, started }) {
  const n = Math.min(free, items.length)
  return (
    <div className="cp-plan">
      <div className="cp-plan-top">
        <h3 className="cv-head">{started ? `Or from ${plan}` : `From ${plan}`}</h3>
        {n > 1 && <button type="button" className="cv-btn" onClick={() => onAdd(...items.slice(0, n))}>Choose {n} for me</button>}
      </div>
      <ul>
        {items.slice(0, 12).map(i => (
          <li key={keyOf(i)}>
            <button type="button" onClick={() => onAdd(i)} aria-label={`Compare ${i.title}`}><Cover t={i} look={look} /><b>{i.title}</b></button>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Fit({ score }) {
  return (
    <div className="cp-fit">
      <SerpentScore rating={score} />
      <b>For you</b>
      <span>The score you’d likely give it</span>
    </div>
  )
}

const Reasons = ({ card: { good, bad } }) => (
  <ul className="cp-why">
    {good.map(r => <li key={r}><Check />{r}</li>)}
    {bad.map(r => <li key={r} className="is-bad"><Mind />{r}</li>)}
  </ul>
)

function Other({ card, realm, look, signedIn }) {
  const { t } = card, to = infoHref(realm, t.id, t.kind)
  return (
    <article className="cp-other">
      <Link to={to} className="cp-other-cover" tabIndex={-1} aria-hidden="true"><Cover t={t} look={look} /></Link>
      <div>
        <h3><Link to={to}>{t.title}</Link></h3>
        {card.score != null && <p className="cp-likely">You’d likely give it about {card.score.toFixed(1)}</p>}
        {card.instead && <p className="cp-instead"><b>Pick it instead if</b> {card.instead}.</p>}
        <Reasons card={card} />
        <Act realm={realm} card={card} signedIn={signedIn} />
      </div>
    </article>
  )
}

// The next step for a title: start it, or keep it for later
function Act({ realm, card: { t, entry }, signedIn, main = false }) {
  const { active, plan } = REALM_META[realm], verb = realm === 'manga' ? 'reading' : 'watching'
  const [state, setState] = useState({})
  const run = (doing, job) => {
    setState({ doing })
    job().then(() => setState({}), err => setState({ error: err.message }))
  }
  const cls = `cv-btn${main ? ' is-main' : ''}`
  const paused = entry && (entry.status === plan || entry.status === 'On Hold')
  return (
    <div className="cp-act">
      {signedIn && t.state !== 'upcoming' && (!entry || paused) && (
        <button type="button" className={cls} disabled={!!state.doing} onClick={() => run('start', () => (entry ? startEntry(realm, entry) : addToPlan(realm, t.add, { kind: t.kind, status: active })))}>
          {state.doing === 'start' ? 'Saving…' : entry?.status === 'On Hold' ? `Carry on ${verb}` : `Start ${verb}`}
        </button>
      )}
      {signedIn && !entry && (
        <button type="button" className="cv-btn" disabled={!!state.doing} onClick={() => run('plan', () => addToPlan(realm, t.add, { kind: t.kind }))}>{state.doing === 'plan' ? 'Saving…' : 'Keep for later'}</button>
      )}
      <Link to={infoHref(realm, t.id, t.kind)} className={signedIn && !entry ? 'cp-page' : 'cv-btn'}>See its page</Link>
      {entry && <span className="cp-mine">In your list: {entry.status}</span>}
      {state.error && <span className="cp-error" role="alert">{state.error}</span>}
    </div>
  )
}

function Table({ cards, best, realm, look: { C, RuneStone, KnotRule } }) {
  const { rows, same } = differences(cards, realm)
  return (
    <section className="cp-table" aria-labelledby="cp-t">
      <div className="cp-table-h"><RuneStone rune="ᚹ" color={C.gold} size={28} /><h3 id="cp-t" className="cv-head">Where they differ</h3></div>
      <KnotRule color={C.gold} style={{ margin: '12px 0 6px' }} />
      <table style={{ '--n': cards.length }}>
        <thead>
          <tr><td />{cards.map(c => <th key={keyOf(c.t)} scope="col" className={c === best ? 'is-best' : undefined}><span>{c.t.title}</span></th>)}</tr>
        </thead>
        <tbody>
          {rows.map(r => (
            <tr key={r.key}>
              <th scope="row">{r.label}</th>
              {r.cells.map((c, i) => (
                <td key={keyOf(cards[i].t)} className={c.best ? 'is-top' : undefined}>
                  {c.tags ? (c.tags.length ? <ul>{c.tags.map(g => <li key={g.text} className={g.liked ? 'is-liked' : g.shared ? 'is-shared' : undefined}>{g.text}</li>)}</ul> : '—') : <b>{c.text || '—'}{c.best && <Star />}</b>}
                  {c.sub && <small>{c.sub}</small>}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="cp-key">
        <Star /> marks the best in a row.{cards.some(c => c.taste?.liked.length) && ' Genres in gold are ones you score above your average.'}
        {same.length > 0 && ` The same for all: ${listed(same)}.`}
      </p>
    </section>
  )
}
