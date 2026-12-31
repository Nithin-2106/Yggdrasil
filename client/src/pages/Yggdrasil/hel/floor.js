// The crack belongs to the hall's floor: it is drawn by the hall itself, on its
// boards and under its fire, so it moves, dims and is lit with everything else.
import { clamp, lerp, rng } from '../bifrost/art'
import { crackState, onFloor, spot } from './place'

let made = null
function make(L) {
  const at = onFloor(L), o = spot(L), [x0, y0] = at(o.b, o.z), R = Math.max(L.w, 620) * .74, r = rng(9), q = rng(23), lines = []
  const far = (x, y) => (Math.abs(x - x0) + Math.abs(y - y0) * 1.5) / R, top = (L.h * 1.08 - L.eye) / (L.floor - L.eye), line = (pts, k) => { const p = pts.map(([b, z]) => { const [x, y] = at(b, z); return [x, y, far(x, y), z] }); lines.push({ p, k, near: Math.min(...p.map(v => v[2])) }) }
  for (let i = -44; i <= 44; i++) {
    // the seam between two boards, lit in stretches
    r(); r(); const joints = []; for (let z = 1.05 + r() * .5; z < 4; z *= 1.35 + r() * .4) joints.push(z)
    let z = 1.02, on = q() < .7; while (z < top) { const e = Math.min(top, z * (1.12 + q() * .5)), p = []; for (let v = z; v < e; v *= 1.05) p.push([i + (q() - .5) * .012, v]); p.push([i, e]); if (on) line(p, .3 + q() * .7); z = e; on = q() < .72 }
    for (const j of joints) if (j < top && q() < .6) line([[i, j], [i + .5, j + (q() - .5) * .02], [i + 1, j]], .3 + q() * .5)
    // a board that splits along its grain
    if (q() < .3) { let b = i + .25 + q() * .5, v = 1.1 + q() * 1.2; const p = []; for (let n = 0; n < 9; n++) { p.push([b, v]); b += (q() - .5) * .07; v *= 1.045 } line(p, .35 + q() * .4) }
  }
  // the gap: two boards pulled apart along their seam, one edge a little torn
  const len = L.tall ? .3 : o.z * .2, n = 22, a = [], c = []; let e1 = 1, e2 = 1
  for (let i = 0; i <= n; i++) { const u = i / n, w = .062 * Math.pow(Math.sin(Math.PI * u), .6), z = o.z + (u - .46) * 2 * len; e1 = lerp(e1, .7 + q() * .6, .5); e2 = lerp(e2, .5 + q() * 1.1, .6); a.push([o.b, w * e1, z]); c.push([o.b, w * e2 + (i > 12 && i < 17 ? .05 * (1 - Math.abs(i - 14) / 3) : 0), z]) }
  return { key: `${L.w}:${L.h}`, at, o, x0, y0, lines, a, c, len }
}
// g: the hall's canvas; X, Y, S: where its camera puts things
export function drawFloorCrack(g, X, Y, S, L, t) {
  if (made?.key !== `${L.w}:${L.h}`) made = make(L)
  const { at, lines, a, c, x0, y0, o, len } = made, { reach, near, cold } = crackState, P = (b, z) => { const [x, y] = at(b, z); return [X(x), Y(y)] }
  const breath = cold ? .05 : .42 + .2 * Math.sin(t * 1.1) + near * .4 + reach * .8, k = L.s * S
  g.save(); g.lineCap = 'butt'; g.lineJoin = 'round'
  if (reach > 0) { g.globalCompositeOperation = 'lighter'
    for (const l of lines) { if (l.near > reach) continue; const f = Math.pow(1 - l.near / Math.max(reach, .001), .55) * l.k * (.86 + .14 * Math.sin(t * 6 + l.near * 40)) * clamp(reach * 4); g.beginPath(); let on = false, z = 1; for (const [x, y, d, v] of l.p) { if (d > reach) { on = false; continue } if (on) g.lineTo(X(x), Y(y)); else g.moveTo(X(x), Y(y)); on = true; z = v } g.strokeStyle = `rgba(120,186,200,${.1 * f})`; g.lineWidth = 9 * k * Math.sqrt(z); g.stroke(); g.strokeStyle = `rgba(158,214,226,${.62 * f})`; g.lineWidth = Math.max(.8, 1.25 * k * Math.sqrt(z)); g.stroke() }
    g.globalCompositeOperation = 'source-over' }
  // light spilling from the gap onto the boards round it
  const R = (60 + 190 * reach) * k * (L.tall ? .8 : 1), [gx, gy] = [X(x0), Y(y0)]; g.save(); g.globalCompositeOperation = 'lighter'; g.translate(gx, gy); g.scale(1, .42); const f = g.createRadialGradient(0, 0, 0, 0, 0, R); f.addColorStop(0, `rgba(110,176,192,${.3 * clamp(breath)})`); f.addColorStop(1, 'rgba(110,176,192,0)'); g.fillStyle = f; g.fillRect(-R, -R, R * 2, R * 2); g.restore()
  const W = 1 + reach * 1.1 + near * .15, left = a.map(([m, w, z]) => P(m - w * W, z)), right = c.map(([m, w, z]) => P(m + w * W, z)), path = p => { g.beginPath(); p.forEach(v => g.lineTo(...v)) }
  path([...left, ...[...right].reverse()]); g.closePath(); g.fillStyle = '#040507'; g.fill()
  g.save(); g.clip(); const [, yt] = P(o.b, o.z - len), [, yb] = P(o.b, o.z + len), h = g.createLinearGradient(0, yt, 0, yb); h.addColorStop(0, 'rgba(120,190,205,0)'); h.addColorStop(1, `rgba(150,212,224,${.75 * clamp(breath)})`); g.fillStyle = h; g.fillRect(gx - R * 2, yt, R * 4, yb - yt); g.restore()
  // the torn wood: a pale edge where it broke, dark underneath
  g.lineWidth = 2.6 * k; g.strokeStyle = 'rgba(5,5,8,.8)'; path(left); g.stroke(); g.lineWidth = Math.max(.7, 1.1 * k); g.strokeStyle = 'rgba(176,146,112,.38)'; path(left); g.stroke(); g.strokeStyle = 'rgba(140,118,94,.36)'; path(right); g.stroke()
  // one splinter still hanging over it
  const [s1, t1] = P(o.b + .1, o.z + len * .02), [s2, t2] = P(o.b - .02, o.z + len * .3), [s3, t3] = P(o.b + .13, o.z + len * .14); g.beginPath(); g.moveTo(s1, t1); g.lineTo(s2, t2); g.lineTo(s3, t3); g.closePath(); g.fillStyle = '#3b3129'; g.fill(); g.strokeStyle = 'rgba(176,146,112,.4)'; g.lineWidth = .7; g.stroke()
  g.restore()
}
