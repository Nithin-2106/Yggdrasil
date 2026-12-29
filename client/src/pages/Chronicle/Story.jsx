// What hangs under the tapestry: a month of it day by day, what you finished,
// and the titles that kept you company longest.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Card } from '../../components/info/Carving'
import { Cover } from '../../components/SagaShell'
import SerpentScore from '../../components/score/SerpentScore'
import { REALM_META, infoHref } from '../../components/featureTheme'
import { dayKey, describeEvent } from '../../utils/history'
import { fullDate } from '../../utils/display'
import { amountText } from './chronicleModel'
import { LOOK } from './look'

const monthName = (date, month = 'long') => date.toLocaleDateString(undefined, { month })
const shortDate = at => new Date(at).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
const hrefOf = t => infoHref(t.realm, t.externalId, t.tmdbKind)
const colour = t => ({ '--c': REALM_META[t.realm]?.accent })
const Realm = ({ t }) => <i>{REALM_META[t.realm]?.sub}</i>

/** An arrow to the year or month before or after; dimmed where there is none. */
export function Step({ to, name = to, on, onGo, back }) {
  return (
    <button type="button" className="ch-step" aria-disabled={!on} aria-label={on ? `Show ${name}` : `Nothing for ${name}`} title={on ? String(name) : undefined} onClick={() => on && onGo(to)}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={back ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} /></svg>
    </button>
  )
}

function Title({ t }) {
  const href = hrefOf(t)
  return href ? <Link to={href} className="ch-title">{t.title}</Link> : <b className="ch-title">{t.title}</b>
}

// ── Day by day ──────────────────────────────────────────────────────────────
export function Days({ months, month, byDay, year, whole, past, firstYear, goToMonth, goTo, remove, compact }) {
  const [tidy, setTidy] = useState(false) // the × on each line
  const m = months[month], days = [...byDay.values()].filter(d => d.date.getMonth() === month)
  const older = months.findLastIndex((x, i) => i < month && x.events.length), newer = months.findIndex((x, i) => i > month && x.events.length)
  // The oldest month's sums wait until all of it is loaded
  const settled = whole || older >= 0
  return (
    <div className="ch-cols">
      <section className="ip-card ch-month" aria-labelledby="ch-month">
        <LOOK.Filigree C={LOOK.C} />
        <header>
          <Step back to={older} name={older < 0 ? 'an earlier month' : monthName(months[older].date)} on={older >= 0} onGo={goToMonth} />
          <div><h2 id="ch-month">{monthName(m.date)} <span>{year}</span></h2>{settled && <p>{[amountText(m), m.finished ? `${m.finished} finished` : ''].filter(Boolean).join(', ')}</p>}</div>
          <Step to={newer} name={newer < 0 ? 'a later month' : monthName(months[newer].date)} on={newer >= 0} onGo={goToMonth} />
          <button type="button" className="ip-btn ch-tidy" aria-pressed={tidy} onClick={() => setTidy(v => !v)}>{tidy ? 'Done' : 'Edit'}</button>
        </header>
        <ol className={tidy ? 'is-tidy' : undefined}>
          {days.map(d => (
            <li key={d.key} id={`day-${d.key}`} className="ch-date" tabIndex={-1}>
              <h3 aria-label={fullDate(d.date)}><b>{d.date.getDate()}</b><span>{d.key === dayKey(new Date()) ? 'Today' : d.date.toLocaleDateString(undefined, { weekday: 'short' })}</span></h3>
              <ul>{d.titles.map(t => <Entry key={t.key} t={t} tidy={tidy} onRemove={remove} />)}</ul>
            </li>
          ))}
        </ol>
        {(older >= 0 || (whole && year > firstYear)) && (
          <div className="ip-foot ch-foot">
            {older >= 0 ? <button type="button" className="ip-link" onClick={() => goToMonth(older, 'ch-hall')}>Read {monthName(months[older].date)}</button>
              : <button type="button" className="ip-link" onClick={() => goTo(year - 1, true)}>Go back to {year - 1}</button>}
          </div>
        )}
      </section>
      <div className="ip-col ch-side">
        <Card look={LOOK} title={compact ? 'Choose a month' : `The months of ${year}`} rune="ᛃ">
          <ol className="ch-months">
            {months.map(x => {
              const all = new Date(year, x.n + 1, 0).getDate()
              return (
                <li key={x.n}>
                  <button type="button" disabled={!x.events.length} aria-pressed={x.n === month} aria-label={`${monthName(x.date)}: ${x.days ? `${x.days} of ${all} days` : 'nothing'}`} onClick={() => goToMonth(x.n)}>
                    <span>{monthName(x.date, compact ? 'short' : 'long')}</span><s><u style={{ width: `${x.days / all * 100}%` }} /></s><small>{x.days ? `${x.days}${compact ? '' : x.days === 1 ? ' day' : ' days'}` : '–'}</small>
                  </button>
                </li>
              )
            })}
          </ol>
        </Card>
        {past.length > 0 && (
          <Card look={LOOK} title="On this day" rune="ᚱ">
            <ul className="ch-past">
              {past.slice(0, 4).map(t => (
                <li key={`${t.years}:${t.key}`} style={colour(t)}>
                  <Cover src={t.coverImage} realm={t.realm} />
                  <p><small>{t.years === 1 ? 'A year ago' : `${t.years} years ago`}</small><Title t={t} /><small>{t.finished ? 'Finished it' : describeEvent(t.events[0])}</small></p>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </div>
  )
}

function Entry({ t, tidy, onRemove }) {
  const [armed, setArmed] = useState(null)
  return (
    <li className={`ch-entry${t.finished ? ' is-finished' : ''}`} style={colour(t)}>
      <Cover src={t.coverImage} realm={t.realm} />
      <p><Title t={t} /><small><Realm t={t} /></small></p>
      <ul>
        {t.events.map(ev => {
          const what = describeEvent(ev), end = t.finished && ev.to === 'Completed'
          const line = <span className={end ? 'is-end' : undefined}>{end && <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l10 10-10 10L2 12zM7.5 12l3 3 6-6" /></svg>}{what}</span>
          return (
            <li key={ev._id} title={new Date(ev.at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}>
              {line}
              {tidy && !ev.merged && (
                <button type="button" className={armed === ev._id ? 'is-armed' : ''} onBlur={() => setArmed(null)}
                  onClick={() => (armed === ev._id ? onRemove(ev) : setArmed(ev._id))}
                  aria-label={armed === ev._id ? 'Press again to remove this line' : `Remove “${what}” for ${t.title}`}>
                  {armed === ev._id ? 'Remove?' : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </li>
  )
}

// ── Finished ────────────────────────────────────────────────────────────────
export function Finished({ titles, year, now }) {
  const [count, setCount] = useState(24)
  const rows = [...titles].sort((a, b) => (a.done < b.done ? 1 : -1))
  return (
    <Card look={LOOK} title={now ? 'Finished this year' : `Finished in ${year}`} rune="ᛏ">
      {rows.length ? (
        <ul className="ch-done">
          {rows.slice(0, count).map(t => {
            const href = hrefOf(t), cover = <><Cover src={t.coverImage} realm={t.realm} />{t.rating > 0 && <span className="ch-rated"><SerpentScore rating={t.rating} /></span>}</>
            return (
              <li key={t.key} style={colour(t)}>
                {href ? <Link to={href} tabIndex={-1} aria-hidden="true">{cover}</Link> : <span>{cover}</span>}
                <Title t={t} />
                <small><Realm t={t} /> · {shortDate(t.done)}</small>
              </li>
            )
          })}
        </ul>
      ) : <p className="ip-note">Nothing finished {now ? 'yet this year' : 'that year'}. When you complete a title, it earns its place here.</p>}
      {rows.length > count && <div className="ip-foot ch-foot"><button type="button" className="ip-link" onClick={() => setCount(n => n + 24)}>Show more</button></div>}
    </Card>
  )
}

// ── Longest companions ──────────────────────────────────────────────────────
// Where a title stood after the last thing you logged of it
const STOOD = { Completed: 'Finished', Dropped: 'Dropped', 'On Hold': 'On hold', Undecided: 'Undecided', 'Not Interested': 'Not interested' }

export function Companions({ titles, now }) {
  const [count, setCount] = useState(12)
  const top = titles[0]?.days || 1
  return (
    <Card look={LOOK} title="Longest companions" rune="ᛒ">
      {titles.length ? (
        <table className="ch-table">
          <thead><tr><th scope="col">Title</th><th scope="col">Days</th><th scope="col" className="is-much">Watched or read</th><th scope="col" className="is-when">When</th><th scope="col" className="is-now">{now ? 'Now' : 'By then'}</th></tr></thead>
          <tbody>
            {titles.slice(0, count).map(t => {
              const much = t.realm === 'manga' ? { chapters: t.units } : t.film ? { movies: t.units } : { episodes: t.units }
              const [a, b] = [dayKey(t.first), dayKey(t.last)]
              return (
                <tr key={t.key} style={colour(t)}>
                  <th scope="row"><div><Cover src={t.coverImage} realm={t.realm} /><p><Title t={t} /><small><Realm t={t} /><span> · {amountText(much) || 'Finished'}</span></small></p></div></th>
                  <td className="is-days"><b>{t.days || '–'}</b><s aria-hidden="true"><u style={{ width: `${t.days / top * 100}%` }} /></s></td>
                  <td className="is-much">{amountText(much) || '–'}</td>
                  <td className="is-when">{a === b ? shortDate(t.first) : `${shortDate(t.first)} – ${shortDate(t.last)}`}</td>
                  <td className="is-now">{t.status === 'Completed' ? <i>Finished</i> : STOOD[t.status] || (now ? 'Still going' : 'Under way')}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      ) : <p className="ip-note">Watch or read something and it appears here.</p>}
      {titles.length > count && <div className="ip-foot ch-foot"><button type="button" className="ip-link" onClick={() => setCount(n => n + 12)}>Show more</button></div>}
    </Card>
  )
}
