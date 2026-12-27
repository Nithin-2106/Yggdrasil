// The Info page's carved pieces: the one box everything sits in, and the
// doorway its poster hangs in
import { useId } from 'react'
import { DRAGON } from '../saga/ornament'

export const Stone = ({ rune }) => <span className="ip-stone" aria-hidden="true">{rune}</span>

/** One box. aside: small words beside the heading; end: a button at its far side */
export function Card({ look: { C, Filigree }, title, rune, aside, end, children, ref, ...rest }) {
  const id = useId()
  return (
    <section className="ip-card" aria-labelledby={id} ref={ref} {...rest}>
      <Filigree color={C.gold} size={15} opacity={0.62} inset={5} />
      <div className="ip-h">
        <h2 id={id}><Stone rune={rune} />{title}</h2>
        {aside && <small>{aside}</small>}
        {end && <span className="is-end">{end}</span>}
      </div>
      {children}
    </section>
  )
}

export const SeeAll = ({ what, count, onClick }) => (
  <button type="button" className="ip-link" onClick={onClick} aria-label={`See all ${what.toLowerCase()}`}>See all{count ? ` ${count}` : ''}</button>
)

function Gable({ look: { C, Emblem } }) {
  const oak = useId()
  const board = { className: 'is-board', fill: `url(#${oak})` }
  return (
    <svg className="ip-gable" viewBox="0 -8 248 86" aria-hidden="true">
      <defs><linearGradient id={oak} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#7d6846" /><stop offset="1" stopColor="#3a3026" /></linearGradient></defs>
      <path className="is-wall" d="M20 76L124 32L228 76Z" />
      {[1, -1].map(side => (
        <g key={side} transform={`translate(124 0) scale(${side} 1)`}>
          <path {...board} d={DRAGON} transform="translate(20 25) scale(.8)" />
          <path {...board} d="M-122 78L-120 68Q-60 47 8 14L30 18Q-30 60 -108 78Z" />
          <path className="is-line" d="M-112 73Q-46 53 18 18" />
          <circle cx="46.5" cy="1.8" r="1.7" fill="#ffdc9a" />
        </g>
      ))}
      <g transform="translate(111 46)"><Emblem size={26} color={C.gold} strokeWidth={2} /></g>
    </svg>
  )
}

export function Doorway({ look, cover, title }) {
  const { C, Emblem } = look
  return (
    <div>
      <Gable look={look} />
      <div className="ip-door">
        <div className="ip-poster">{cover?.src ? <img {...cover} alt={title} /> : <Emblem size={44} color={C.textDim} strokeWidth={1.2} />}</div>
      </div>
    </div>
  )
}

export const End = ({ look: { C, Emblem } }) => (
  <div className="ip-end" aria-hidden="true"><div className="ip-rule" /><Emblem size={24} color={C.gold} strokeWidth={1.6} /><div className="ip-rule" /></div>
)
