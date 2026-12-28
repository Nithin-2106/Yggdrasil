// The stones on the moor, one a month (or a year, for all time), and the board
// beside them that says what the chosen one holds.
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Columns, Cover } from '../../components/SagaShell'
import { REALM_META, entryHref } from '../../components/featureTheme'
import { radioKeys } from '../../utils/radioKeys'
import { stoneColumns } from './analyticsModel'
import { count } from './words'

/** One of a few, side by side. */
export function Choice({ options, value, onChange, label }) {
  return (
    <div className="an-choice" role="radiogroup" aria-label={label} onKeyDown={radioKeys}>
      {options.map(([k, l]) => (
        <button key={k} type="button" role="radio" aria-checked={value === k} tabIndex={value === k ? 0 : -1} onClick={() => onChange(k)}>{l}</button>
      ))}
    </div>
  )
}

/** On a narrow screen each stone is named by a letter, or a short year. */
const brief = columns => columns.map(c => ({ ...c, label: /^\d{4}$/.test(c.label) ? (columns.length > 7 ? `’${c.label.slice(2)}` : c.label) : columns.length > 6 ? c.label.slice(0, 1) : c.label.slice(0, 3) }))

export default function Stones({ stones, metric, yearly, wide, phone }) {
  const columns = useMemo(() => stoneColumns(stones, metric), [stones, metric])
  const [picked, setPicked] = useState(null)
  const latest = columns.map(c => c.value > 0).lastIndexOf(true)
  const at = picked ?? (latest < 0 ? columns.length - 1 : latest)
  const col = columns[at], { finished } = stones[at], hours = metric === 'hours'
  const [year, month] = stones[at].key.split('-').map(Number)
  const room = wide ? 4 : phone ? 5 : 7
  const shown = finished.slice(0, finished.length > room ? room - 1 : room)
  return (
    <div className="an-field">
      <Columns data={phone ? brief(columns) : columns} label={hours ? 'Hours by month' : 'Titles finished'} unit={hours ? 'hours' : 'finished'} picked={at} onPick={setPicked} height={phone ? 180 : 290} />
      <div className="an-month" aria-live="polite">
        <h2>{yearly ? year : <>{new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long' })} <span>{year}</span></>}</h2>
        <p className="an-month-sum">{hours ? (col.value > 0 ? (col.value < 1 ? 'Under an hour' : count(col.value, 'hour')) : 'Nothing logged') : col.value > 0 ? `${count(col.value, 'title')} finished` : 'Nothing finished'}</p>
        {col.value > 0 && (
          <ul className="an-layers">
            {col.parts.filter(p => p.value > 0).map(p => (
              <li key={p.key} style={{ '--c': p.color }}>{REALM_META[p.key].name}<b>{hours ? (p.value < 1 ? 'under 1' : Math.round(p.value).toLocaleString()) : p.value}</b></li>
            ))}
          </ul>
        )}
        {finished.length > 0 && (
          <>
            {hours && <h3>{count(finished.length, 'title')} finished</h3>}
            <ul className="an-row">
              {shown.map(e => {
                const href = entryHref(e.__type, e), cover = <Cover src={e.coverImage} realm={e.__type} />
                return <li key={`${e.__type}:${e._id}`}>{href ? <Link to={href} aria-label={e.title} title={e.title}>{cover}</Link> : cover}</li>
              })}
              {finished.length > shown.length && <li className="an-rest">+{finished.length - shown.length}</li>}
            </ul>
          </>
        )}
        {stones[at].logged && <Link className="ip-btn" to={`/chronicle?year=${year}${yearly ? '' : `&month=${month + 1}`}`}>Read it in the Chronicle</Link>}
      </div>
    </div>
  )
}
