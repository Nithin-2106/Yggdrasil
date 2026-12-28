// Where each genre stands in your night sky
import { genreHref, rankGroups } from './tasteModel'

export const CENTRE = 330
export const NEAR = 128
export const FAR = 262

/** The genres to draw, evenly spread round the circle. */
export function starsOf(entries, prior, realm, count) {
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
