// The last year as a ring cut from the World Tree: one ray per day, clockwise
// from a year ago to today at the top. A longer ray is a busier day, and its
// colours are the realms. Point, drag or use the arrow keys to read a day.
import { useMemo, useState } from 'react'
import { REALM_KEYS, REALM_META } from '../../components/featureTheme'
import { Cover } from '../../components/SagaShell'
import { fullDate } from '../../utils/display'
import { amountText } from './chronicleModel'

const SIZE = 700
const MID = SIZE / 2
const INNER = 178
const REACH = 122

// The wood in the middle: closed, slightly uneven rings
const GROWTH = [34, 56, 74, 97, 114, 136, 160].map((r, k) => {
  const pts = Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * Math.PI * 2
    const rr = r + Math.sin(a * 3 + k) * 2.6 + Math.sin(a * 5 + k * 2) * 1.6
    return `${(MID + Math.cos(a) * rr).toFixed(1)} ${(MID + Math.sin(a) * rr).toFixed(1)}`
  })
  return `M${pts.join('L')}Z`
})

const point = (i, n, r) => {
  const a = ((i + 0.5) / n) * Math.PI * 2 - Math.PI / 2
  return [MID + Math.cos(a) * r, MID + Math.sin(a) * r]
}
const ray = (i, n, from, to) => `M${point(i, n, from).map(v => v.toFixed(1)).join(' ')}L${point(i, n, to).map(v => v.toFixed(1)).join(' ')}`

export default function YearWheel({ days, onOpenDay }) {
  const n = days.length
  const latest = useMemo(() => { const i = days.map(d => d.events > 0).lastIndexOf(true); return i < 0 ? n - 1 : i }, [days, n])
  const [pinned, setPinned] = useState(null)
  const [hover, setHover] = useState(null)
  const at = hover ?? pinned ?? latest
  const day = days[at]

  const drawn = useMemo(() => {
    // The scale tops out at a very busy day, so one binge doesn't flatten the year
    const busy = days.map(d => d.units).filter(Boolean).sort((a, b) => a - b)
    const top = busy[Math.floor(busy.length * 0.97)] || 1
    const paths = { rest: '', quiet: '', ...Object.fromEntries(REALM_KEYS.map(k => [k, ''])) }
    days.forEach((d, i) => {
      if (!d.events) { paths.rest += ray(i, n, INNER, INNER + 4); return }
      if (!d.units) { paths.quiet += ray(i, n, INNER, INNER + 11); return }
      const length = 14 + Math.sqrt(Math.min(1, d.units / top)) * (REACH - 14)
      let r = INNER
      for (const k of REALM_KEYS) {
        if (!d[k]) continue
        const next = r + length * (d[k] / d.units)
        paths[k] += ray(i, n, r, next)
        r = next
      }
    })
    const months = days.flatMap((d, i) => (d.date.getDate() === 1 ? [{ i, label: d.date.toLocaleDateString(undefined, { month: 'short' }) }] : []))
    return { paths, months }
  }, [days, n])

  const dayAt = e => {
    const box = e.currentTarget.getBoundingClientRect()
    const x = e.clientX - box.left - box.width / 2
    const y = e.clientY - box.top - box.height / 2
    if (Math.hypot(x, y) < box.width * 0.22) return null
    const turn = (Math.atan2(y, x) / (Math.PI * 2) + 1.25) % 1
    return Math.min(n - 1, Math.floor(turn * n))
  }
  const onKeyDown = e => {
    const step = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1, PageUp: 30, PageDown: -30 }[e.key]
    if (e.key === 'Enter' && day.events) { onOpenDay(day.key); return }
    if (!step && e.key !== 'Home' && e.key !== 'End') return
    e.preventDefault()
    setHover(null)
    setPinned(e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : Math.max(0, Math.min(n - 1, at + step)))
  }

  const amount = amountText(day)
  const said = amount || (day.events ? `${day.events} ${day.events === 1 ? 'change' : 'changes'} to your lists` : 'Nothing logged')
  return (
    <div className="ch-wheel">
      <svg
        viewBox={`0 0 ${SIZE} ${SIZE}`} role="slider" tabIndex={0} aria-label="Your last year, day by day"
        aria-valuemin={1} aria-valuemax={n} aria-valuenow={at + 1} aria-valuetext={`${fullDate(day.date)}: ${said}`}
        onKeyDown={onKeyDown}
        onPointerMove={e => setHover(dayAt(e))}
        onPointerLeave={e => { if (e.pointerType === 'mouse') setHover(null) }}
        onClick={e => { const i = dayAt(e); if (i != null) setPinned(i) }}
      >
        <g className="ch-wood">{GROWTH.map(d => <path key={d} d={d} />)}</g>
        <g className="ch-rays">
          <path className="is-rest" d={drawn.paths.rest} />
          <path className="is-quiet" d={drawn.paths.quiet} />
          {REALM_KEYS.map(k => <path key={k} d={drawn.paths[k]} style={{ stroke: REALM_META[k].accent }} />)}
        </g>
        <path className="ch-hand" d={ray(at, n, INNER - 12, INNER + REACH + 10)} />
        {drawn.months.map(m => {
          const [x, y] = point(m.i, n, INNER + REACH + 30)
          return <text key={m.i} x={x} y={y} textAnchor="middle" dominantBaseline="middle">{m.label}</text>
        })}
      </svg>
      <div className="ch-day">
        <strong>{day.date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' })}</strong>
        <span>{said}</span>
        {day.titles.length > 0 && (
          <span className="ch-day-covers" aria-hidden="true">{day.titles.slice(0, 3).map(t => <Cover key={t.entryId} src={t.coverImage} realm={t.realm} />)}</span>
        )}
        {day.events > 0 && <button type="button" onClick={() => onOpenDay(day.key)}>Open this day</button>}
      </div>
    </div>
  )
}
