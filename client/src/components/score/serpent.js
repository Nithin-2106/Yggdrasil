// Jörmungandr, the serpent that circles the world, as SVG paths: your score
// is how far it has grown. Round a number it closes on its own tail at ten;
// laid out straight it is the slider a score is given with.
const n2 = n => n.toFixed(2)

// A body along `at(t)`, t from 0 to `end`: pointed tail, thick neck, a head
function body(at, end, steps, thick) {
  const left = [], right = []
  let tip = null
  for (let i = 0; i <= steps; i++) {
    const t = (end * i) / steps, [x, y] = at(t), [ax, ay] = at(t - 0.01), [bx, by] = at(t + 0.01)
    const len = Math.hypot(bx - ax, by - ay) || 1, dx = (bx - ax) / len, dy = (by - ay) / len
    const w = (thick / 2) * (0.22 + 0.78 * Math.min(1, (i / steps) * 1.9))
    left.push(`${n2(x - dy * w)} ${n2(y + dx * w)}`)
    right.unshift(`${n2(x + dy * w)} ${n2(y - dx * w)}`)
    tip = { x, y, dx, dy }
  }
  // The head, drawn pointing the way the body runs
  const { x, y, dx, dy } = tip
  const p = (along, across) => `${n2(x + (dx * along - dy * across) * thick)} ${n2(y + (dy * along + dx * across) * thick)}`
  return {
    skin: `M${[...left, ...right].join('L')}Z`,
    head: `M${p(-0.5, 0)}Q${p(-0.3, 0.95)} ${p(0.45, 0.85)}L${p(1.75, 0.22)}L${p(1.75, -0.22)}L${p(0.45, -0.85)}Q${p(-0.3, -0.95)} ${p(-0.5, 0)}Z`,
    eye: p(0.55, 0.32),
    eye2: p(0.55, -0.32),
  }
}

// ── Round the number: a 48 x 48 box, one bend for each point ───────────────
const TURN = Math.PI * 2, HEAD_ROOM = 0.34
const ringAt = points => {
  const a = (points / 10) * (TURN - HEAD_ROOM) - Math.PI / 2 + 0.1, r = 19.4 + Math.sin(points * TURN) * 1.15
  return [24 + Math.cos(a) * r, 24 + Math.sin(a) * r]
}
const trace = (at, steps) => `M${Array.from({ length: steps + 1 }, (_, i) => at((10 * i) / steps).map(n2).join(' ')).join('L')}`
export const RING_GROOVE = trace(ringAt, 120)
const rings = new Map()
export function ringSerpent(score) {
  const key = Math.round(Math.min(10, Math.max(0.5, score)) * 10)
  if (!rings.has(key)) rings.set(key, body(ringAt, key / 10, Math.ceil(key * 1.2), 3.1))
  return rings.get(key)
}

// ── Laid out straight: a 400 x 70 box, a mark every 36 ─────────────────────
export const LINE_WIDTH = 400
export const markX = points => 20 + points * 36
const lineAt = points => [markX(points), 24 + Math.sin(points * TURN) * 5]
export const LINE_GROOVE = trace(lineAt, 200)
export const lineSerpent = score => body(lineAt, score, Math.ceil(score * 20), 8)
// Small, under your progress in My List: fewer points, and each drawn once
export const SMALL_GROOVE = trace(lineAt, 80)
const small = new Map()
export function smallSerpent(pct) {
  const key = Math.round(pct)
  if (!small.has(key)) small.set(key, body(lineAt, key / 10, Math.max(6, Math.ceil(key * 0.8)), 9))
  return small.get(key)
}
/** The score at `x` (0 to 1 across the box), to the nearest half; null at the very start. */
export function scoreAt(x) {
  const points = Math.min(10, Math.round(((x * LINE_WIDTH - 20) / 36) * 2) / 2)
  return points <= 0 ? null : Math.max(1, points)
}
