// The Dashboard, the same in every realm: the moving slides, what's trending,
// what you're on, your Top 10, then what's new. Each realm hands it its look,
// its words and its titles (useAnilistDash.js, pages/TmdbRealm/Dashboard.jsx).
import { useCallback, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useNow } from '../../hooks/useNow'
import { relativeTime } from '../../utils/display'
import { weekListPath } from '../../utils/listFilters'
import { Card, End } from '../info/Carving'
import { entryHref, REALM_META, themeVars } from '../featureTheme'
import { workKey } from '../profile/useWorkList'
import { knot } from '../info/infoFormat'
import DashSpotlight, { PlusIcon, SpotlightSkeleton } from '../DashSpotlight'
import Rail from '../Rail'
import { lastTouched } from './dashKit'
import { lastAdded, nextNote, onTheGo, placeOf, weekDays } from './dashData'
import '@fontsource/metamorphous/400.css'
import '../carved.css'
import '../info/InfoView.css'
import './DashView.css'

const SLIDES = 5, TOLD = 5, TREND = 25, RECENT = 20, NOW = 40, WAITING = 6, LINES = 5, READY = 6, WEEK = 8
const SIZES = { slide: '200px', row: '(max-width: 767px) 118px, 188px', now: '(max-width: 767px) 124px, 172px', rank: '50px', line: '56px', find: '58px' }
const SHORT = { 'Plan to Watch': 'Planned', 'Plan to Read': 'Planned' }
const PAD = { gap: 'var(--dv-gap)', paddingTop: 6, paddingBottom: 4 }

const Star = () => <svg className="dv-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.8 6.3 6.7.7-5 4.6 1.4 6.7L12 17.3l-5.9 3.5 1.4-6.7-5-4.6 6.7-.7z" /></svg>
const Plus = () => <svg className="dv-plus" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5.5v13M5.5 12h13" /></svg>
const All = ({ to, what }) => <Link className="ip-link dv-all" to={to} aria-label={`See all: ${what}`}>See all<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></Link>
const Score = ({ m, as: As = 'em', ...rest }) => (m.score ? <As {...rest}><Star />{m.score}</As> : null)
const about = m => [m.type, m.year].filter(Boolean).join(' · ')

const Cover = ({ image, Emblem, now }) => (image?.src
  ? <img {...image} alt="" draggable="false" decoding="async" loading={now ? undefined : 'lazy'} />
  : <span className="dv-bare"><Emblem size={24} color="currentColor" strokeWidth={1.2} /></span>)

/** One of your titles: its page, or its form when it has none. */
function Mine({ realm, entry, onEdit, className, children }) {
  const to = entryHref(realm, entry)
  return to
    ? <Link className={className} to={to}>{children}</Link>
    : <button type="button" className={className} onClick={() => onEdit(entry)} aria-label={`Edit ${entry.title}`}>{children}</button>
}

// ── While a box loads, and when it couldn't ─────────────────────────────────
const Failed = ({ what, onRetry }) => (
  <div className="dv-failed" role="alert">
    <p className="ip-note">Couldn’t load {what}.</p>
    <button type="button" className="ip-btn" onClick={onRetry} aria-label={`Try again: ${what}`}>Try again</button>
  </div>
)
const Waits = ({ as, count, what }) => (
  <div className={`dv-waits is-${as}`} role="status" aria-label={`Loading ${what}`}>{Array.from({ length: count }, (_, i) => <span key={i} className="ip-wait" />)}</div>
)
/** A box's inside: its titles once they're here. as, count: the shape it waits in */
function Fill({ box, what, as, count, empty, children }) {
  if (box.state === 'loading') return <Waits as={as} count={count} what={what} />
  if (box.state === 'error') return <Failed what={what} onRetry={box.retry} />
  return empty ? <p className="ip-note">{empty}</p> : children()
}

// Once a title is added its + is gone, so the keyboard goes to its link instead
const plan = async (work, m, button) => {
  const box = button.closest('li, .dv-poster, .dv-words')
  const added = await work.onAdd(m)
  if (added && box && [document.body, button].includes(document.activeElement)) box.querySelector('a')?.focus({ preventScroll: true })
  return added
}

// ── Titles from the catalogue ───────────────────────────────────────────────
function AddTo({ m, work }) {
  const entry = work.find(m)
  if (entry) return <span className="dv-mine">{SHORT[entry.status] || entry.status}</span>
  if (!work.ready) return null
  return <button type="button" className="dv-add" onClick={e => plan(work, m, e.currentTarget)} disabled={work.adding.has(workKey(m))} aria-label={`Add ${m.title} to ${work.plan}`} title={work.plan}><span><Plus /></span></button>
}

/** work: its + ; left out where there is no room for one */
const Poster = ({ m, work, poster, look }) => (
  <div className="dv-poster">
    <Link to={m.to}>
      <span className="dv-art" data-rail-art=""><Cover image={poster(m, SIZES.row)} Emblem={look.Emblem} /><Score m={m} /></span>
      <b>{m.title}</b><small>{about(m)}</small>
    </Link>
    {work && <AddTo m={m} work={work} />}
  </div>
)

const Row = ({ items, label, name, look, ...rest }) => <Rail label={label} colors={look} storeKey={name} style={PAD}>{items.map(m => <Poster key={m.key} m={m} look={look} {...rest} />)}</Rail>

// "+ Plan to watch" beside a title told in full, or where it already is
function PlanIt({ m, work, words, className, icon, onAdded }) {
  const entry = work.find(m)
  if (entry) return <span className="dv-have">In your list: <b>{entry.status}</b></span>
  if (!work.ready) return null
  const busy = work.adding.has(workKey(m))
  return (
    <button type="button" className={className} disabled={busy} aria-label={`Add ${m.title} to ${work.plan}`}
      onClick={async e => { if (await plan(work, m, e.currentTarget)) onAdded?.() }}>{icon}<span>{busy ? 'Adding…' : words.plan}</span></button>
  )
}

// The moving slides: the five most trending titles
function Slides({ box, words, look: { C, Filigree }, work, poster }) {
  const slides = useMemo(() => box.items.slice(0, SLIDES).map(m => ({
    id: m.id, kind: m.kind || '', item: m, title: m.title, to: m.to, art: m.art?.src, artIsCover: m.art?.isCover, poster: poster(m, SIZES.slide).src,
    score: m.score, meta: [m.type, m.year].filter(Boolean), genres: m.genres, synopsis: m.text,
  })), [box.items, poster])
  if (box.state !== 'loading' && !slides.length) return null
  return (
    <div className="dv-slides">
      {box.state === 'loading' ? <SpotlightSkeleton theme={C} /> : (
        <DashSpotlight theme={C} slides={slides} label={`Spotlight: trending ${words.all}`}
          renderAction={(s, onAdded) => <PlanIt m={s.item} work={work} words={words} className="ygg-hero-btn alt" icon={<PlusIcon />} onAdded={onAdded} />} />
      )}
      <Filigree color={C.gold} size={20} opacity={0.75} inset={9} />
    </div>
  )
}

// The ones after the slides: one told in full, four a press away, the rest in a row
function Trending({ box, words, look, to, work, poster, name }) {
  const [at, setAt] = useState(0)
  const from = box.items.length > SLIDES + 1 ? SLIDES : 0
  const top = box.items.slice(from, from + TOLD), rest = box.items.slice(from + TOLD)
  const m = top[Math.min(at, top.length - 1)], what = `trending ${words.all}`
  return (
    <Card look={look} data-box="trending" title="Trending now" rune="ᚦ" end={<All to={to} what={what} />}>
      <Fill box={box} what={what} as="lead" count={2} empty={!m && 'Nothing is trending right now.'}>{() => <>
        <div className="dv-lead">
          <article className="dv-tale">
            <div key={m.key} className={`dv-scene${m.art?.isCover ? ' is-cover' : ''}`} aria-hidden="true">{m.art?.src && <img src={m.art.src} alt="" decoding="async" />}</div>
            <div aria-live="polite"><div className="dv-words" key={m.key}>
              <h3><Link to={m.to}>{m.title}</Link></h3>
              <p className="dv-facts"><Score m={m} as="span" className="is-score" /><span>{about(m)}</span><span>{m.genres.join(', ')}</span></p>
              <p className="dv-story">{m.text}</p>
              <div className="dv-acts">
                <Link className="ip-btn" to={m.to} aria-label={`Open ${m.title}`}>Open</Link>
                <PlanIt m={m} work={work} words={words} className="ip-btn" icon={<Plus />} />
              </div>
            </div></div>
          </article>
          <ol className="dv-ranks">
            {top.map((t, i) => (
              <li key={t.key}><button type="button" aria-pressed={t === m} aria-label={`${from + i + 1}. ${t.title}`} onClick={() => setAt(i)}>
                <i>{from + i + 1}</i><Cover image={poster(t, SIZES.rank)} Emblem={look.Emblem} /><span><b>{t.title}</b><small>{about(t)}</small></span>
              </button></li>
            ))}
          </ol>
        </div>
        {rest.length > 0 && <Row items={rest} label={`More trending ${words.all}`} name={name} look={look} work={work} poster={poster} />}
      </>}</Fill>
    </Card>
  )
}

function Liked({ box, look, poster, entryPoster }) {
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
}

function Soon({ box, words, look, to, poster }) {
  const what = `upcoming ${words.all}`
  return (
    <Card look={look} data-box="soon" title="Coming soon" rune="ᛞ" end={<All to={to} what={what} />}>
      <Fill box={box} what={what} as="lines" count={LINES} empty={!box.items.length && 'Nothing announced right now.'}>{() => (
        <ul className="dv-lines">{box.items.slice(0, LINES).map(m => (
          <li key={m.key}><Link className="dv-line" to={m.to}><Cover image={poster(m, SIZES.line)} Emblem={look.Emblem} /><span><b>{m.title}</b><small>{[m.type, m.day].filter(Boolean).join(' · ')}</small></span><em>{m.when}</em></Link></li>
        ))}</ul>
      )}</Fill>
    </Card>
  )
}

const Turn = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 8A8 8 0 1 0 20 13M20 4v4.5h-4.5" /></svg>
function Explore({ box, words, look, work, poster }) {
  return (
    <Card look={look} data-box="explore" title="Explore" rune="ᚱ" end={box.state === 'ready' && box.items.length > 0 && <button type="button" className="ip-link dv-all" onClick={box.cast} title="Show other titles"><Turn />{words.cast}</button>}>
      <Fill box={box} what={`${words.all} to explore`} as="finds" count={8} empty={!box.items.length && 'Nothing new to show: it’s all in your list.'}>{() => (
        <ul className="dv-finds" aria-live="polite">{box.items.map(m => (
          <li key={m.key}>
            <Link to={m.to}><Cover image={poster(m, SIZES.find)} Emblem={look.Emblem} /><span><b>{m.title}</b><small>{about(m)}</small><small>{m.genres.join(', ')}</small><Score m={m} /></span></Link>
            <AddTo m={m} work={work} />
          </li>
        ))}</ul>
      )}</Fill>
    </Card>
  )
}

// ── Your own titles ─────────────────────────────────────────────────────────
// What you're on, the newest first: covers like every other row, with your place under each
function NowOn({ list, titles, realm, words, look, path, entryPoster, onMore, onEdit }) {
  const meta = REALM_META[realm], word = meta.unit.slice(0, -1), heading = `Currently ${meta.active.toLowerCase()}`
  const planned = list.entries.some(e => e.status === meta.plan)
  const on = `${path}?${new URLSearchParams({ page: 'My List', status: meta.active })}`
  return (
    <Card look={look} title={heading} rune="ᚹ" end={titles.length > 0 && <All to={on} what={`${words.all} you’re ${meta.active.toLowerCase()}`} />}>
      <Fill box={list} what="your list" as="row" count={8}>{() => (titles.length ? (
        <Rail label={heading} colors={look} storeKey={`${path}:rail:now`} style={PAD}>
          {titles.slice(0, NOW).map(({ entry, place, note }) => (
            <div className="dv-poster is-now" key={entry._id}>
              <Mine realm={realm} entry={entry} onEdit={onEdit}>
                <span className="dv-art" data-rail-art=""><Cover image={entryPoster(entry.coverImage, SIZES.now)} Emblem={look.Emblem} now />{place.part != null && <i className="dv-way"><i style={{ width: `${place.part * 100}%` }} /></i>}</span>
                <b>{entry.title}</b><small>{place.text}</small>{note && <small className={note.soon ? 'is-soon' : undefined}>{note.text}</small>}
              </Mine>
              {place.more && <button type="button" className="dv-add" onClick={() => onMore(entry)} aria-label={`One more ${word} of ${entry.title}`} title={`One more ${word}`}><span><Plus /></span></button>}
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

// In a quiet week, titles you planned fill the box
const FEW = 3
function Ready({ entries, count, realm, path, look, entryPoster, onEdit }) {
  const { plan } = REALM_META[realm]
  const planned = useMemo(() => entries.filter(e => e.status === plan).sort((a, b) => lastTouched(b) - lastTouched(a)).slice(0, count), [entries, plan, count])
  if (!planned.length) return null
  return (
    <section className="dv-ready">
      <h3>Ready to start<Link className="ip-link" to={`${path}?${new URLSearchParams({ page: 'My List', status: plan })}`}>Your plan</Link></h3>
      <ul className="dv-lines">{planned.map(e => (
        <li key={e._id}><Mine className="dv-line" realm={realm} entry={e} onEdit={onEdit}>
          <Cover image={entryPoster(e.coverImage, SIZES.line)} Emblem={look.Emblem} /><span><b>{e.title}</b><small>{[e.format || e.type, e.year].filter(Boolean).join(' · ')}</small></span>
        </Mine></li>
      ))}</ul>
    </section>
  )
}

function Week({ box, days, entries, realm, words, look, path, entryPoster, onEdit }) {
  const [whole, setWhole] = useState(false)
  const coming = days.flatMap(d => d.items.map(t => t.entry))
  // A full week folds after the first days (sooner on a phone, see the styles)
  const late = days.findIndex((d, i) => i > 0 && days.slice(0, i + 1).reduce((n, x) => n + x.items.length, 0) > WEEK)
  return (
    <Card look={look} data-box="week" title="This week" rune="ᛃ" end={<All to={weekListPath(path.slice(1))} what={`${words.all} you follow`} />}>
      <Fill box={box} what={box.of ? 'this week’s episodes' : 'your list'} as="lines" count={6}>{() => <>
        {!days.length && <p className="ip-note">Nothing you’re watching or planning comes out in the next seven days.</p>}
        <ol className={`dv-week${whole ? ' is-whole' : ''}`}>
          {days.map((d, i) => (
            <li key={d.key} className={[d.today && 'is-today', late > 0 && i >= late && 'is-late'].filter(Boolean).join(' ') || undefined}>
              <h3>{d.name}<small>{d.date}</small></h3>
              <ul>{d.items.map(t => (
                <li key={`${t.entry._id}:${t.ep}`}><Mine className="dv-line" realm={realm} entry={t.entry} onEdit={onEdit}>
                  <Cover image={entryPoster(t.entry.coverImage, SIZES.line)} Emblem={look.Emblem} /><span><b>{t.entry.title}</b><small>{t.season > 1 && `Season ${t.season}, `}{t.season > 1 ? 'episode' : 'Episode'} {t.ep}{t.time && ` · ${t.time}`}{t.planned && ' · planned'}</small></span>
                </Mine></li>
              ))}</ul>
            </li>
          ))}
        </ol>
        {(days.length > 3 || late > 0) && <button type="button" className={`ip-btn dv-whole${late > 0 ? '' : ' is-small'}`} aria-expanded={whole} onClick={() => setWhole(w => !w)}>{whole ? 'Show fewer days' : 'Show the whole week'}</button>}
        {coming.length <= FEW && <Ready entries={entries.filter(e => !coming.includes(e))} count={READY - coming.length} realm={realm} path={path} look={look} entryPoster={entryPoster} onEdit={onEdit} />}
      </>}</Fill>
    </Card>
  )
}

// Where chapters come out on no fixed day: what is waiting to be read
function Waiting({ list, titles, realm, look, path, entryPoster, onEdit }) {
  // The ones with something new first, in the order you last read them
  const shown = [...titles.filter(t => t.behind > 0), ...titles.filter(t => !(t.behind > 0))].slice(0, WAITING)
  return (
    <Card look={look} data-box="week" title="New chapters" rune="ᛃ" end={<All to={`${path}?page=My+List&status=Reading`} what="titles you’re reading" />}>
      <Fill box={list} what="your list" as="lines" count={WAITING}>{() => <>
        {!shown.length && <p className="ip-note">New chapters of what you’re reading show here.</p>}
        <ul className="dv-lines is-tall">{shown.map(({ entry, behind }) => (
          <li key={entry._id}><Mine className="dv-line" realm={realm} entry={entry} onEdit={onEdit}>
            <Cover image={entryPoster(entry.coverImage, SIZES.line)} Emblem={look.Emblem} /><span><b>{entry.title}</b><small>You’re on chapter {entry.chapters?.current || 0}</small></span>{behind != null && <em className={behind ? 'is-new' : undefined}>{behind ? `${behind} new` : 'All read'}</em>}
          </Mine></li>
        ))}</ul>
        {shown.length <= FEW && <Ready entries={list.entries} count={READY - shown.length} realm={realm} path={path} look={look} entryPoster={entryPoster} onEdit={onEdit} />}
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
            <Cover image={entryPoster(e.coverImage, SIZES.line)} Emblem={look.Emblem} /><span><b>{e.title}</b><small><u style={{ background: statusColor[e.status] }} />{e.status} · {e.pendingSync ? 'waiting to sync' : relativeTime(e.createdAt)}</small></span>{e.rating > 0 && <em className="is-mine" aria-label={`My score ${e.rating}`}>{e.rating}</em>}
          </Mine></li>
        ))}</ul>
      )}</Fill>
    </Card>
  )
}

// One line on what's next for you
function Lead({ list, titles, words, chapters }) {
  const { pathname, search } = useLocation()
  if (list.state === 'off') return <p className="dv-say"><Link to="/profile" state={{ from: pathname + search }}>Sign in</Link> to see your own {words.all} here.</p>
  if (list.state !== 'ready') return <p className="dv-say">{list.state === 'error' ? 'Your list couldn’t be reached just now.' : 'Fetching your list…'}</p>
  const fresh = chapters ? titles.reduce((n, t) => n + (t.behind || 0), 0) : 0
  if (fresh) return <p className="dv-say"><b>{fresh} new chapter{fresh === 1 ? '' : 's'}</b> waiting for you</p>
  const next = titles.filter(t => t.note?.days < 7).sort((a, b) => a.note.at - b.note.at)[0]
  if (next) return <p className="dv-say">Next up: <b>{next.entry.title}</b>, {next.note.when}</p>
  return <p className="dv-say">{titles.length ? <><b>{titles.length}</b> on the go</> : 'What will you begin next?'}</p>
}

/**
 * realm       'anime' | 'manga' | 'drama' | 'screen'
 * look        its colours and ornaments; words: { line, all, plan, cast }
 * list        your list: { state: 'off' (signed out) | 'loading' | 'error' | 'ready', entries, retry }
 * work        useWorkList's: what's in your list, and a + that plans
 * boxes       { trending, recent, soon, explore }: { state, retry, items }; `liked` has groups, or is null
 * airing      { state, retry, of(entry) → [{ ep, at, timed, season? }] }, or null where nothing airs
 * behindOf    (entry) → chapters out that you haven't read, null when unknown
 * poster, entryPoster   (item, sizes) and (stored cover, sizes) → image props
 * statusColor { [status]: colour }; onMore(entry): one more watched or read
 * form        (entry, close) → its edit form, for a title with no page
 * note        shown above the boxes while the catalogue is slow
 */
export default function DashView({ realm, look, words, list, work, boxes, airing, behindOf, poster, entryPoster, statusColor, onMore, form, top10, note }) {
  const { C } = look, meta = REALM_META[realm], { path } = meta
  const now = useNow()
  const [editing, setEditing] = useState(null)
  const close = useCallback(() => setEditing(null), [])
  const own = { realm, look, words, path, entryPoster, onEdit: setEditing }
  const sold = { look, words, work, poster }
  const mine = list.state !== 'off', { entries } = list

  // Each keeps its place while you're here: a + mustn't move the next one under your finger
  const [touched, setTouched] = useState({})
  const arrived = entries.filter(e => e.status === meta.active && !(e._id in touched))
  if (arrived.length) setTouched({ ...touched, ...Object.fromEntries(arrived.map(e => [e._id, lastTouched(e)])) })
  const titles = useMemo(() => onTheGo(entries, meta.active, touched).map(entry => {
    const behind = behindOf ? behindOf(entry) : null
    const next = airing?.of(entry).find(e => (e.timed ? e.at > now : true))
    const told = behind > 0 ? { text: `${behind} new chapter${behind === 1 ? '' : 's'}`, soon: true } : nextNote(next, now)
    return { entry, behind, place: placeOf(realm, entry), note: told && { ...told, at: next?.at } }
  }), [entries, meta, realm, touched, airing, behindOf, now])
  const days = useMemo(() => (airing ? weekDays(entries.flatMap(entry => {
    const planned = entry.status === meta.plan
    return planned || entry.status === meta.active ? airing.of(entry).map(e => ({ ...e, entry, planned })) : []
  }), now) : []), [entries, meta, airing, now])

  // No title twice: Recently released leaves out what Trending shows
  const trending = useMemo(() => ({ ...boxes.trending, items: boxes.trending.items.slice(0, TREND) }), [boxes.trending])
  const recent = useMemo(() => {
    const seen = new Set(trending.items.map(m => m.key)), all = boxes.recent.items, fresh = all.filter(m => !seen.has(m.key))
    return { ...boxes.recent, items: (fresh.length >= LINES ? fresh : all).slice(0, RECENT) }
  }, [boxes.recent, trending])
  const tab = name => `${path}?page=Archive&tab=${name}`

  return (
    <div className="dv ip yf" style={{ ...themeVars(C), '--ip-knot': knot(C.gold) }}>
      <header className="dv-top">
        <p className="dv-eyebrow">{words.line}</p>
        <h1>Dashboard</h1>
        <Lead list={list} titles={titles} words={words} chapters={!!behindOf} />
      </header>
      {note}
      <Slides box={trending} {...sold} />
      <div className="dv-land">
        <div className={`dv-pair${mine ? '' : ' is-alone'}`}>
          <Trending box={trending} to={tab('trending')} name={`${path}:rail:trending`} {...sold} />
          {mine && (airing
            ? <Week box={list.state === 'ready' ? airing : list} days={days} entries={entries} {...own} />
            : <Waiting list={list} titles={titles} {...own} />)}
        </div>
        {mine && <div className="dv-now"><NowOn list={list} titles={titles} onMore={onMore} {...own} /></div>}
        <div className="dv-ten">{top10}</div>
        <div className="dv-pair">
          <div className="dv-col">
            {boxes.liked && <Liked box={boxes.liked} entryPoster={entryPoster} look={look} poster={poster} />}
            <Card look={look} data-box="recent" title="Recently released" rune="ᚾ" end={<All to={tab('recent')} what={`recently released ${words.all}`} />}>
              <Fill box={recent} what={`recently released ${words.all}`} as="row" count={8} empty={!recent.items.length && 'Nothing new right now.'}>{() => <Row items={recent.items} label="Recently released" name={`${path}:rail:recent`} {...sold} />}</Fill>
            </Card>
          </div>
          <div className="dv-col">
            <Soon box={boxes.soon} to={tab('upcoming')} {...sold} />
            {mine && <Added list={list} statusColor={statusColor} {...own} />}
          </div>
        </div>
        <Explore box={boxes.explore} {...sold} />
        <End look={look} />
      </div>
      {editing && form(editing, close)}
    </div>
  )
}
