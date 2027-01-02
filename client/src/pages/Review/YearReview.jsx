// /review: "Your <year>" (?year=, this one first). The year's months stand as
// stones across one land in all its seasons; under them, the best of it, its
// story in a few moments, a title for every month, and what it adds up to.
// Built from your lists and history; nothing new is stored.
import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import axios from 'axios'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import { useYearEvents } from '../../hooks/useYearEvents'
import SagaShell, { Columns, Cover } from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import { Card, Doorway, Stone } from '../../components/info/Carving'
import { Roof } from '../../components/mylist/MyListControls'
import SerpentScore from '../../components/score/SerpentScore'
import { REALM_KEYS, REALM_META, entryHref } from '../../components/featureTheme'
import { dayKey } from '../../utils/history'
import { amountText } from '../Chronicle/chronicleModel'
import { Step } from '../Chronicle/Story'
import Realms from '../Profile/Realms'
import { reviewOf, yearsOf } from './reviewModel'
import { LOOK, VARS } from './look'
import '../../components/info/InfoView.css'
import '../../components/mylist/MyList.css'
import '../Profile/ProfileView.css'
import '../Chronicle/Chronicle.css'
import './Review.css'

const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2024, m, 1).toLocaleDateString(undefined, { month: 'long' }))
// The month of the old Norse year that begins in each of ours
const OLD_MONTHS = ['Þorri', 'Góa', 'Einmánuður', 'Harpa', 'Skerpla', 'Sólmánuður', 'Heyannir', 'Tvímánuður', 'Haustmánuður', 'Gormánuður', 'Ýlir', 'Mörsugur']
const count = (n, one) => `${n.toLocaleString()} ${one}${n === 1 ? '' : 's'}`
const day = d => d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const hrefOf = t => (t.externalId ? entryHref(t.realm, { anilistId: t.externalId, tmdbId: t.externalId, tmdbKind: t.tmdbKind }) : entryHref(t.realm, t))
const tint = realm => ({ '--c': REALM_META[realm].accent })
const signOf = realm => function Sign({ size, color }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><text className="yr-sign" x="12" y="19" textAnchor="middle" fill={color}>{REALM_META[realm].rune}</text></svg>
}
const LOOKS = Object.fromEntries(REALM_KEYS.map(k => [k, { ...LOOK, Emblem: signOf(k) }]))
const Go = ({ to, children, ...rest }) => (to ? <Link to={to} {...rest}>{children}</Link> : <div {...rest}>{children}</div>)

export default function YearReview() {
  const { user, loading } = useAuth()
  const compact = useIsCompact()
  const [got, setGot] = useState({ uid: null, lists: null })
  const [failed, setFailed] = useState(false)
  const [params, setParams] = useSearchParams()
  const thisYear = new Date().getFullYear()
  const uid = user?.id
  const lists = got.uid === uid ? got.lists : null

  const load = useCallback(() => {
    setFailed(false)
    return Promise.all(REALM_KEYS.map(k => axios.get(`/api/media/${k}`).then(r => [k, Array.isArray(r.data) ? r.data : []])))
      .then(pairs => setGot({ uid, lists: Object.fromEntries(pairs) }), () => setFailed(true))
  }, [uid])
  useEffect(() => { if (uid) load() }, [uid, load]) // eslint-disable-line react-hooks/set-state-in-effect

  const wanted = Number(params.get('year'))
  const asked = Number.isInteger(wanted) && wanted > 1900 && wanted < thisYear ? wanted : thisYear
  const story = useYearEvents(uid, asked)
  const years = useMemo(() => (lists ? yearsOf(lists, story.first) : [thisYear]), [lists, story.first, thisYear])
  const year = asked, known = !!lists && (!!story.events || story.failed)
  // A year with nothing in it: this one instead
  const empty = known && !years.includes(asked)
  useEffect(() => { if (empty) setParams(prev => { const p = new URLSearchParams(prev); p.delete('year'); return p }, { replace: true }) }, [empty, setParams])
  usePageTitle(`Your ${year} in Review`)
  const ready = known && !empty
  const r = useMemo(() => (ready ? reviewOf({ lists, events: story.events, year, first: story.first }) : null), [ready, lists, story.events, year, story.first])

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/review' }} />

  const at = years.indexOf(year)
  const goTo = y => setParams(prev => { const p = new URLSearchParams(prev); if (y === thisYear) p.delete('year'); else p.set('year', String(y)); return p }, { replace: true })
  const n = r?.finished.length || 0
  const some = r && (n > 0 || r.added.length > 0 || r.activeDays > 0)
  return (
    <SagaShell className="yr">
      <div className="yr-page hs-page ip" style={VARS}>
        <section className="yr-hero" aria-labelledby="yr-title">
          <Scene place="year" />
          <div className="yr-name">
            <Step to={years[at - 1]} name={years[at - 1] ?? 'an earlier year'} on={at > 0} onGo={goTo} back />
            <h1 id="yr-title" aria-live="polite"><small>Your</small> {year}</h1>
            <Step to={years[at + 1]} name={years[at + 1] ?? 'a later year'} on={at < years.length - 1} onGo={goTo} />
          </div>
          <p className="yr-words" role="status">
            {failed ? 'Couldn’t load your lists. Your data is safe; the connection failed.'
              : !r ? 'Gathering the year…'
              : n ? <>You finished <em>{count(n, 'title')}</em>.{r.busiest && <> {MONTHS[r.busiest.n]} was your fullest month, with <em>{r.busiest.titles.length}</em> of them.</>}</>
              : some && !r.added.length ? <>Nothing finished{year === thisYear && ' yet'}, but <em>{count(r.activeDays, 'day')}</em> of {year} {r.activeDays === 1 ? 'has' : 'have'} a story.</>
              : some ? <>You added <em>{count(r.added.length, 'title')}</em>. Every one you finish raises a stone here, in the month of its finish date.</>
              : `Nothing finished or added in ${year} yet. Finish a title and its month raises a stone here.`}
          </p>
          {failed && <button type="button" className="ip-btn" onClick={load}>Try again</button>}
          {n > 0 && <Columns data={r.months.map(m => ({ value: m.titles.length, full: MONTHS[m.n], label: compact ? MONTHS[m.n][0] : MONTHS[m.n].slice(0, 3) }))} label={`Titles finished each month of ${year}`} unit="finished" height={compact ? 130 : 210} />}
        </section>

        {some && (
          <>
            {story.failed && <div className="hs-alert" role="alert"><span>Couldn’t load your history, so your days and longest run are left out.</span><button type="button" className="ip-btn" onClick={story.retry}>Try again</button></div>}
            <Roof />
            <div className="hs-hall">
              <Sums r={r} />
              {n > 0 && <Best r={r} year={year} />}
              <div className="yr-cols">
                {r.moments.length > 0 && <Moments moments={r.moments} year={year} />}
                <div className="hs-stack">
                  {r.genres.length > 0 && <Genres genres={r.genres} />}
                  {r.beside && <Beside r={r} year={year} />}
                </div>
              </div>
              {n > 0 && <Months months={r.months} year={year} />}
              <Realms title="Across the realms" about={k => {
                const q = r.realms[k]
                if (!q.finished && !q.added && !q.units) return { note: `Nothing in ${year}` }
                return { say: `${q.finished} finished in ${year}`, facts: [['Finished', q.finished], ['Added', q.added], q.units > 0 && [k === 'manga' ? 'Chapters' : 'Episodes', q.units], q.mean && ['Average', q.mean]].filter(Boolean) }
              }} />
              <p className="yr-more">
                <Link className="ip-btn" to={`/chronicle${year === thisYear ? '' : `?year=${year}`}`}>Read {year} day by day</Link>
                <Link className="ip-btn" to="/analytics">See all of Analytics</Link>
              </p>
            </div>
          </>
        )}
      </div>
    </SagaShell>
  )
}

/** The year in up to five numbers. */
function Sums({ r }) {
  const cells = [
    [r.finished.length, `${r.finished.length === 1 ? 'title' : 'titles'} finished${r.films ? `, ${r.films} of them ${r.films === 1 ? 'a movie' : 'movies'}` : ''}`],
    r.units.episodes > 0 && [r.units.episodes, r.units.episodes === 1 ? 'episode' : 'episodes'],
    r.units.chapters > 0 && [r.units.chapters, r.units.chapters === 1 ? 'chapter' : 'chapters'],
    r.activeDays > 0 && [r.activeDays, r.activeDays === 1 ? 'day with a story' : 'days with a story'],
    r.mean && [r.mean.toFixed(1), 'average score'],
  ].filter(Boolean)
  return <div className="ip-scores hs-sums">{cells.map(([v, what]) => <div key={what}><p><b>{v.toLocaleString()}</b><small>{what}</small></p></div>)}</div>
}

/** What you scored highest, the first of it in the carved doorway. */
function Best({ r, year }) {
  const [first, ...rest] = r.best
  if (!first) return <Card look={LOOK} title={`The best of ${year}`} rune="ᚹ"><p className="ip-note">Score what you finish, and your best of the year hangs here.</p></Card>
  return (
    <Card look={LOOK} title={`The best of ${year}`} rune="ᚹ" aside="By your own scores">
      <div className={`yr-best${rest.length ? '' : ' is-one'}`}>
        <Go to={hrefOf(first)} className="yr-first" style={tint(first.realm)}>
          <Doorway look={LOOKS[first.realm]} cover={{ src: first.coverImage }} title="" />
          <SerpentScore rating={first.rating} />
          <p><small>Your title of the year</small><b>{first.title}</b><i>{REALM_META[first.realm].name}</i></p>
        </Go>
        {rest.length > 0 && (
          <ol start={2}>
            {rest.map(e => (
              <li key={`${e.realm}${e._id}`} style={tint(e.realm)}>
                <Go to={hrefOf(e)}><Cover src={e.coverImage} realm={e.realm} /><p><b>{e.title}</b><i>{REALM_META[e.realm].name}</i></p><SerpentScore rating={e.rating} /></Go>
              </li>
            ))}
          </ol>
        )}
      </div>
    </Card>
  )
}

const SAID = {
  first: () => ['ᚠ', 'The first you finished'],
  last: (m, now) => ['ᛚ', now ? 'The latest you finished' : 'The last you finished'],
  mark: m => ['ᛏ', `Number ${m.n} of the year`],
  road: m => ['ᚱ', 'Your longest road', `${count(m.days, 'day')} from start to finish`],
  run: m => ['ᚲ', 'Your longest run', `${m.days} days in a row`],
  full: m => ['ᛞ', 'Your fullest day', `${amountText(m)}, most of it`],
  friend: m => ['ᛒ', 'Your closest companion', `With you on ${count(m.days, 'day')}`],
}

/** The year told in the order it happened. */
function Moments({ moments, year }) {
  const now = year === new Date().getFullYear()
  return (
    <Card look={LOOK} title={`The saga of ${year}`} rune="ᛃ" aside="In the order it happened">
      <ol className="yr-saga">
        {moments.map(m => {
          const [rune, name, more] = SAID[m.key](m, now), t = m.title
          return (
            <li key={m.key} style={t && tint(t.realm)}>
              <time dateTime={dayKey(m.at)}>{day(m.at)}{m.until && <span> to {day(m.until)}</span>}</time>
              <Stone rune={rune} />
              <Go to={t && hrefOf(t)} className={`yr-moment${t ? '' : ' is-bare'}`}>
                <p><small>{name}</small><b>{t ? t.title : more}</b>{t && more && <span>{more}</span>}</p>
                {t && <Cover src={t.coverImage} realm={t.realm} />}
              </Go>
            </li>
          )
        })}
      </ol>
    </Card>
  )
}

function Genres({ genres }) {
  const most = genres[0][1]
  return (
    <Card look={LOOK} title="Genres you lived in" rune="ᚷ">
      <ul className="yr-genres">{genres.map(([g, n]) => <li key={g}><p>{g}<b>{n}<span className="sg-sr"> {n === 1 ? 'title' : 'titles'}</span></b></p><s><u style={{ width: `${n / most * 100}%` }} /></s></li>)}</ul>
    </Card>
  )
}

/** This year beside the one before it. */
function Beside({ r, year }) {
  const rows = [['Finished', r.finished.length, r.beside.finished], ['Added', r.added.length, r.beside.added], (r.mean || r.beside.mean) && ['Average score', r.mean?.toFixed(1) ?? '–', r.beside.mean?.toFixed(1) ?? '–']].filter(Boolean)
  return (
    <Card look={LOOK} title={`Beside ${year - 1}`} rune="ᛖ">
      <table className="yr-beside">
        <thead><tr><th scope="col"><span className="sg-sr">What</span></th><th scope="col">{year - 1}</th><th scope="col">{year}</th></tr></thead>
        <tbody>{rows.map(([what, now, then]) => <tr key={what}><th scope="row">{what}</th><td>{then}</td><td>{now}</td></tr>)}</tbody>
      </table>
    </Card>
  )
}

/** One title for every month: the one you scored highest. */
function Months({ months, year }) {
  const today = new Date(), left = m => year === today.getFullYear() && m > today.getMonth()
  return (
    <Card look={LOOK} title="A title for every month" rune="ᛗ" aside="The best you finished in each, under its old Norse name">
      <ol className="yr-months">
        {months.map(({ n, titles: [best, ...rest] }) => (
          <li key={n} data-none={best ? undefined : ''} style={best && tint(best.realm)}>
            <h3>{MONTHS[n]}<small lang="is">{OLD_MONTHS[n]}</small></h3>
            {best ? <Go to={hrefOf(best)}><Cover src={best.coverImage} realm={best.realm} /><b>{best.title}</b></Go> : <span className="yr-gap">{left(n) ? 'Still to come' : 'Nothing finished'}</span>}
            {rest.length > 0 && <small>and {rest.length} more</small>}
          </li>
        ))}
      </ol>
    </Card>
  )
}
