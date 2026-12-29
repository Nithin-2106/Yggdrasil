// From one year to another in a single field: a line with a grip at each end.
// Either end may be left open. Nothing is searched until the grips rest.
import { useEffect, useId, useRef, useState } from 'react'
import { yearSpan, yearStops, yearWords } from './searchModel'

const REST = 350 // ms

/** view: the search's { from, to }; change(patch) */
export default function YearRange({ view, change }) {
  const stops = yearStops(), last = stops.length - 1
  const [from, to] = yearSpan(view)
  const [held, setHeld] = useState(null) // [low, high] while a grip is moving
  const timer = useRef(0), id = useId()
  useEffect(() => () => clearTimeout(timer.current), [])

  const nearest = y => stops.reduce((best, s, i) => (Math.abs(s - y) < Math.abs(stops[best] - y) ? i : best), 0)
  const [low, high] = held || [from ? nearest(from) : 0, to ? nearest(to) : last]
  // An untouched end keeps the exact year it was given
  const spanOf = (a, b) => ({
    from: a === 0 ? '' : from && a === nearest(from) ? String(from) : String(stops[a]),
    to: b === last ? '' : to && b === nearest(to) ? String(to) : String(stops[b]),
  })
  const move = (a, b) => {
    setHeld([a, b])
    clearTimeout(timer.current)
    timer.current = setTimeout(() => { change(spanOf(a, b)); setHeld(null) }, REST)
  }
  const now = spanOf(low, high), words = yearWords(now)
  const at = i => `${(i / last) * 100}%`
  return (
    <div className={`se-years${now.from || now.to ? ' is-set' : ''}`} role="group" aria-labelledby={id}>
      <span className="yf-pop-label" id={id}>Years</span>
      <div className="se-span" style={{ '--a': at(low), '--b': at(high) }}>
        <output>{words}</output>
        <div>
          <input type="range" min="0" max={last} value={low} aria-label="From year" aria-valuetext={now.from || 'Any year'} style={{ zIndex: low > last / 2 ? 2 : 1 }} onChange={e => move(Math.min(Number(e.target.value), high), high)} />
          <input type="range" min="0" max={last} value={high} aria-label="To year" aria-valuetext={now.to || 'Any year'} onChange={e => move(low, Math.max(Number(e.target.value), low))} />
        </div>
      </div>
    </div>
  )
}
