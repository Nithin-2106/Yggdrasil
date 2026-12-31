// /legends: your favourite actresses and actors, ten seats for each of eight
// lists, and all your lists know about them. ?list= opens one, ?who= someone
// in it, ?past=1 how it stood before.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import axios from 'axios'
import { Link, Navigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'
import { useIsCompact } from '../../hooks/useMediaQuery'
import { usePageTitle } from '../../hooks/usePageTitle'
import SagaShell from '../../components/SagaShell'
import Scene from '../../components/saga/Scene'
import { Card, Doorway, End } from '../../components/info/Carving'
import { Roof } from '../../components/mylist/MyListControls'
import UndoToast, { useUndoToast } from '../../components/UndoToast'
import Top10Board from '../../components/dashboard/Top10Board'
import { slotSeen } from '../../components/dashboard/top10Model'
import { DashThemeContext } from '../../components/dashboard/dashTheme'
import { infoHref } from '../../components/featureTheme'
import { tmdbPosterProps } from '../../utils/display'
import { LISTS, listName } from '../../utils/legends'
import { C, HallContext, LOOK, VARS, useHall } from './look'
import { about, birthday, count, day, faces, fresh, together, what } from './model'
import { photoUrl, realmOf, usePeople } from './people'
import { seatsOf } from './rankings'
import { titlesFor } from './epithets'
import { useCredits, useMine } from './useMine'
import { useLegends } from './useLegends'
import { DASH, boardFor } from './board'
import { Face, Ico, PLUS, Pic, Poster, Switch, calm } from './parts'
import Person from './Person'
import Past from './Past'
import '../../components/info/InfoView.css'
import '../../components/mylist/MyList.css'
import './Legends.css'

const inOrder = list => [...(list || [])].sort((a, b) => a.position - b.position)
const HINTS = 5, FEW = 14, MANY = 32

function Star({ id, what: label, value }) {
  const hall = useHall()
  return <div className="lg-star">{id && <Face id={id} size={48} />}<span><small>{label}</small><b>{id ? hall.name(id) : '–'}</b>{id && <small className="is-gold">{value(hall.about(id))}</small>}</span></div>
}

function Sums({ seated, waiting }) {
  const hall = useHall()
  const seen = new Map()
  for (const i of seated) for (const t of hall.about(i).done) seen.set(t.k, t.my || 0)
  const scores = [...seen.values()].filter(Boolean)
  const best = (has, f) => seated.filter(i => has(hall.about(i))).sort((a, b) => f(hall.about(b)) - f(hall.about(a)))[0]
  return (
    <div className="ip-scores lg-sums" aria-busy={waiting || undefined}>
      <div><span><b>{waiting ? '…' : seen.size}</b><small>Their titles you’ve finished</small></span></div>
      <div><span><b>{waiting ? '…' : scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '–'}</b><small>Your average for them</small></span></div>
      <Star id={waiting ? null : best(a => a.done.length, a => a.done.length + a.avg / 100)} what="You’ve watched most" value={a => count(a.done.length, 'title')} />
      <Star id={waiting ? null : best(a => a.avg, a => a.avg + a.scored / 1000)} what="You score highest" value={a => `${a.avg.toFixed(1)} on average`} />
    </div>
  )
}

/** A title's name as a link, where one of your realms has it */
const Name = ({ t }) => { const to = infoHref(t.realm || realmOf(t), t.id, t.film ? 'movie' : 'tv'); return to ? <Link to={to}><b>{t.t}</b></Link> : <b>{t.t}</b> }

function Below({ listKey, seated, everyone, hints, looking, waiting, onGive }) {
  const hall = useHall(), compact = useIsCompact()
  const names = ids => ids.map(hall.name).join(ids.length > 2 ? ', ' : ' and ')
  const pals = together(everyone, hall.about).slice(0, 6), news = fresh(seated, hall.about)
  const born = everyone.map(i => ({ i, b: birthday(hall.person(i)) })).filter(x => x.b).sort((a, b) => a.b.days - b.b.days).slice(0, 6 + Math.round((5 - news.length) * 1.3))
  return (
    <div className="lg-cols">
      <div className="lg-stack">
        <Card look={LOOK} title="Suggested for you" rune="ᚷ" aside={compact ? null : listName(listKey)}>
          {hints.length ? <ul className="lg-hints">{hints.map(p => { const a = hall.about(p.id); return (
            <li key={p.id}><span className="lg-pic"><Pic src={p.photo && photoUrl(p.photo)} /></span><b>{p.name}</b><small>In {count(a.scored, 'title')} you scored<br />{a.avg.toFixed(1)} on average</small><button type="button" className="ip-btn" aria-label={`Add ${p.name}`} onClick={() => onGive(p.id, p.name, p.photo && photoUrl(p.photo))}><Ico d={PLUS} />Add</button></li>) })}</ul>
            : <p className="ip-note" role="status">{looking ? 'Looking for faces you keep meeting…' : 'No one new here. Score more titles and faces you keep meeting will appear.'}</p>}
        </Card>
        <Card look={LOOK} title="Seen together" rune="ᚹ" aside={compact ? null : 'Titles with two or more of your legends'}>
          {pals.length ? <ul className="lg-pals">{pals.map(t => <li key={t.k}><Poster t={t} /><div><Name t={t} /><small>{what(t)}</small><span className="lg-faces">{t.who.slice(0, 5).map(i => <Face key={i} id={i} size={34} />)}</span><small>{names(t.who.slice(0, 3))}{t.who.length > 3 && ` and ${t.who.length - 3} more`}</small><small className="is-gold">{t.my ? `You gave it ${t.my}` : t.status === 'Completed' ? 'You finished it' : t.status?.startsWith('Plan') ? 'In your plan' : t.status || 'Not seen yet'}</small></div></li>)}</ul>
            : <p className="ip-note">{waiting ? 'Looking through their work…' : 'When two of your legends share a film or a series, it appears here.'}</p>}
        </Card>
      </div>
      <div className="lg-stack">
        <Card look={LOOK} title="New from them" rune="ᛊ" aside={listName(listKey)}>
          {news.length ? <ul className="lg-rows">{news.map(t => <li className="lg-row" key={t.k}><Poster t={t} /><p><Name t={t} /><small>{names(t.who.slice(0, 2))}{t.who.length > 2 && ` +${t.who.length - 2}`}</small><small className="is-gold">{t.soon ? 'Coming' : 'Out since'} {day(t.d)}</small></p></li>)}</ul>
            : <p className="ip-note">{!seated.length ? 'Fill a seat, and what they make next appears here.' : waiting ? 'Looking through their work…' : 'Nothing new from them right now.'}</p>}
        </Card>
        <Card look={LOOK} title="Birthdays" rune="ᛒ" aside="All your lists">
          {born.length ? <ul className="lg-rows">{born.map(({ i, b }) => <li className="lg-row is-face" key={i}><Face id={i} size={46} /><p><b>{hall.name(i)}</b><small>{b.date} · turns {b.turns}</small></p><span className={b.days ? '' : 'is-gold'}>{b.days === 0 ? 'Today' : b.days === 1 ? 'Tomorrow' : `${b.days} days`}</span></li>)}</ul>
            : <p className="ip-note">{waiting ? 'Looking through their work…' : 'No birthdays to look forward to yet.'}</p>}
        </Card>
      </div>
    </div>
  )
}

const Alert = ({ children, onRetry }) => <div className="lg-alert" role="alert"><span>{children}</span><button type="button" className="ip-btn" onClick={onRetry}>Try again</button></div>

export default function LegendsPage() {
  const { user, loading } = useAuth(), compact = useIsCompact(), toast = useUndoToast()
  usePageTitle('Legends')
  const uid = user ? String(user.id ?? user._id) : null
  const store = useLegends(uid), { all, given } = store
  const own = useMine(uid), { mine } = own
  const [params, setParams] = useSearchParams()
  const asked = params.get('list'), isPast = params.get('past') === '1'
  // Without one in the address: the first list with someone in it
  const [start, setStart] = useState(null)
  if (all && !start) setStart(LISTS.find(k => all.lists[k]?.length) || LISTS[0])
  const key = LISTS.includes(asked) ? asked : start || LISTS[0]
  const setKey = k => setParams(p => { const n = new URLSearchParams(p); n.set('list', k); n.delete('who'); return n }, { replace: true, preventScrollReset: true })

  const list = useMemo(() => inOrder(all?.lists[key]), [all, key])
  const seated = useMemo(() => list.map(e => e.tmdbId), [list]), bench = useMemo(() => all?.bench[key] || [], [all, key])
  const everyone = useMemo(() => (all ? [...new Set(LISTS.flatMap(k => inOrder(all.lists[k]).map(e => e.tmdbId)))] : []), [all])
  const benched = useMemo(() => (all ? Object.values(all.bench).flat() : []), [all])

  // Faces you keep meeting: who they are is only known once they are loaded
  const credits = useCredits(uid, own.entries, own.ready && !!all)
  const known = useMemo(() => faces(own.entries, credits.credits, key.split('-')[0], new Set([...everyone, ...benched])), [own.entries, credits.credits, key, everyone, benched])
  const [deep, setDeep] = useState(null) // the list whose first few weren't enough
  const tries = known.slice(0, deep === key ? MANY : FEW), wanted = [...new Set([...seated, ...bench, ...tries, ...everyone, ...benched])]
  const { people, failed: lost, retry: again } = usePeople(uid, all ? wanted : [])
  const isIn = i => people.has(i) || lost.has(i)
  const hints = tries.map(i => people.get(i)).filter(p => p && p.region === key.split('-')[0] && p.gender === (key.endsWith('f') ? 1 : 2) && about(p, mine).scored > 0)
    .sort((a, b) => about(b, mine).scored * about(b, mine).avg - about(a, mine).scored * about(a, mine).avg).slice(0, HINTS)
  const triedAll = tries.every(isIn)
  if (triedAll && hints.length < HINTS && known.length > FEW && deep !== key && !credits.loading) setDeep(key)

  const [picks, setPicks] = useState({}), [kept, setKept] = useState(() => new Set())
  const here = [...seated, ...bench], from = Number(params.get('who'))
  const id = here.includes(picks[key]) ? picks[key] : here.includes(from) ? from : here[0]
  const panel = useRef(null)
  const pick = useCallback(i => {
    setPicks(s => ({ ...s, [key]: i }))
    const r = panel.current?.getBoundingClientRect()
    if (r && r.top > window.innerHeight * .72) window.scrollTo({ top: window.scrollY + r.top - 84, behavior: calm() })
  }, [key])

  const hall = useMemo(() => {
    const kept = all?.people || {}
    const see = i => about(people.get(i), mine)
    return {
      person: i => people.get(i), about: see, picked: id, pick,
      name: i => kept[i]?.name || people.get(i)?.name || '…',
      photo: i => kept[i]?.photo || (people.get(i)?.photo ? photoUrl(people.get(i).photo) : ''),
      title: i => { const a = see(i); return kept[i]?.title ?? titlesFor(i, a.done.length ? a.done : people.get(i)?.titles)[0]?.[0] ?? '' },
    }
  }, [all, people, mine, id, pick])

  const photos = useRef({})
  useEffect(() => { photos.current = Object.fromEntries(Object.entries(all?.people || {}).map(([i, p]) => [i, p.photo])) }, [all])
  const adapter = useMemo(() => boardFor(key, i => photos.current[i]), [key])
  // The board shows the list it is given until it changes it itself
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `given` says when the list came from elsewhere
  const boardList = useMemo(() => list, [key, given])
  const { setList, reload, change, setPerson } = store
  const onBoard = useCallback(entries => setList(key, entries), [setList, key])

  const oops = err => { toast.show(err?.response?.data?.message || 'Couldn’t save that. Check your connection and try again.'); reload() }
  const undoable = (message, back) => toast.show(message, async () => { try { await back() } finally { reload() } })
  const set = (i, values) => setPerson(i, values).catch(oops)
  const give = async (i, name = hall.name(i), photo = hall.photo(i)) => {
    const was = bench.includes(i), k = key
    try {
      const seat = await change({ do: 'seat', list: k, id: i, name, photo })
      if (!seat && was) { toast.show(`All ten seats are taken, so ${name} stays on the bench`); return }
      undoable(seat ? `${name} took seat ${seat}` : `All ten seats are taken, so ${name} waits on the bench`, async () => {
        if (seat) await change({ do: 'bench', list: k, id: i })
        if (!was) await change({ do: 'drop', list: k, id: i })
      })
    } catch (err) { oops(err) }
  }
  const toBench = async i => {
    const k = key, e = list.find(x => x.tmdbId === i)
    try {
      await change({ do: 'bench', list: k, id: i })
      // Back to their own seat, or the first free one should it be taken
      undoable(`${e.title} moved to the bench`, () => axios.put(slotSeen(`/api/top10/${k}/${e.position}`, null), { tmdbId: i, title: e.title, coverImage: e.coverImage })
        .catch(() => change({ do: 'seat', list: k, id: i, name: e.title, photo: e.coverImage })))
    } catch (err) { oops(err) }
  }
  const drop = async i => {
    const k = key, name = hall.name(i)
    try { await change({ do: 'drop', list: k, id: i }); undoable(`${name} left the bench`, () => change({ do: 'bench', list: k, id: i })) } catch (err) { oops(err) }
  }
  const newPhoto = (i, photo) => {
    const was = hall.photo(i)
    setPerson(i, { photo }).then(() => undoable(`New photo for ${hall.name(i)}`, () => setPerson(i, { photo: was })), oops)
  }
  const hide = (i, t) => {
    const was = all.people[i]?.hidden || []
    setPerson(i, { hidden: t ? [...was, t.k] : [] }).then(() => { if (t) undoable(`${t.t} is hidden from the journey`, () => setPerson(i, { hidden: was })) }, oops)
  }

  if (!loading && !user) return <Navigate to="/profile" replace state={{ from: '/legends' }} />

  const page = body => <SagaShell className="lg"><HallContext value={hall}><div className="lg-page ip" style={VARS}>{body}<UndoToast {...toast.props} accent={C.gold} /></div></HallContext></SagaShell>
  if (isPast && all) return page(<Past listKey={key} onKey={setKey} kept={all.history[key] || []} now={seatsOf(list)} back={`/legends?list=${key}`} />)

  const first = list[0]?.position === 1 ? list[0].tmdbId : null
  const waiting = !own.ready || seated.some(i => !isIn(i))
  return page(
    <>
      <section className="lg-hero" aria-labelledby="lg-title">
        <div className="lg-land"><Scene place="legends" /></div>
        <div className="lg-say">
          <h1 id="lg-title">Legends</h1>
          <p className="lg-words">The ones who made you stay for one more episode</p>
          <Switch value={key} onChange={setKey} />
        </div>
        <div className="lg-first" data-mid key={first}>
          <Doorway look={LOOK} cover={first && hall.photo(first) ? tmdbPosterProps(hall.photo(first), '220px') : null} title={first ? hall.name(first) : ''} />
          <p><small>Your first seat</small><b>{first ? hall.name(first) : all ? 'Still empty' : ' '}</b>{first && hall.title(first) && <q>{hall.title(first)}</q>}</p>
        </div>
      </section>
      <Roof />
      <div className="lg-hall">
        {!all ? <Card look={LOOK} title={`Top 10 ${listName(key)}`} rune="ᛏ">{store.failed ? <Alert onRetry={reload}>Couldn’t load your Legends. Your data is safe.</Alert> : <p className="ip-note" role="status">Opening the hall…</p>}</Card> : <>
          <Sums seated={seated} waiting={waiting} />
          {own.failed && <Alert onRetry={own.retry}>Couldn’t load all of your lists, so some numbers here are too low. Your data is safe.</Alert>}
          {!waiting && seated.some(i => lost.has(i)) && <Alert onRetry={again}>Couldn’t load everyone in this list, so some numbers here are too low.</Alert>}
          <Card look={LOOK} title={`Top 10 ${listName(key)}`} rune="ᛏ" end={<>{!compact && list.length > 0 && <small className="lg-hint">Drag to reorder, press to read more</small>}<Link className="ip-link" to={`/legends?list=${key}&past=1`}>Past rankings</Link></>}>
            <div className="lg-board">
              <DashThemeContext.Provider value={DASH}><Top10Board key={key} adapter={adapter} given={boardList} onChange={onBoard} showUndo={undoable} isCompact={compact} /></DashThemeContext.Provider>
            </div>
            <div className="lg-bench">
              <h3>The bench</h3>
              {bench.length ? <ul>{bench.map(i => <li key={i} className={i === id ? 'is-on' : ''}><button type="button" className="lg-who-is" onClick={() => pick(i)}><Face id={i} size={40} /><b>{hall.name(i)}</b></button>{list.length < 10 && <button type="button" className="lg-plan" aria-label={`Give ${hall.name(i)} a seat`} onClick={() => give(i)}><Ico d={PLUS} /></button>}</li>)}</ul>
                : <p className="ip-note">No one is waiting for a seat.</p>}
            </div>
          </Card>
          <div ref={panel}>{id && <Person key={`${key}:${id}`} id={id} listKey={key} person={people.get(id)} lost={lost.has(id)} onRetry={again} own={all.people[id]} rank={list.find(e => e.tmdbId === id)?.position} mine={mine} kept={kept} onKept={k => setKept(s => new Set(s).add(k))}
            onSet={v => set(id, v)} onPhoto={src => newPhoto(id, src)} onHide={t => hide(id, t)} onBench={() => toBench(id)} onSeat={() => give(id)} onDrop={() => drop(id)} say={m => toast.show(m)} />}</div>
          <Below listKey={key} seated={seated} everyone={everyone} hints={hints} looking={!own.ready || credits.loading || !triedAll} waiting={waiting} onGive={give} />
        </>}
        <End look={LOOK} />
      </div>
    </>,
  )
}
