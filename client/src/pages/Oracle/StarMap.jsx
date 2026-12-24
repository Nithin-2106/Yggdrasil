// Your genres as a night sky over the seer's well. You are the seal in the
// middle, inside a ring of runes; the nearer a
// star, the higher you score that genre, and the bigger it is, the more of
// it you have finished. Each star opens that genre in the Archive.
import { useId, useState } from 'react'
import { Link } from 'react-router-dom'
import { REALM_META } from '../../components/featureTheme'
import { fmtScore, genreHref, plural, rankGroups } from './tasteModel'

const CENTRE = 330
const NEAR = 128
const FAR = 262
const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛖᛏᛒᛗᛚᛜᛞᚱᚨᚢ'.split('') // the old alphabet
const TICKS = Array.from({ length: 72 }, (_, i) => { const a = i / 72 * Math.PI * 2, r = FAR + (i % 6 ? 7 : 13); return `M${(CENTRE + Math.cos(a) * FAR).toFixed(1)} ${(CENTRE + Math.sin(a) * FAR).toFixed(1)}L${(CENTRE + Math.cos(a) * r).toFixed(1)} ${(CENTRE + Math.sin(a) * r).toFixed(1)}` }).join('')

/** The genres to draw, evenly spread round the circle. */
function starsOf(entries, prior, realm, count) {
  const rows = rankGroups(entries, e => (e.genres || []).map(g => ({ key: g, label: g })), { prior })
    .sort((a, b) => b.n - a.n).slice(0, count)
    .sort((a, b) => a.label.localeCompare(b.label))
  if (rows.length < 3) return []
  const high = Math.max(...rows.map(r => r.avg))
  const low = Math.min(...rows.map(r => r.avg))
  const most = Math.max(...rows.map(r => r.n))
  return rows.map((r, i) => {
    const a = (i / rows.length) * Math.PI * 2 - Math.PI / 2 + Math.PI / rows.length
    const d = NEAR + ((high - r.avg) / (high - low || 1)) * (FAR - NEAR)
    // It opens in the realm you know it from best
    const per = {}
    for (const e of r.entries) per[e.__type] = (per[e.__type] || 0) + 1
    const home = Object.keys(per).sort((x, y) => per[y] - per[x])[0]
    return {
      ...r, home, x: CENTRE + Math.cos(a) * d, y: CENTRE + Math.sin(a) * d, side: Math.cos(a),
      size: 5 + Math.sqrt(r.n / most) * 11, href: genreHref(realm === 'all' ? home : realm, r.label),
    }
  })
}

const spark = (x, y, r) => `M${x} ${y - r * 2.1}Q${x} ${y} ${x + r * 2.1} ${y}Q${x} ${y} ${x} ${y + r * 2.1}Q${x} ${y} ${x - r * 2.1} ${y}Q${x} ${y} ${x} ${y - r * 2.1}Z`

export default function StarMap({ entries, prior, realm, compact }) {
  const [near, setNear] = useState(null)
  const id = useId()
  const stars = starsOf(entries, prior, realm, compact ? 8 : 11)
  if (!stars.length) return null
  const lit = stars.find(s => s.key === near) || stars.reduce((a, b) => (b.avg > a.avg ? b : a))
  return (
    <figure className="or-sky" aria-labelledby={id}>
      <svg viewBox={compact ? '10 0 640 660' : '-60 0 780 660'} role="group" aria-labelledby={id}>
        {[NEAR, (NEAR + FAR) / 2, FAR].map(r => <circle key={r} className="or-orbit" cx={CENTRE} cy={CENTRE} r={r} />)}
        <path className="or-orbit" d={TICKS} />
        <g className="or-ring" aria-hidden="true">
          <circle cx={CENTRE} cy={CENTRE} r="78" /><circle cx={CENTRE} cy={CENTRE} r="62" /><circle cx={CENTRE} cy={CENTRE} r="94" />
          <g>{RUNES.map((c, i) => <text key={i} transform={`rotate(${i * 15} ${CENTRE} ${CENTRE})`} x={CENTRE} y={CENTRE - 71} textAnchor="middle">{c}</text>)}</g>
        </g>
        <path className="or-lines" d={`M${stars.map(s => `${s.x.toFixed(1)} ${s.y.toFixed(1)}`).join('L')}Z`} />
        <circle className="or-you" cx={CENTRE} cy={CENTRE} r="52" />
        <text className="or-you-n" x={CENTRE} y={CENTRE + 2} textAnchor="middle">{fmtScore(prior)}</text>
        <text className="or-you-t" x={CENTRE} y={CENTRE + 24} textAnchor="middle">average</text>
        {stars.map(s => {
          // On a phone the stars at the sides carry their names underneath,
          // drawn in from the edge, so a long one is never cut
          const under = compact && Math.abs(s.side) > 0.5
          const out = under || Math.abs(s.side) < 0.28 ? 0 : Math.sign(s.side)
          const below = under || s.y > CENTRE ? 1 : -1
          const half = s.label.length * 6.4
          const x = under ? Math.min(Math.max(s.x, 14 + half), 646 - half) : s.x + out * (s.size * 2.1 + 5)
          const star = (
            <>
              <circle cx={s.x} cy={s.y} r="30" fill="transparent" stroke="none" />
              <path d={spark(s.x, s.y, s.size)} />
              <text x={x} y={s.y + (out ? 6 : below * (s.size + 24) + 4)} textAnchor={out ? (out > 0 ? 'start' : 'end') : 'middle'}>{s.label}</text>
            </>
          )
          const props = {
            className: `or-star${s === lit ? ' is-lit' : ''}`, style: { '--c': REALM_META[realm]?.accent || '#fff0cd' },
            onPointerEnter: () => setNear(s.key), onFocus: () => setNear(s.key),
            'aria-label': `${s.label}: you average ${fmtScore(s.avg)} across ${plural(s.n, 'title')}${s.href ? '. Opens the Archive' : ''}`,
          }
          return s.href ? <Link key={s.key} to={s.href} {...props}>{star}</Link> : <g key={s.key} role="img" {...props}>{star}</g>
        })}
      </svg>
      <figcaption>
        <span id={id} className="sg-sr">Your genres, nearest the ones you score highest</span>
        <b>{lit.label}</b>: you average {fmtScore(lit.avg)} across {plural(lit.n, 'title')}.
        <small>Nearer stars score higher. Bigger stars, more titles.</small>
      </figcaption>
    </figure>
  )
}
