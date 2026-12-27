// What My List shows under its controls, in every realm: the table (desktop),
// cards (phones) or covers, and the loading, failed and empty states. A realm
// brings only its `look`:
//
//   C, Emblem             its palette and sign
//   STATUS_COLOR          { status: colour }
//   source                who its titles come from ("AniList", "TMDB")
//   repeatKey             'rewatchCount' | 'rereadCount'
//   href(entry)           its Info page, or null (then it opens the editor)
//   poster(src, sizes)    <img> props for a stored cover
//   kind(entry)           its origin ("Korean", "Manhwa"), or null in a realm without
import { memo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { relativeTime, fullDate } from '../../utils/display'
import { useCalmScroll } from '../../hooks/useCalmScroll'
import { useStableCallback } from '../../hooks/useStableCallback'
import { SortHeaderCell } from '../SortControls'
import { TagLine } from '../Tags'
import SerpentScore from '../score/SerpentScore'
import { SMALL_GROOVE, smallSerpent } from '../score/serpent'
import { dirLabel, defaultDir, emptyReason, formatDate, progressOf, tableMinWidth } from './listModel'

const Icon = ({ children }) => <svg className="ml-i" viewBox="0 0 24 24" aria-hidden="true" focusable="false">{children}</svg>
const AGAIN = <Icon><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" /></Icon>
const PENCIL = <Icon><path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4" /></Icon>
const PLUS = <Icon><path d="M12 5v14M5 12h14" /></Icon>
const CLOUD = <Icon><path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.1 4.5 4.5 0 0 0 7 18zM12 11v3l2 1.2" /></Icon>
const NONE = <span className="ml-none">—</span>

// ── The parts of an entry ───────────────────────────────────────────────────
function Cover({ entry, look: { Emblem, poster }, sizes, children }) {
  return (
    <span className="ml-cover">
      {entry.coverImage ? <img {...poster(entry.coverImage, sizes)} alt="" loading="lazy" decoding="async" /> : <span className="ml-blank"><Emblem size={26} color="currentColor" strokeWidth={1.2} /></span>}
      {children}
    </span>
  )
}

const Status = ({ entry, runes }) => <span className="ml-status"><i aria-hidden="true">{runes[entry.status]}</i>{entry.status}</span>

function Amount({ p }) {
  const [now, of] = p.text.split(' / ')
  return <span className="ml-amount">{now}{of && <span> / {of}</span>}</span>
}

/** Your way through it, as a serpent that has swum that far. */
function Serpent({ pct }) {
  const s = pct >= 1 ? smallSerpent(pct) : null
  return (
    <svg className="ml-serpent" viewBox="14 10 372 28" aria-hidden="true">
      <path className="is-groove" d={SMALL_GROOVE} />
      {s && <><path className="is-skin" d={s.skin} /><path className="is-head" d={s.head} /></>}
    </svg>
  )
}

const Again = ({ n, look }) => <span className="ml-again" title={look.repeatKey === 'rereadCount' ? 'Reread' : 'Rewatched'}>{AGAIN}{n}×</span>

function Added({ at }) {
  const ago = relativeTime(at)
  if (!ago) return NONE
  return <time dateTime={new Date(at).toISOString()} title={fullDate(at)}>{ago}<span className="ml-sr">, {fullDate(at)}</span></time>
}

const WAITING = <span className="ml-wait" title="Saved on this device. It will sync when you’re back online.">{CLOUD}Waiting to sync</span>

/** Released chapters still to read (Valhalla). */
function Behind({ n }) {
  if (n == null) return null
  return n === 0
    ? <span className="ml-behind is-done" title="You have read the latest released chapter">Caught up</span>
    : <span className="ml-behind" title={`${n} released chapter${n === 1 ? '' : 's'} still to read`}>{n} behind</span>
}

const Edit = ({ entry, onEdit }) => <button type="button" className="ml-act" aria-label={`Edit ${entry.title}`} title="Edit" onClick={() => onEdit(entry)}>{PENCIL}</button>
const More = ({ entry, on, unit, onMore }) => on && (
  <button type="button" className="ml-act is-more" aria-label={`One more ${unit} of ${entry.title}`} title={`One more ${unit}`} onClick={() => onMore(entry)}>{PLUS}</button>
)

// The title is the link (or, with no Info page, a button that opens the
// editor), stretched over the cell or card it sits in
function Title({ entry, to, onEdit }) {
  return to
    ? <Link to={to} className="ml-title">{entry.title}</Link>
    : <button type="button" className="ml-title" onClick={() => onEdit(entry)}>{entry.title}</button>
}

const Tags = ({ entry, onTag, max }) => (entry.customTags?.length > 0 ? <span className="ml-tags"><TagLine tags={entry.customTags} max={max} onTagClick={onTag} /></span> : null)
const NoPage = ({ look }) => <span className="ml-nopage">Edit only: no {look.source} link</span>

// ── Desktop: a row ──────────────────────────────────────────────────────────
const Row = memo(function Row({ entry, index, look, runes, columns, behind, more, unit, onOpen, onEdit, onMore, onTag }) {
  const to = look.href(entry), again = Number(entry[look.repeatKey]) || 0, p = progressOf(entry)
  const cell = {
    index: () => index + 1,
    title: () => (
      <div className="ml-name">
        <Cover entry={entry} look={look} sizes="50px" />
        <div>
          <Title entry={entry} to={to} onEdit={onEdit} />
          {!to && <NoPage look={look} />}
          <span className="ml-line"><Status entry={entry} runes={runes} />{entry.pendingSync && WAITING}<Tags entry={entry} onTag={onTag} max={2} /></span>
        </div>
      </div>
    ),
    year: () => entry.year || NONE,
    createdAt: () => <Added at={entry.createdAt} />,
    dateCompleted: () => (entry.dateCompleted ? formatDate(entry.dateCompleted) : NONE),
    format: () => entry.format || NONE,
    [look.repeatKey]: () => (again ? <Again n={again} look={look} /> : NONE),
    rating: () => <SerpentScore rating={entry.rating} />,
    progress: () => (p ? (
      <div className="ml-progress">
        <Amount p={p} />
        {p.pct != null && !['Completed', 'Plan to Watch', 'Plan to Read'].includes(entry.status) && <Serpent pct={p.pct} />}
        <Behind n={behind} />
      </div>
    ) : NONE),
    edit: () => <div className="ml-acts"><More entry={entry} on={more} unit={unit} onMore={onMore} /><Edit entry={entry} onEdit={onEdit} /></div>,
  }
  return (
    <tr
      style={{ '--sc': look.STATUS_COLOR[entry.status] }}
      onClick={e => { if (!e.target.closest('a, button')) (to ? onOpen(to) : onEdit(entry)) }}
    >
      {columns.map(({ key, align }) => <td key={key} className={`mlc-${key} is-${align}`}>{(cell[key] || (() => look.kind(entry) || NONE))()}</td>)}
    </tr>
  )
})

function Table({ columns, sort, children }) {
  return (
    <table style={{ minWidth: tableMinWidth(columns) }}>
      <thead><tr>{columns.map(col => <SortHeaderCell key={col.key} col={col} chain={sort.chain} onSort={sort.toggle} dirLabel={dirLabel} defaultDir={defaultDir} />)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  )
}

// ── Phones: a card; anywhere: a cover ───────────────────────────────────────
const cardProps = (entry, look, onEdit) => ({
  style: { '--sc': look.STATUS_COLOR[entry.status] },
  onClick: look.href(entry) ? undefined : e => { if (!e.target.closest('a, button')) onEdit(entry) },
})
const factsOf = (entry, look) => [look.kind(entry), entry.format, entry.year].filter(Boolean).join(' · ')

const Card = memo(function Card({ entry, look, runes, behind, more, unit, onEdit, onMore, onTag }) {
  const again = Number(entry[look.repeatKey]) || 0, p = progressOf(entry)
  return (
    <li className="ml-card" {...cardProps(entry, look, onEdit)}>
      <Cover entry={entry} look={look} sizes="66px" />
      <div className="ml-body">
        <Title entry={entry} to={look.href(entry)} onEdit={onEdit} />
        {!look.href(entry) && <NoPage look={look} />}
        <span className="ml-facts">{factsOf(entry, look)}{again > 0 && <> · <Again n={again} look={look} /></>}</span>
        <span className="ml-line is-dim">
          {entry.pendingSync ? WAITING : entry.dateCompleted ? <span>Completed {formatDate(entry.dateCompleted)}</span> : entry.createdAt && <span>Added <Added at={entry.createdAt} /></span>}
          <Tags entry={entry} onTag={onTag} max={2} />
        </span>
        <div className="ml-going">
          <div>
            <span className="ml-line"><Status entry={entry} runes={runes} />{p && <Amount p={p} />}<Behind n={behind} /></span>
            {more && p?.pct != null && <Serpent pct={p.pct} />}
          </div>
          <More entry={entry} on={more} unit={unit} onMore={onMore} />
        </div>
      </div>
      <div className="ml-side"><SerpentScore rating={entry.rating} /><Edit entry={entry} onEdit={onEdit} /></div>
    </li>
  )
})

const CoverCard = memo(function CoverCard({ entry, look, runes, behind, more, unit, onEdit, onMore, onTag }) {
  const p = progressOf(entry)
  return (
    <li className="ml-tile" {...cardProps(entry, look, onEdit)}>
      <Cover entry={entry} look={look} sizes="(max-width: 1023px) 46vw, 190px">{entry.rating > 0 && <SerpentScore rating={entry.rating} />}</Cover>
      <Title entry={entry} to={look.href(entry)} onEdit={onEdit} />
      {!look.href(entry) && <NoPage look={look} />}
      <span className="ml-facts">{factsOf(entry, look)}</span>
      <Tags entry={entry} onTag={onTag} max={2} />
      <div className="ml-going">
        <div>
          <Status entry={entry} runes={runes} />
          {(p || behind != null) && <span className="ml-line">{p && <Amount p={p} />}<Behind n={behind} /></span>}
          {entry.pendingSync && WAITING}
        </div>
        <div className="ml-acts"><More entry={entry} on={more} unit={unit} onMore={onMore} /><Edit entry={entry} onEdit={onEdit} /></div>
      </div>
    </li>
  )
})

// ── Nothing to show ─────────────────────────────────────────────────────────
function Note({ look, title, text, action, spin, alert }) {
  const { Emblem, C } = look
  return (
    <div className="ml-note" role={alert ? 'alert' : spin ? 'status' : undefined}>
      <span className={spin ? 'ml-spin' : undefined}><Emblem size={44} color={alert ? C.red : C.gold} strokeWidth={1.1} /></span>
      <h2>{title}</h2>
      {text && <p>{text}</p>}
      {action && (action.to ? <Link className="ml-btn" to={action.to}>{action.label}</Link> : <button type="button" className="ml-btn" onClick={action.onClick}>{action.label}</button>)}
    </div>
  )
}

/**
 * look       see above; runes: { status: rune }
 * state      'loading' | 'error' | 'ready'; `onRetry` after an error
 * view       'list' | 'grid'
 * entries    the ones to draw now, in order
 * empty      emptyReason's facts; `clear[does]()` undoes each; `archive` is a link
 * columns, sort   the table's
 * behindOf   (entry) => chapters behind, or null
 * goesOn     (entry) => whether it gets a +, which calls onMore(entry); `unit` is what it adds
 */
export default function MyListView({ look, runes, state, onRetry, view, isCompact, entries, columns, sort, empty, clear, archive, behindOf, unit, goesOn, onMore, onEdit, onTag }) {
  useCalmScroll()
  const go = useNavigate()
  const onOpen = useStableCallback(to => go(to))
  const each = Item => entries.map((e, i) => (
    <Item key={e._id} entry={e} index={i} look={look} runes={runes} columns={columns} behind={behindOf?.(e)} more={goesOn(e)} unit={unit} onOpen={onOpen} onEdit={onEdit} onMore={onMore} onTag={onTag} />
  ))

  if (state === 'loading') return <Note look={look} spin title="Gathering your list…" />
  if (state === 'error') return <Note look={look} alert title="Couldn’t load your list" action={{ label: 'Try again', onClick: onRetry }} />
  if (!entries.length) {
    const why = emptyReason(empty), { label, does } = why.action
    return <Note look={look} title={why.title} text={why.text} action={does === 'archive' ? { label, to: archive } : { label, onClick: clear[does] }} />
  }
  if (view === 'grid') return <ul className="ml-tiles">{each(CoverCard)}</ul>
  if (isCompact) return <ul className="ml-cards">{each(Card)}</ul>
  return <Table columns={columns} sort={sort}>{each(Row)}</Table>
}
