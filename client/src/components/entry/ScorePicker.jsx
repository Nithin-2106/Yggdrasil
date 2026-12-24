// Giving a score: the same round shield it is shown on, with boards to press.
// Press a board (or its number) for that many points, press it again to take
// the score away; the two smaller buttons move by half a point.
import { useState } from 'react'
import { ratingColor, ratingLabel } from '../../utils/display'
import { BOARDS, RIVETS } from '../mylist/shieldShape'
import '../mylist/ScoreShield.css'

const POINTS = Array.from({ length: 10 }, (_, i) => i + 1)

export default function ScorePicker({ value, onChange, labelId }) {
  const [over, setOver] = useState(null) // the board pointed at
  const score = Number(value) || 0
  const shown = over ?? score
  const press = n => onChange(score === n ? null : n)
  const half = by => onChange(Math.min(10, Math.max(1, (score || (by > 0 ? 0.5 : 1.5)) + by)))
  const hover = n => e => { if (e.pointerType === 'mouse') setOver(n) }

  return (
    <div className="ef-score" role="group" aria-labelledby={labelId} style={{ '--rc': shown ? ratingColor(shown) : 'var(--yf-dim)' }}>
      <svg className="score-shield ef-shield" viewBox="0 0 48 48" aria-hidden="true" onPointerLeave={() => setOver(null)}>
        <circle cx="24" cy="24" r="23.5" className="score-rim" />
        <circle cx="24" cy="24" r="20.3" className="score-wood" />
        {BOARDS.map((d, i) => (
          <path
            key={i} d={d} onPointerEnter={hover(i + 1)} onClick={() => { setOver(null); press(i + 1) }}
            className={`score-board${shown >= i + 1 ? '' : shown > i ? ' is-half' : ' is-bare'}`}
          />
        ))}
        <path d={RIVETS} className="score-rivets" />
        <circle cx="24" cy="24" r="12.2" className="score-boss" />
        <text x="24" y="28.9" textAnchor="middle" className={String(shown).length > 2 ? 'is-long' : undefined}>{shown || '?'}</text>
      </svg>
      <div className="ef-score-side">
        <p className="ef-score-word" aria-live="polite">{shown ? ratingLabel(shown) : 'Not rated yet'}<span className="ef-sr">{score ? `, ${score} out of 10` : ''}</span></p>
        <div className="ef-points" onPointerLeave={() => setOver(null)}>
          {POINTS.map(n => (
            <button key={n} type="button" aria-label={`Rate ${n}`} aria-pressed={score === n} className={shown >= n ? 'is-lit' : undefined} onPointerEnter={hover(n)} onClick={() => { setOver(null); press(n) }}>{n}</button>
          ))}
        </div>
        <div className="ef-halves">
          <button type="button" onClick={() => half(-0.5)} disabled={score <= 1} aria-label="Half a point less">− ½</button>
          <button type="button" onClick={() => half(0.5)} disabled={score >= 10} aria-label="Half a point more">+ ½</button>
          {score > 0 && <button type="button" className="is-clear" onClick={() => onChange(null)}>Clear</button>}
        </div>
      </div>
    </div>
  )
}
