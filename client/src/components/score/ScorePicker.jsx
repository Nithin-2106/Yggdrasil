// Giving a score: the serpent glides to wherever the mouse points, whole
// points and halves alike, and a click keeps it there; move away and it slips
// back to your score. On a touch screen, tap or drag. The arrow keys move by
// half a point.
import { useEffect, useRef, useState } from 'react'
import { ratingLabel } from '../../utils/display'
import SerpentScore from './SerpentScore'
import { LINE_GROOVE, LINE_WIDTH, lineSerpent, markX, scoreAt } from './serpent'

const POINTS = Array.from({ length: 10 }, (_, i) => i + 1)
const HALVES = POINTS.map(n => `M${markX(n - 0.5)} 38v4`).join('')
const GLIDE_MS = 170

// Eases towards `target`, from wherever it is when the target changes
function useGlide(target) {
  const [at, setAt] = useState(target)
  const now = useRef(target)
  useEffect(() => {
    const from = now.current
    if (from === target) return undefined
    const calm = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    let frame, start
    const step = time => {
      start ??= time
      const t = calm ? 1 : Math.min(1, (time - start) / GLIDE_MS)
      now.current = t === 1 ? target : from + (target - from) * (1 - (1 - t) ** 3)
      setAt(now.current)
      if (t < 1) frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [target])
  return at
}

export default function ScorePicker({ value, onChange, labelId }) {
  const score = Number(value) || 0
  const field = useRef(null)
  const drag = useRef(null) // { x, moved } while a press is on
  const [aim, setAim] = useState(null) // the score pointed at with a mouse; 0: none
  const shown = aim ?? score
  const trying = shown !== score
  const length = useGlide(shown)
  const s = length > 0.1 ? lineSerpent(length) : null

  const under = e => {
    const box = e.currentTarget.getBoundingClientRect()
    return scoreAt((e.clientX - box.left) / box.width)
  }
  const to = e => {
    const next = under(e)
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
    if (e.pointerType === 'mouse') setAim(under(e) || 0)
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
        <SerpentScore rating={shown} blank="?" />
        <p>
          {shown ? ratingLabel(shown) : trying ? 'No score' : 'Not rated yet'}
          <small>{trying ? (shown ? `Click to give it ${shown}` : 'Click to take your score away') : score ? `${score} out of 10` : 'Pick a point along the serpent'}</small>
        </p>
        {score > 0 && <button type="button" onClick={() => onChange(null)} aria-label="Clear my score">Clear</button>}
      </div>
      <div
        className="sp-line" onPointerDown={press} onPointerMove={move} onPointerUp={lift}
        onPointerLeave={() => setAim(null)} onPointerCancel={() => { drag.current = null; setAim(null) }}
      >
        <input
          ref={field} type="range" min="0" max="10" step="0.5" value={score} aria-labelledby={labelId}
          aria-valuetext={score ? `${score} out of 10, ${ratingLabel(score)}` : 'Not rated'}
          onChange={e => { const n = Number(e.target.value); setAim(null); onChange(n >= 1 ? n : n && !score ? 1 : null) }}
        />
        <svg viewBox={`0 0 ${LINE_WIDTH} 70`} aria-hidden="true">
          <path d={LINE_GROOVE} className="score-groove" />
          <path d={HALVES} className="sp-half" />
          {trying && score > 0 && <path d={`M${markX(score)} 36l4 4-4 4-4-4z`} className="sp-mine" />}
          {s && <><path d={s.skin} className="score-skin" /><path d={s.head} className="score-head" /><path d={`M${s.eye}h0M${s.eye2}h0`} className="score-eye" /></>}
          {POINTS.map(n => <text key={n} x={markX(n)} y="62" textAnchor="middle" className={shown === n ? 'is-at' : shown >= n ? 'is-on' : undefined}>{n}</text>)}
        </svg>
      </div>
    </div>
  )
}
