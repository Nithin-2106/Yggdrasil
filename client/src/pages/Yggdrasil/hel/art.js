// Helheim's drawings: its world, its door and the stone that asks for the word.
import { TAU, clamp, crag, glow, land, lerp, mk, poly3, rng, shade } from '../bifrost/art'
import { VH, VW, archPath, plait, portal } from '../hall/art'
import { AH, AW, SPRING } from '../hall/layout'
const RGB = '150,214,226', HEX = '#a9dfe8', RUNES = 'ᚺᛖᛚᚺᛖᛁᛗ'
const FONT = '"Segoe UI Historic","Noto Sans Runic",serif'

// A bare branch or root that splits as it goes
function limb(g, r, x, y, a, len, w, col, edge, depth = 0, wind = .5) {
  const n = 9, p = [[x, y]]
  for (let i = 0; i < n; i++) { a += (r() - .5) * wind; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; p.push([x, y]) }
  const L = [], R = []; p.forEach(([X, Y], i) => { const q = p[Math.min(n, i + 1)], o = p[Math.max(0, i - 1)], t = Math.atan2(q[1] - o[1], q[0] - o[0]), k = w * Math.pow(1 - i / n, .75) / 2 + .5; L.push([X + Math.sin(t) * k, Y - Math.cos(t) * k]); R.push([X - Math.sin(t) * k, Y + Math.cos(t) * k]) })
  g.beginPath(); [...L, ...R.reverse()].forEach(q => g.lineTo(...q)); g.closePath(); g.fillStyle = col; g.fill()
  if (edge) { g.beginPath(); L.forEach(q => g.lineTo(...q)); g.strokeStyle = edge; g.lineWidth = Math.max(.7, w * .05); g.stroke() }
  if (depth < 3) for (const i of [2, 4, 5, 7]) if (r() < .8) limb(g, r, ...p[i], a + (r() < .5 ? -1 : 1) * (.45 + r() * .6), len * (.34 + r() * .24), w * (1 - i / n) * .62, col, depth < 1 ? edge : null, depth + 1, wind)
}
const mist = (g, y, h, rgb, a) => { const f = g.createLinearGradient(0, y - h, 0, y + h); f.addColorStop(0, `rgba(${rgb},0)`); f.addColorStop(.5, `rgba(${rgb},${a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(0, y - h, VW, h * 2) }
const slit = (g, x, y, w, h, a = .9) => { glow(g, x, y - h / 2, h * 1.5, RGB, .42 * a); g.fillStyle = `rgba(214,244,248,${a})`; g.beginPath(); g.moveTo(x - w, y); g.lineTo(x - w, y - h + w); g.lineTo(x, y - h - w); g.lineTo(x + w, y - h + w); g.lineTo(x + w, y); g.fill() }

// Hel's hall: tall, narrow and steep, with a gate that is always shut
function hall(g) {
  const roof = (x, y, w, h, lean = 0) => { g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x - w * .3, y - h * .3, x + lean, y - h); g.quadraticCurveTo(x + w * .3, y - h * .3, x + w, y); g.closePath(); g.fillStyle = shade(g, y - h, y, '#2d3f48', '#17242b', '#0d161b'); g.fill(); g.strokeStyle = 'rgba(178,226,234,.5)'; g.lineWidth = 1.6; g.stroke()
    g.save(); g.clip(); g.strokeStyle = 'rgba(5,9,12,.5)'; g.lineWidth = 1.4; for (let q = y - h; q < y; q += 9) { g.beginPath(); g.moveTo(x - w, q + 7); g.quadraticCurveTo(x, q - 5, x + w, q + 7); g.stroke() } g.restore()
    g.strokeStyle = '#8fb6bf'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + lean, y - h); g.lineTo(x + lean, y - h - 24); g.stroke() }
  const body = (x, y, w, h) => { const f = g.createLinearGradient(x - w, 0, x + w, 0); f.addColorStop(0, '#2c3c44'); f.addColorStop(.35, '#16222a'); f.addColorStop(1, '#0a1116'); g.fillStyle = f; g.fillRect(x - w, y - h, w * 2, h); g.strokeStyle = 'rgba(4,8,10,.6)'; g.lineWidth = 1.2; for (let q = x - w + 10; q < x + w; q += 10) { g.beginPath(); g.moveTo(q, y); g.lineTo(q, y - h); g.stroke() } g.fillStyle = 'rgba(180,226,234,.35)'; g.fillRect(x - w, y - h, 1.6, h) }
  for (const [x, w, h, rh] of [[-196, 26, 150, 130], [196, 26, 150, 130], [-142, 34, 190, 150], [142, 34, 190, 150], [-82, 40, 240, 178], [82, 40, 240, 178]]) { body(x, 0, w, h); roof(x, -h + 2, w + 13, rh); for (let i = 0; i < 2; i++) slit(g, x, -h + 58 + i * 52, 3.4, 24, .75) }
  body(0, 0, 62, 300); roof(0, -298, 84, 250); roof(0, -232, 78, 74)
  // the great gate and the pale round window over it
  glow(g, 0, -270, 90, RGB, .55); g.strokeStyle = '#d3f1f5'; g.lineWidth = 2.4; g.beginPath(); g.arc(0, -322, 15, 0, TAU); g.stroke(); g.beginPath(); for (let i = 0; i < 4; i++) { const a = i * TAU / 8; g.moveTo(Math.cos(a) * 15, -322 + Math.sin(a) * 15); g.lineTo(-Math.cos(a) * 15, -322 - Math.sin(a) * 15) } g.stroke()
  for (const x of [-34, 0, 34]) slit(g, x, -170, 4, 34)
  g.save(); g.scale(.52, .52); archPath(g, 62, 236); g.fillStyle = '#05090c'; g.fill(); g.strokeStyle = '#8fb6bf'; g.lineWidth = 5; g.stroke(); archPath(g, 50, 222); g.strokeStyle = 'rgba(143,182,191,.5)'; g.lineWidth = 2; g.stroke(); g.restore()
  const s = g.createLinearGradient(0, -100, 0, 0); s.addColorStop(0, 'rgba(200,240,246,.35)'); s.addColorStop(1, 'rgba(226,250,252,1)'); g.fillStyle = s; g.fillRect(-1.6, -104, 3.2, 104); glow(g, 0, -20, 74, RGB, .75)
}

const LAYERS = [
  g => { const f = g.createLinearGradient(0, 0, 0, 720); ['#05080b', '#101c23', '#2b4450', '#87aab2'].forEach((c, i) => f.addColorStop(i / 3, c)); g.fillStyle = f; g.fillRect(0, 0, VW, VH)
    const r = rng(44); for (let i = 0; i < 60; i++) { const y = 90 + r() * 420, x = r() * VW, rx = 110 + r() * 230, ry = 9 + r() * 26; g.fillStyle = r() < .5 ? `rgba(150,196,206,${.03 + r() * .05})` : `rgba(5,9,13,${.16 + r() * .2})`; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill() }
    // a dead sun: dark, with a thin cold rim
    glow(g, 800, 330, 330, '170,222,232', .5); g.fillStyle = '#0a1217'; g.beginPath(); g.arc(800, 330, 104, 0, TAU); g.fill(); g.strokeStyle = '#d9f3f6'; g.lineWidth = 3.4; g.stroke(); glow(g, 872, 258, 60, '230,250,252', .75)
    for (const [s, y, c, e] of [[41, 640, '#3c5863', 'rgba(190,226,232,.35)'], [47, 690, '#24373f', 'rgba(170,214,222,.3)']]) { g.save(); g.translate(800, y); land(g, crag(s, -830, 830, t => 40 + 210 * Math.pow(Math.abs(t - .5) * 2, .9) * Math.abs(Math.sin(t * 13 + s)), 14), 400, c, e); g.restore() } mist(g, 660, 80, '180,220,228', .4) },
  g => { // the cliff with the hall on it, the river Gjöll and its bridge
    const cliff = t => { const d = Math.abs(t - .5) * 2; return d < .6 ? 30 + 5 * Math.sin(d * 9) : 30 - 175 * Math.pow((d - .6) / .4, .85) }, edge = crag(19, -440, 440, cliff, 13), q = rng(52)
    g.save(); g.translate(800, 690); land(g, edge, 330, shade(g, -40, 110, '#33464f', '#1a282f', '#0a1115'), 'rgba(176,222,230,.5)')
    // the cliff's face: broken in slabs, lit from the left
    g.beginPath(); g.moveTo(-440, 330); edge.forEach(v => g.lineTo(...v)); g.lineTo(440, 330); g.closePath(); g.save(); g.clip()
    for (let i = 0; i < 46; i++) { const x = -420 + i * 18.5 + (q() - .5) * 12, y = -24 + q() * 34, l = 40 + q() * 95, k = (q() - .5) * 22, m = 9 + q() * 13; poly3(g, [[x, y], [x + m, y + 6], [x + m + k, y + l], [x + k - 3, y + l * .9]], q() < .5 ? 'rgba(150,196,206,.1)' : 'rgba(3,7,9,.34)', null); g.strokeStyle = 'rgba(3,6,8,.6)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + k * .4, y + l * .5); g.lineTo(x + k, y + l); g.stroke() }
    g.restore(); g.restore()
    g.save(); g.translate(800, 662); g.scale(1.02, 1.02); hall(g); g.restore()
    // its footing: courses of heavy stone let into the rock
    for (let c = 0; c < 2; c++) for (let x = -234 - c * 9; x < 234 + c * 9;) { const m = Math.min(26 + q() * 20, 236 + c * 9 - x), y = 656 + c * 12; g.fillStyle = ['#2b3b43', '#223037', '#34464f'][q() * 3 | 0]; g.fillRect(800 + x, y, m - 1.5, 11); g.fillStyle = 'rgba(184,226,234,.32)'; g.fillRect(800 + x, y, m - 1.5, 1.2); x += m }
    // steps from the gate down to the bridge
    for (let i = 0; i < 8; i++) { const t = i / 7, y = 662 + t * 44, h = lerp(19, 29, t); g.fillStyle = '#121c21'; g.fillRect(800 - h, y, h * 2, 7); g.fillStyle = `rgba(200,238,244,${.6 - t * .25})`; g.fillRect(800 - h, y, h * 2, 1.6) } glow(g, 800, 676, 60, RGB, .4)
    const w = g.createLinearGradient(0, 770, 0, 1000); w.addColorStop(0, '#8fbac3'); w.addColorStop(.2, '#33535e'); w.addColorStop(1, '#060d11'); g.fillStyle = w; g.beginPath(); g.moveTo(0, 800); g.quadraticCurveTo(800, 752, VW, 800); g.lineTo(VW, 1000); g.lineTo(0, 1000); g.fill()
    // the rock and the hall darken the water below them
    g.save(); g.beginPath(); g.moveTo(0, 801); g.quadraticCurveTo(800, 753, VW, 801); g.lineTo(VW, 1000); g.lineTo(0, 1000); g.clip(); g.translate(800, 772); g.scale(1, .36); for (const [m, a] of [[470, .8], [300, .6]]) { const f = g.createRadialGradient(0, 0, m * .2, 0, 0, m); f.addColorStop(0, `rgba(5,11,15,${a})`); f.addColorStop(.6, `rgba(5,11,15,${a * .6})`); f.addColorStop(1, 'rgba(5,11,15,0)'); g.fillStyle = f; g.fillRect(-m, -m, m * 2, m * 2) } g.restore()
    const r = rng(8); for (let i = 0; i < 210; i++) { const t = Math.pow(r(), .8), y = 790 + t * 200; g.fillStyle = `rgba(214,240,245,${.08 + r() * .3})`; g.fillRect(800 + (r() - .5) * (460 + t * 900), y, 10 + t * 56 * r(), 1.2 + t * 1.6) }
    // the bridge, seen end on: it narrows towards the gate
    poly3(g, [[778, 700], [822, 700], [900, 1000], [700, 1000]], shade(g, 700, 1000, '#5c7a83', '#26373e', '#10191e'), null); for (let i = 0; i < 19; i++) { const t = Math.pow(i / 18, 1.7), y = 702 + t * 298, h = lerp(22, 100, t); g.strokeStyle = 'rgba(4,8,10,.65)'; g.lineWidth = .8 + t * 2.4; g.beginPath(); g.moveTo(800 - h, y); g.lineTo(800 + h, y); g.stroke() }
    for (let i = 0; i < 7; i++) { const t = Math.pow(i / 6, 1.6), y = 704 + t * 270, x = lerp(23, 95, t), k = lerp(.3, 1.35, t); for (const d of [-1, 1]) { g.fillStyle = '#0b1317'; g.fillRect(800 + d * x - 4 * k, y - 78 * k, 8 * k, 82 * k); g.fillStyle = 'rgba(190,232,240,.5)'; g.fillRect(800 + d * x - 4 * k, y - 78 * k, 1.4 * k, 82 * k); glow(g, 800 + d * x, y - 92 * k, 46 * k, RGB, .75); g.fillStyle = '#e9fbfd'; g.beginPath(); g.ellipse(800 + d * x, y - 92 * k, 4.6 * k, 11 * k, 0, 0, TAU); g.fill() } }
    mist(g, 786, 26, '190,228,235', .3) },
  g => { const r = rng(27)
    // roots of the world tree, hanging from above
    for (const [x, a, l, w] of [[330, 1.35, 520, 74], [560, 1.75, 330, 44], [1290, 1.8, 560, 82], [1060, 1.4, 340, 46], [760, 1.5, 190, 24], [900, 1.65, 170, 20]]) limb(g, r, x, -20, a, l, w, '#070c0f', 'rgba(160,210,220,.42)', 1, .55)
    for (const d of [-1, 1]) { g.save(); g.translate(800, 1000); g.scale(d, 1); land(g, crag(d < 0 ? 5 : 11, 150, 830, t => 8 + 150 * Math.pow(t, 1.1), 12), 30, '#05090c', 'rgba(150,205,216,.35)'); for (const [x, h, w] of [[260, 270, 21], [420, 420, 32], [640, 380, 30]]) limb(g, r, x, -14 - x * .1, -1.57 + (r() - .5) * .35, h, w, '#05090c', 'rgba(150,205,216,.3)', 0, .62)
      for (let i = 0; i < 7; i++) { const x = 185 + i * 62 + r() * 20, h = 44 + r() * 58; poly3(g, [[x - 13, 10], [x - 10, -h], [x + 2, -h - 9], [x + 12, -h + 5], [x + 14, 10]], '#0b1418', 'rgba(165,215,225,.4)', 1.4) } g.restore() } mist(g, 985, 70, '150,205,216', .26) },
]
export const drawHelWorld = (k, n) => { const c = mk(VW * k, VH * k), g = c.getContext('2d'); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; LAYERS[n](g); return c }

// Hel's own mark: a face that is living on one side and bone on the other
const MARK = ['M24 3C13 3 8 11 8 21c0 9 4 14 8 18l1 6h7', 'M24 3v42', 'M12.500 23c3-3.400 6.500-3.400 9 0', 'M24 3c11 0 16 8 16 18c0 7-2 10-5 12l-1 6h-3v6h-7', 'M37 22.500a4.700 4.700 0 1 1-9.400 0a4.700 4.700 0 1 1 9.400 0', 'M27 39v6M31 36v3', 'M27 29l2.500 4', 'M15 34c3 2 5 2.300 9 2.300']
function mark(g, y, r, col, lw) { g.save(); g.translate(0, y); g.scale(r / 24, r / 24); g.translate(-24, -24); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = lw; for (const d of MARK) g.stroke(new Path2D(d)); g.restore() }
function name(g, col, size = 12.5) { g.font = `600 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; [...RUNES].forEach((c, i) => { g.save(); g.translate(0, -SPRING); g.rotate((i - (RUNES.length - 1) / 2) * .33); g.fillText(c, 0, -(AW / 2 + 6)); g.restore() }) }

// The same doorway as the other four, in ash and frost, its opening left empty
export const DW = 340, DH = 500, DY = 474
export function drawDoor(k) {
  const c = mk(DW * k, DH * k), g = c.getContext('2d'); g.scale(k, k); g.translate(DW / 2, DY); g.lineJoin = 'round'; portal(g, 'alfheim')
  const keep = mk(c.width, c.height); keep.getContext('2d').drawImage(c, 0, 0)
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'color'; g.fillStyle = '#5f8b96'; g.fillRect(0, 0, c.width, c.height); g.globalCompositeOperation = 'destination-in'; g.drawImage(keep, 0, 0); g.restore()
  // its own runes and sign over the ones it was copied with
  g.save(); archPath(g, AW / 2 + 11, AH + 11); g.fillStyle = shade(g, -AH - 12, 0, '#1d282e', '#131b20', '#0c1215'); g.fill(); g.restore(); g.fillStyle = '#0d1418'; g.beginPath(); g.arc(0, -AH - 44, 20.5, 0, TAU); g.fill()
  g.save(); g.shadowColor = HEX; g.shadowBlur = 9 * k; name(g, HEX); mark(g, -AH - 44, 15.5, HEX, 2.4); archPath(g, AW / 2 + 1, AH + 1); g.strokeStyle = HEX; g.lineWidth = 2; g.stroke(); g.restore()
  // frost on every upper edge
  const r = rng(3); for (let i = 0; i < 420; i++) { const a = Math.PI + r() * Math.PI, R = AW / 2 + 12 + r() * 23; g.fillStyle = `rgba(222,244,248,${r() * .4})`; g.beginPath(); g.arc(Math.cos(a) * R, -SPRING + Math.sin(a) * R, .5 + r() * 1.3, 0, TAU); g.fill() }
  g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; archPath(g, AW / 2, AH); g.fill(); return c
}

// The stone that rises: rough slab, plaited border, old letters nobody explains
export function drawStone(w, h, k) {
  const c = mk(w * k, h * k), g = c.getContext('2d'), r = rng(17); g.scale(k, k); g.lineJoin = 'round'; const m = 10, p = []
  const top = x => 34 - 24 * Math.sin(Math.PI * clamp((x - m) / (w - m * 2))) + (r() - .5) * 5
  for (let x = m; x <= w - m; x += 12) p.push([x, top(x)]); for (let y = 46; y < h; y += 17) p.push([w - m + (r() - .5) * 6, y]); p.push([w - m, h], [m, h]); for (let y = h - 14; y > 40; y -= 17) p.push([m + (r() - .5) * 6, y])
  const path = () => { g.beginPath(); p.forEach(q => g.lineTo(...q)); g.closePath() }
  path(); g.fillStyle = shade(g, 0, h, '#3f3b3c', '#2a282c', '#17171c'); g.fill(); g.save(); g.clip()
  for (let i = 0; i < 520; i++) { g.fillStyle = r() < .5 ? `rgba(0,0,0,${r() * .2})` : `rgba(214,190,158,${r() * .11})`; g.beginPath(); g.ellipse(r() * w, r() * h, r() * 7, r() * 2.6, r() * 3, 0, TAU); g.fill() }
  g.strokeStyle = 'rgba(5,8,10,.7)'; for (const [x, y, a, l] of [[w - 30, 0, 2, 90], [10, h * .62, .3, 70]]) { let X = x, Y = y, A = a; g.lineWidth = 1.6; g.beginPath(); g.moveTo(X, Y); for (let i = 0; i < 8; i++) { A += (r() - .5); X += Math.cos(A) * l / 8; Y += Math.sin(A) * l / 8; g.lineTo(X, Y) } g.stroke() } g.restore()
  for (const [x0, x1, col] of [[0, w * .5, '255,170,95'], [w, w * .6, '120,150,170']]) { const e = g.createLinearGradient(x0, 0, x1, 0); e.addColorStop(0, `rgba(${col},.17)`); e.addColorStop(1, `rgba(${col},0)`); path(); g.fillStyle = e; g.fill() }
  path(); g.strokeStyle = 'rgba(226,196,142,.55)'; g.lineWidth = 1.4; g.stroke()
  for (const x of [28, w - 28]) plait(g, u => [x, h - 8 - u, 1, 0], h - 88, 5, 26, 3, '#a98f62', '#17171d')
  if (h > 420) { const y = (322 + h - 40) / 2, q = Math.min(62, (h - 380) / 2.4); g.save(); g.translate(w / 2 + 1, 1.5); mark(g, y, q, 'rgba(226,196,142,.22)', 1.6); g.restore(); g.save(); g.translate(w / 2, 0); mark(g, y, q, 'rgba(4,8,10,.75)', 1.9); g.restore() }
  const f = g.createLinearGradient(0, h - 70, 0, h); f.addColorStop(0, `rgba(${RGB},0)`); f.addColorStop(1, `rgba(${RGB},.2)`); g.globalCompositeOperation = 'source-atop'; g.fillStyle = f; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-over'
  g.font = `600 21px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; const T = 'ᚺᚢᛖᚱ ᚷᛖᚾᚷᚱ'; [...T].forEach((ch, i) => { const X = w / 2 + (i - (T.length - 1) / 2) * 23, u = (X - w / 2) / (w / 2); g.fillStyle = 'rgba(3,6,8,.9)'; g.fillText(ch, X, 63 + u * u * 16); g.fillStyle = 'rgba(226,196,142,.9)'; g.fillText(ch, X + .8, 64 + u * u * 16) })
  return c
}
export function drawPuff() { const c = mk(256, 256), g = c.getContext('2d'); glow(g, 128, 128, 127, '186,222,230', .5); return c }
// cold light standing up out of the floor, soft on every side
export function drawBeam() { const c = mk(256, 256), g = c.getContext('2d'), v = g.createLinearGradient(0, 256, 0, 0), a = g.createLinearGradient(0, 0, 256, 0); v.addColorStop(0, `rgba(${RGB},.8)`); v.addColorStop(.4, `rgba(${RGB},.3)`); v.addColorStop(1, `rgba(${RGB},0)`); g.fillStyle = v; g.fillRect(0, 0, 256, 256); for (const [p, o] of [[0, 0], [.2, .22], [.5, 1], [.8, .22], [1, 0]]) a.addColorStop(p, `rgba(0,0,0,${o})`); g.globalCompositeOperation = 'destination-in'; g.fillStyle = a; g.fillRect(0, 0, 256, 256); return c }
export function drawFlake() { const c = mk(32, 32), g = c.getContext('2d'); glow(g, 16, 16, 15, '214,240,245', .9); return c }

// One still picture of the world, for the page inside
export function drawInside(cv) {
  const w = window.innerWidth, h = window.innerHeight, k = Math.min(window.devicePixelRatio || 1, 2, Math.sqrt(2.4e6 / (w * h))), q = Math.max(w / VW, h / VH) * 1.05
  cv.width = w * k; cv.height = h * k; const g = cv.getContext('2d')
  for (let n = 0; n < 3; n++) { const c = drawHelWorld(Math.min(1.5, q * k), n); g.drawImage(c, (cv.width - VW * q * k) / 2, (cv.height - VH * q * k) * .62, VW * q * k, VH * q * k); c.width = c.height = 0 }
}
