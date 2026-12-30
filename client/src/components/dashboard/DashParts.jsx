// Small pieces the Dashboard's boxes share
import { Link } from 'react-router-dom'

const Star = () => <svg className="dv-star" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.8 6.3 6.7.7-5 4.6 1.4 6.7L12 17.3l-5.9 3.5 1.4-6.7-5-4.6 6.7-.7z" /></svg>
export const Score = ({ m, as: As = 'em', ...rest }) => (m.score ? <As {...rest}><Star />{m.score}</As> : null)
export const All = ({ to, what, text = 'See all' }) => <Link className="ip-link dv-all" to={to} aria-label={`${text}: ${what}`}>{text}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></Link>

export const Cover = ({ image, Emblem, now }) => (image?.src
  ? <img {...image} alt="" draggable="false" decoding="async" loading={now ? undefined : 'lazy'} />
  : <span className="dv-bare"><Emblem size={24} color="currentColor" strokeWidth={1.2} /></span>)

// The Top 10's corners, which show when the cover is pointed at (so not drawn for a finger)
const POINTS = typeof window !== 'undefined' && !!window.matchMedia?.('(any-hover: hover)').matches
export const Corners = ({ look, size = 13, inset = 6 }) => POINTS && <span className="dv-corners" aria-hidden="true"><look.Filigree color={look.C.gold} size={size} opacity={1} inset={inset} /></span>
/** A small cover, beside its words */
export const Thumb = ({ image, look }) => <span className="dv-thumb"><Cover image={image} Emblem={look.Emblem} /><Corners look={look} size={9} inset={3} /></span>

// ── While a box loads, and when it couldn't ─────────────────────────────────
const Failed = ({ what, onRetry }) => (
  <div className="dv-failed" role="alert">
    <p className="ip-note">Couldn’t load {what}.</p>
    <button type="button" className="ip-btn" onClick={onRetry} aria-label={`Try again: ${what}`}>Try again</button>
  </div>
)
const Waits = ({ as, count, what }) => (
  <div className={`dv-waits is-${as}`} role="status" aria-label={`Loading ${what}`}>{Array.from({ length: count }, (_, i) => <span key={i} className="ip-wait" />)}</div>
)
/** A box's inside: its titles once they're here. as, count: the shape it waits in */
export function Fill({ box, what, as, count, empty, children }) {
  if (box.state === 'loading') return <Waits as={as} count={count} what={what} />
  if (box.state === 'error') return <Failed what={what} onRetry={box.retry} />
  return empty ? <p className="ip-note">{empty}</p> : children()
}
