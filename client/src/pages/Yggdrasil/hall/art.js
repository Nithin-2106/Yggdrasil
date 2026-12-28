// The drawings of the hall of realms: four carved doors in Asgard's great hall,
// each with a world behind it. Plain 2D canvas; no othala rune and no valknut.
import { TAU, alfheim, clamp, crag, dragon, glow, lamp, land, lerp, mk, pine, poly3, rng, shade, valhalla } from '../bifrost/art'
import { AH, AW, JAMB, SPRING } from './layout'

export const DOORS = [
  { id: 'alfheim', rgb: '125,255,205', hex: '#8dffd0', runes: 'ᚨᛚᚠᚺᛖᛁᛗ' },
  { id: 'valhalla', rgb: '255,170,90', hex: '#ffc07a', runes: 'ᚹᚨᛚᚺᚨᛚᛚᚨ' },
  { id: 'midgard', rgb: '120,205,255', hex: '#8fdcff', runes: 'ᛗᛁᛞᚷᚨᚱᛞ' },
  { id: 'jotunheim', rgb: '190,165,255', hex: '#cdb8ff', runes: 'ᛃᛏᚢᚾᚺᛖᛁᛗ' },
]
const RUNE_FONT = '"Segoe UI Historic","Noto Sans Runic",serif'
export const archPath = (g, w, h) => { g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -(h - w)); g.arc(0, -(h - w), w, Math.PI, 0); g.lineTo(w, 0); g.closePath() }

// Two cords plaited along a line, passing over and under each other
export function plait(g, at, len, amp, period, lw, light, dark) {
  const n = Math.round(len / period) * 2, half = len / n
  const seg = (j, ph) => { g.beginPath(); for (let i = -1; i <= 11; i++) { const u = clamp((j + i / 10) * half, 0, len), [x, y, nx, ny] = at(u), k = Math.sin(u / half * Math.PI + ph + Math.PI / 2) * amp; g.lineTo(x + nx * k, y + ny * k) } }
  for (let j = 0; j < n; j++) for (const o of [0, 1]) { const ph = ((j + o) & 1) * Math.PI; seg(j, ph); g.lineCap = 'butt'; g.strokeStyle = dark; g.lineWidth = lw + 2.6; g.stroke(); seg(j, ph); g.lineCap = 'round'; g.strokeStyle = light; g.lineWidth = lw; g.stroke() }
}
const alongArch = (w, spring) => { const a = Math.PI * w; return { len: spring * 2 + a, at: u => { if (u < spring) return [-w, -u, 1, 0]; if (u < spring + a) { const q = Math.PI - (u - spring) / w; return [Math.cos(q) * w, -spring - Math.sin(q) * w, -Math.cos(q), Math.sin(q)] } return [w, -(spring * 2 + a - u), -1, 0] } } }

const EMBLEMS = {
  tree: ['M24 45V19M24 30l-9-8M24 26l9-8M24 38l-12-6M24 35l12-6M24 45c-3-3-9-1-13 1M24 45c3-3 9-1 13 1', 'M24 3a11 11 0 0 1 10 6a8 8 0 0 1 5 14a7 7 0 0 1-9 6M24 3a11 11 0 0 0-10 6a8 8 0 0 0-5 14a7 7 0 0 0 9 6'],
  alfheim: ['M24 3l4.2 13.2L41 10l-6.2 12.8L48 24l-13.2 1.2L41 38l-12.8-6.2L24 45l-4.2-13.2L7 38l6.2-12.8L0 24l13.2-1.2L7 10l12.8 6.2z', 'M29.5 24a5.5 5.5 0 1 1-11 0a5.5 5.5 0 1 1 11 0'],
  valhalla: ['M8 40 40 8M8 8l32 32M40 8l-1-6 6 1zM8 8 9 2 3 3z', 'M36.5 24a12.5 12.5 0 1 1-25 0a12.5 12.5 0 1 1 25 0M27.6 24a3.6 3.6 0 1 1-7.2 0a3.6 3.6 0 1 1 7.2 0', 'M24 11.500v9M24 27.500v9M11.5 24h9M27.5 24h9'],
  midgard: ['M37 13.500A16 16 0 1 0 39.5 28', 'M39.5 28c2.6-.6 4.6-2.6 4.6-5.200s-2.4-4.2-5-3.600c-1.6.4-2.4 1.8-2.2 3.400M37 13.500l-2.6-3.800M37 13.500l1.6-4.2', 'M31 24a7 7 0 1 1-14 0a7 7 0 1 1 14 0M17.5 24h13M24 17v14'],
  jotunheim: ['M3 40 17 15l7 11 6-9 15 23zM12.5 23l4.5 4 3.5-5M26.5 22l3.5 3.5 4-2.5', 'M36.6 8a3.6 3.6 0 1 1-7.2 0a3.6 3.6 0 1 1 7.2 0M9 45h30'],
}
export function emblem(g, id, y, r, col, lw = 2) { g.save(); g.translate(0, y); g.scale(r / 24, r / 24); g.translate(-24, -24); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col; g.lineWidth = lw; for (const d of EMBLEMS[id]) g.stroke(new Path2D(d)); g.restore() }
function runesOnArch(g, text, r, y0, size) {
  const n = text.length, step = Math.min(.36, 2.5 / n); g.font = `600 ${size}px ${RUNE_FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'
  ;[...text].forEach((c, i) => { g.save(); g.translate(0, y0); g.rotate((i - (n - 1) / 2) * step); g.fillText(c, 0, -r); g.restore() })
}
export const BRASS = a => `rgba(226,196,142,${a})`

// The carved doorway: every realm has the same one
export function portal(g, id) {
  const W = AW / 2, spring = SPRING, out = W + JAMB
  // the gable board behind the arch
  poly3(g, [[-out - 6, -spring + 6], [0, -AH - 116], [out + 6, -spring + 6]], shade(g, -AH - 116, -spring, '#2b2a30', '#23242b', '#191b22'), null)
  g.save(); g.clip(); g.strokeStyle = 'rgba(8,8,12,.6)'; g.lineWidth = 1; for (let x = -out; x < out; x += 11) { g.beginPath(); g.moveTo(x, -spring); g.lineTo(x, -AH - 120); g.stroke() } g.restore()
  // jambs and arch
  archPath(g, out, AH + JAMB); g.fillStyle = shade(g, -AH - JAMB, 0, '#5d503c', '#40382f', '#292629'); g.fill(); g.strokeStyle = BRASS(.75); g.lineWidth = 1.4; g.stroke()
  archPath(g, out - 4, AH + JAMB - 4); g.fillStyle = '#17171d'; g.fill()
  const band = alongArch(W + 22.5, spring); plait(g, band.at, band.len, 5.2, 26, 3.1, '#a98f62', '#17171d')
  // beasts' heads where the arch begins, biting the plait
  for (const d of [-1, 1]) { g.fillStyle = '#4b4133'; g.fillRect(d * (W + 22) - 18, -spring - 5, 36, 9); g.fillStyle = BRASS(.8); g.fillRect(d * (W + 22) - 18, -spring - 6, 36, 1.4); g.fillRect(d * (W + 22) - 18, -spring + 3, 36, 1.2); g.fillStyle = '#4b4133'; g.fillRect(d * (W + 22) - 19, -15, 38, 15); g.fillStyle = BRASS(.7); g.fillRect(d * (W + 22) - 19, -15, 38, 1.4) }
  // the inner ring that carries the realm's name in runes
  archPath(g, W + 12, AH + 12); g.fillStyle = shade(g, -AH - 12, 0, '#2c2d35', '#20222a', '#15171d'); g.fill(); g.strokeStyle = BRASS(.6); g.lineWidth = 1; g.stroke()
  // the gable's two beams, crossing at the top as dragons
  for (const d of [-1, 1]) {
    const x0 = d * (out + 3), y0 = -spring + 26, x1 = d * -9, y1 = -AH - 134, beam = k => { g.beginPath(); g.moveTo(x0 - d * k, y0 - k * .4); g.quadraticCurveTo(d * out * .62, -AH - 14 + k, x1, y1 + k * 1.5); g.lineTo(x1 + d * 9, y1 - 7 + k * .4); g.quadraticCurveTo(d * (out * .62 + 17), -AH - 30, x0 + d * (14 - k), y0 - 14 + k * .4); g.closePath() }
    beam(0); g.fillStyle = shade(g, y1, y0, '#7b694b', '#574a38', '#37312c'); g.fill(); g.strokeStyle = BRASS(.8); g.lineWidth = 1.1; g.stroke()
    g.strokeStyle = 'rgba(16,14,16,.7)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(x0 + d * 6, y0 - 7); g.quadraticCurveTo(d * (out * .62 + 8), -AH - 22, x1 + d * 4, y1 + 2); g.stroke()
    dragon(g, x0 - d * 3, y0 - 6, d, .5)
  }
  for (const d of [-1, 1]) dragon(g, d * 4, -AH - 128, d, .58)
  // the realm's sign on a round shield
  const y = -AH - 44; g.beginPath(); g.arc(0, y, 26, 0, TAU); g.fillStyle = '#14161c'; g.fill(); g.strokeStyle = '#a98f62'; g.lineWidth = 3; g.stroke(); g.strokeStyle = BRASS(.35); g.lineWidth = 1; g.beginPath(); g.arc(0, y, 21.5, 0, TAU); g.stroke()
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; g.fillStyle = BRASS(.9); g.beginPath(); g.arc(Math.cos(a) * 26, y + Math.sin(a) * 26, 1.2, 0, TAU); g.fill() }
  emblem(g, id, y, 14, BRASS(.65)); g.fillStyle = BRASS(.42); runesOnArch(g, DOORS.find(d => d.id === id)?.runes || 'ᛁᚷᚷᛞᚱᚨᛋᛁᛚ', W + 6, -spring, 11.5)
  // threshold
  for (let i = 0; i < 2; i++) { const x = out + 8 + i * 9; g.fillStyle = ['#454148', '#2c2b33'][i]; g.fillRect(-x, i * 5, x * 2, 6); g.fillStyle = BRASS(.6 - i * .2); g.fillRect(-x, i * 5, x * 2, 1) }
}
// What burns brighter when a door is chosen
export function drawAwake(door, k) {
  const c = mk(300 * k, 520 * k), g = c.getContext('2d'); g.scale(k, k); g.translate(150, 490); const W = AW / 2
  g.shadowColor = `rgba(${door.rgb},1)`; g.shadowBlur = 12 * k; g.fillStyle = door.hex; for (let i = 0; i < 2; i++) runesOnArch(g, door.runes, W + 6, -SPRING, 11.5)
  emblem(g, door.id, -AH - 44, 14, door.hex, 2.4); emblem(g, door.id, -AH - 44, 14, door.hex, 2.4)
  archPath(g, W + 1, AH + 1); g.strokeStyle = door.hex; g.lineWidth = 2; g.stroke(); g.shadowBlur = 0; return c
}

// The end wall with its doors cut out, drawn M times larger than the screen
export const M = 1.24
export function drawWall(L, k) {
  const { w, h, s, cx, floor, gallery, eye, doors, tall } = L, c = mk(w * M * k, h * M * k), g = c.getContext('2d'); g.scale(k, k); g.translate(w * (M - 1) / 2, h * (M - 1) / 2); g.lineJoin = 'round'
  const x0 = -w * .13, x1 = w * 1.13, y0 = -h * .13, r = rng(4), head = Math.min(...doors.map(d => d.y)) - (AH + 150) * s
  const f = g.createLinearGradient(0, Math.min(0, head), 0, floor); f.addColorStop(0, '#0b0d13'); f.addColorStop(.28, '#161923'); f.addColorStop(.7, '#262731'); f.addColorStop(1, '#1b1c24'); g.fillStyle = f; g.fillRect(x0, y0, x1 - x0, floor - y0)
  for (let x = x0; x < x1; x += (19 + r() * 9) * s) { g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : '150,140,130'},${r() * .07})`; g.fillRect(x, y0, 22 * s, floor - y0); g.fillStyle = 'rgba(4,5,8,.62)'; g.fillRect(x, y0, 1.5 * s, floor - y0); g.fillStyle = 'rgba(190,175,150,.06)'; g.fillRect(x + 1.5 * s, y0, 1, floor - y0) }
  // rafters running up into the dark
  g.save(); const roof = head + 8 * s
  g.beginPath(); g.moveTo(x0, roof + w * .22); g.lineTo(cx, roof - Math.max(60 * s, h * .12)); g.lineTo(x1, roof + w * .22); g.lineTo(x1, y0); g.lineTo(x0, y0); g.closePath(); g.fillStyle = '#090b10'; if (!tall) { g.fill(); g.clip(); for (let i = -9; i <= 9; i++) { g.strokeStyle = i & 1 ? 'rgba(70,64,60,.22)' : 'rgba(110,96,78,.26)'; g.lineWidth = (i & 1 ? 5 : 11) * s; g.beginPath(); g.moveTo(cx + i * 34 * s, roof - 10 * s); g.lineTo(cx + i * w * .12, y0); g.stroke() } } g.restore()
  if (!tall) for (const d of [-1, 1]) { const beam = () => { g.beginPath(); g.moveTo(cx - d * 8 * s, roof - Math.max(60 * s, h * .12) - 8 * s); g.lineTo(cx + d * (w * .63), roof + w * .22 - 8 * s); g.lineTo(cx + d * (w * .63), roof + w * .22 + 16 * s); g.lineTo(cx - d * 8 * s, roof - Math.max(60 * s, h * .12) + 16 * s); g.closePath() }; beam(); g.fillStyle = '#2a2622'; g.fill(); g.strokeStyle = BRASS(.24); g.lineWidth = 1; g.stroke() }
  // posts between the doors
  const row = tall ? [doors.slice(0, 2), doors.slice(2)] : [doors]
  for (const q of row) { const p = q[1].x - q[0].x, top = q[0].y - (AH + 170) * s; for (let i = 0; i <= q.length; i++) { const x = q[0].x + (i - .5) * p, pw = 9 * s, f2 = g.createLinearGradient(x - pw, 0, x + pw, 0); f2.addColorStop(0, '#14151b'); f2.addColorStop(.4, '#4b4238'); f2.addColorStop(1, '#17171d'); g.fillStyle = f2; g.fillRect(x - pw, Math.max(y0, top), pw * 2, q[0].y - Math.max(y0, top))
    g.save(); g.translate(x, q[0].y); g.scale(s, s); plait(g, u => [0, -u - 24, 1, 0], AH + 80, 3.6, 24, 2, '#7f6c4b', '#1b1a1f'); g.fillStyle = '#4b4133'; g.fillRect(-13, -18, 26, 18); g.fillStyle = BRASS(.6); g.fillRect(-13, -18, 26, 1.2); g.restore() } }
  // the gallery that carries the upper doors on tall screens
  if (tall) { const y = gallery, d = Math.max(64, 84 * s); const f3 = g.createLinearGradient(0, y, 0, y + d); f3.addColorStop(0, '#2d2a2c'); f3.addColorStop(1, '#17181e'); g.fillStyle = 'rgba(4,5,8,.7)'; g.fillRect(x0, y + d, x1 - x0, 14 * s); g.fillStyle = f3; g.fillRect(x0, y, x1 - x0, d); g.fillStyle = BRASS(.55); g.fillRect(x0, y, x1 - x0, 1.5); g.fillStyle = BRASS(.35); g.fillRect(x0, y + d - 1, x1 - x0, 1) }
  doors.forEach((d, i) => { g.save(); g.translate(d.x, d.y); g.scale(s, s); glow(g, 0, -AH * .55, 250, DOORS[i].rgb, .16); portal(g, DOORS[i].id); g.globalCompositeOperation = 'destination-out'; archPath(g, AW / 2, AH); g.fillStyle = '#000'; g.fill(); g.restore() })
  g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#1d1d24'; g.fillRect(x0, floor, x1 - x0, 11 * s); g.globalCompositeOperation = 'source-over'
  // floor of broad boards, running to the vanishing point
  const ff = g.createLinearGradient(0, floor, 0, h); ff.addColorStop(0, '#23232b'); ff.addColorStop(.3, '#1a1a21'); ff.addColorStop(1, '#0a0b10'); g.fillStyle = ff; g.fillRect(x0, floor + 10 * s, x1 - x0, h * 1.13 - floor)
  g.save(); g.beginPath(); g.rect(x0, floor + 10 * s, x1 - x0, h); g.clip(); const q = rng(9), B = 40 * s, far = h * 1.13
  for (let i = -44; i <= 44; i++) { const a = cx + i * B, k2 = (far - eye) / (floor - eye), b = cx + i * B * k2; g.fillStyle = `rgba(${q() < .5 ? '0,0,0' : '170,150,130'},${q() * .08})`; g.beginPath(); g.moveTo(a, floor); g.lineTo(a + B, floor); g.lineTo(cx + (i + 1) * B * k2, far); g.lineTo(b, far); g.fill(); g.strokeStyle = 'rgba(3,4,7,.75)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(a, floor); g.lineTo(b, far); g.stroke()
    for (let z = 1.05 + q() * .5; z < 4; z *= 1.35 + q() * .4) { const y = eye + (floor - eye) * z; g.beginPath(); g.moveTo(cx + i * B * z, y); g.lineTo(cx + (i + 1) * B * z, y); g.stroke() } }
  g.restore(); return c
}

// A pair of carved pillars nearer to you, with braces curving into the roof
export function drawRib(L, k, x, pw, near, heads = true) {
  const { w, h, cx, tall } = L, c = mk(w * M * k, h * M * k), g = c.getContext('2d'); g.scale(k, k); g.translate(w * (M - 1) / 2, h * (M - 1) / 2)
  const top = -h * .13, bot = h * (near ? 1.13 : tall ? .985 : .9), W = pw / 2
  for (const d of [-1, 1]) { const px = cx + d * x
    // brace
    g.beginPath(); g.moveTo(px - d * W * .4, h * .34); g.quadraticCurveTo(px - d * W * 1.5, h * .1, cx + d * x * .56, top); g.lineTo(px + d * W, top); g.lineTo(px + d * W, h * .3); g.closePath(); g.fillStyle = near ? '#07080c' : '#100f13'; g.fill(); g.strokeStyle = BRASS(near ? .16 : .26); g.lineWidth = 1.2; g.stroke()
    const f = g.createLinearGradient(px - d * W, 0, px + d * W, 0); f.addColorStop(0, near ? '#4a3524' : '#574434'); f.addColorStop(.22, near ? '#1e1919' : '#2b2523'); f.addColorStop(1, near ? '#07080c' : '#111217'); g.fillStyle = f; g.fillRect(px - W, top, pw, bot - top)
    g.fillStyle = `rgba(255,184,110,${near ? .3 : .4})`; g.fillRect(d > 0 ? px - W : px + W - 1.5, top, 1.5, bot - top)
    g.save(); g.translate(px, 0); g.scale(pw / 60, pw / 60); const K = 60 / pw, col = near ? '#4a3c2b' : '#6a583f'
    plait(g, u => [-d * 4, h * .44 * K + u, 1, 0], (bot - h * .56) * K, 13, 62, 6, col, near ? '#0c0c10' : '#17151a')
    for (const y of [h * .4 * K, h * .425 * K]) { g.fillStyle = near ? '#2a221c' : '#3c3229'; g.fillRect(-34, y, 68, 9); g.fillStyle = BRASS(near ? .3 : .5); g.fillRect(-34, y, 68, 1.2) }
    g.fillStyle = near ? '#171417' : '#2a2625'; g.fillRect(-38, bot * K - 34, 76, 40); g.fillStyle = BRASS(.35); g.fillRect(-38, bot * K - 34, 76, 1.2)
    g.restore(); if (heads) { g.save(); g.translate(px - d * W * .6, h * .395); dragon(g, 0, 0, -d, pw / 64); g.restore() } }
  return c
}

// flames: tongues that lean, stretch and break away, three colours deep
const TONGUES = [[-104, 26, 74], [-62, 34, 118], [-14, 42, 176], [34, 36, 140], [78, 30, 104], [112, 20, 62], [10, 26, 120], [-36, 22, 92]]
export function drawFlames(g, ember, x, y, s, t) {
  g.save(); g.translate(x, y); g.scale(s, s); g.globalCompositeOperation = 'lighter'; g.drawImage(ember, -210, -190, 420, 260); g.globalCompositeOperation = 'source-over'
  for (const [q, c] of [[1, '#c9441a'], [.76, '#f0802c'], [.52, '#ffbe5c'], [.28, '#fff0c4']]) { g.fillStyle = c; g.globalAlpha = q === 1 ? .72 : .9; g.beginPath()
    TONGUES.forEach(([X, W0, H0], i) => { const a = t * (2.1 + i * .23) + i * 1.9, H = H0 * 1.45 * (.82 + .22 * Math.sin(a) + .1 * Math.sin(a * 2.7)) * (.3 + q * .7), W = W0 * (.35 + q * .65), b = Math.sin(a * .9 - 1) * 18 * q, d = Math.sin(a * 1.3) * 26 * q
      g.moveTo(X, 6 * q); g.bezierCurveTo(X - W * 1.5, 0, X - W * 1.15 + b * .2, -H * .42, X - W * .25 + b, -H * .62); g.bezierCurveTo(X + b, -H * .78, X + b + d * .3, -H * .9, X + b * .6 + d, -H); g.bezierCurveTo(X + W * .5 + b + d * .4, -H * .72, X + W * .55 + b * .6, -H * .55, X + W * .95, -H * .34); g.bezierCurveTo(X + W * 1.35, -H * .12, X + W * .8, 6 * q, X, 6 * q) }); g.fill() }
  g.globalAlpha = 1; g.restore()
}

export function drawHearth() { // a long stone hearth
  const c = mk(900, 300), g = c.getContext('2d'); g.translate(450, 40); const r = rng(8)
  poly3(g, [[-170, 30], [170, 30], [250, 170], [-250, 170]], '#1a1210', null); glow(g, 0, 90, 230, '255,130,50', .7)
  for (let i = 0; i < 26; i++) { g.fillStyle = ['#ff8a3a', '#c4481c', '#ffc46a', '#3a1712'][i % 4]; g.globalAlpha = .75; g.beginPath(); g.ellipse((r() - .5) * 380, 60 + r() * 90, 14 + r() * 16, 6 + r() * 5, r(), 0, TAU); g.fill() } g.globalAlpha = 1
  for (const [a, b, y] of [[-140, 120, 78], [-90, 150, 112], [-170, 60, 128]]) { g.strokeStyle = '#150d0c'; g.lineWidth = 17; g.lineCap = 'round'; g.beginPath(); g.moveTo(a, y); g.lineTo(b, y - 16); g.stroke(); g.strokeStyle = 'rgba(255,150,70,.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(a, y - 8); g.lineTo(b, y - 24); g.stroke() }
  const rock = (x, y, w, h) => { const f = g.createLinearGradient(0, y - h, 0, y + h); f.addColorStop(0, '#6d5545'); f.addColorStop(.3, '#312c31'); f.addColorStop(1, '#101117'); g.beginPath(); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; g.lineTo(x + Math.cos(a) * w * (.86 + r() * .22), y + Math.sin(a) * h * (.86 + r() * .22)) } g.closePath(); g.fillStyle = f; g.fill(); g.strokeStyle = 'rgba(255,190,120,.3)'; g.lineWidth = 1; g.stroke() }
  for (let i = 0; i <= 9; i++) rock(-170 + i * 38, 26, 23, 12); for (const d of [-1, 1]) for (let i = 1; i < 5; i++) rock(d * (178 + i * 18), 26 + i * 31, 27, 17); for (let i = 0; i <= 9; i++) rock(-262 + i * 58, 178, 35, 24)
  return c
}
export function drawDot(rgb = '255,255,255') { const c = mk(64, 64), g = c.getContext('2d'); glow(g, 32, 32, 31, rgb, 1); g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(32, 32, 5, 0, TAU); g.fill(); return c }
export function drawCurtain(rgb, tip, seed) { // northern light: thin rays standing on a wavy hem
  const c = mk(1000, 520), g = c.getContext('2d'), r = rng(seed)
  for (let x = 0; x < 1000; x += 3) { const hem = 400 + Math.sin(x / 130 + seed) * 62 + Math.sin(x / 47) * 16, len = 190 + r() * 170 + Math.sin(x / 31) * 40, a = (.1 + r() * .26) * Math.sin(Math.PI * x / 1000), f = g.createLinearGradient(0, hem - len, 0, hem + 14); f.addColorStop(0, `rgba(${rgb},0)`); f.addColorStop(.6, `rgba(${rgb},${a * .5})`); f.addColorStop(.9, `rgba(${rgb},${a})`); f.addColorStop(.95, `rgba(${tip},${a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(x, hem - len, 8, len + 14) }
  return c
}

/* ------- the worlds behind the doors: 1600 x 1000, seen from the middle ------- */
export const VW = 1600, VH = 1000
const sky = (g, stops) => { const f = g.createLinearGradient(0, 0, 0, 700); stops.forEach((c, i) => f.addColorStop(i / (stops.length - 1), c)); g.fillStyle = f; g.fillRect(0, 0, VW, VH) }
const stars = (g, n, seed, h = 520) => { const r = rng(seed); for (let i = 0; i < n; i++) { const b = r() < .07; g.fillStyle = `rgba(230,240,255,${.25 + r() * .6})`; g.beginPath(); g.arc(r() * VW, Math.pow(r(), 1.3) * h, b ? 2.6 : .8 + r() * 1.1, 0, TAU); g.fill() } }
const moon = (g, x, y, r, rgb, col, seas = 9) => { glow(g, x, y, r * 3, rgb, .5); const f = g.createRadialGradient(x - r * .3, y - r * .3, r * .1, x, y, r); f.addColorStop(0, '#fffdf2'); f.addColorStop(1, col); g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); const q = rng(3); for (let i = 0; i < seas; i++) { const a = q() * TAU, d = q() * r * .62; g.fillStyle = 'rgba(120,110,100,.09)'; g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, r * (.1 + q() * .16), 0, TAU); g.fill() } }
const mist = (g, y, h, rgb, a) => { const f = g.createLinearGradient(0, y - h, 0, y + h); f.addColorStop(0, `rgba(${rgb},0)`); f.addColorStop(.5, `rgba(${rgb},${a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(0, y - h, VW, h * 2) }
const place = (g, x, y, k, fn) => { g.save(); g.translate(x, y); g.scale(k, k); fn(g); g.restore() }
const shore = (g, y, seed, top, fill, edge, step = 12) => place(g, 800, y, 1, () => land(g, crag(seed, -830, 830, top, step), 1000, fill, edge))
// a mountain: lit face, dark face, ragged snow
export function peak(g, x, base, w, h, c, seed) {
  const r = rng(seed), L = [], R = [], S = [], n = 13
  for (let i = 0; i <= n; i++) { const t = i / n, j = i && i < n ? (r() - .5) * w * .045 : 0; L.push([x - w * .5 * Math.pow(t, 1.12) + j, base - h * (1 - t)]); R.push([x + w * .5 * Math.pow(t, 1.06) + j, base - h * (1 - t)]); S.push([x + (i ? (r() - .42) * w * .1 : 0) + w * .03 * t, base - h * (1 - t)]) }
  const fill = (a, b, f) => { g.beginPath(); a.forEach(p => g.lineTo(...p)); [...b].reverse().forEach(p => g.lineTo(...p)); g.closePath(); g.fillStyle = f; g.fill() }
  const G = (a, b) => { const f = g.createLinearGradient(0, base - h, 0, base); f.addColorStop(0, a); f.addColorStop(1, b); return f }
  fill(L, S, G(c[0], c[1])); fill(S, R, G(c[2], c[3]))
  g.strokeStyle = c[4]; g.lineWidth = 1.5; g.beginPath(); L.forEach(p => g.lineTo(...p)); g.stroke()
  for (let i = 0; i < 26; i++) { const t = .1 + r() * .8, d = r() < .5 ? -1 : 1, y = base - h * (1 - t), xx = x + d * w * .5 * t * r() * .85, l = h * (.05 + r() * .12); g.strokeStyle = d < 0 ? 'rgba(20,20,50,.16)' : 'rgba(225,225,255,.1)'; g.lineWidth = 1 + r() * 5; g.beginPath(); g.moveTo(xx, y); g.lineTo(xx + d * l * .5, y + l); g.stroke() }
}
const GIANT = ['M80 26 L72 2 L86 14 L88 -12 L97 10 L103 -20 L109 10 L118 -10 L118 14 L130 4 L121 28 Z', 'M100 60 L132 62 L162 74 L184 100 L190 146 L182 188 L190 260 L10 260 L18 188 L10 146 L16 100 L38 74 L68 62 Z', 'M34 78 L28 52 L42 68 L48 46 L56 66 Z M166 78 L172 52 L158 68 L152 46 L144 66 Z', 'M80 24 L120 24 L125 46 L118 66 L112 98 L106 80 L100 112 L94 80 L88 98 L82 66 L75 46 Z']

const WORLDS = {
  alfheim: [
    g => { sky(g, ['#040d1a', '#08263a', '#12525a', '#5fb79a']); stars(g, 260, 21); moon(g, 930, 270, 74, '190,255,225', '#cfe9d4'); shore(g, 640, 14, t => 60 + 150 * Math.abs(Math.sin(t * 9)) * (.5 + Math.abs(t - .5)), '#1d5560', 'rgba(200,255,235,.3)', 26); mist(g, 640, 90, '160,255,215', .28) },
    g => { place(g, 790, 690, 1.42, alfheim) },
    g => { mist(g, 800, 110, '120,240,200', .2); const r = rng(5); for (const d of [-1, 1]) for (let i = 0; i < 17; i++) { const t = i / 16; pine(g, 800 + d * lerp(800, 170, t) + (r() - .5) * 40, 1010 - 30 * t, lerp(640, 150, Math.pow(t, .7)) * (.8 + r() * .35), r, '#05151b') } shore(g, 960, 31, t => 14 + 50 * Math.abs(t - .5), '#041015', 'rgba(141,255,208,.25)'); for (let i = 0; i < 70; i++) { const x = r() * VW, y = 930 + r() * 60; glow(g, x, y, 9 + r() * 9, r() < .7 ? '141,255,208' : '255,220,150', .8) } },
  ],
  valhalla: [
    g => { sky(g, ['#0d0a12', '#2a1418', '#6e2f20', '#f09a4a']); stars(g, 120, 5, 260); moon(g, 800, 500, 165, '255,170,90', '#ffbf73', 0); const r = rng(61); for (let i = 0; i < 54; i++) { const y = 60 + r() * 330, x = r() * VW, rx = 90 + r() * 190, ry = 10 + r() * 24; g.fillStyle = `rgba(255,140,70,${.05 + r() * .08})`; g.beginPath(); g.ellipse(x, y + 7, rx, ry, 0, 0, TAU); g.fill(); g.fillStyle = `rgba(28,14,18,${.3 + r() * .25})`; g.beginPath(); g.ellipse(x, y, rx * 1.05, ry, 0, 0, TAU); g.fill() } shore(g, 640, 13, t => 40 + 130 * Math.abs(Math.sin(t * 11 + 1)) * (.35 + 1.3 * Math.abs(t - .5)), '#4a2320', 'rgba(255,200,130,.35)', 26); mist(g, 630, 80, '255,160,80', .3) },
    g => { place(g, 800, 640, .74, valhalla); shore(g, 660, 9, t => 10 - 30 * Math.abs(t - .5), '#140d0f', null)
      // a torchlit path up to the doors
      g.beginPath(); g.moveTo(786, 648); g.bezierCurveTo(770, 720, 880, 760, 800, 840); g.bezierCurveTo(740, 900, 700, 940, 660, 1000); g.lineTo(960, 1000); g.bezierCurveTo(950, 930, 930, 900, 900, 850); g.bezierCurveTo(940, 760, 830, 720, 814, 648); g.closePath(); const f = g.createLinearGradient(0, 640, 0, 1000); f.addColorStop(0, '#c97b3e'); f.addColorStop(.3, '#5c3424'); f.addColorStop(1, '#2a1a18'); g.fillStyle = f; g.fill()
      for (const [x, y, k] of [[764, 690, .5], [846, 700, .55], [776, 770, .8], [930, 780, .85], [730, 880, 1.2], [960, 900, 1.3]]) { g.fillStyle = '#0c0809'; g.fillRect(x - 3 * k, y - 52 * k, 6 * k, 56 * k); glow(g, x, y - 62 * k, 62 * k, '255,160,70', .8); g.fillStyle = '#ffd98a'; g.beginPath(); g.ellipse(x, y - 64 * k, 6 * k, 13 * k, 0, 0, TAU); g.fill() } },
    g => { const r = rng(51); shore(g, 985, 3, t => 10 + 60 * Math.pow(Math.abs(t - .5) * 2, 1.5), '#0a0708', 'rgba(255,180,100,.3)'); for (const d of [-1, 1]) for (let i = 0; i < 13; i++) { const x = 800 + d * (185 + i * 50 + r() * 26), y = 985, l = 230 + r() * 210, lean = (r() - .5) * 60; g.strokeStyle = '#0a0708'; g.lineWidth = 7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y - l); g.stroke(); poly3(g, [[x + lean - 9, y - l + 4], [x + lean * 1.12, y - l - 46], [x + lean + 9, y - l + 4]], '#1a1214', 'rgba(255,190,120,.6)', 1.5); if (i % 2 === 0) { const R = 46 + r() * 14, X = x + 16, Y = y - R * .7, f = g.createRadialGradient(X - 12, Y - 14, 3, X, Y, R); f.addColorStop(0, '#5b3b2c'); f.addColorStop(1, '#130c0d'); g.fillStyle = f; g.beginPath(); g.arc(X, Y, R, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,190,120,.6)'; g.lineWidth = 3; g.stroke(); g.lineWidth = 1.5; for (let q = 0; q < 4; q++) { g.beginPath(); g.moveTo(X + Math.cos(q * TAU / 8) * R, Y + Math.sin(q * TAU / 8) * R); g.lineTo(X - Math.cos(q * TAU / 8) * R, Y - Math.sin(q * TAU / 8) * R); g.stroke() } g.fillStyle = '#c99a5e'; g.beginPath(); g.arc(X, Y, 10, 0, TAU); g.fill() } } },
  ],
  midgard: [
    g => { sky(g, ['#050c1c', '#0b2747', '#1d5a86', '#a5d8e8']); stars(g, 240, 11); ['255,138,110', '255,205,120', '143,235,200', '100,205,255', '165,145,255'].forEach((c, i) => { g.strokeStyle = `rgba(${c},.34)`; g.lineWidth = 17; g.beginPath(); g.ellipse(800, 640, 420 - i * 15, 440 - i * 15, 0, Math.PI, TAU); g.stroke() }); moon(g, 800, 400, 84, '200,235,255', '#dcecf2'); shore(g, 640, 37, t => 24 + 210 * Math.abs(Math.sin(t * 7.5)) * Math.pow(Math.abs(t - .5) * 2, .8), '#2a5876', 'rgba(210,240,255,.4)', 24); mist(g, 636, 60, '190,230,250', .4) },
    g => { const f = g.createLinearGradient(0, 640, 0, 1000); f.addColorStop(0, '#5fa3bf'); f.addColorStop(.16, '#1f5270'); f.addColorStop(1, '#071826'); g.fillStyle = f; g.fillRect(0, 640, VW, 360); const r = rng(6); for (let i = 0; i < 230; i++) { const t = Math.pow(r(), .7), y = 645 + t * 330, x = 800 + (r() - .5) * (80 + t * 330); g.fillStyle = `rgba(235,246,255,${.12 + r() * .4})`; g.fillRect(x, y, 6 + t * 40 * r(), 1.5 + t * 2) }
      for (const d of [-1, 1]) { place(g, 800, 648, 1, () => { g.scale(d, 1); land(g, crag(d < 0 ? 17 : 23, 150, 830, t => 14 + 560 * Math.pow(t, .72), 13), 20, '#0c2232', 'rgba(160,215,245,.35)') }) } place(g, 1010, 648, 1.25, g2 => { g2.beginPath(); for (const [x, w, h] of [[-74, 34, 15], [-34, 40, 18], [8, 32, 14], [44, 42, 17]]) { g2.fillStyle = '#081620'; g2.beginPath(); g2.moveTo(x - w / 2 - 4, -h); g2.lineTo(x, -h - w * .62); g2.lineTo(x + w / 2 + 4, -h); g2.lineTo(x + w / 2, 4); g2.lineTo(x - w / 2, 4); g2.closePath(); g2.fill(); g2.strokeStyle = 'rgba(160,220,250,.45)'; g2.lineWidth = 1; g2.stroke(); lamp(g2, x - 6, -2, 2, 9); lamp(g2, x + 7, -2, 2, 9) } }) },
    g => { const r = rng(15); for (const d of [-1, 1]) { place(g, 800, 1000, 1, () => { g.scale(d, 1); land(g, crag(d < 0 ? 5 : 9, 200, 830, t => 10 + 190 * Math.pow(t, 1.2), 12), 30, '#04101a', 'rgba(143,220,255,.3)') }); for (let i = 0; i < 13; i++) { const t = i / 12; pine(g, 800 + d * lerp(800, 250, t), 1000 - 150 * Math.pow(1 - t, 1.2), lerp(420, 120, t) * (.8 + r() * .4), r, '#030c14') } } },
  ],
  jotunheim: [
    g => { sky(g, ['#0a0820', '#231a4c', '#4b3f8c', '#b7abe6']); stars(g, 220, 31); moon(g, 668, 215, 54, '215,200,255', '#ded8f4'); const c = ['#8f86c4', '#6259a0', '#4b4488', '#3f3878', 'rgba(235,230,255,.6)']; for (const [x, w, h, s] of [[200, 520, 420, 3], [1420, 560, 460, 4], [520, 420, 330, 5], [1130, 460, 380, 6]]) peak(g, x, 690, w, h, c, s); mist(g, 680, 90, '205,195,255', .42) },
    g => { // a giant looking over the ridge
      place(g, 800 - 100 * 2.5, 330, 2.5, () => { ['#5a4f94', '#4a4084', '#5f549a', '#554a90'].forEach((f, i) => { const d = GIANT[i]; const p = new Path2D(d); g.fillStyle = f; g.fill(p); g.strokeStyle = 'rgba(215,205,255,.42)'; g.lineWidth = .9; g.stroke(p) }); g.fillStyle = 'rgba(200,180,255,.12)'; g.fill(new Path2D('M38 74 L68 62 L100 60 L72 100 L46 108 L36 150 L44 204 L18 188 L10 146 L16 100 Z')); glow(g, 90, 45, 13, '190,240,255', .8); glow(g, 110, 45, 13, '190,240,255', .8); g.fillStyle = '#eafaff'; g.fill(new Path2D('M85 43 L95 46 L86 47.5 Z M115 43 L105 46 L114 47.5 Z')) })
      const c = ['#c9c1ee', '#6a61a6', '#5a5196', '#2d2759', 'rgba(255,255,255,.75)']; for (const [x, w, h, s] of [[330, 640, 440, 11], [1330, 700, 500, 12], [590, 470, 300, 13], [1020, 480, 320, 14], [806, 400, 200, 15]]) peak(g, x, 830, w, h, c, s); const f = g.createLinearGradient(0, 828, 0, 1000); f.addColorStop(0, '#8b80c4'); f.addColorStop(1, '#3a3270'); g.fillStyle = f; g.fillRect(0, 828, VW, 172); mist(g, 815, 70, '215,205,255', .5) },
    g => { const r = rng(71); shore(g, 930, 45, t => 22 + 60 * Math.abs(t - .5), '#2a2450', 'rgba(230,225,255,.5)'); for (const d of [-1, 1]) for (let i = 0; i < 9; i++) { const x = 800 + d * (190 + i * 74 + r() * 24), h = (110 + r() * 130) * (1 + i * .16), w = 26 + r() * 30, l = (r() - .5) * 50; poly3(g, [[x - w, 1000], [x + l, 960 - h], [x + l * .3, 1000]], '#7a70b8', null); poly3(g, [[x + l * .3, 1000], [x + l, 960 - h], [x + w, 1000]], '#352d66', null); g.strokeStyle = 'rgba(240,235,255,.6)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x - w, 1000); g.lineTo(x + l, 960 - h); g.lineTo(x + w, 1000); g.stroke() } shore(g, 985, 7, t => 12 + 30 * Math.abs(t - .5), '#120e2a', 'rgba(205,184,255,.4)') },
  ],
}
export const drawWorld = (id, k, only) => { const draw = fn => { const c = mk(VW * k, VH * k), g = c.getContext('2d'); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; fn(g); return c }; return only === undefined ? WORLDS[id].map(draw) : draw(WORLDS[id][only]) }
