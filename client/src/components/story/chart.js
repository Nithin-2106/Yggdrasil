// Where everything lies on the Story map (no React here): the isles in rows
// that wind back and forth, the course between them, and the ship's berth.
import { PHONE } from './scenery'

/**
 * Lays `versions` (how many covers stand on each isle, the starting one
 * included) out over a sea `W` wide. Resolves the isles' places, the course as
 * an SVG path with one piece per isle, and where open water is left over.
 */
export function chart(W, versions) {
  const phone = W < PHONE, cols = W >= 1080 ? 5 : W >= 800 ? 4 : W >= PHONE ? 3 : 2, cell = W / cols
  const cover = phone ? Math.min(104, cell * .6) : 124, rowH = cover * 1.48 + (phone ? 128 : 140)
  const rows = Math.ceil(versions.length / cols)
  const isles = versions.map((count, i) => {
    const row = i / cols | 0, k = i % cols, col = row % 2 ? cols - 1 - k : k, two = count > 1
    const own = two ? (phone ? Math.min(cover * .72, cell * .41) : cover * .8) : cover, width = two ? own * 2 + 6 : own
    // Off the ruled line a little, so the rows don't look like a table
    const drift = phone ? 0 : ((i * 7919) % 34) + (k % 2 ? 14 : -4)
    const x = (col + .5) * cell, y = row * rowH + drift + 18
    return { x, y, row, cover: own, width, pad: two && phone ? 22 : 56, room: cell - 12, height: cover * 1.48 + 38, water: y + cover * 1.48 + 20, half: (width + 56) / 2 }
  })
  const pieces = isles.map((b, i) => {
    if (!i) return `M${b.x} ${b.water}`
    const a = isles[i - 1], m = (b.x - a.x) / 2
    if (a.row === b.row) return `C${a.x + m} ${a.water + 16} ${b.x - m} ${b.water - 16} ${b.x} ${b.water}`
    // Round the outside to the next row
    const out = a.row % 2 ? -1 : 1, e = cell * (phone ? .49 : .62)
    return `C${a.x + out * e} ${a.water + 4} ${a.x + out * e} ${a.water + 40} ${a.x + out * e * .98} ${(a.water + b.water) / 2}S${b.x + out * e * .9} ${b.water} ${b.x} ${b.water}`
  })
  // …and past the last one, so a finished voyage lies beside it
  const end = isles.at(-1)
  const tail = end ? `L${end.x + (end.row % 2 ? -1 : 1) * Math.min(end.half * .9, cell * .46)} ${end.water}` : ''
  const spare = rows * cols - versions.length
  const middle = rows % 2 ? cols - spare / 2 : spare / 2
  return {
    phone, cols, cell, isles, pieces, path: pieces.join('') + tail, height: rows * rowH + 10,
    open: spare > 0 && rows > 0 ? { x: middle * cell, y: (rows - 1) * rowH + cover * (phone ? 1.05 : .95) } : null,
  }
}

/**
 * How far along the course the ship lies. at: the isle you are at or heading
 * for; seen: how much of it (0–1); done: it is finished. ends[i] is the
 * course's length up to isle i.
 */
export function berth({ isles }, ends, { at, seen, done }) {
  const a = isles[at - 1], b = isles[at], turn = a.row !== b.row
  if (done) return ends[at] + b.half * .8
  let from = ends[at - 1] + a.half * (turn ? 1 : .86), to = ends[at] - b.half * .8
  // Rounding a bend, wait near the new isle rather than out at the edge
  if (turn && at > 1) from += (to - from) * .86
  if (from > to) from = to = (from + to) / 2
  return from + (to - from) * seen
}

/** A calm pace: slow for an episode, and never hurried over a long story. */
export const sailTime = (distance, first) => (first ? 6500 : Math.abs(distance) > 90 ? 7000 : 2600)
/** A long voyage opens on its last stretch, instead of racing over all of it. */
export const LONGEST_OPENING = 1100
