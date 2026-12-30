// The Dashboard, the same in every realm: the moving slides, what's new,
// what you're on, your Top 10, what's trending, then what's most popular. Each realm hands it its look,
// its words and its titles (useAnilistDash.js, pages/TmdbRealm/Dashboard.jsx).
import { memo, useCallback, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useNow } from '../../hooks/useNow'
import { relativeTime } from '../../utils/display'
import { weekListPath } from '../../utils/listFilters'
import { Card, End } from '../info/Carving'
import { entryHref, REALM_META, shortStatus, themeVars } from '../featureTheme'
import { knot } from '../info/infoFormat'
import DashSpotlight, { SpotlightSkeleton } from '../DashSpotlight'
import Rail from '../Rail'
import { useCarousel } from '../useCarousel'
import { about, lastTouched } from './dashKit'
import { All, Corners, Cover, Fill, Score, Thumb } from './DashParts'
import { EXPLORE_COUNT } from '../../utils/explorePick'
import { lastAdded, nextNote, nextOf, onTheGo, placeOf, slidesOf, toldOf, weekDays } from './dashData'
import Popular from './Popular'
import '../carved.css'
import '../info/InfoView.css'
import './DashView.css'

const TREND = 25, RECENT = 20, NOW = 40, LINES = 5
const SIZES = { slide: '200px', row: '(max-width: 767px) 118px, 166px', now: '(max-width: 767px) 124px, 172px', rank: '50px', line: '56px', tall: '110px' }
// (the covers rise under the mouse, so there is room above them)
const PAD = { gap: 'var(--dv-gap)', paddingTop: 14, paddingBottom: 4 }

/** One of your titles: its page, or its form when it has none. */
function Mine({ realm, entry, onEdit, className, children }) {
  const to = entryHref(realm, entry)
  return to
    ? <Link className={className} to={to}>{children}</Link>
    : <button type="button" className={className} onClick={() => onEdit(entry)} aria-label={`Edit ${entry.title}`}>{children}</button>
}

// ── Titles from the catalogue ───────────────────────────────────────────────
// Where it already is in your list
function Have({ m, find }) {
  const entry = find(m)
  return entry ? <span className="dv-mine">{shortStatus(entry.status)}</span> : null
}

const Poster = ({ m, find, poster, look, sizes = SIZES.row }) => (
  <div className="dv-poster">
    <Link to={m.to}>
      <span className="dv-art" data-rail-art=""><Cover image={poster(m, sizes)} Emblem={look.Emblem} /><Corners look={look} /><Score m={m} />{find && <Have m={m} find={find} />}</span>
      <span><b>{m.title}</b><small>{about(m)}</small></span>
    </Link>
  </div>
)

const Row = ({ items, label, name, look, ...rest }) => <Rail label={label} colors={look} storeKey={name} style={PAD}>{items.map(m => <Poster key={m.key} m={m} look={look} {...rest} />)}</Rail>

// The moving slides: the first of the trending titles. (The catalogue's boxes
// are drawn again only when their own titles change, not with every chapter
// that is looked up.)
const Slides = memo(function Slides({ box, words, look: { C, Filigree }, poster }) {
  const slides = useMemo(() => box.items.map(m => ({
    id: m.id, kind: m.kind || '', rank: m.rank, title: m.title, to: m.to, art: m.art?.isCover ? '' : m.art?.src, poster: poster(m, SIZES.slide).src,
    score: m.score, meta: [m.type, m.year].filter(Boolean), genres: m.genres, synopsis: m.text,
  })), [box.items, poster])
  if (box.state !== 'loading' && !slides.length) return null
  return (
    <div className="dv-slides">
      {box.state === 'loading' ? <SpotlightSkeleton theme={C} /> : (
        <DashSpotlight theme={C} slides={slides} label={`Spotlight: trending ${words.all}`} />
      )}
      <Filigree color={C.gold} size={20} opacity={0.75} inset={9} />
    </div>
  )
})

// The ones the slides don't show
const Trending = memo(function Trending({ box, words, to, ...row }) {
  const what = `trending ${words.all}`
  return (
    <Card look={row.look} data-box="trending" title="Trending now" rune="ᚦ" end={<All to={to} what={what} />}>
      <Fill box={box} what={what} as="row" count={8} empty={!box.items.length && 'Nothing is trending right now.'}>{() => <Row items={box.items} label="Trending now" {...row} />}</Fill>
    </Card>
  )
})

// What's new, on the big display: five told in full, sliding from one to the
// next (each stands to the left or right of the one shown), the others in a row
const Recent = memo(function Recent({ box, words, look, to, find, poster, name }) {
  const { told, items } = box, count = told.length, what = `recently released ${words.all}`
  const { i, pick, paused, props } = useCarousel(count)
  const side = n => { const d = (n - i + count) % count; return d > count / 2 ? d - count : d }
  return (
    <Card look={look} data-box="recent" title="Recently released" rune="ᚾ" end={<All to={to} what={what} />}>
      <Fill box={box} what={what} as="lead" count={2} empty={!count && 'Nothing new right now.'}>{() => <>
        <div className="dv-lead" {...props}>
          <div className="dv-tales">
            {told.map((m, n) => (
              <article key={m.key} className="dv-tale" style={{ '--side': side(n) }} data-on={n === i || undefined} inert={n !== i}>
                <div className={`dv-scene${m.art?.isCover ? ' is-cover' : ''}`} aria-hidden="true">{m.art?.src && <img src={m.art.src} alt="" decoding="async" draggable="false" />}</div>
                <div className="dv-words">
                  <h3><Link to={m.to}>{m.title}</Link></h3>
                  <p className="dv-facts"><Score m={m} as="span" className="is-score" /><span>{about(m)}</span><span>{m.genres.join(', ')}</span></p>
                  {m.text && <p className="dv-text">{m.text}</p>}
                </div>
              </article>
            ))}
          </div>
          {/* Said when it changes by hand, not as they turn by themselves */}
          <p className="ip-sr" aria-live="polite">{paused ? told[i].title : ''}</p>
          <ol className="dv-ranks">
            {told.map((t, n) => (
              <li key={t.key}><button type="button" aria-pressed={n === i} aria-label={`Show ${t.title}`} onClick={() => pick(n)}>
                <Thumb image={poster(t, SIZES.rank)} look={look} /><span><b>{t.title}</b><small>{about(t)}</small></span>
              </button></li>
            ))}
          </ol>
        </div>
        {items.length > 0 && <Row items={items} label={`More ${what}`} name={name} look={look} find={find} poster={poster} />}
      </>}</Fill>
    </Card>
  )
})

const Liked = memo(function Liked({ box, look, poster, entryPoster }) {
  const what = 'recommendations for you'
  return (
    <Card look={look} data-box="liked" title="Because you liked" rune="ᚷ" end={<All to="/oracle" what={what} />}>
      <Fill box={box} what={what} as="row" count={9}>{() => (
        <div className="dv-liked" data-groups={box.groups.length}>
          {box.groups.map(({ seed, items }) => (
            <section key={seed._id} aria-label={`Because you liked ${seed.title}`}>
              <h3><Cover image={entryPoster(seed.coverImage, SIZES.line)} Emblem={look.Emblem} /><span><b>{seed.title}</b><small>You gave it {seed.rating}</small></span></h3>
              <div>{items.map(m => <Poster key={m.key} m={m} look={look} poster={poster} />)}</div>
            </section>
          ))}
        </div>
      )}</Fill>
    </Card>
  )
})

const Soon = memo(function Soon({ box, words, look, to, poster }) {
  const what = `upcoming ${words.all}`
  return (
    <Card look={look} data-box="soon" title="Coming soon" rune="ᛞ" end={<All to={to} what={what} />}>
      <Fill box={box} what={what} as="lines" count={LINES} empty={!box.items.length && 'Nothing announced right now.'}>{() => (
        <ul className="dv-lines">{box.items.slice(0, LINES).map(m => (
          <li key={m.key}><Link className="dv-line" to={m.to}><Thumb image={poster(m, SIZES.line)} look={look} /><span><b>{m.title}</b><small>{[m.type, m.day].filter(Boolean).join(' · ')}</small></span><em>{m.when}</em></Link></li>
        ))}</ul>
      )}</Fill>
    </Card>
  )
})

const Turn = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 8A8 8 0 1 0 20 13M20 4v4.5h-4.5" /></svg>
// Four larger ones, sharing all the room there is down to the end of the box beside them
const Explore = memo(function Explore({ box, words, look, find, poster }) {
  return (
    <Card look={look} data-box="explore" title="Explore" rune="ᚱ" end={box.state === 'ready' && box.items.length > 0 && <button type="button" className="ip-link dv-all" onClick={box.cast} title="Show other titles"><Turn />{words.cast}</button>}>
      <Fill box={box} what={`${words.all} to explore`} as="tall" count={EXPLORE_COUNT} empty={!box.items.length && 'Nothing new to show: it’s all in your list.'}>{() => (
        <ul className="dv-lines is-tall" aria-live="polite">{box.items.map(m => {
          const entry = find(m)
          return (
            <li key={m.key}><Link className="dv-line" to={m.to}><Thumb image={poster(m, SIZES.tall)} look={look} /><span><b>{m.title}</b><small>{about(m)}</small><small>{m.genres.slice(0, 2).join(', ')}</small>{entry ? <em>{shortStatus(entry.status)}</em> : <Score m={m} />}</span></Link></li>
          )
        })}</ul>
      )}</Fill>
    </Card>
  )
})

// ── Your own titles ─────────────────────────────────────────────────────────
// What you're on, the newest first: covers like every other row, with your place under each
function NowOn({ list, titles, realm, words, look, path, entryPoster, onEdit }) {
  const meta = REALM_META[realm], heading = `Currently ${meta.active.toLowerCase()}`
  const planned = list.entries.some(e => e.status === meta.plan)
  const on = `${path}?${new URLSearchParams({ page: 'My List', status: meta.active })}`
  return (
    <Card look={look} title={heading} rune="ᚹ" end={titles.length > 0 && <All to={on} what={`${words.all} you’re ${meta.active.toLowerCase()}`} />}>
      <Fill box={list} what="your list" as="row" count={8}>{() => (titles.length ? (
        <Rail label={heading} colors={look} storeKey={`${path}:rail:now`} style={PAD}>
          {titles.slice(0, NOW).map(({ entry, place, note }) => (
            <div className="dv-poster is-now" key={entry._id}>
              <Mine realm={realm} entry={entry} onEdit={onEdit}>
                <span className="dv-art" data-rail-art=""><Cover image={entryPoster(entry.coverImage, SIZES.now)} Emblem={look.Emblem} now /><Corners look={look} /></span>
                <b>{entry.title}</b><small>{place}</small>{note && <small className={note.soon ? 'is-soon' : undefined}>{note.text}</small>}
              </Mine>
            </div>
          ))}
        </Rail>
      ) : (
        <div className="dv-none">
          <p className="ip-note">{planned ? `Nothing underway. Begin one you planned, or find something new.` : `Nothing underway. Find something to begin with.`}</p>
          {planned && <Link className="ip-btn" to={`${path}?${new URLSearchParams({ page: 'My List', status: meta.plan })}`}>{words.plan}</Link>}
          <Link className="ip-btn" to={`${path}?page=Archive`}>Open the Archive</Link>
        </div>
      ))}</Fill>
    </Card>
  )
}

// This week, Monday to Sunday: a button for each day, and what comes out on it.
// Where there is room (beside Recently released) the days after it follow.
function Week({ box, days, realm, words, look, entryPoster, onEdit }) {
  const { active, unit } = REALM_META[realm], Part = unit === 'chapters' ? 'Chapter' : 'Episode'
  const [picked, setPicked] = useState(null) // today, until you choose
  const at = picked ?? days.findIndex(d => d.today), any = days.some(d => d.items.length)
  const next = days.slice(at + 1).find(d => d.items.length)
  return (
    <Card look={look} data-box="week" title="This week" rune="ᛃ" end={<All to={weekListPath(realm)} what={`${words.all} you follow`} />}>
      <Fill box={box} what={box.of ? `this week’s ${unit}` : 'your list'} as="lines" count={6} empty={!any && `Nothing you’re ${active.toLowerCase()} or planning comes out this week.`}>{() => <>
        <div className="dv-days" role="group" aria-label="Day">
          {days.map(d => (
            <button key={d.key} type="button" aria-pressed={d.key === at} className={d.today ? 'is-today' : undefined} onClick={() => setPicked(d.key)}
              aria-label={`${d.name}${d.today ? ', today' : ''}: ${d.items.length || 'nothing'}`}>
              <span>{d.name.slice(0, 3)}</span><b>{d.number}</b><i data-any={d.items.length > 0 || undefined} />
            </button>
          ))}
        </div>
        <div className="dv-room is-week"><div key={at}>
          <ol className="dv-week" aria-live="polite">
            {days.slice(at).filter((d, i) => !i || d.items.length).map(d => (
              <li key={d.key} className={d.today ? 'is-today' : undefined}>
                <h3>{d.today ? 'Today' : d.name}<small>{d.date}</small></h3>
                {!d.items.length && <p className="ip-note">Nothing of yours. {next && <button type="button" className="ip-link" onClick={() => setPicked(next.key)}>Next: {next.name}</button>}</p>}
                <ul>{d.items.map(t => (
                  <li key={`${t.entry._id}:${t.season}:${t.ep}`}><Mine className="dv-line" realm={realm} entry={t.entry} onEdit={onEdit}>
                    <Thumb image={entryPoster(t.entry.coverImage, SIZES.line)} look={look} /><span><b>{t.entry.title}</b><small>{t.season > 1 && `Season ${t.season}, `}{t.season > 1 ? 'episode' : Part}{t.to ? `s ${t.ep}–${t.to}` : ` ${t.ep}`}{t.time && ` · ${t.time}`}{t.planned && ' · planned'}</small></span>
                    {t.aired && <em>Out</em>}
                  </Mine></li>
                ))}</ul>
              </li>
            ))}
          </ol>
          {box.note && <p className="ip-note dv-guess">{box.note}</p>}
        </div></div>
      </>}</Fill>
    </Card>
  )
}

function Added({ list, realm, look, path, entryPoster, statusColor, onEdit }) {
  const entries = lastAdded(list.entries, LINES)
  return (
    <Card look={look} data-box="added" title="Recently added" rune="ᚠ" end={<All to={`${path}?page=My+List`} what="my list" />}>
      <Fill box={list} what="your list" as="lines" count={LINES} empty={!entries.length && 'What you add to your list shows here.'}>{() => (
        <ul className="dv-lines">{entries.map(e => (
          <li key={e._id}><Mine className="dv-line" realm={realm} entry={e} onEdit={onEdit}>
            <Thumb image={entryPoster(e.coverImage, SIZES.line)} look={look} /><span><b>{e.title}</b><small><u style={{ background: statusColor[e.status] }} />{e.status} · {e.pendingSync ? 'waiting to sync' : relativeTime(e.createdAt)}</small></span>{e.rating > 0 && <em className="is-mine" aria-label={`My score ${e.rating}`}>{e.rating}</em>}
          </Mine></li>
        ))}</ul>
      )}</Fill>
    </Card>
  )
}

// Someone signed out sees the catalogue only
function SignIn({ words }) {
  const { pathname, search } = useLocation()
  return <p className="dv-say"><Link to="/profile" state={{ from: pathname + search }}>Sign in</Link> to see your own {words.all} here.</p>
}

/**
 * realm       'anime' | 'manga' | 'drama' | 'screen'
 * look        its colours and ornaments; words: { all, plan, cast, follow }
 * list        your list: { state: 'off' (signed out) | 'loading' | 'error' | 'ready', entries, retry }
 * find        a title's entry in your list
 * boxes       { trending, recent, soon, explore }: { state, retry, items }; `liked` has groups, or is null
 * airing      { state, retry, of(entry) → [{ ep, at, timed, season?, out?, guess? }], note? }: what comes out when
 * behindOf    (entry) → chapters out that you haven't read, null when unknown
 * poster, entryPoster   (item, sizes) and (stored cover, sizes) → image props
 * statusColor { [status]: colour }
 * source      the Archive's titles, for Most popular; add(title) puts one in your list
 * form        (entry, close) → its edit form, for a title with no page
 * note        shown above the boxes while the catalogue is slow
 */
export default function DashView({ realm, look, words, list, find, boxes, airing, behindOf, poster, entryPoster, statusColor, source, add, form, top10, note }) {
  const { C } = look, meta = REALM_META[realm], { path } = meta
  const now = useNow()
  const [editing, setEditing] = useState(null)
  const close = useCallback(() => setEditing(null), [])
  const own = { realm, look, words, path, entryPoster, onEdit: setEditing }
  const sold = { look, words, find, poster }
  const mine = list.state !== 'off', { entries } = list

  // Each keeps its place while you're here, also when one is edited
  const [touched, setTouched] = useState({})
  const arrived = entries.filter(e => e.status === meta.active && !(e._id in touched))
  if (arrived.length) setTouched({ ...touched, ...Object.fromEntries(arrived.map(e => [e._id, lastTouched(e)])) })
  const titles = useMemo(() => onTheGo(entries, meta.active, touched).map(entry => {
    const behind = behindOf ? behindOf(entry) : null
    const next = nextOf(airing.of(entry), now)
    const told = behind > 0 ? { text: `${behind} new chapter${behind === 1 ? '' : 's'}`, soon: true } : nextNote(next, now, meta.unit === 'chapters' ? 'Ch' : 'Ep')
    return { entry, place: placeOf(realm, entry), note: told }
  }), [entries, meta, realm, touched, airing, behindOf, now])
  const days = useMemo(() => {
    const all = entries.flatMap(entry => {
      const planned = entry.status === meta.plan
      return planned || entry.status === meta.active ? airing.of(entry).map(e => ({ ...e, entry, planned })) : []
    })
    return weekDays(all, now)
  }, [entries, meta, airing, now])

  // No title twice: the slides, what's new on the big display, then the two rows
  const trending = useMemo(() => ({ ...boxes.trending, items: boxes.trending.items.slice(0, TREND).map((m, i) => ({ ...m, rank: i + 1 })) }), [boxes.trending])
  const [slides, chart] = useMemo(() => slidesOf(trending.items), [trending])
  const slideBox = useMemo(() => ({ ...trending, items: slides }), [trending, slides])
  const recent = useMemo(() => {
    const without = (items, taken) => { const keys = new Set(taken.map(m => m.key)); return items.filter(m => !keys.has(m.key)) }
    const [told, rest] = toldOf(without(boxes.recent.items, slides))
    return { ...boxes.recent, told, items: without(rest, trending.items).slice(0, RECENT) }
  }, [boxes.recent, slides, trending])
  const others = useMemo(() => {
    const told = new Set(recent.told.map(m => m.key))
    return { ...trending, items: chart.filter(m => !told.has(m.key)) }
  }, [trending, chart, recent])
  const tab = name => `${path}?page=Archive&tab=${name}`

  return (
    <div className="dv ip yf" style={{ ...themeVars(C), '--ip-knot': knot(C.gold) }}>
      {!mine && <SignIn words={words} />}
      {note}
      <Slides box={slideBox} {...sold} />
      <div className="dv-land">
        <div className={`dv-pair${mine ? '' : ' is-alone'}`}>
          <Recent box={recent} to={tab('recent')} name={`${path}:rail:recent`} {...sold} />
          {mine && <Week box={list.state === 'ready' ? airing : list} days={days} {...own} />}
        </div>
        {mine && <div className="dv-now"><NowOn list={list} titles={titles} {...own} /></div>}
        <div className="dv-ten">{top10}</div>
        <div className="dv-pair">
          <div className="dv-col">
            {boxes.liked && <Liked box={boxes.liked} entryPoster={entryPoster} look={look} poster={poster} />}
            <Trending box={others} to={tab('trending')} name={`${path}:rail:trending`} {...sold} />
            <Popular realm={realm} source={source} add={mine && list.state === 'ready' ? add : null} {...sold} />
          </div>
          <div className="dv-col">
            <Soon box={boxes.soon} to={tab('upcoming')} {...sold} />
            {mine && <Added list={list} statusColor={statusColor} {...own} />}
            <Explore box={boxes.explore} {...sold} />
          </div>
        </div>
        <End look={look} />
      </div>
      {editing && form(editing, close)}
    </div>
  )
}
