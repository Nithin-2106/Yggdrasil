// Your score, inside the serpent that grows with it: a tail for a one, and at
// ten it bites its own tail. Drawn in the realm's own metal, so it sits
// quietly on any page.
import { ratingLabel } from '../../utils/display'
import { RING_GROOVE, ringSerpent } from './serpent'
import './Score.css'

/** rating: 1 to 10, or empty; blank: what stands in the ring when there is none (no ring at all without it) */
export default function SerpentScore({ rating, className = '', blank }) {
  const n = Number(rating) || 0
  if (!n && !blank) return <span className="score-none"><span aria-hidden="true">—</span><span className="score-sr">Not rated</span></span>
  const words = n ? `${n} out of 10, ${ratingLabel(n)}` : 'Not rated'
  const s = n ? ringSerpent(n) : null
  return (
    <svg className={`score-ring ${className}`} viewBox="0 0 48 48" role="img" aria-label={words}>
      <title>{words}</title>
      <circle cx="24" cy="24" r="22.500" className="score-bed" />
      <path d={RING_GROOVE} className="score-groove" />
      {s && <><path d={s.skin} className="score-skin" /><path d={s.head} className="score-head" /></>}
      <text x="24" y="29.300" textAnchor="middle" className={String(n).length > 2 ? 'is-long' : undefined}>{n || blank}</text>
    </svg>
  )
}
