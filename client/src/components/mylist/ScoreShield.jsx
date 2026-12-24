// Your score as a Viking round shield: ten swirling boards between the iron
// rim and the boss, painted one for each point (half-painted for a half), and
// the number on the boss. The paint is the score's own colour
// (utils/display), the same in every realm.
import { ratingColor, ratingLabel } from '../../utils/display'
import { BOARDS, RIVETS } from './shieldShape'
import './ScoreShield.css'

const boards = (from, to) => BOARDS.slice(from, to).join('')

export default function ScoreShield({ rating, className = '' }) {
  const n = Number(rating) || 0
  if (!n) return <span className="score-none"><span aria-hidden="true">—</span><span className="score-sr">Not rated</span></span>
  const whole = Math.floor(n), half = n > whole ? whole + 1 : whole
  const words = `${n} out of 10, ${ratingLabel(n)}`
  return (
    <svg className={`score-shield ${className}`} viewBox="0 0 48 48" role="img" aria-label={words} style={{ color: ratingColor(n) }}>
      <title>{words}</title>
      <circle cx="24" cy="24" r="23.5" className="score-rim" />
      <circle cx="24" cy="24" r="20.3" className="score-wood" />
      {half < 10 && <path d={boards(half, 10)} className="score-board is-bare" />}
      {half > whole && <path d={boards(whole, half)} className="score-board is-half" />}
      {whole > 0 && <path d={boards(0, whole)} className="score-board" />}
      <path d={RIVETS} className="score-rivets" />
      <circle cx="24" cy="24" r="12.2" className="score-boss" />
      <text x="24" y="28.9" textAnchor="middle" className={String(n).length > 2 ? 'is-long' : undefined}>{n}</text>
    </svg>
  )
}
