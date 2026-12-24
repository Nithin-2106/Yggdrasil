// What My List shows under its controls, in every realm: the table (desktop),
// cards (phones) or covers, and the loading, failed and empty states. A realm
// brings only its `look`:
//
//   C, Filigree, Emblem   its palette and ornaments
//   STATUS_COLOR          { status: colour }
//   source                who its titles come from ("AniList", "TMDB")
//   unit                  what progress counts, short ("EP", "CH")
//   repeatKey             'rewatchCount' | 'rereadCount'
//   href(entry)           its Info page, or null (then it opens the editor)
//   poster(src, sizes)    <img> props for a stored cover
//   kind(entry)           { label, short, color }: its origin, or its format
//                         in a realm without origins
//   formatColor(entry)    the Format badge's colour
import { memo } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { relativeTime, fullDate } from '../../utils/display'
import { useCalmScroll } from '../../hooks/useCalmScroll'
import { useStableCallback } from '../../hooks/useStableCallback'
import { themeVars } from '../featureTheme'
import { SortHeaderCell } from '../SortControls'
import { TagLine } from '../Tags'
import SerpentScore from '../score/SerpentScore'
import { dirLabel, defaultDir, emptyReason, formatDate, progressOf, tableMinWidth } from './listModel'
import './MyListView.css'

const svg = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.9, strokeLinecap: 'round', strokeLinejoin: 'round', 'aria-hidden': true, focusable: 'false' }
const AgainIcon = () => <svg {...svg} width="13" height="13"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" /></svg>
const PencilIcon = () => <svg {...svg} width="16" height="16" strokeWidth="1.8"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" /></svg>
const CloudIcon = () => <svg {...svg} width="12" height="12"><path d="M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.4 9.1 4.5 4.5 0 0 0 7 18z" /><path d="M12 11v3l2 1.2" /></svg>
const Dash = () => <span className="ml-none">—</span>

// ── The parts of an entry ───────────────────────────────────────────────────
function Cover({ entry, look, sizes, children }) {
  const { Emblem } = look
  return (
    <span className="ml-cover">
      {entry.coverImage ? <img {...look.poster(entry.coverImage, sizes)} alt="" loading="lazy" decoding="async" /> : <span className="ml-blank"><Emblem size={26} color="currentColor" strokeWidth={1.2} /></span>}
      {children}
    </span>
  )
}

const Status = ({ children }) => <span className="ml-status">{children}</span>

const Badge = ({ color, children }) => (children ? <span className="ml-badge" style={{ '--c': color }}>{children}</span> : <Dash />)

function Progress({ entry, unit }) {
  const p = progressOf(entry)
  if (!p) return unit ? null : <Dash />
  return (
    <span className="ml-progress">
      <span>{unit && <i>{unit}</i>}{p.text}</span>
      {p.pct != null && <span className="ml-bar" aria-hidden="true"><b style={{ width: `${p.pct}%` }} /></span>}
    </span>
  )
}

function Added({ at, label }) {
  const ago = relativeTime(at)
  if (!ago) return label ? null : <Dash />
  return <time dateTime={new Date(at).toISOString()} title={fullDate(at)}>{label && 'Added '}{ago}<span className="ml-sr">, {fullDate(at)}</span></time>
}

const Waiting = () => <span className="ml-wait" title="Saved on this device. It will sync when you’re back online."><CloudIcon />Waiting to sync</span>

/** Released chapters still to read (Valhalla). */
function Behind({ n }) {
  if (n == null) return null
  return n === 0
    ? <span className="ml-behind is-done" title="You have read the latest released chapter">Caught up</span>
    : <span className="ml-behind" title={`${n} released chapter${n === 1 ? '' : 's'} still to read`}>{n} behind</span>
}

function Edit({ entry, onEdit }) {
  return <button type="button" className="ml-edit" aria-label={`Edit ${entry.title}`} title="Edit" onClick={() => onEdit(entry)}><PencilIcon /></button>
}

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
const Row = memo(function Row({ entry, index, look, columns, behind, onOpen, onEdit, onTag }) {
  const to = look.href(entry), kind = look.kind(entry), again = Number(entry[look.repeatKey]) || 0
  const cell = {
    index: () => <span className="ml-n">{index + 1}</span>,
    title: () => (
      <div className="ml-name">
        <Cover entry={entry} look={look} sizes="54px" />
        <div>
          <Title entry={entry} to={to} onEdit={onEdit} />
          {!to && <NoPage look={look} />}
          <span className="ml-line"><Status>{entry.status}</Status>{entry.pendingSync && <Waiting />}</span>
          <Tags entry={entry} onTag={onTag} max={3} />
        </div>
      </div>
    ),
    year: () => entry.year || <Dash />,
    createdAt: () => <Added at={entry.createdAt} />,
    dateCompleted: () => (entry.dateCompleted ? formatDate(entry.dateCompleted) : <Dash />),
    format: () => <Badge color={look.formatColor(entry)}>{entry.format}</Badge>,
    [look.repeatKey]: () => (again ? <span className="ml-again"><AgainIcon />{again}×</span> : <Dash />),
    rating: () => <SerpentScore rating={entry.rating} />,
    progress: () => <><Progress entry={entry} /><Behind n={behind} /></>,
    edit: () => <Edit entry={entry} onEdit={onEdit} />,
  }
  return (
    <tr
      style={{ '--sc': look.STATUS_COLOR[entry.status] }}
      onClick={e => { if (!e.target.closest('a, button')) (to ? onOpen(to) : onEdit(entry)) }}
    >
      {columns.map(({ key, align }) => <td key={key} className={`mlc-${key} is-${align}`}>{(cell[key] || (() => <Badge color={kind.color}>{kind.label}</Badge>))()}</td>)}
    </tr>
  )
})

function Table({ look, columns, sort, children }) {
  const { C, Filigree } = look
  return (
    <div className="ml-panel">
      <Filigree color={C.gold} size={12} opacity={0.45} />
      <div>
        <table style={{ minWidth: tableMinWidth(columns) }}>
          <thead><tr>{columns.map(col => <SortHeaderCell key={col.key} col={col} chain={sort.chain} onSort={sort.toggle} C={C} dirLabel={dirLabel} defaultDir={defaultDir} />)}</tr></thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </div>
  )
}

// ── Phones: a card; anywhere: a cover ───────────────────────────────────────
const cardProps = (entry, look, onEdit) => ({
  style: { '--sc': look.STATUS_COLOR[entry.status] },
  onClick: look.href(entry) ? undefined : e => { if (!e.target.closest('a, button')) onEdit(entry) },
})

const Card = memo(function Card({ entry, look, behind, onEdit, onTag }) {
  const to = look.href(entry), kind = look.kind(entry), again = Number(entry[look.repeatKey]) || 0
  return (
    <li className="ml-card" {...cardProps(entry, look, onEdit)}>
      <Cover entry={entry} look={look} sizes="72px">{kind.label && <span className="ml-corner" style={{ '--c': kind.color }}>{kind.short || kind.label}</span>}</Cover>
      <div className="ml-body">
        <Title entry={entry} to={to} onEdit={onEdit} />
        <span className="ml-facts">
          {kind.label !== entry.format && entry.format && <span>{entry.format}</span>}
          {entry.year && <span>{entry.year}</span>}
          {again > 0 && <span className="ml-again"><AgainIcon />{again}×</span>}
        </span>
        <span className="ml-line"><Progress entry={entry} unit={look.unit} /><Behind n={behind} /></span>
        {entry.dateCompleted && <span className="ml-small">Completed {formatDate(entry.dateCompleted)}</span>}
        {!to && <NoPage look={look} />}
        <Tags entry={entry} onTag={onTag} max={3} />
        <span className="ml-line ml-foot"><Status>{entry.status}</Status>{entry.pendingSync ? <Waiting /> : <span className="ml-small"><Added at={entry.createdAt} label /></span>}</span>
      </div>
      <div className="ml-side"><SerpentScore rating={entry.rating} /><Edit entry={entry} onEdit={onEdit} /></div>
    </li>
  )
})

const CoverCard = memo(function CoverCard({ entry, look, behind, onEdit, onTag }) {
  const to = look.href(entry), kind = look.kind(entry), { Filigree } = look
  return (
    <li className="ml-tile" {...cardProps(entry, look, onEdit)}>
      <Cover entry={entry} look={look} sizes="(max-width: 1023px) 46vw, 190px">
        <span className="ml-shade" aria-hidden="true" />
        <span className="ml-corners" aria-hidden="true"><Filigree color={look.STATUS_COLOR[entry.status]} size={13} opacity={0.9} /></span>
        {kind.label && <span className="ml-corner" style={{ '--c': kind.color }}>{kind.label}</span>}
        {entry.rating > 0 && <SerpentScore rating={entry.rating} className="ml-tile-score" />}
      </Cover>
      <Title entry={entry} to={to} onEdit={onEdit} />
      <Progress entry={entry} unit={look.unit} />
      <span className="ml-line"><Status>{entry.status}</Status><Behind n={behind} />{entry.pendingSync && <Waiting />}</span>
      {!to && <NoPage look={look} />}
      <Tags entry={entry} onTag={onTag} max={2} />
      <Edit entry={entry} onEdit={onEdit} />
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
      {action && (action.to ? <Link to={action.to}>{action.label}</Link> : <button type="button" onClick={action.onClick}>{action.label}</button>)}
    </div>
  )
}

/**
 * look       see above
 * state      'loading' | 'error' | 'ready'; `onRetry` after an error
 * view       'list' | 'grid'
 * entries    the ones to draw now, in order
 * empty      emptyReason's facts; `clear[does]()` undoes each; `archive` is a link
 * columns, sort   the table's
 * behindOf   (entry) => chapters behind, or null
 */
export default function MyListView({ look, state, onRetry, view, isCompact, entries, columns, sort, empty, clear, archive, behindOf, onEdit, onTag }) {
  useCalmScroll()
  const go = useNavigate()
  const onOpen = useStableCallback(to => go(to))
  const C = look.C
  const style = { ...themeVars(C), '--ml-aurora': C.aurora, '--ml-wait': C.crystal || C.silver }
  const each = Item => entries.map((e, i) => <Item key={e._id} entry={e} index={i} look={look} columns={columns} behind={behindOf?.(e)} onOpen={onOpen} onEdit={onEdit} onTag={onTag} />)

  let body
  if (state === 'loading') body = <Note look={look} spin title="Gathering your list…" />
  else if (state === 'error') body = <Note look={look} alert title="Couldn’t load your list" action={{ label: 'Try again', onClick: onRetry }} />
  else if (!entries.length) {
    const why = emptyReason(empty), { label, does } = why.action
    const note = <Note look={look} title={why.title} text={why.text} action={does === 'archive' ? { label, to: archive } : { label, onClick: clear[does] }} />
    body = view === 'grid' || isCompact ? note : <Table look={look} columns={columns} sort={sort}><tr className="ml-nothing"><td colSpan={columns.length}>{note}</td></tr></Table>
  } else if (view === 'grid') body = <ul className="ml-tiles">{each(CoverCard)}</ul>
  else if (isCompact) body = <ul className="ml-cards">{each(Card)}</ul>
  else body = <Table look={look} columns={columns} sort={sort}>{each(Row)}</Table>
  return <div className="ml" style={style}>{body}</div>
}
