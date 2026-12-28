// One kind of a person's or a character's work as a table: newest first, and
// a heading sorts by it. On a narrow screen a row folds up into a small card.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { workKey } from './useWorkList'
import { useMediaQuery } from '../../hooks/useMediaQuery'
import SerpentScore from '../score/SerpentScore'
import { Card } from '../info/Carving'
import { GROUPS, nextSort, sorted } from './works'

const Star = () => <svg className="pr-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.3 6.7L12 17.5l-6 3.3 1.3-6.7-5-4.6 6.8-.8z" /></svg>
const Plus = () => <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5v11M2.5 8h11" /></svg>
const Arrow = ({ dir }) => <svg viewBox="0 0 10 6" aria-hidden="true" className={dir > 0 ? 'is-up' : dir < 0 ? 'is-down' : undefined}><path d="M1 1l4 4 4-4" /></svg>

const Roles = ({ roles }) => roles.map((r, i) => (
  <span key={i} className="pr-part">
    {r.face && <img src={r.face} alt="" loading="lazy" decoding="async" />}
    <span>{r.to ? <Link to={r.to}>{r.name}</Link> : r.name}{r.kind && <small>{r.kind}</small>}</span>
  </span>
))

/** Your score, your status, or a + to plan it. list: see ProfileView.jsx */
function Mine({ work, entry, list }) {
  const { title } = work
  if (entry?.rating) return <button type="button" onClick={() => list.onEdit(entry)} aria-label={`My score for ${title}: ${entry.rating}. Edit it`}><SerpentScore rating={entry.rating} /></button>
  if (entry) return <button type="button" className="pr-plus is-in" onClick={() => list.onEdit(entry)} aria-label={`${title}: ${entry.status}. Edit it`}><i aria-hidden="true">{list.STATUS_CONFIG[entry.status]?.rune}</i></button>
  // "Add" is never offered for one that may be on your list already
  // (nor for one that belongs in another realm)
  if (!list.ready || work.foreign) return null
  const busy = list.adding.has(workKey(work))
  return <button type="button" className="pr-plus" aria-disabled={busy} onClick={() => !busy && list.onAdd(work)} aria-label={`Add ${title} to ${list.plan}`}><Plus /></button>
}

function Row({ work: w, entry, list, look: { C, Emblem }, unit, roles, lengths }) {
  const status = entry && list.STATUS_CONFIG[entry.status]
  return (
    <tr style={status && { '--sc': status.color }}>
      <td className="is-year">{w.year || 'TBA'}</td>
      <td className="is-title">
        <Link to={w.to}>
          <span className="pr-thumb">{w.thumb ? <img src={w.thumb} alt="" loading="lazy" decoding="async" /> : <Emblem size={18} color={C.textDim} strokeWidth={1.4} />}</span>
          <span><b>{w.title}</b>{status && <small className="pr-status"><i aria-hidden="true">{status.rune}</i>{entry.status}</small>}</span>
        </Link>
      </td>
      {roles && <td className="is-role"><Roles roles={w.roles} /></td>}
      {lengths && <td className="is-length">{w.length > 0 ? w.length : <span aria-label={`${unit} unknown`}>–</span>}</td>}
      <td className="is-score">{w.score ? <><Star />{w.score}</> : <span className="is-none" aria-label="No score yet">–</span>}</td>
      <td className="is-mine"><Mine work={w} entry={entry} list={list} /></td>
    </tr>
  )
}

const SORTS = [['year', 'Newest first'], ['score', 'Highest score'], ['mine', 'My score']]

export default function WorkTable({ look, group, works, unit, list }) {
  const fold = useMediaQuery('(max-width: 999px)'), phone = useMediaQuery('(max-width: 759px)')
  const [sort, setSort] = useState(null), [all, setAll] = useState(false)
  const rows = useMemo(() => sorted(works, sort, list.find), [works, sort, list.find])
  const lengths = works.some(w => w.length > 1), roles = works.some(w => w.roles.some(r => r.name))
  const heads = [['year', 'Year'], ['title', 'Title'], roles && ['role', 'Role'], lengths && ['length', unit], ['score', 'Score'], ['mine', 'Mine']].filter(Boolean)
  // One or two more than fit are shown rather than hidden behind a button
  const most = phone ? 5 : 8, few = rows.length <= most + 2 ? rows.length : most
  const hides = rows.length > few
  return (
    <Card look={look} title={group} rune={GROUPS[group]} aside={rows.length}>
      <table className="pr-table">
        <thead>
          <tr>
            {heads.map(([key, label]) => {
              const dir = sort?.key === key ? sort.dir : 0
              return (
                <th key={key} scope="col" className={`is-${key}`} aria-sort={dir ? (dir > 0 ? 'ascending' : 'descending') : undefined}>
                  {key === 'role' ? label : <button type="button" onClick={() => setSort(s => nextSort(s, key))}>{label}<Arrow dir={dir} /></button>}
                </th>
              )
            })}
          </tr>
        </thead>
        <tbody>
          {(all ? rows : rows.slice(0, few)).map(w => <Row key={w.key} work={w} entry={list.find(w)} list={list} look={look} unit={unit} roles={roles} lengths={lengths} />)}
        </tbody>
      </table>
      {hides && (
        <div className="ip-foot">
          <button type="button" className="ip-link" aria-expanded={all} onClick={() => setAll(a => !a)}>{all ? 'Show fewer' : `Show all ${rows.length}`}</button>
          {fold && (
            <select className="ip-pick" aria-label={`Sort ${group.toLowerCase()}`} value={SORTS.some(([k]) => k === sort?.key) ? sort.key : 'year'} onChange={e => setSort({ key: e.target.value, dir: -1 })}>
              {SORTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
            </select>
          )}
        </div>
      )}
    </Card>
  )
}
