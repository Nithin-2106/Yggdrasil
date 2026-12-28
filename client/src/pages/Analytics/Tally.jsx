// Where things stand: a painted shield for each realm. The boss holds how many
// titles you have there, and its painted fields are your statuses, each as wide
// as its share. The words and counts sit beside it, so colour is never alone.
import { Link } from 'react-router-dom'
import { REALM_META } from '../../components/featureTheme'
import { statusCounts } from './analyticsModel'

const TURN = Math.PI * 2
const at = (a, r) => `${(100 + Math.sin(a) * r).toFixed(2)} ${(100 - Math.cos(a) * r).toFixed(2)}`
const RIVETS = Array.from({ length: 20 }, (_, i) => at((i + .5) / 20 * TURN, 90.5).split(' '))
const OUT = 82, IN = 45

/** One painted field, from a to b (shares of the circle). */
function field(a, b) {
  if (b - a > .9999) return `M${at(0, OUT)}A${OUT} ${OUT} 0 1 1 ${at(TURN / 2, OUT)}A${OUT} ${OUT} 0 1 1 ${at(0, OUT)}ZM${at(0, IN)}A${IN} ${IN} 0 1 0 ${at(TURN / 2, IN)}A${IN} ${IN} 0 1 0 ${at(0, IN)}Z`
  const big = b - a > .5 ? 1 : 0, s = a * TURN, e = b * TURN
  return `M${at(s, OUT)}A${OUT} ${OUT} 0 ${big} 1 ${at(e, OUT)}L${at(e, IN)}A${IN} ${IN} 0 ${big} 0 ${at(s, IN)}Z`
}

function PaintedShield({ counts, total, label, unknown }) {
  const some = counts.filter(c => c.n)
  const starts = some.map((_, i) => some.slice(0, i).reduce((n, c) => n + c.n, 0) / total)
  return (
    <svg className="an-shield" viewBox="0 0 200 200" role="img" aria-label={label}>
      <defs>
        <linearGradient id="an-rim" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#d9bf8a" /><stop offset=".5" stopColor="#6d5a3b" /><stop offset="1" stopColor="#a98f62" /></linearGradient>
        <radialGradient id="an-round" cx=".36" cy=".3" r=".85"><stop offset="0" stopColor="#fff3d6" stopOpacity=".22" /><stop offset=".5" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".5" /></radialGradient>
        <radialGradient id="an-boss" cx=".4" cy=".3" r=".9"><stop offset="0" stopColor="#3a3947" /><stop offset="1" stopColor="#121218" /></radialGradient>
      </defs>
      <circle cx="100" cy="100" r="98" fill="#0a0a0e" />
      <circle cx="100" cy="100" r="84" fill="#211d24" />
      {some.map((c, i) => <path key={c.key} d={field(starts[i], starts[i] + c.n / total)} fill={c.color} fillRule="evenodd" stroke="#0d0c11" strokeWidth={some.length > 1 ? 2.5 : 0}><title>{c.label}: {c.n}</title></path>)}
      {/* Planks showing through the paint */}
      <path d="M62 27V173M81 20V180M119 20V180M138 27V173" stroke="#07070b" strokeOpacity=".28" strokeWidth="1.5" />
      <circle cx="100" cy="100" r="82" fill="url(#an-round)" pointerEvents="none" />
      <circle cx="100" cy="100" r="90.5" fill="none" stroke="url(#an-rim)" strokeWidth="11" />
      {RIVETS.map(([x, y]) => <circle key={x + y} cx={x} cy={y} r="2.2" fill="#f3deae" stroke="#2b2115" strokeWidth=".7" />)}
      <circle cx="100" cy="100" r="43" fill="url(#an-boss)" stroke="url(#an-rim)" strokeWidth="5" />
      <text x="100" y={total > 999 ? 111 : 114} textAnchor="middle" fontSize={total > 999 ? 29 : 38}>{unknown ? '–' : total.toLocaleString()}</text>
    </svg>
  )
}

/** realms: [{ key, entries, failed }]; one realm alone is drawn larger. */
export default function Tally({ realms }) {
  return (
    <div className={`an-tally${realms.length === 1 ? ' is-one' : ''}`}>
      {realms.map(({ key, entries, failed }) => {
        const m = REALM_META[key], counts = statusCounts(entries), total = entries.length
        const rated = entries.filter(e => e.rating)
        const mean = rated.length ? rated.reduce((n, e) => n + e.rating, 0) / rated.length : null
        const words = counts.map(c => (c.key === 'active' ? { ...c, label: m.active } : c))
        return (
          <article key={key} style={{ '--c': m.accent }}>
            <PaintedShield counts={words} total={total} unknown={failed} label={failed ? `${m.name} couldn’t be loaded` : `${total} ${total === 1 ? 'title' : 'titles'} in ${m.name}`} />
            <div>
              <h3><span aria-hidden="true">{m.rune}</span>{m.name}{mean != null && <small><b>{mean.toFixed(1)}</b> average</small>}</h3>
              {total > 0
                ? <ul>{words.map(c => <li key={c.key} style={{ '--c': c.color }} data-none={c.n ? undefined : ''}>{c.label}<b>{c.n}</b></li>)}</ul>
                : <p>{failed ? 'Couldn’t be loaded just now.' : <>Nothing here yet. <Link to={m.path}>Open {m.name}</Link></>}</p>}
            </div>
          </article>
        )
      })}
    </div>
  )
}
