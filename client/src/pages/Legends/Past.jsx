import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import Scene from '../../components/saga/Scene'
import { Card, Doorway, End } from '../../components/info/Carving'
import { Roof } from '../../components/mylist/MyListControls'
import { useIsCompact, useMediaQuery } from '../../hooks/useMediaQuery'
import { tmdbPosterProps } from '../../utils/display'
import { listName } from '../../utils/legends'
import { isoDay } from '../../utils/releaseDates'
import { LOOK, useHall } from './look'
import { count, day } from './model'
import { MONTHS, firsts, gone, long, month, monthName, monthsOf, story, withNow } from './rankings'
import { BACK, Face, Ico, ON, Pic, Switch, calm } from './parts'

/** Their places over time: high is good, a gap means off the list. */
function Path({ runs, months, today, narrow }) {
  const w = narrow ? 350 : 820, h = narrow ? 236 : 270, low = Math.max(4, ...runs.map(r => r.place)), L = 44, R = 16, T = 18, B = 34
  const t0 = +new Date(runs[0].from), t1 = Math.max(+new Date(today), t0 + 864e5)
  const x = d => L + (+new Date(d) - t0) / (t1 - t0) * (w - L - R), y = p => T + (p - 1) / (low - 1) * (h - T - B)
  let d = ''
  runs.forEach((r, i) => { if (!r.place) return; d += runs[i - 1]?.place ? `V${y(r.place)}` : `M${x(r.from)} ${y(r.place)}`; d += `H${r.now ? w - R : x(r.to)}` })
  const starts = months.slice(1), every = Math.ceil(starts.length / (narrow ? 5 : 11))
  const ticks = starts.filter((_, i) => i % every === 0), years = months[0].slice(0, 4) !== months.at(-1).slice(0, 4)
  return (
    <svg className="lg-path" viewBox={`0 0 ${w} ${h}`} role="img" aria-label={runs.map(r => `${r.text}: ${r.place ? `No. ${r.place}` : 'not in the list'}`).join('. ')}>
      {Array.from({ length: low }, (_, i) => i + 1).filter(p => low < 7 || p === 1 || p === low || (p % 2 && p < low - 1)).map(p => <g key={p}><line x1={L} x2={w - R} y1={y(p)} y2={y(p)} /><text x={L - 20} y={y(p) + 4} textAnchor="end">{p}</text></g>)}
      {ticks.map(m => <text key={m} x={x(`${m}-01`)} y={h - 8} textAnchor="middle">{MONTHS[+m.slice(5) - 1].slice(0, 3)}{years && ` ’${m.slice(2, 4)}`}</text>)}
      <path d={d} />
      {runs.filter(r => r.place).map(r => <g key={r.from} className={r.place === 1 ? 'is-first' : ''}><title>{`No. ${r.place}, ${r.text}`}</title><circle cx={x(r.from)} cy={y(r.place)} r="12" /><text x={x(r.from)} y={y(r.place) + 4.500} textAnchor="middle">{r.place}</text></g>)}
    </svg>
  )
}

function Rankings({ listKey, past, today }) {
  const hall = useHall(), { name, photo } = hall, compact = useIsCompact(), narrow = useMediaQuery('(max-width: 620px)')
  const months = useMemo(() => monthsOf(past, today), [past, today])
  const [m, setM] = useState(months.at(-1)), [who, setWho] = useState(null), row = useRef(null), tale = useRef(null)
  const seen = month(past, m, name), heads = firsts(past, today), left = gone(past, today)
  const id = who ?? (past.at(-1).ids[0] || heads[0]?.id || past.flatMap(s => s.ids).find(Boolean)), runs = story(past, id, today), best = Math.min(...runs.filter(r => r.place).map(r => r.place))
  useEffect(() => { const el = row.current?.querySelector('[aria-checked="true"]'); if (el) row.current.scrollLeft = el.offsetLeft - row.current.clientWidth / 2 + el.offsetWidth / 2 }, [m])
  const pick = i => {
    setWho(i); const r = tale.current.getBoundingClientRect()
    if (r.top > window.innerHeight * .7 || r.bottom < 200) window.scrollTo({ top: window.scrollY + r.top - 84, behavior: calm() })
  }
  const at = months.indexOf(m), step = n => { if (months[at + n]) setM(months[at + n]) }
  const years = months[0].slice(0, 4) !== months.at(-1).slice(0, 4)
  const byKey = e => { const n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (n) { e.preventDefault(); step(n); requestAnimationFrame(() => row.current?.querySelector('[aria-checked="true"]')?.focus({ preventScroll: true })) } }
  return (
    <>
      <Card look={LOOK} title={monthName(m)} rune="ᛃ" aside={compact ? null : listName(listKey)} end={months.length > 1 && <span className="lg-turn"><button type="button" className="lg-x" aria-label="Month before" disabled={!at} onClick={() => step(-1)}><Ico d={BACK} /></button><button type="button" className="lg-x" aria-label="Month after" disabled={at === months.length - 1} onClick={() => step(1)}><Ico d={ON} /></button></span>}>
        {months.length > 1 && (
          <div className="lg-months" role="radiogroup" aria-label="Month" ref={row} onKeyDown={byKey}>
            {months.map(n => <button key={n} type="button" role="radio" aria-checked={n === m} aria-label={monthName(n)} tabIndex={n === m ? 0 : -1} className={past.some(s => s.d.startsWith(n)) ? 'has-news' : ''} onClick={() => setM(n)}><i aria-hidden="true" />{MONTHS[+n.slice(5) - 1].slice(0, 3)}{years && (n === months[0] || n.endsWith('-01')) && ` ${n.slice(0, 4)}`}</button>)}
          </div>
        )}
        <div className="lg-then">
          <ol className="lg-podium">{[0, 1, 2].map(n => { const i = seen.ids[n]; return <li key={n}>{i && <button type="button" aria-pressed={i === id} onClick={() => pick(i)}>{n ? <span className="lg-pic"><Pic src={photo(i)} /></span> : <Doorway look={LOOK} cover={photo(i) ? tmdbPosterProps(photo(i), '220px') : null} title={name(i)} />}<em>{n + 1}</em><b>{name(i)}</b></button>}</li> })}</ol>
          <div>
            {seen.ids.length > 3 && <ol className="lg-rest">{seen.ids.slice(3).map((i, n) => i && <li key={i}><button type="button" aria-pressed={i === id} onClick={() => pick(i)}><em>{n + 4}</em><Face id={i} size={40} /><b>{name(i)}</b></button></li>)}</ol>}
            <div className="lg-news"><h3>That month</h3>{seen.news.length ? <ul>{seen.news.map(t => <li key={t}>{t}</li>)}</ul> : <p>Nothing changed. Everyone kept their seat.</p>}</div>
          </div>
        </div>
      </Card>
      <div className="lg-cols">
        <div ref={tale} className="lg-tale"><Card look={LOOK} title={name(id)} rune="ᛗ" aside={compact ? null : hall.title(id)} end={<span className="lg-rank">Best: No. <b>{best}</b></span>}>
          <Path runs={runs} months={monthsOf([{ d: runs[0].from }], today)} today={today} narrow={narrow} />
          <ul className="lg-runs">{runs.slice(-24).map(r => <li key={r.from}><b className={r.place === 1 ? 'is-gold' : ''}>{r.place ? `No. ${r.place}` : 'Not in the list'}</b><span>{r.text}</span><small>{long(r.days)}</small></li>)}</ul>
        </Card></div>
        <div className="lg-stack">
          <Card look={LOOK} title="The first seat" rune="ᛏ" aside={heads.length ? count(heads.length, 'holder') : null}>
            {heads.length ? <ul className="lg-rows">{heads.slice(0, 12).map(f => <li key={f.id}><button type="button" className="lg-row is-face" onClick={() => pick(f.id)}><Face id={f.id} size={46} /><p><b>{name(f.id)}</b><small>{f.text}</small></p><span className={f.now ? 'is-gold' : ''}>{long(f.days)}</span></button></li>)}</ul> : <p className="ip-note">No one has held it yet.</p>}
          </Card>
          <Card look={LOOK} title="Left the list" rune="ᚱ">
            {left.length ? <ul className="lg-rows">{left.slice(0, 20).map(f => <li key={f.id}><button type="button" className="lg-row is-face" onClick={() => pick(f.id)}><Face id={f.id} size={46} /><p><b>{name(f.id)}</b><small>Left {day(f.last)}</small></p><span>Best No. {f.best}</span></button></li>)}</ul> : <p className="ip-note">No one has left this list yet.</p>}
          </Card>
        </div>
      </div>
    </>
  )
}

/** kept: the list's past as the server has it; now: its seats on screen. back: the way to the lists */
export default function Past({ listKey, onKey, kept, now, back }) {
  const today = isoDay(), seats = now.join()
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `seats` is `now`, compared by what is in it
  const past = useMemo(() => withNow(kept, now, today), [kept, seats, today])
  return (
    <>
      <section className="lg-hero is-past" aria-labelledby="lg-title">
        <div className="lg-land"><Scene place="legends" /></div>
        <div className="lg-say">
          <Link className="lg-back" to={back}><Ico d={BACK} />Legends</Link>
          <h1 id="lg-title">Past rankings</h1>
          <p className="lg-words">Who held each seat, and who held it before them</p>
          <Switch value={listKey} onChange={onKey} />
        </div>
      </section>
      <Roof />
      <div className="lg-hall is-past">
        {past.some(s => s.ids.some(Boolean)) ? <Rankings key={listKey} listKey={listKey} past={past} today={today} />
          : <Card look={LOOK} title={listName(listKey)} rune="ᛃ"><p className="ip-note">Nothing to look back on yet. Fill a seat in your Top 10, and every change is written down from then on.</p><p className="lg-acts"><Link className="ip-btn" to={back}>Choose your Top 10</Link></p></Card>}
        <End look={LOOK} />
      </div>
    </>
  )
}
