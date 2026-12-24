// Giving a score: tap or drag anywhere along the serpent, whole points and
// halves alike, and it grows to there. The arrow keys move by half a point.
import { useRef } from 'react'
import { ratingLabel } from '../../utils/display'
import SerpentScore from './SerpentScore'
import { LINE_GROOVE, LINE_WIDTH, lineSerpent, markX, scoreAt } from './serpent'

const POINTS = Array.from({ length: 10 }, (_, i) => i + 1)
const HALVES = POINTS.map(n => `M${markX(n - 0.5)} 38v4`).join('')

export default function ScorePicker({ value, onChange, labelId }) {
  const score = Number(value) || 0
  const field = useRef(null)
  const drag = useRef(null) // { x, moved } while a press is on
  const s = score ? lineSerpent(score) : null

  const to = e => {
    const box = e.currentTarget.getBoundingClientRect()
    const next = scoreAt((e.clientX - box.left) / box.width)
    if (next !== (score || null)) onChange(next)
  }
  // A finger that only scrolls past must not change the score: touch counts
  // once it moves sideways, or lifts where it landed
  const press = e => {
    if (e.button) return
    drag.current = { x: e.clientX, moved: e.pointerType === 'mouse' }
    e.currentTarget.setPointerCapture?.(e.pointerId)
    if (drag.current.moved) to(e)
  }
  const move = e => {
    const d = drag.current
    if (!d) return
    if (Math.abs(e.clientX - d.x) > 6) d.moved = true
    if (d.moved) to(e)
  }
  const lift = e => {
    if (!drag.current) return
    drag.current = null
    to(e)
    field.current?.focus({ preventScroll: true })
  }

  return (
    <div className="sp">
      <div className="sp-now">
        <SerpentScore rating={score} blank="?" />
        <p>{score ? ratingLabel(score) : 'Not rated yet'}<small>{score ? `${score} out of 10` : 'Tap or drag along the serpent'}</small></p>
        {score > 0 && <button type="button" onClick={() => onChange(null)} aria-label="Clear my score">Clear</button>}
      </div>
      <div className="sp-line" onPointerDown={press} onPointerMove={move} onPointerUp={lift} onPointerCancel={() => { drag.current = null }}>
        <input
          ref={field} type="range" min="0" max="10" step="0.5" value={score} aria-labelledby={labelId}
          aria-valuetext={score ? `${score} out of 10, ${ratingLabel(score)}` : 'Not rated'}
          onChange={e => { const n = Number(e.target.value); onChange(n >= 1 ? n : n && !score ? 1 : null) }}
        />
        <svg viewBox={`0 0 ${LINE_WIDTH} 70`} aria-hidden="true">
          <path d={LINE_GROOVE} className="score-groove" />
          <path d={HALVES} className="sp-half" />
          {s && <><path d={s.skin} className="score-skin" /><path d={s.head} className="score-head" /><path d={`M${s.eye}h0M${s.eye2}h0`} className="score-eye" /></>}
          {POINTS.map(n => <text key={n} x={markX(n)} y="62" textAnchor="middle" className={score >= n ? 'is-on' : undefined}>{n}</text>)}
        </svg>
      </div>
    </div>
  )
}
