// The drawings of the Bifrost scene: plain 2D canvas, drawn once per screen size.
// The castle spires, the long hall and the longship follow the realms' own
// backdrops. No othala rune and no valknut, which hate groups have adopted.

import { DRAGON } from '../../../components/saga/ornament'

export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 }
export const TAU = Math.PI * 2, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c }

// Where everything stands, for a screen of this size. Heights are measured up
// from the waterline, in units that scale with the screen.
export function layout(w, h) {
  const tall = w / h < .8, flat = h <= 480
  const s = tall ? Math.min(w / 540, h / 1050) : Math.min(h / 900, w / 1180), water = h * (tall ? .655 : flat ? .69 : .665), half = w / 2 / s
  const at = (x, up) => ({ x: w / 2 + x * s, y: water - up * s })
  return { w, h, s, tall, water, half, at,
    castle: s * (tall ? .78 : .84),
    moon: { ...at(0, tall ? 215 : 190), r: (tall ? 150 : 158) * s },
    door: at(0, 24),
    alf: tall ? { ...at(-half * .68, 118), k: .4 } : { ...at(-Math.min(half * .72, 600), 96), k: .56 },
    val: tall ? { ...at(-half * .62, 10), k: .3 } : { ...at(-Math.min(half * .43, 380), 8), k: .40 },
    mid: tall ? { ...at(half * .66, 6), k: .8 } : { ...at(Math.min(half * .45, 400), 5), k: 1.05 },
    jot: tall ? { ...at(half * .66, 150), k: .74 } : { ...at(Math.min(half * .70, 590), 128), k: .98 } }
}

export const glow = (g, x, y, r, c, a) => { const f = g.createRadialGradient(x, y, 0, x, y, r); f.addColorStop(0, `rgba(${c},${a})`); f.addColorStop(.45, `rgba(${c},${a * .35})`); f.addColorStop(1, `rgba(${c},0)`); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2) }
// Layers slide a little with the pointer, so each is drawn this much wider than
// the screen on every side: its edges never come into view
export const MARGIN = 34
const layer = (L, k, fn) => { const c = mk((L.w + 2 * MARGIN) * k, (L.h + 2 * MARGIN) * k), g = c.getContext('2d'); g.scale(k, k); g.translate(MARGIN, MARGIN); g.lineCap = g.lineJoin = 'round'; fn(g); return c }
const at = (g, L, o, fn) => { g.save(); g.translate(o.x, o.y); g.scale(o.k * L.s, o.k * L.s); fn(g); g.restore() }
// a broken, natural outline between two heights
export function crag(seed, x0, x1, top, step = 9) {
  const r = rng(seed), p = []; let wob = 0
  for (let x = x0; x <= x1; x += step * (.6 + r() * .8)) { wob = wob * .7 + (r() - .5) * 9; p.push([x, -(top((x - x0) / (x1 - x0)) + wob)]) }
  return p
}
export const land = (g, p, base, fill, edge) => { g.beginPath(); g.moveTo(p[0][0], base); p.forEach(q => g.lineTo(...q)); g.lineTo(p.at(-1)[0], base); g.closePath(); g.fillStyle = fill; g.fill(); if (edge) { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.strokeStyle = edge; g.lineWidth = 1; g.stroke() } }
export function pine(g, x, y, h, r, col) { // boughs droop, and no two are the same
  g.fillStyle = col; g.fillRect(x - h * .012, y - h * .9, h * .024, h * .9); const n = Math.round(clamp(h / 5, 7, 34))
  for (let i = 0; i < n; i++) { const t = i / n, yy = y - h * (1 - t * .9), w = h * (.03 + t * .2) * (.75 + r() * .5); for (const d of [-1, 1]) { const ww = w * (.75 + r() * .45), dr = h * (.035 + .05 * t); g.beginPath(); g.moveTo(x, yy - h * .03); g.quadraticCurveTo(x + d * ww * .5, yy + dr * .1, x + d * ww, yy + dr); g.quadraticCurveTo(x + d * ww * .6, yy + dr * .75, x + d * ww * .45, yy + dr * 1.15); g.quadraticCurveTo(x + d * ww * .2, yy + dr * .7, x, yy + dr * .9); g.fill() } }
}

// Alfheim's spires and Valhalla's hall, exactly as their realms draw them
const SPIRES = [[-133, 18, 150, 0], [-88, 26, 215, 1], [-36, 34, 300, 1], [10, 22, 190, 0], [47, 30, 250, 1], [94, 16, 140, 0], [132, 20, 175, 0]]
export function alfheim(g) {
  glow(g, 0, -120, 360, '110,245,190', .5)
  land(g, crag(4, -470, 430, t => 96 * Math.pow(Math.sin(Math.PI * t), .8) - 78, 10), 420, '#14323a', 'rgba(170,240,215,.25)')
  g.beginPath()
  for (const [x, w, h, tur] of SPIRES) { const T = -h; g.moveTo(x - w / 2, 0); g.lineTo(x - w / 2, T); g.lineTo(x, T - w * 2.6); g.lineTo(x + w / 2, T); g.lineTo(x + w / 2, 0); g.closePath(); g.rect(x - w / 2 - 4, T + 14, w + 8, 5); if (tur) { const tx = x + w / 2 + 6, tw = w * .45, tt = T + h * .35; g.moveTo(tx - tw / 2, 0); g.lineTo(tx - tw / 2, tt); g.lineTo(tx, tt - tw * 2.4); g.lineTo(tx + tw / 2, tt); g.lineTo(tx + tw / 2, 0); g.closePath() } }
  g.fillStyle = '#0d2229'; g.fill('nonzero'); g.strokeStyle = 'rgba(190,255,225,.42)'; g.lineWidth = 1.2; g.stroke()
  const r = rng(91); g.fillStyle = '#ffeab0'; for (const [x, , h] of SPIRES) { const n = Math.max(2, Math.round(h / 44)); for (let i = 0; i < n; i++) g.fillRect(x - 2, -h + 24 + i * (h - 40) / n + r() * 8, 4, 8) }
  land(g, crag(44, -520, 480, t => 104 * Math.pow(Math.sin(Math.PI * t), 1.1) - 100, 12), 420, '#0f2830', 'rgba(170,240,215,.2)')
  const q = rng(17); for (let row = 0; row < 4; row++) for (let x = -470; x < 440; x += 13 + q() * 20) { if (Math.abs(x - 152) < 22) continue; const e = 1 - Math.pow(Math.abs(x + 20) / 500, 2); pine(g, x, 100 - 104 * Math.pow(Math.max(0, e), .8) + 14 + row * 44, 46 + q() * 44, q, ['#123039', '#0f2a33', '#0d252d', '#0b2028'][row]) }
}
export function valhalla(g) {
  const x0 = -250, x1 = 250, eave = -24, ridge = -110
  glow(g, 0, -40, 520, '255,150,70', .5)
  land(g, crag(8, -640, 560, t => 44 * Math.pow(Math.sin(Math.PI * t), .5) - 42, 14), 60, '#140f10', 'rgba(255,190,110,.3)')
  g.beginPath(); g.rect(x0, eave, x1 - x0, -eave + 4); g.moveTo(x0 - 26, eave + 3); g.quadraticCurveTo(x0 - 4, ridge + 40, x0 + 18, ridge); g.quadraticCurveTo(0, ridge + 24, x1 - 18, ridge); g.quadraticCurveTo(x1 + 4, ridge + 40, x1 + 26, eave + 3); g.closePath(); g.fillStyle = '#17100f'; g.fill(); g.strokeStyle = 'rgba(255,205,130,.7)'; g.lineWidth = 2; g.stroke()
  g.strokeStyle = '#17100f'; g.lineWidth = 7; g.beginPath(); for (const gx of [x0 + 12, x1 - 12]) { g.moveTo(gx - 14, ridge + 16); g.lineTo(gx + 17, ridge - 32); g.moveTo(gx + 14, ridge + 16); g.lineTo(gx - 17, ridge - 32) } g.stroke(); g.strokeStyle = 'rgba(255,205,130,.6)'; g.lineWidth = 1.6; g.stroke()
  g.strokeStyle = 'rgba(255,200,120,.36)'; g.lineWidth = 1.6; for (const [y, a] of [[-38, 252], [-58, 240], [-78, 222]]) for (let x = -a; x <= a; x += 20) { g.beginPath(); g.arc(x, y, 8, 0, TAU); g.stroke() }
  g.fillStyle = '#ffc374'; for (let x = -228; x <= 224; x += 26) if (Math.abs(x) > 26) g.fillRect(x, -18, 9, 20); g.fillStyle = '#ffdf9c'; g.beginPath(); g.moveTo(-15, 4); g.lineTo(-15, -26); g.quadraticCurveTo(0, -44, 15, -26); g.lineTo(15, 4); g.fill()
  const q = rng(27); for (let x = -600; x < 540; x += 26 + q() * 60) if (Math.abs(x) > 300) pine(g, x, 14, 90 + q() * 110, q, '#120e10')
}
function midgard(g) { // lamplit houses and a boathouse on the shore
  glow(g, 0, -26, 190, '110,205,255', .34); land(g, crag(12, -190, 220, t => 3 + 15 * Math.sin(Math.PI * t) - 8, 8), 30, '#0b1a26', 'rgba(150,215,245,.35)')
  const q = rng(33); for (let x = -160; x < 210; x += 9 + q() * 16) if (Math.abs(x) > 64) pine(g, x, 6, 30 + q() * 46, q, '#0a1722')
  for (const [x, w, h] of [[-46, 34, 14], [-6, 44, 18], [40, 32, 13], [70, 24, 11], [-76, 24, 10]]) { g.beginPath(); g.moveTo(x - w / 2 - 4, -h); g.lineTo(x, -h - w * .62); g.lineTo(x + w / 2 + 4, -h); g.lineTo(x + w / 2, -h); g.lineTo(x + w / 2, 4); g.lineTo(x - w / 2, 4); g.lineTo(x - w / 2, -h); g.closePath(); g.fillStyle = '#0c1a26'; g.fill(); g.strokeStyle = 'rgba(160,220,250,.5)'; g.lineWidth = .9; g.stroke(); g.fillStyle = '#ffd98c'; g.fillRect(x - w * .22, -h * .62, 3.6, 5.4); g.fillRect(x + w * .12, -h * .62, 3.6, 5.4) }
}
// Asgard: dark halls and towers in moonlight, roofed with shields and guarded by
// dragons, with gold only on their edges
const PALE = a => `rgba(226,196,142,${a * .8})`
const star4 = (g, x, y, r, a = 1) => { glow(g, x, y, r * 2.6, '255,226,160', a * .8); g.fillStyle = `rgba(255,250,232,${a})`; g.beginPath(); for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, d = i & 1 ? r * .16 : (i % 4 ? r * .55 : r); g.lineTo(x + Math.sin(q) * d, y - Math.cos(q) * d) } g.closePath(); g.fill() }
export const poly3 = (g, p, f, st = PALE(.5), lw = .7) => { g.beginPath(); p.forEach(v => g.lineTo(...v)); g.closePath(); g.fillStyle = f; g.fill(); if (st) { g.strokeStyle = st; g.lineWidth = lw; g.stroke() } }
export const shade = (g, y0, y1, a, b, c) => { const f = g.createLinearGradient(0, y0, 0, y1); f.addColorStop(0, a); f.addColorStop(.45, b); f.addColorStop(1, c); return f }
const NEAR = { l: ['#4b5668', '#2e3747', '#1b212d'], d: ['#262e3c', '#19202b', '#10151d'], e: .55 }, FAR = { l: ['#506575', '#41535f', '#3a474f'], d: ['#40525f', '#34434e', '#2e3a42'], e: .26 }
export const lamp = (g, x, y, w, h) => { glow(g, x, y - h / 2, h, '255,196,110', .34); g.fillStyle = '#ffdc9a'; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w, y - h + w); g.arc(x, y - h + w, w, Math.PI, 0); g.lineTo(x + w, y); g.fill() }
function tower(g, x, w, h, t = NEAR, o = {}) { // a cut prism of stone, lit from the left, stepping in as it climbs
  const steps = o.steps || [[1, 0, .60], [.80, .60, .84], [.60, .84, 1]], rx = w * .08
  for (const [k, a, b] of steps) {
    const e = w / 2 * k, y0 = -h * a, y1 = -h * b, e1 = e * .95, r = x + rx * k
    poly3(g, [[x - e, y0], [x - e1, y1], [r, y1 - 2.5], [r, y0]], shade(g, -h, 0, ...t.l), null); poly3(g, [[r, y0], [r, y1 - 2.5], [x + e1, y1], [x + e, y0]], shade(g, -h, 0, ...t.d), null)
    g.lineWidth = .7; g.strokeStyle = PALE(t.e * .3); g.beginPath(); for (const q of [-.66, -.33]) { g.moveTo(x + e * q, y0); g.lineTo(x + e1 * q, y1) } g.stroke(); g.strokeStyle = 'rgba(30,14,4,.4)'; g.beginPath(); for (const q of [.4, .7]) { g.moveTo(x + e * q, y0); g.lineTo(x + e1 * q, y1) } g.stroke()
    g.strokeStyle = PALE(t.e); g.lineWidth = .9; g.beginPath(); g.moveTo(x - e, y0); g.lineTo(x - e1, y1); g.moveTo(r, y0); g.lineTo(r, y1 - 2.5); g.stroke()
    if (b < 1) { poly3(g, [[x - e1 - 1.8, y1 + 2.4], [x - e1 - 1.8, y1 - 1.6], [r, y1 - 4.4], [x + e1 + 1.8, y1 - 1.6], [x + e1 + 1.8, y1 + 2.4], [r, y1 - .4]], t === NEAR ? '#7c6a4c' : '#5a625f', PALE(t.e * .7), .5) }
  }
  const e = w / 2 * steps.at(-1)[0] * .95, r = x + rx * .6, pk = o.peak ?? w * 1.15 // the point: a spearhead
  poly3(g, [[x - e - 1.5, -h], [r, -h - pk], [r, -h + 1]], shade(g, -h - pk, -h, t === NEAR ? '#8b8674' : '#62747c', t.l[0], t.l[1]), PALE(t.e)); poly3(g, [[r, -h + 1], [r, -h - pk], [x + e + 1.5, -h]], shade(g, -h - pk, -h, t.d[0], t.d[0], t.d[1]), PALE(t.e * .7))
  if (o.lamps !== 0) for (let y = -h * .16; y > -h * .9; y -= 30) lamp(g, x - w * .16 * (y < -h * .6 ? .7 : 1), y, w > 30 ? 1.7 : 1.35, w > 30 ? 11 : 8.5)
}
function shields(g, path, x0, x1, y0, y1, r, hue = ['#6f6857', '#39404a', '#171c26']) { // a roof laid with round shields
  g.save(); path(); g.fillStyle = shade(g, y0, y1, '#262c37', '#191e28', '#0e1219'); g.fill(); g.clip()
  let k = 0; for (let y = y1 + r; y > y0 - r; y -= r * 1.18, k++) for (let x = x0 - r + (k & 1) * r; x < x1 + r; x += r * 2) { const f = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); f.addColorStop(0, hue[0]); f.addColorStop(.62, hue[1]); f.addColorStop(1, hue[2]); g.fillStyle = f; g.beginPath(); g.arc(x, y, r * .97, 0, TAU); g.fill(); g.fillStyle = 'rgba(226,196,142,.34)'; g.beginPath(); g.arc(x, y, r * .17, 0, TAU); g.fill() }
  g.restore(); path(); g.strokeStyle = PALE(.8); g.lineWidth = 1; g.stroke()
}
const BEAST = new Path2D(DRAGON)
export function dragon(g, x, y, d, k) { g.save(); g.translate(x, y); g.scale(d * k, k); const f = g.createLinearGradient(0, -38, 0, 13); f.addColorStop(0, '#a58a5d'); f.addColorStop(1, '#3b3a3c'); g.fillStyle = f; g.fill(BEAST); g.strokeStyle = 'rgba(48,24,8,.7)'; g.lineWidth = .8; g.stroke(BEAST); g.fillStyle = '#ffdc9a'; g.beginPath(); g.arc(34, -29, 1.7, 0, TAU); g.fill(); g.restore() }
function eaves(g, y, w, top, h, r) { // one tier of the great tower: a flared shield roof with a dragon at each corner
  const path = () => { g.beginPath(); g.moveTo(-w - 4, y - 3); g.bezierCurveTo(-w * .74, y - h * .14, -top * 1.12, y - h * .58, -top, y - h); g.lineTo(top, y - h); g.bezierCurveTo(top * 1.12, y - h * .58, w * .74, y - h * .14, w + 4, y - 3); g.lineTo(w, y + 3); g.lineTo(-w, y + 3); g.closePath() }
  g.fillStyle = 'rgba(8,10,16,.6)'; g.fillRect(-w * .84, y, w * 1.68, 7); shields(g, path, -w, w, y - h, y, r); g.fillStyle = '#9c835a'; g.fillRect(-w - 1, y + 1, w * 2 + 2, 2.4); for (const d of [-1, 1]) dragon(g, d * w, y - 1, d, .24 + w * .004)
}
function wing(g, d, x0, x1, wall, roof) { // a long low hall on either side
  const a = Math.min(d * x0, d * x1), b = Math.max(d * x0, d * x1)
  g.fillStyle = shade(g, -wall - 12, -10, '#2a2c35', '#1c1f28', '#10131a'); g.fillRect(a, -wall - 12, b - a, wall + 4)
  for (let x = a + 7; x < b - 3; x += 11) lamp(g, x, -14, 2.3, wall - 6)
  g.fillStyle = PALE(.75); for (let x = a + 1.5; x < b; x += 11) g.fillRect(x - .7, -wall - 12, 1.4, wall + 2)
  const y = -wall - 10, path = () => { g.beginPath(); g.moveTo(d * x0 - d * 2, y); g.lineTo(d * x0, y - roof); g.quadraticCurveTo(d * (x0 + x1) / 2, y - roof + 3, d * (x1 - 9), y - roof - 1); g.lineTo(d * (x1 + 7), y); g.closePath() }
  shields(g, path, a - 8, b + 8, y - roof, y, 4.3); dragon(g, d * (x1 - 9), y - roof + 2, d, .42)
}
const arch = (g, w, h, y0) => { g.beginPath(); g.moveTo(-w, y0); g.lineTo(-w, y0 - h + w); g.arc(0, y0 - h + w, w, Math.PI, 0); g.lineTo(w, y0); g.closePath() }
function brazier(g, x, y, k) {
  g.save(); g.translate(x, y); g.scale(k, k); glow(g, 0, -32, 40, '255,160,70', .5); poly3(g, [[-3, 0], [-2, -16], [2, -16], [3, 0]], '#2b2d34', PALE(.5)); poly3(g, [[-10, -24], [10, -24], [5, -15], [-5, -15]], '#5a4d38', PALE(.8))
  for (const [q, c] of [[1, '#ff9a3c'], [.66, '#ffd071'], [.36, '#fff6d8']]) { g.fillStyle = c; g.beginPath(); g.moveTo(-8 * q, -24); g.bezierCurveTo(-11 * q, -34 * (.6 + q * .4), -2 * q, -36 * (.6 + q * .4), 1 * q, -24 - 26 * q); g.bezierCurveTo(3 * q, -24 - 14 * q, 11 * q, -24 - 10 * q, 8 * q, -24); g.fill() } g.restore()
}
function asgard(g, L) {
  const { x, y } = L.at(0, 0); g.save(); g.translate(x, y); g.scale(L.castle, L.castle); g.lineJoin = 'round'
  glow(g, 0, -60, 190, '255,196,120', .13)
  // towers rise like a crown towards the middle
  for (const [q, h, w] of [[134, 104, 22], [98, 172, 24], [58, 236, 26]]) for (const d of [-1, 1]) tower(g, d * q, w, h, FAR)
  for (const [q, h, w] of [[118, 76, 23], [80, 134, 27]]) for (const d of [-1, 1]) tower(g, d * q, w, h)
  // the great tower: three narrow storeys under tall, steep roofs of shields
  for (const [w, y0, y1] of [[31, 0, 214], [21, 214, 276], [12.5, 276, 326]]) {
    poly3(g, [[-w, -y0], [-w * .96, -y1], [2, -y1], [2, -y0]], shade(g, -y1, -y0, ...NEAR.l), null); poly3(g, [[2, -y0], [2, -y1], [w * .96, -y1], [w, -y0]], shade(g, -y1, -y0, ...NEAR.d), null)
    g.strokeStyle = PALE(.75); g.lineWidth = 1; g.beginPath(); for (const v of [-w, 2, w]) { g.moveTo(v, -y0); g.lineTo(v * .97, -y1) } g.stroke()
  }
  for (const v of [-20, -9, 13, 22]) lamp(g, v, -180, 1.7, 22)
  for (const v of [-12, -4, 10]) lamp(g, v, -252, 1.5, 11); lamp(g, -4.5, -305, 1.3, 9); lamp(g, 6, -305, 1.3, 9)
  eaves(g, -207, 41, 20, 40, 3.9); eaves(g, -266, 28.5, 12, 34, 3.3); eaves(g, -318, 18.5, .8, 70, 2.8)
  // small gables, one on each roof
  for (const [y, w, h] of [[-208, 13, 27], [-267, 9, 20]]) { poly3(g, [[-w, y], [0, y - h], [w, y]], '#12161f', '#a98f62', 1.2); lamp(g, 0, y - 3, 1.8, h * .42) }
  star4(g, 0, -391, 11, .85)
  for (const d of [-1, 1]) wing(g, d, 60, 168, 18, 21)
  // the rock it stands on
  land(g, crag(6, -240, 240, t => 20 * Math.pow(Math.sin(Math.PI * t), .55) - 4, 6), 30, '#0b1119', 'rgba(214,232,255,.28)')
  // the hall of the gods
  const wall = shade(g, -110, -12, '#343640', '#22252f', '#14171f'); poly3(g, [[-66, -10], [-66, -84], [0, -168], [66, -84], [66, -10]], wall, PALE(.7), 1)
  g.save(); g.clip(); g.strokeStyle = 'rgba(30,14,4,.5)'; g.lineWidth = 1; g.beginPath(); for (let v = -60; v <= 60; v += 8) { g.moveTo(v, -8); g.lineTo(v, -170) } g.stroke(); g.restore()
  for (const d of [-1, 1]) { for (const v of [40, 53]) lamp(g, d * v, -26, 2.8, 42); for (const v of [33, 46.5, 60]) { poly3(g, [[d * v - 2.4, -10], [d * v - 2, -82], [d * v + 2, -82], [d * v + 2.4, -10]], shade(g, -82, -10, '#7f7259', '#4a4740', '#25272e'), 'rgba(48,24,8,.6)', .6) } }
  // roof edge: two broad beams, crossing at the top as dragons
  for (const d of [-1, 1]) {
    const beam = () => { g.beginPath(); g.moveTo(d * 82, -70); g.bezierCurveTo(d * 62, -86, d * 24, -128, d * -5, -180); g.lineTo(d * 5, -186); g.bezierCurveTo(d * 32, -140, d * 62, -106, d * 88, -84); g.closePath() }
    shields(g, beam, -90, 90, -186, -68, 4.4, ['#a98f62', '#5b5344', '#20222a']); dragon(g, d * 82, -76, d, .54)
  } for (const d of [-1, 1]) dragon(g, d * 2, -180, d, .46)
  // a sun wheel in the gable
  glow(g, 0, -114, 24, '255,206,130', .4); g.strokeStyle = '#d6ba82'; g.lineWidth = 1.6; g.beginPath(); g.arc(0, -114, 12, 0, TAU); g.stroke(); g.lineWidth = 1.1; g.beginPath(); g.arc(0, -114, 8.6, 0, TAU); g.stroke(); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + TAU / 16; g.moveTo(Math.cos(a) * 3, -114 + Math.sin(a) * 3); g.lineTo(Math.cos(a) * 12, -114 + Math.sin(a) * 12) } g.stroke(); g.fillStyle = '#fff6d8'; g.beginPath(); g.arc(0, -114, 3, 0, TAU); g.fill()
  // the gate, ringed with carved knotwork
  glow(g, 0, -46, 78, '255,200,124', .42); arch(g, 29, 78, -16); g.fillStyle = shade(g, -94, -16, '#b79a68', '#7d6b4c', '#3c3833'); g.fill(); g.strokeStyle = 'rgba(48,24,8,.8)'; g.lineWidth = 1; g.stroke()
  g.save(); arch(g, 29, 78, -16); g.clip(); g.strokeStyle = 'rgba(20,20,26,.85)'; g.lineWidth = 1.3; const P2 = []; for (let i = 0; i <= 90; i++) { const u = i / 90 * 183; const [px, py, nx, ny] = u < 49 ? [-25, -16 - u, 1, 0] : u < 134 ? (() => { const a = Math.PI - (u - 49) / 85 * Math.PI; return [Math.cos(a) * 25, -65 - Math.sin(a) * 25, -Math.cos(a), Math.sin(a)] })() : [25, -65 + (u - 134), -1, 0]; P2.push([px, py, nx, ny, u]) } for (const ph of [0, Math.PI]) { g.beginPath(); for (const [px, py, nx, ny, u] of P2) { const k = Math.sin(u * .55 + ph) * 2.6; g.lineTo(px + nx * k, py + ny * k) } g.stroke() } g.restore()
  arch(g, 21.5, 66, -16); g.fillStyle = '#0e1118'; g.fill(); g.strokeStyle = '#d9bd84'; g.lineWidth = 1; g.stroke()
  const dg = g.createLinearGradient(0, -78, 0, -16); dg.addColorStop(0, '#ffcf80'); dg.addColorStop(.5, '#fff0c8'); dg.addColorStop(1, '#fffaf0'); arch(g, 18.5, 61, -16); g.fillStyle = dg; g.fill()
  for (let i = 0; i < 4; i++) { g.fillStyle = ['#4c5058', '#3a3f48', '#292e37', '#1a1e26'][i]; g.fillRect(-32 - i * 9, -17 + i * 4.6, 64 + i * 18, 4.8); g.fillStyle = PALE(.95 - i * .15); g.fillRect(-32 - i * 9, -17 + i * 4.6, 64 + i * 18, 1) }
  for (const d of [-1, 1]) { brazier(g, d * 74, -8, .72) }
  g.restore()
}
function drawIsle(flip) { // a small rock adrift in the air, with its own watchtower
  const c = mk(480, 720), g = c.getContext('2d'); g.scale(3, 3); g.lineJoin = 'round'; g.translate(80, 150); if (flip) g.scale(-1, 1)
  tower(g, -20, 12, 30, NEAR, { lamps: 0 }); tower(g, 16, 12, 40, NEAR, { lamps: 0 }); tower(g, -3, 20, 78); lamp(g, 15, -10, 1.3, 8); lamp(g, -21, -8, 1.3, 7)
  const f = g.createLinearGradient(0, -4, 0, 66); f.addColorStop(0, '#475564'); f.addColorStop(.5, '#27303c'); f.addColorStop(1, '#10151d'); poly3(g, [[-42, 0], [-30, -5], [-6, -3], [18, -6], [40, 0], [33, 11], [22, 20], [17, 36], [7, 44], [1, 64], [-6, 46], [-15, 38], [-19, 22], [-34, 12]], f)
  g.strokeStyle = PALE(.22); g.lineWidth = .8; g.beginPath(); g.moveTo(-14, 0); g.lineTo(-8, 22); g.lineTo(1, 60); g.moveTo(18, -2); g.lineTo(10, 18); g.lineTo(6, 42); g.stroke(); return c
}
function drawRing() {
  const c = mk(1536, 1536), g = c.getContext('2d'); g.translate(768, 768); g.strokeStyle = g.fillStyle = '#ffe9b8'; g.shadowColor = '#ffd98a'; g.shadowBlur = 14
  for (const [r, w] of [[744, 3], [730, 1.6], [640, 2.4]]) { g.lineWidth = w; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke() }
  g.font = '600 52px "Segoe UI Historic","Noto Sans Runic",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  ;[...'ᚨᛚᚠᚺᛖᛁᛗ·ᚹᚨᛚᚺᚨᛚᛚᚨ·ᛗᛁᛞᚷᚨᚱᛞ·ᛃᛏᚢᚾᚺᛖᛁᛗ·'].forEach((ch, i, a) => { g.save(); g.rotate(i / a.length * TAU); g.fillText(ch, 0, -684); g.restore() })
  for (let i = 0; i < 4; i++) { g.save(); g.rotate(i * TAU / 4 + .4); g.translate(0, -737); g.beginPath(); for (const [x, y] of [[0, -26], [11, 0], [0, 26], [-11, 0]]) g.lineTo(x, y); g.fill(); g.restore() }
  return c
}
const RUNES = [['ᚨ', '#8dffd0'], ['ᚹ', '#ffc07a'], ['ᛗ', '#8fdcff'], ['ᛃ', '#cdb8ff']]
function stone(g, x, y, k, side, marks) { // a leaning rune stone; its letters glow
  g.save(); g.translate(x, y); g.scale(k * side, k); g.rotate(-.035)
  glow(g, 0, -58, 88, side > 0 ? '141,255,208' : '190,170,255', .28)
  const f = g.createLinearGradient(-26, 0, 26, 0); f.addColorStop(0, '#0a1119'); f.addColorStop(.62, '#16222e'); f.addColorStop(1, '#41586a')
  poly3(g, [[-25, 10], [-23, -52], [-19, -92], [-8, -113], [6, -118], [17, -101], [22, -60], [26, 10]], f)
  g.strokeStyle = 'rgba(214,232,255,.14)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-14, -98); g.lineTo(-9, -72); g.lineTo(-16, -40); g.moveTo(14, -28); g.lineTo(8, -8); g.stroke()
  g.scale(side, 1); g.font = '600 27px "Segoe UI Historic","Noto Sans Runic",serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  marks.forEach(([c, col], i) => { const yy = -78 + i * 38; g.shadowColor = col; g.shadowBlur = 16 * k; g.fillStyle = col; g.fillText(c, 0, yy); g.fillText(c, 0, yy); g.shadowBlur = 0 }); g.restore()
}
function foreground(g, L) { // the shore you stand on: two depths of pines, rune stones, flowers of light
  const { w, h, s, tall, water } = L, r = rng(71), span = tall ? w * .3 : w * .27, H = h - water
  for (const d of [-1, 1]) {
    const X = v => d < 0 ? v : w - v
    // a paler row behind, touched by the sky's colour on each side
    pine(g, X(-MARGIN * .8), water + H * .6, 290 * s * (tall ? .8 : 1), rng(72 + d), d < 0 ? '#0d2a2d' : '#1a1c38')
    const n2 = tall ? 6 : 13; for (let i = 0; i < n2; i++) { const t = (i + r() * .6) / n2, x = t * span * 1.12, hh = lerp(300, 64, Math.pow(t, .6)) * (.75 + r() * .4) * s * (tall ? .8 : 1); pine(g, X(x), water + H * lerp(.60, .80, t), hh, r, d < 0 ? '#0d2a2d' : '#1a1c38') }
    const bank = (k, col, edge) => { g.beginPath(); g.moveTo(X(-MARGIN - 8), h + MARGIN + 4); const p = []; for (let x = -MARGIN - 8; x <= span * k; x += 9 * s) p.push([X(x), h - (H / s * .40 * Math.pow(1 - clamp(x / (span * k)), 1.25) * (k > 1.2 ? 1 : .62) + (r() - .4) * 7) * s]); p.forEach(q => g.lineTo(...q)); g.lineTo(X(span * k), h + MARGIN + 4); g.closePath(); g.fillStyle = col; g.fill(); if (edge) { g.beginPath(); p.forEach((q, i) => i ? g.lineTo(...q) : g.moveTo(...q)); g.strokeStyle = edge; g.lineWidth = 1; g.stroke() } }
    bank(1.3, d < 0 ? '#0a2024' : '#13152b', d < 0 ? 'rgba(141,255,208,.22)' : 'rgba(200,184,255,.24)')
    // stones that mark where the bridge begins
    const dy = H * (tall ? .45 : .66), bx = w / 2 + d * (15 * s + dy * (tall ? .62 : .86) + (tall ? 34 : 62) * s), k = (tall ? .74 : .98) * s
    g.fillStyle = '#060d13'; g.beginPath(); g.ellipse(bx, water + dy + 12 * k, 62 * k, 13 * k, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(214,232,255,.25)'; g.lineWidth = 1; g.stroke()
    for (const [ox, ow] of [[-38, 15], [36, 12], [-20, 9]]) { g.beginPath(); g.ellipse(bx + ox * k, water + dy + 7 * k, ow * k, ow * .7 * k, 0, 0, TAU); g.fillStyle = '#0b151e'; g.fill() }
    stone(g, bx, water + dy + 8 * k, k, -d, d < 0 ? RUNES.slice(0, 2) : RUNES.slice(2))
    for (let i = 0; i < 26; i++) { const x = bx + (r() * 2 - 1) * 58 * k, y = water + dy + 12 * k, hh = (7 + r() * 17) * k; g.strokeStyle = '#060d13'; g.lineWidth = 1.5 * k; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x, y - hh * .6, x + (r() - .5) * 12 * k, y - hh); g.stroke() }
    // the near pines
    const n = tall ? 5 : 9; for (let i = 0; i < n; i++) { const t = i / (n - 1), x = lerp(-10, span * .92, t) + (r() - .5) * 24 * s, hh = (tall ? lerp(235, 60, Math.pow(t, .6)) : lerp(470, 80, Math.pow(t, .62))) * (.78 + r() * .4) * s; pine(g, X(x), h - lerp(40, -6, t) * s, hh, r, '#04090e') }
    bank(1.2, '#04090e')
    // flowers of light in the grass
    for (let i = 0; i < (tall ? 18 : 40); i++) { const x = clamp((Math.floor(r() * 6) + .5 + (r() - .5) * 1.1) / 6) * span * 1.08, y = h - (H / s * .25 * Math.pow(1 - x / (span * 1.2), 1.25) * Math.pow(r(), .8) * .95 + 2) * s, hh = (7 + r() * 9) * s, c = d < 0 ? (r() < .6 ? '141,255,208' : '255,215,140') : (r() < .6 ? '200,184,255' : '150,225,255'); g.strokeStyle = `rgba(${c},.35)`; g.lineWidth = 1; g.beginPath(); g.moveTo(X(x), y); g.lineTo(X(x) + 2 * s, y - hh); g.stroke(); glow(g, X(x) + 2 * s, y - hh, (7 + r() * 5) * s, c, .75); g.fillStyle = '#fff'; g.beginPath(); g.arc(X(x) + 2 * s, y - hh, 1.2 * s, 0, TAU); g.fill() }
  }
}
function drawBird() { const c = mk(256, 128), g = c.getContext('2d'); g.fillStyle = '#0a1018'; g.fill(new Path2D('M6 26C52 14 96 26 122 62C126 54 130 54 134 62C160 26 204 14 250 26C206 38 168 62 146 86L128 104L110 86C88 62 50 38 6 26Z')); return c }
export function drawShip() {
  const c = mk(440, 280), g = c.getContext('2d'); g.scale(2, 2); g.translate(0, 6); g.strokeStyle = '#0a151e'; g.lineWidth = 3; g.beginPath(); g.moveTo(110, 14); g.lineTo(110, 98); g.stroke()
  for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#efe0c2' : '#b9523c'; g.beginPath(); g.moveTo(62 + i * 16, 24); g.lineTo(78 + i * 16, 24); g.quadraticCurveTo(82 + i * 14, 56, 76 + i * 15, 88); g.lineTo(62 + i * 15, 88); g.quadraticCurveTo(66 + i * 14, 56, 62 + i * 16, 24); g.fill() }
  g.fillStyle = '#0b161f'; for (const d of ['M14 96C40 112 180 112 204 96L214 74C210 86 204 92 196 94L26 94C18 92 12 86 8 72Z', 'M8 72C2 60 4 46 14 42C22 40 26 46 22 52C18 50 14 52 14 56C14 64 12 68 8 72Z', 'M214 74C222 66 220 56 212 54C208 58 212 62 210 66Z']) g.fill(new Path2D(d))
  g.strokeStyle = 'rgba(255,220,150,.8)'; g.lineWidth = 1; for (let x = 40; x < 176; x += 22) { g.beginPath(); g.arc(x, 92, 7, 0, TAU); g.fillStyle = '#16303f'; g.fill(); g.stroke() }
  return c
}
function drawDot() { const c = mk(128, 128), g = c.getContext('2d'); glow(g, 64, 64, 62, '255,255,255', 1); return c }

// The still layers of the scene, back to front, drawn at k pixels per CSS pixel
export const drawLayers = (L, k) => [
  g => at(g, L, L.alf, alfheim),
  g => { at(g, L, L.val, valhalla); at(g, L, L.mid, midgard) },
  g => asgard(g, L),
  g => foreground(g, L),
].map(fn => layer(L, k, fn))

// Things that move by themselves
export const drawSprites = () => ({ ship: drawShip(), ring: drawRing(), bird: drawBird(), isleA: drawIsle(false), isleB: drawIsle(true), dot: drawDot() })
