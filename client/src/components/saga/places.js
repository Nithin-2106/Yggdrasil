// The places behind the pages outside the realms, drawn in code like the bridge
// and the hall they lie beside. Plain 2D canvas; no othala rune, no valknut.
import { TAU, crag, dragon, glow, land, lerp, mk, pine, poly3, rng } from '../../pages/Yggdrasil/bifrost/art'
import { BRASS, drawCurtain, drawDot, drawFlames, drawRib, emblem, peak, plait, portal } from '../../pages/Yggdrasil/hall/art'
import { AH, AW } from '../../pages/Yggdrasil/hall/layout'

export const PAD = 24 // layers reach a little past both sides, so they can drift
const down = (g, y0, y1, ...c) => { const f = g.createLinearGradient(0, y0, 0, y1); c.forEach((v, i) => f.addColorStop(i / (c.length - 1), v)); return f }
const put = (g, x, y, k, fn) => { g.save(); g.translate(x, y); g.scale(k, k); fn(g); g.restore() }
const starry = (g, w, h, n, seed) => { const r = rng(seed); for (let i = 0; i < n; i++) { const big = r() < .06; g.fillStyle = `rgba(228,236,255,${.2 + r() * .65})`; g.beginPath(); g.arc(r() * (w + PAD * 2) - PAD, Math.pow(r(), 1.25) * h, big ? 1.7 : .5 + r() * .7, 0, TAU); g.fill() } }
const haze = (g, w, y, h, rgb, a) => { g.fillStyle = down(g, y - h, y + h, `rgba(${rgb},0)`, `rgba(${rgb},${a})`, `rgba(${rgb},0)`); g.fillRect(-PAD, y - h, w + PAD * 2, h * 2) }

/* ---------------- indoors ---------------- */
// A timber room: upright planks, sloping roof beams, a floor of broad boards
function room(g, { w, h, s, cx, floor }, tone, gable = true) {
  const x0 = -PAD, x1 = w + PAD, r = rng(4), eye = floor - 130 * s
  g.fillStyle = down(g, 0, floor, ...tone.wall); g.fillRect(x0, 0, x1 - x0, floor)
  for (let x = x0; x < x1; x += (24 + r() * 12) * s) {
    g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : tone.grain},${r() * .09})`; g.fillRect(x, 0, 30 * s, floor)
    g.fillStyle = 'rgba(3,3,6,.6)'; g.fillRect(x, 0, 1.5 * s, floor); g.fillStyle = `rgba(${tone.grain},.07)`; g.fillRect(x + 1.5 * s, 0, 1, floor)
    if (r() < .3) { g.strokeStyle = 'rgba(3,3,6,.3)'; g.lineWidth = 1; const y = r() * floor; for (const q of [4, 7]) { g.beginPath(); g.ellipse(x + 13 * s, y, q * .5 * s, q * 1.5 * s, 0, 0, TAU); g.stroke() } }
  }
  if (gable) {
    const A = -70 * s, B = Math.max(210 * s, h * .3), reach = w * .5 + 60
    g.save(); g.beginPath(); g.moveTo(cx, A); g.lineTo(cx + reach, B); g.lineTo(cx + reach, -9); g.lineTo(cx - reach, -9); g.lineTo(cx - reach, B); g.closePath(); g.clip(); g.fillStyle = tone.roof; g.fillRect(x0, 0, x1 - x0, B)
    g.strokeStyle = BRASS(.07); g.lineWidth = 7 * s; for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(cx + i * 46 * s, B + 20); g.lineTo(cx + i * 88 * s, -20); g.stroke() } g.restore()
    for (const d of [-1, 1]) { g.save(); g.translate(cx, A); g.rotate(d > 0 ? Math.atan2(B - A, reach) : Math.PI - Math.atan2(B - A, reach)); const n = Math.hypot(reach, B - A), t = 17 * s
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, d > 0 ? t : -t - 12 * s, n, 12 * s); g.fillStyle = tone.beam; g.fillRect(0, -t, n, t * 2); g.fillStyle = BRASS(.34); g.fillRect(0, d > 0 ? -t : t - 1, n, 1.2); g.fillStyle = BRASS(.18); g.fillRect(0, d > 0 ? t - 1 : -t, n, 1.2)
      g.scale(s, s); plait(g, u => [u, 0, 0, 1], n / s, 6, 34, 3, '#6f5d40', '#15131a'); g.restore() }
  }
  g.fillStyle = down(g, floor, h, ...tone.floor); g.fillRect(x0, floor, x1 - x0, h - floor)
  g.save(); g.beginPath(); g.rect(x0, floor, x1 - x0, h - floor); g.clip()
  const far = h + 40, z1 = (far - eye) / (floor - eye), B = 52 * s
  for (let i = -30; i <= 30; i++) { g.strokeStyle = 'rgba(3,4,7,.7)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(cx + i * B, floor); g.lineTo(cx + i * B * z1, far); g.stroke(); g.fillStyle = `rgba(${r() < .5 ? '0,0,0' : tone.grain},${r() * .08})`; g.beginPath(); g.moveTo(cx + i * B, floor); g.lineTo(cx + i * B + B, floor); g.lineTo(cx + (i + 1) * B * z1, far); g.lineTo(cx + i * B * z1, far); g.fill() }
  g.restore()
  g.fillStyle = tone.beam; g.fillRect(x0, floor - 13 * s, x1 - x0, 15 * s); g.fillStyle = BRASS(.3); g.fillRect(x0, floor - 13 * s, x1 - x0, 1)
}
const OAK = { wall: ['#0b0c12', '#1a1b23', '#2b2a30', '#201f26'], grain: '190,172,146', roof: '#090a0f', beam: '#2c2723', floor: ['#25242b', '#17171d', '#0c0d12'] }
const WARM = { wall: ['#0f0a09', '#251914', '#3a261b', '#2b1c15'], grain: '225,170,115', roof: '#0b0807', beam: '#34241a', floor: ['#33221a', '#1f1511', '#120d0b'] }

// A carved post with a beast's head, the kind that stood beside a high seat
function post(g, x, y, hh, d, k) {
  put(g, x, y, k, () => {
    const H = hh / k; g.fillStyle = (() => { const f = g.createLinearGradient(-17, 0, 17, 0); f.addColorStop(0, '#1c191c'); f.addColorStop(.4, '#5c4c39'); f.addColorStop(1, '#1f1b1d'); return f })(); g.fillRect(-17, -H, 34, H); g.strokeStyle = BRASS(.5); g.lineWidth = 1; g.strokeRect(-17, -H, 34, H)
    plait(g, u => [0, -u - 30, 1, 0], H - 62, 9, 38, 4.4, '#b0956a', '#1a171b')
    for (const q of [0, H - 28]) { g.fillStyle = '#4f4233'; g.fillRect(-22, -q - 26, 44, 26); g.fillStyle = BRASS(.8); g.fillRect(-22, -q - 26, 44, 1.5); g.fillRect(-22, -q - 1, 44, 1.2); poly3(g, [[0, -q - 21], [8, -q - 13], [0, -q - 5], [-8, -q - 13]], '#1a171b', BRASS(.8)) }
    dragon(g, -d * 6, -H - 8, d, 1.05)
  })
}
const LOOM_FIRES = [.52, .74] // the Chronicle's torches, clear of its words
const sconce = (g, x, y, k) => put(g, x, y, k, () => { glow(g, 0, -20, 150, '255,150,66', .34); poly3(g, [[-3, 40], [-6, 2], [6, 2], [3, 40]], '#17151a', BRASS(.5)); poly3(g, [[-16, -10], [16, -10], [9, 6], [-9, 6]], '#4d4130', BRASS(.8)); g.fillStyle = '#17151a'; g.fillRect(-3, 38, 6, 12) })
function banner(id, col, edge) { // a long woven banner with its realm's sign
  const c = mk(240, 620), g = c.getContext('2d'); g.scale(2, 2)
  const cloth = () => { g.beginPath(); g.moveTo(8, 10); g.lineTo(112, 10); g.lineTo(112, 300); g.lineTo(60, 262); g.lineTo(8, 300); g.closePath() }
  cloth(); g.fillStyle = down(g, 0, 300, ...col); g.fill(); g.save(); g.clip()
  for (let y = 10; y < 300; y += 3) { g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(0, y, 120, 1) }
  for (const [x, a] of [[20, .3], [52, -.12], [70, .26], [98, .34]]) { const f = g.createLinearGradient(x - 16, 0, x + 16, 0); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(.5, a > 0 ? `rgba(0,0,0,${a})` : `rgba(255,255,255,${-a})`); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(x - 16, 0, 32, 300) }
  g.strokeStyle = edge; g.globalAlpha = .75; g.lineWidth = 1.4; for (const x of [15, 105]) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, 300); g.stroke() }
  for (const y of [30, 226]) for (let x = 18; x < 104; x += 12) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 6, y - 7); g.lineTo(x + 12, y); g.lineTo(x + 6, y + 7); g.closePath(); g.stroke() }
  g.restore(); g.save(); g.translate(60, 0); g.globalAlpha = .9; g.strokeStyle = edge; g.lineWidth = 1.6; g.beginPath(); g.arc(0, 126, 33, 0, TAU); g.stroke(); emblem(g, id, 126, 20, edge, 2.4); g.restore()
  g.fillStyle = '#4b3d2c'; g.fillRect(0, 3, 120, 8); g.fillStyle = BRASS(.8); g.fillRect(0, 3, 120, 1.3); for (const x of [2, 118]) { g.beginPath(); g.arc(x, 7, 4.5, 0, TAU); g.fill() }
  return c
}
const BANNERS = [['alfheim', ['#1d5a4a', '#123c34'], '#a9f3d6'], ['valhalla', ['#7a3a1e', '#4c2214'], '#ffd19a'], ['midgard', ['#1f4d72', '#12304a'], '#b4e4ff'], ['jotunheim', ['#4b3b86', '#2c2254'], '#dccfff']]
const sway = (g, c, x, y, w, t, i) => { g.save(); g.translate(x, y); g.transform(1, 0, Math.sin(t * .7 + i * 1.7) * .012, 1, 0, 0); g.drawImage(c, -w / 2, 0, w, w * c.height / c.width); g.restore() }

const embers = (g, S, t, x, y, wide, rise, n, s) => { g.globalCompositeOperation = 'lighter'; for (const [a, b, c, d] of S.bits.slice(0, n)) { const u = (b + t * (.05 + c * .07)) % 1, z = (2 + d * 3.4) * s; g.globalAlpha = Math.sin(u * Math.PI) * (.45 + .45 * Math.sin(t * 6 * d + a * 9)); g.drawImage(S.ember, x + (a - .5) * wide + Math.sin(t * .9 + d * 9) * 20 * s - z, y - u * rise - z, z * 2, z * 2) } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
const firelight = (g, x, y, R, t, a) => { const q = 1 + .05 * Math.sin(t * 7.1) + .04 * Math.sin(t * 11.3); g.globalCompositeOperation = 'lighter'; glow(g, x, y, R * q, '255,132,56', a); g.globalCompositeOperation = 'source-over' }
const warmSprites = () => ({ ember: drawDot('255,140,50') })

/* ---------------- the anvil, the forge and its tools ---------------- */
function anvil(g) {
  g.fillStyle = '#1b1518'; g.fillRect(-46, -62, 92, 62); for (const y of [-52, -14]) { g.fillStyle = '#3b3029'; g.fillRect(-49, y, 98, 7); g.fillStyle = BRASS(.4); g.fillRect(-49, y, 98, 1) }
  const p = new Path2D('M-34 -62L34 -62L28 -76Q14 -84 16 -98L52 -104Q58 -108 58 -118L-44 -118Q-74 -117 -96 -106Q-66 -96 -40 -96L-18 -96Q-14 -84 -28 -76Z'); g.fillStyle = down(g, -118, -62, '#79828e', '#363b45', '#191b22'); g.fill(p); g.strokeStyle = 'rgba(255,196,130,.75)'; g.lineWidth = 1.4; g.stroke(p)
  g.save(); g.translate(8, -121); g.rotate(-.14); g.fillStyle = '#6a4b30'; g.fillRect(8, -8, 104, 7); g.fillStyle = down(g, -20, 8, '#8c94a0', '#2b2f38'); g.fillRect(-20, -19, 30, 25); g.strokeStyle = 'rgba(255,196,130,.7)'; g.strokeRect(-20, -19, 30, 25); g.restore()
}
function forge(g) { // a stone hearth with a hood; its fire is drawn live
  const r = rng(22), brick = (x0, x1, y0, y1, bh) => { for (let y = y1, n = 0; y > y0; y -= bh, n++) for (let x = x0 - (n & 1 ? 22 : 0); x < x1; ) { const w = 34 + r() * 22, a = Math.max(x, x0), b = Math.min(x + w, x1); if (b - a > 4) { const l = 34 + r() * 22; g.fillStyle = `rgb(${l + 14},${l + 4},${l + 6})`; g.fillRect(a + 1, y - bh + 1, b - a - 2, bh - 2); g.fillStyle = 'rgba(255,190,130,.13)'; g.fillRect(a + 1, y - bh + 1, b - a - 2, 1.4) } x += w } }
  g.save(); g.beginPath(); g.moveTo(-160, -230); g.lineTo(-74, -420); g.lineTo(-74, -900); g.lineTo(74, -900); g.lineTo(74, -420); g.lineTo(160, -230); g.closePath(); g.fillStyle = '#0c0b0f'; g.fill(); g.clip(); brick(-170, 170, -900, -230, 25); g.restore()
  g.strokeStyle = 'rgba(255,180,110,.3)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-160, -230); g.lineTo(-74, -420); g.lineTo(-74, -900); g.moveTo(74, -900); g.lineTo(74, -420); g.lineTo(160, -230); g.stroke()
  g.fillStyle = '#0c0b0f'; g.fillRect(-178, -232, 356, 232); brick(-178, 178, -206, 0, 25); g.fillStyle = '#463a30'; g.fillRect(-190, -232, 380, 24); g.fillStyle = BRASS(.6); g.fillRect(-190, -232, 380, 1.6); g.fillRect(-190, -209, 380, 1.2); g.save(); g.translate(0, -220); plait(g, u => [u - 184, 0, 0, 1], 368, 5, 30, 2.8, '#b0956a', '#1a171b'); g.restore()
  const m = () => { g.beginPath(); g.moveTo(-104, -22); g.lineTo(-104, -110); g.quadraticCurveTo(-100, -186, 0, -190); g.quadraticCurveTo(100, -186, 104, -110); g.lineTo(104, -22); g.closePath() }
  m(); g.fillStyle = '#120806'; g.fill(); g.save(); g.clip(); glow(g, 0, -30, 190, '255,96,30', .95); g.restore(); m(); g.strokeStyle = '#6d5a48'; g.lineWidth = 9; g.stroke(); g.strokeStyle = 'rgba(255,186,110,.7)'; g.lineWidth = 1.4; g.stroke()
}
function tools(g) { // hung on pegs along a rail
  g.fillStyle = '#3b2e25'; g.fillRect(-190, -8, 380, 16); g.fillStyle = BRASS(.5); g.fillRect(-190, -8, 380, 1.3); g.lineCap = 'round'
  const iron = '#8b8580', hang = (x, fn) => { g.save(); g.translate(x, 0); g.fillStyle = BRASS(.9); g.beginPath(); g.arc(0, 0, 3, 0, TAU); g.fill(); g.strokeStyle = iron; g.fillStyle = '#3f4149'; g.lineWidth = 3; fn(); g.restore() }
  hang(-160, () => { g.fillStyle = '#5d432e'; g.fillRect(-4, 6, 8, 88); g.fillStyle = '#5a5e68'; g.fillRect(-23, 88, 46, 22); g.lineWidth = 1; g.strokeRect(-23, 88, 46, 22) })
  hang(-98, () => { g.beginPath(); g.moveTo(-5, 8); g.lineTo(7, 78); g.quadraticCurveTo(16, 104, 3, 116); g.moveTo(5, 8); g.lineTo(-7, 78); g.quadraticCurveTo(-16, 104, -3, 116); g.stroke() })
  const key = (l, a) => { g.save(); g.rotate(a); g.lineWidth = 3.4; g.strokeStyle = '#c9a869'; g.beginPath(); g.arc(0, 18, 9, 0, TAU); g.moveTo(0, 27); g.lineTo(0, l); g.moveTo(0, l); g.lineTo(11, l); g.moveTo(0, l - 9); g.lineTo(9, l - 9); g.stroke(); g.restore() }
  hang(-36, () => { key(86, .24); key(96, .02); key(80, -.22) })
  hang(52, () => { g.fillStyle = '#5d432e'; g.fillRect(-3, 4, 7, 112); g.fillStyle = '#646974'; g.beginPath(); g.moveTo(3, 18); g.lineTo(26, 6); g.quadraticCurveTo(44, 36, 30, 64); g.lineTo(3, 44); g.closePath(); g.fill(); g.lineWidth = 1.2; g.stroke() })
  hang(140, () => { g.beginPath(); g.arc(0, 40, 36, 0, TAU); g.fillStyle = '#4a2a1d'; g.fill(); g.strokeStyle = '#8b7a5c'; g.lineWidth = 4; g.stroke(); g.lineWidth = 1; for (const x of [-18, 0, 18]) { g.beginPath(); g.moveTo(x, 10); g.lineTo(x, 70); g.stroke() } g.beginPath(); g.arc(0, 40, 10, 0, TAU); g.fillStyle = '#8b8580'; g.fill() })
}

/* ---------------- outdoors ---------------- */
// A standing stone, `lit` from one side
function megalith(g, x, y, w, h, seed, c, rim) {
  const r = rng(seed), lean = (r() - .5) * w * .3, p = [[-w * .5, 4], [-w * (.46 + r() * .06), -h * .5], [-w * (.34 + r() * .1) + lean, -h * .9], [-w * .1 + lean, -h], [w * (.24 + r() * .1) + lean, -h * (.9 + r() * .06)], [w * (.44 + r() * .06), -h * .45], [w * .5, 4]].map(([a, b]) => [x + a, y + b])
  poly3(g, p, (() => { const f = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); c.forEach((v, i) => f.addColorStop(i / (c.length - 1), v)); return f })(), rim, 1)
  g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 1; for (let i = 0; i < 4; i++) { const a = x + (r() - .5) * w * .6, b = y - h * (.2 + r() * .6); g.beginPath(); g.moveTo(a, b); g.lineTo(a + (r() - .5) * w * .3, b + h * .14); g.stroke() }
}
const blades = (g, x0, x1, y, hh, seed, c) => { const r = rng(seed); g.lineCap = 'round'; for (let x = x0; x < x1; x += 2.4) { const q = hh * (.35 + r() * .9); g.strokeStyle = c[Math.floor(r() * c.length)]; g.lineWidth = .8 + r(); g.beginPath(); g.moveTo(x, y + 3); g.quadraticCurveTo(x + (r() - .3) * q * .2, y - q * .6, x + (r() - .35) * q * .8, y - q); g.stroke() } }
const raven = (g, x, y, k, f) => { g.save(); g.translate(x, y); g.scale(k, k); g.beginPath(); g.moveTo(-15, -7 * f); g.quadraticCurveTo(-7, -4 * f - 3, 0, 0); g.quadraticCurveTo(7, -4 * f - 3, 15, -7 * f); g.quadraticCurveTo(8, -1 * f + 1, 1, 4); g.lineTo(-1, 4); g.quadraticCurveTo(-8, -1 * f + 1, -15, -7 * f); g.fill(); g.restore() }

// The land's colours through the year, from midwinter to midwinter
const SEASONS = [[0, '#5c7086'], [1.6, '#56697c'], [2.8, '#3b574a'], [4.6, '#33502f'], [6.6, '#4e5a2c'], [8.4, '#6f5427'], [10.6, '#6e4326'], [11.5, '#53606f'], [12, '#5c7086']]
const across = (g, L) => { const f = g.createLinearGradient(L.month(0), 0, L.month(12), 0); SEASONS.forEach(([m, c]) => f.addColorStop(m / 12, c)); return f }
const leafy = (g, x, y, h, r, c) => { // a small birch
  g.strokeStyle = 'rgba(214,206,190,.55)'; g.lineWidth = Math.max(1, h * .035); g.beginPath(); g.moveTo(x, y + 2); g.quadraticCurveTo(x + h * .04, y - h * .4, x, y - h * .8); g.stroke()
  for (let i = 0; i < 46; i++) { const a = r() * TAU, q = Math.sqrt(r()), k = .35 + .65 * Math.sin(Math.PI * (.15 + .6 * r())); g.fillStyle = c[Math.floor(r() * c.length)]; g.beginPath(); g.ellipse(x + Math.cos(a) * q * h * .27 * k, y - h * .66 + Math.sin(a) * q * h * .36, h * (.035 + r() * .035), h * (.025 + r() * .025), a, 0, TAU); g.fill() }
}

/**
 * Each place: `at` works out where things stand, `layers` are drawn once from
 * back to front as [drawing, drift], and `live` draws what moves on top.
 */
export const PLACES = {
  // Profile: the high seat of your own hall
  hall: {
    at: L => ({ ...L, floor: L.h * .87, gap: Math.min(235 * L.s, L.w * .36) }),
    layers: [[(g, L) => {
      const { w, h, s, cx, floor, gap } = L; room(g, L, OAK); glow(g, cx, h * .36, 460 * s, '255,190,110', .2)
      for (const d of [-1, 1]) { post(g, cx + d * gap, floor + 4 * s, h * .52, d, s * .95); const x = cx + d * Math.min(gap + 420 * s, w / 2 - 6 * s); if (w > 760) sconce(g, x - d * 60 * s, h * .56, s) }
      // the dais
      for (let i = 0; i < 3; i++) { const q = gap + (30 + i * 34) * s; g.fillStyle = ['#3b352f', '#2b282a', '#1d1c22'][i]; g.fillRect(cx - q, floor + i * 13 * s, q * 2, 14 * s); g.fillStyle = BRASS(.5 - i * .12); g.fillRect(cx - q, floor + i * 13 * s, q * 2, 1.2) }
    }, 0]],
    front: L => (L.w > 760 ? [[drawRib(L, L.k, L.w / 2 - 6, 88 * L.s, true), 16]] : []),
    sprites: () => ({ ...warmSprites(), flags: BANNERS.map(b => banner(...b)) }),
    live(g, L, t, S) {
      const { w, h, s, cx, gap } = L, W = 104 * s, step = 150 * s
      S.flags.forEach((c, i) => { const d = i < 2 ? -1 : 1, n = i < 2 ? 1 - i : i - 2, x = cx + d * (gap + 105 * s + n * step); if (Math.abs(x - cx) + W / 2 < w / 2 + 4) sway(g, c, x, h * .2 + n * 26 * s, W, t, i) })
      if (w > 760) for (const d of [-1, 1]) { const x = cx + d * (Math.min(gap + 420 * s, w / 2 - 6 * s) - 60 * s), y = h * .56 - 8 * s; firelight(g, x, y, 230 * s, t + d, .3); drawFlames(g, S.ember, x, y, .2 * s, t + d * 3) }
      embers(g, S, t, cx, h, w, h * .8, 34, s)
    },
  },

  // Signing in: the great doors, shut, with light behind them
  gate: {
    at: L => { const wide = L.w >= 960; return { ...L, floor: L.h * (wide ? .9 : .93), dx: wide ? L.w * .7 : L.cx, q: wide ? Math.min(L.h / 560, L.w / 900) : L.h / 520 } },
    layers: [[(g, L) => {
      const { h, floor, dx, q } = L; room(g, { ...L, cx: dx, s: q * .8 }, OAK, false); glow(g, dx, floor - 200 * q, 480 * q, '255,190,110', .22)
      put(g, dx, floor, q, () => {
        portal(g, 'tree'); const W = AW / 2
        g.save(); g.beginPath(); g.moveTo(-W, 0); g.lineTo(-W, -(AH - W)); g.arc(0, -(AH - W), W, Math.PI, 0); g.lineTo(W, 0); g.closePath(); g.fillStyle = down(g, -AH, 0, '#2a211d', '#3d2f26', '#241c1a'); g.fill(); g.clip()
        for (let x = -W; x < W; x += 14.7) { g.fillStyle = 'rgba(5,4,6,.7)'; g.fillRect(x, -AH, 1.4, AH); g.fillStyle = BRASS(.1); g.fillRect(x + 1.4, -AH, 1, AH) }
        for (const y of [-262, -150, -42]) for (const d of [-1, 1]) { g.fillStyle = '#17161b'; g.fillRect(d > 0 ? 8 : -W, y - 8, W - 8, 16); g.fillStyle = BRASS(.45); g.fillRect(d > 0 ? 8 : -W, y - 8, W - 8, 1); for (let x = 16; x < W; x += 15) { g.beginPath(); g.arc(d * x, y, 2.3, 0, TAU); g.fillStyle = BRASS(.8); g.fill() } }
        for (const d of [-1, 1]) { g.strokeStyle = '#c9a869'; g.lineWidth = 3.4; g.beginPath(); g.arc(d * 22, -104, 11, 0, TAU); g.stroke(); g.fillStyle = '#c9a869'; g.beginPath(); g.arc(d * 22, -116, 4.4, 0, TAU); g.fill() }
        g.restore()
      })
      for (const d of [-1, 1]) sconce(g, dx + d * 190 * q, floor - 180 * q, q * .95)
      g.fillStyle = down(g, h * .8, h, 'rgba(14,15,21,0)', 'rgba(14,15,21,.6)'); g.fillRect(-PAD, h * .8, L.w + PAD * 2, h * .2)
    }, 0]],
    sprites: warmSprites,
    live(g, L, t, S) {
      const { floor, dx, q, w, h } = L, a = .8 + .2 * Math.sin(t * 1.3)
      g.globalCompositeOperation = 'lighter'; const f = g.createLinearGradient(dx - 26 * q, 0, dx + 26 * q, 0); f.addColorStop(0, 'rgba(255,190,100,0)'); f.addColorStop(.5, `rgba(255,214,140,${.5 * a})`); f.addColorStop(1, 'rgba(255,190,100,0)'); g.fillStyle = f; g.fillRect(dx - 26 * q, floor - 318 * q, 52 * q, 318 * q)
      g.fillStyle = `rgba(255,243,206,${a})`; g.fillRect(dx - 1.1 * q, floor - 320 * q, 2.2 * q, 320 * q)
      const p = g.createLinearGradient(0, floor, 0, h); p.addColorStop(0, `rgba(255,214,140,${.34 * a})`); p.addColorStop(1, 'rgba(255,190,100,0)'); g.fillStyle = p; g.beginPath(); g.moveTo(dx - 3 * q, floor); g.lineTo(dx + 3 * q, floor); g.lineTo(dx + 60 * q, h); g.lineTo(dx - 60 * q, h); g.fill(); g.globalCompositeOperation = 'source-over'
      for (const d of [-1, 1]) { firelight(g, dx + d * 190 * q, floor - 190 * q, 210 * q, t + d, .3); drawFlames(g, S.ember, dx + d * 190 * q, floor - 188 * q, .19 * q, t + d * 3) }
      embers(g, S, t, dx, h, w * .7, h * .8, 26, q)
    },
  },

  // Account: the dwarves' forge
  forge: {
    // On a phone the words stand below the fire instead of beside it
    at: L => { const wide = L.w >= 760, q = wide ? Math.min(1.15, L.h / 470) : L.h / 640; return { ...L, floor: L.h * (wide ? .86 : .6), q, fx: wide ? L.w * .77 : L.cx } },
    layers: [[(g, L) => {
      const { w, h, floor, q, fx } = L; room(g, { ...L, s: q }, WARM, false); glow(g, fx, floor - 120 * q, 620 * q, '255,120,44', .32)
      if (w >= 1000) put(g, Math.max(w * .47, fx - 480 * q), h * .27, q * .95, tools)
      put(g, fx, floor + 8 * q, q, forge)
    }, 0]],
    front: L => { const c = mk((L.w + PAD * 2) * L.k, L.h * L.k), g = c.getContext('2d'); g.scale(L.k, L.k); g.translate(PAD, 0); if (L.w >= 1000) put(g, L.fx - 330 * L.q, L.floor + 44 * L.q, L.q * 1.12, anvil); return [[c, 8, true]] },
    sprites: warmSprites,
    live(g, L, t, S) { const { h, floor, q, fx, w } = L; firelight(g, fx, floor - 80 * q, 420 * q, t, .34); drawFlames(g, S.ember, fx, floor - 14 * q, .6 * q, t); embers(g, S, t, fx, floor, 300 * q, h * .9, 40, q); embers(g, S, t + 50, w * .4, h, w * .8, h * .7, 14, q) },
  },

  // Chronicle: the wall where the year's tapestry hangs
  loom: {
    at: L => ({ ...L, floor: L.h * .9 }),
    layers: [[(g, L) => { const { w, h, s, cx } = L; room(g, L, WARM, w > 700); glow(g, cx, h * .5, 760 * s, '255,150,70', .26); if (w >= 1180) for (const x of LOOM_FIRES) sconce(g, w * x, 158, .95) }, 0]],
    front: L => (L.w > 900 ? [[drawRib(L, L.k, L.w / 2 - 2, 76 * L.s, true, false), 14]] : []),
    sprites: warmSprites,
    live(g, L, t, S) { const { w, h, s, cx } = L; if (w >= 1180) LOOM_FIRES.forEach((x, i) => { firelight(g, w * x, 150, 230, t + i * 2, .34); drawFlames(g, S.ember, w * x, 150, .2, t + i * 6) }); embers(g, S, t, cx, h, w, h * .85, 44, s) },
  },

  // Oracle: the seer's well, ringed with stones, under a clear night
  well: {
    at: L => { const wide = L.w >= 960; return { ...L, wx: L.mid || (wide ? L.w * .715 : L.cx), wy: L.h * .87, q: wide ? L.s : L.w / 700 } },
    layers: [
      [(g, { w, h, s }) => {
        g.fillStyle = down(g, 0, h * .84, '#050817', '#0c1740', '#26307a', '#5d5aa8'); g.fillRect(-PAD, 0, w + PAD * 2, h); starry(g, w, h * .74, Math.round(w * .32), 21)
        put(g, w * .5, h * .8, 1, () => { land(g, crag(14, -w * .56, w * .56, t => (40 + 150 * Math.abs(Math.sin(t * 7.3 + .6)) * (.45 + Math.abs(t - .5))) * s, 24 * s), h, '#1b2560', 'rgba(190,200,255,.28)'); land(g, crag(31, -w * .56, w * .56, t => (14 + 70 * Math.abs(Math.sin(t * 5 + 2))) * s, 18 * s), h, '#111a48', 'rgba(170,185,255,.2)') }); haze(g, w, h * .79, 90 * s, '150,170,255', .24)
      }, 0],
      [(g, { w, h, s, wx, wy, q }) => {
        put(g, w * .5, wy - 14 * q, 1, () => land(g, crag(9, -w * .56, w * .56, t => (18 * Math.sin(Math.PI * t) + 6) * s, 14 * s), h, '#0a1030', 'rgba(150,175,255,.3)'))
        const ring = (a0, a1, n, seed) => { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / (n - 1)), y = wy + Math.sin(a) * 58 * q, z = .7 + .42 * (Math.sin(a) + 1) / 2; megalith(g, wx + Math.cos(a) * 372 * q, y, 46 * q * z, (112 + 34 * Math.sin(i * 2.7 + seed)) * q * z, i * 7 + seed, ['#3a478c', '#1a2354', '#0c1234'], 'rgba(178,196,255,.5)') } }
        ring(Math.PI * 1.02, Math.PI * 1.98, 9, 3)
        glow(g, wx, wy, 250 * q, '130,180,255', .5)
        // the well: a ring of stones round bright water
        for (const [rx, ry, dy, c] of [[142, 36, 16, '#0a0f2b'], [138, 34, 0, '#2b3674'], [116, 26, -2, '#070b22']]) { g.fillStyle = c; g.beginPath(); g.ellipse(wx, wy + dy * q, rx * q, ry * q, 0, 0, TAU); g.fill() }
        g.strokeStyle = 'rgba(190,206,255,.55)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(wx, wy, 138 * q, 34 * q, 0, 0, TAU); g.stroke(); for (let i = 0; i < 22; i++) { const a = i / 22 * TAU; g.beginPath(); g.moveTo(wx + Math.cos(a) * 117 * q, wy + Math.sin(a) * 26 * q); g.lineTo(wx + Math.cos(a) * 138 * q, wy + Math.sin(a) * 34 * q); g.stroke() }
        const f = g.createRadialGradient(wx, wy, 0, wx, wy, 114 * q); f.addColorStop(0, '#f3f7ff'); f.addColorStop(.35, '#a9c6ff'); f.addColorStop(1, '#2f4aa6'); g.save(); g.translate(wx, wy); g.scale(1, .222); g.translate(-wx, -wy); g.fillStyle = f; g.beginPath(); g.arc(wx, wy, 113 * q, 0, TAU); g.fill(); g.restore()
        for (const [a, b] of [[.1, .24], [.76, .9]]) ring(Math.PI * a, Math.PI * b, 2, 40 + a * 10)
        const r = rng(8); for (const d of [-1, 1]) for (let i = 0; i < 9; i++) { const u = i / 9; pine(g, w / 2 + d * (w * .53 - u * w * .13 + (r() - .5) * 20), h + 8, lerp(400, 110, Math.pow(u, .7)) * (.8 + r() * .35) * s, r, '#04071a') }
        blades(g, -PAD, w + PAD, h, 26 * s, 5, ['#050920', '#0a1132'])
      }, 7]],
    sprites: () => ({ mote: drawDot('190,210,255'), lights: [drawCurtain('120,150,255', '225,232,255', 2), drawCurtain('90,220,215', '225,255,250', 5)] }),
    live(g, L, t, S) {
      const { w, h, s, wx, wy, q } = L; g.globalCompositeOperation = 'lighter'
      S.lights.forEach((c, i) => { g.globalAlpha = .3 + .16 * Math.sin(t * .4 + i * 2); g.drawImage(c, w * (i ? .3 : -.1) + Math.sin(t * .1 + i * 2) * 60 * s, h * (i ? .02 : .08), w * .85, h * .62) })
      // light rising from the water, softer towards its edges
      const p = g.createLinearGradient(0, wy, 0, wy - 560 * q); p.addColorStop(0, `rgba(176,204,255,${.075 + .015 * Math.sin(t * 1.1)})`); p.addColorStop(1, 'rgba(176,204,255,0)'); g.globalAlpha = 1; g.fillStyle = p
      for (let i = 1; i <= 6; i++) { const a = 110 * q * i / 6, b = 270 * q * i / 6; g.beginPath(); g.moveTo(wx - a, wy); g.lineTo(wx + a, wy); g.lineTo(wx + b, wy - 560 * q); g.lineTo(wx - b, wy - 560 * q); g.fill() }
      for (const [a, b, c, d] of S.bits) { const u = (b + t * (.02 + c * .03)) % 1, z = (2 + d * 4) * q; g.globalAlpha = Math.sin(u * Math.PI) * (.4 + .5 * Math.sin(t * (.8 + d) + a * 20)); g.drawImage(S.mote, wx + (a - .5) * (190 + u * 330) * q - z, wy - u * 640 * q - z, z * 2, z * 2) }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
    },
  },

  // Analytics: a moor at dusk. `ground` is where the chart's stones stand
  moor: {
    at: L => ({ ...L, ground: L.ground || L.h * .8 }),
    layers: [
      [(g, { w, h, s, ground }) => {
        const sun = w * .5; g.fillStyle = down(g, 0, ground, '#0c0d15', '#1d1b29', '#46303c', '#a4573f', '#eda06a'); g.fillRect(-PAD, 0, w + PAD * 2, h); starry(g, w, ground * .5, Math.round(w * .12), 9)
        glow(g, sun, ground - 70 * s, 620 * s, '255,170,100', .55); const f = g.createRadialGradient(sun, ground - 60 * s, 0, sun, ground - 60 * s, 92 * s); f.addColorStop(0, '#fff0cc'); f.addColorStop(1, '#ffc583'); g.fillStyle = f; g.beginPath(); g.arc(sun, ground - 60 * s, 92 * s, 0, TAU); g.fill()
        const r = rng(61); for (let i = 0; i < 30; i++) { const y = ground * (.25 + r() * .5), x = r() * w, rx = (110 + r() * 260) * s, ry = (4 + r() * 11) * s; g.fillStyle = `rgba(255,170,120,${.03 + r() * .07})`; g.beginPath(); g.ellipse(x, y + 5 * s, rx, ry, 0, 0, TAU); g.fill(); g.fillStyle = `rgba(30,22,34,${.12 + r() * .2})`; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill() }
        const c = ['#7a5560', '#59404f', '#443346', '#3a2c3e', 'rgba(255,200,160,.35)']; for (const [x, W, H, n] of [[.06, 520, 210, 3], [.24, 400, 150, 5], [.8, 460, 180, 6], [.97, 520, 230, 4]]) peak(g, w * x, ground + 8, W * s, H * s, c, n)
        haze(g, w, ground - 20 * s, 90 * s, '255,180,130', .3)
        put(g, w * .5, ground, 1, () => land(g, crag(14, -w * .56, w * .56, t => (24 + 38 * Math.abs(Math.sin(t * 8.2 + .4))) * s, 16 * s), h, '#3a2833', 'rgba(255,190,140,.4)'))
        for (let i = 0; i < 9; i++) megalith(g, w * (.04 + i * .115) + (r() - .5) * 60 * s, ground - (6 + r() * 14) * s, 13 * s, (28 + r() * 26) * s, i + 60, ['#5a3f48', '#33232e', '#241a24'], 'rgba(255,190,140,.4)')
        haze(g, w, ground, 46 * s, '240,160,120', .22)
      }, 0],
      [(g, { w, h, s, ground }) => {
        g.fillStyle = down(g, ground - 8 * s, h, '#2a2027', '#19151b', '#131217'); g.fillRect(-PAD, ground - 5 * s, w + PAD * 2, h - ground + 5 * s); blades(g, -PAD, w + PAD, ground - 3 * s, 15 * s, 5, ['#3b2b30', '#2a2027', '#5a3c38'])
        const r = rng(3); for (let i = 0; i < 40; i++) { const y = ground + 12 + r() * Math.max(10, h - ground), x = r() * w; g.fillStyle = `rgba(255,190,150,${.03 + r() * .04})`; g.beginPath(); g.ellipse(x, y, (30 + r() * 90) * s, 2.5 * s, 0, 0, TAU); g.fill() }
      }, 5]],
    sprites: () => ({ mote: drawDot('255,205,150') }),
    live(g, L, t, S) {
      const { w, s, ground } = L; g.fillStyle = '#1a141c'
      for (let i = 0; i < 7; i++) { const u = (t * .011 + i * .027 + (i & 1) * .012) % 1.2; raven(g, w * (1.1 - u), ground * (.33 + .06 * Math.sin(i * 2.1)) + Math.sin(t * .5 + i) * 7 * s - u * 60 * s, (.62 + (i % 3) * .16) * s, Math.sin(t * (4 + (i % 3) * .5) + i * 1.8)) }
      for (let i = 0; i < 3; i++) { const x = ((t * 7 + i * 610) % (w + 900)) - 450; g.save(); g.translate(x, ground - 14 * s); g.scale(1, .09); glow(g, 0, 0, 430 * s, '255,196,160', .2); g.restore() }
      g.globalCompositeOperation = 'lighter'; for (const [a, b, c, d] of S.bits.slice(0, 40)) { const z = (1.6 + d * 3) * s; g.globalAlpha = Math.max(0, Math.sin(t * (.6 + d) + a * 20)) * .8; g.drawImage(S.mote, ((a + t * .004 * (c - .3)) % 1) * w - z, ground - (b * 150 - 16) * s + Math.sin(t * .6 + d * 9) * 9 - z, z * 2, z * 2) } g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
    },
  },
  // Year in Review: one land in all its seasons, from snow through midsummer
  // back to snow. `ground` is where the months' stones stand
  year: {
    // month(m): where the m-th month ends, as the page lays its stones (Review.css)
    at: L => { const half = Math.min(530, L.w / 2 - Math.min(72, Math.max(18, L.w * .05))); return { ...L, ground: L.ground || L.h * .8, month: m => L.w / 2 - half + half * m / 6 } },
    layers: [
      [(g, { w, h, s, ground }) => {
        g.fillStyle = down(g, 0, ground, '#070a13', '#0d1626', '#1b2c42', '#3a4c5e'); g.fillRect(-PAD, 0, w + PAD * 2, h)
        g.save(); g.translate(w * .5, ground); g.scale(1.25, 1); glow(g, 0, 0, 560 * s, '255,186,104', .62); g.restore(); starry(g, w, ground * .62, Math.round(w * .16), 21)
        const north = drawCurtain('96,226,190', '200,255,226', 3), ice = drawCurtain('128,170,255', '214,226,255', 8)
        g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = .55; g.drawImage(north, -w * .12, ground * .02, w * .5, ground * .72); g.drawImage(ice, w * .68, ground * .06, w * .46, ground * .64); g.restore()
        const sy = ground - 74 * s, f = g.createRadialGradient(w * .5, sy, 0, w * .5, sy, 62 * s); f.addColorStop(0, '#fff3d2'); f.addColorStop(1, '#ffcf8c'); g.fillStyle = f; g.beginPath(); g.arc(w * .5, sy, 62 * s, 0, TAU); g.fill()
        const cold = ['#8b9fb8', '#4b5f7a', '#2c3b50', '#24303f', 'rgba(220,236,255,.45)'], warm = ['#8c7a6a', '#5b5450', '#39403f', '#2c3232', 'rgba(255,216,160,.4)']
        for (const [x, W, H, c, n] of [[.02, 520, 250, cold, 3], [.17, 420, 176, cold, 5], [.34, 440, 118, warm, 8], [.74, 460, 128, warm, 6], [.88, 440, 196, cold, 4], [1.01, 540, 262, cold, 7]]) peak(g, w * x, ground + 8, W * s, H * s, c, n)
        haze(g, w, ground - 16 * s, 70 * s, '220,214,206', .2)
      }, 0],
      [(g, L) => {
        const { w, h, s, ground, month } = L, r = rng(17), top = u => (20 + 24 * Math.abs(Math.sin(u * 9 + 1))) * s
        put(g, w * .5, ground, 1, () => land(g, crag(23, -w * .56, w * .56, top, 14 * s), h, across(g, { month: m => month(m) - w * .5 }), 'rgba(255,236,206,.28)'))
        for (let i = 0; i < Math.round(w / (26 * s)); i++) {
          const u = r(), x = u * w, y = ground - (4 + r() * 12) * s, q = (30 + r() * 40) * s, part = x < month(2) || x > month(11) ? 0 : x < month(5) ? 1 : x < month(8) ? 2 : 3
          if (Math.abs(x - w / 2) < 74 * s) continue
          if (!part) { pine(g, x, y, q * 1.25, r, ['#33465a', '#3f546a', '#2a3a4c'][i % 3]); g.globalAlpha = .5; pine(g, x - 1.5 * s, y - 2 * s, q * 1.2, r, '#a9bdd2'); g.globalAlpha = 1 }
          else leafy(g, x, y, q, r, [0, ['#55764f', '#7d9a62', '#a8b77c'], ['#38542f', '#4c6a38', '#6f8143'], ['#8a4a22', '#b4682c', '#d69a48']][part])
        }
        haze(g, w, ground, 40 * s, '226,210,190', .14)
      }, 3],
      [(g, L) => {
        const { w, h, s, ground, month } = L; g.fillStyle = across(g, L); g.fillRect(-PAD, ground - 5 * s, w + PAD * 2, h - ground + 5 * s)
        g.fillStyle = down(g, ground - 8 * s, h, 'rgba(15,19,26,.25)', 'rgba(15,19,26,.78)', '#0f131a', '#0f131a'); g.fillRect(-PAD, ground - 5 * s, w + PAD * 2, h - ground + 5 * s)
        const tufts = [['#b9cadb', '#8ea3b8', '#d5e1ec'], ['#3f6040', '#587a4c', '#2f4a36'], ['#4d6233', '#75803f', '#37492a'], ['#8a5426', '#a66c30', '#5e3a20'], ['#b9cadb', '#8ea3b8', '#d5e1ec']], edge = [-PAD, month(2), month(5), month(8), month(11), w + PAD]
        tufts.forEach((c, i) => blades(g, edge[i], edge[i + 1], ground - 3 * s, (i % 4 ? 14 : 5) * s, 5 + i, c))
      }, 5]],
    sprites: () => ({ mote: drawDot('255,214,150'), snow: drawDot('226,238,255') }),
    live(g, L, t, S) {
      const { w, s, ground, month } = L; g.fillStyle = '#0c1119'
      for (let i = 0; i < 4; i++) { const u = (t * .01 + i * .03) % 1.2; raven(g, w * (1.1 - u), ground * (.4 + .05 * Math.sin(i * 2.1)) - u * 40 * s, (.6 + (i % 3) * .14) * s, Math.sin(t * (4 + (i % 3) * .5) + i * 1.8)) }
      S.bits.forEach(([a, b, c, d], i) => {
        const fall = (b + t * (.03 + c * .03)) % 1, y = fall * (ground + 20 * s)
        if (i % 3 < 2) { // snow at both ends of the year
          const x = i % 2 ? month(11) + a * (w - month(11)) : a * month(2), z = (1.4 + d * 2.6) * s; g.globalAlpha = .75 * Math.min(1, (1 - fall) * 6, fall * 6); g.drawImage(S.snow, x + Math.sin(t * .7 + d * 12) * 14 * s - z, y - z, z * 2, z * 2)
        } else if (i % 2) { // leaves in autumn
          g.save(); g.globalAlpha = .85 * Math.min(1, (1 - fall) * 5); g.translate(month(8.2 + a * 2.6) + Math.sin(t * .9 + d * 9) * 26 * s, ground - (1 - fall) * 190 * s); g.rotate(t * (.6 + c) + a * 6); g.scale(1, .35 + .6 * Math.abs(Math.sin(t * 1.4 + b * 7))); g.fillStyle = ['#c97a35', '#e0a550', '#a4532a'][i % 9 % 3]; g.beginPath(); g.ellipse(0, 0, 4.2 * s, 2.3 * s, 0, 0, TAU); g.fill(); g.restore()
        } else { // and fireflies at midsummer
          const z = (1.6 + d * 2.6) * s; g.globalAlpha = Math.max(0, Math.sin(t * (.6 + d) + a * 20)) * .85; g.drawImage(S.mote, month(3.5 + a * 4.5) + Math.sin(t * .4 + d * 9) * 12 - z, ground - b * 90 * s - z, z * 2, z * 2)
        }
      }); g.globalAlpha = 1
    },
  },
  // Page not found: a fork in the woods, in fog. `ground` is where the
  // signpost stands
  lost: {
    at: L => ({ ...L, ground: L.ground || L.h * .84 }),
    layers: [
      [(g, { w, h, s, ground }) => {
        g.fillStyle = down(g, 0, ground, '#070b12', '#0e1822', '#1c2e39', '#3a5058'); g.fillRect(-PAD, 0, w + PAD * 2, h); starry(g, w, ground * .4, Math.round(w * .09), 31)
        const thin = w < 700, mx = w * (thin ? .84 : .74), my = ground * (thin ? .09 : .2); glow(g, mx, my, 330 * s, '196,222,232', .34); g.fillStyle = '#dfe9ea'; g.beginPath(); g.arc(mx, my, 34 * s, 0, TAU); g.fill(); g.fillStyle = 'rgba(120,146,156,.35)'; for (const [a, b, q] of [[-11, -7, 8], [9, 6, 11], [-5, 14, 6]]) { g.beginPath(); g.arc(mx + a * s, my + b * s, q * s, 0, TAU); g.fill() }
        const r = rng(8); for (const [n, hh, y, c] of [[70, 250, 26, '#31474f'], [44, 330, 12, '#223640']]) { for (let i = 0; i < n * w / 1280; i++) pine(g, r() * (w + 60) - 30, ground - y * s, hh * (.6 + r() * .6) * s, r, c); haze(g, w, ground - (y + 30) * s, 120 * s, '150,180,186', .3) }
      }, 0],
      [(g, { w, s, ground }) => {
        const r = rng(44); for (let i = 0; i < 26; i++) { const e = i % 2 ? 1 - r() * .36 : r() * .36; pine(g, e * w, ground - 2 * s, (330 + r() * 190) * s * (1 - .35 * Math.abs(.5 - Math.abs(e - .5))), r, ['#12222a', '#172a33', '#0f1c24'][i % 3]) }
        haze(g, w, ground, 80 * s, '150,184,190', .26)
      }, 4],
      [(g, { w, h, s, ground }) => {
        g.fillStyle = down(g, ground - 8 * s, h, '#16252a', '#101a20', '#0e141a'); g.fillRect(-PAD, ground - 6 * s, w + PAD * 2, h - ground + 6 * s)
        for (const d of [-1, 1]) { g.beginPath(); g.moveTo(w * .5 - 74 * s, h); g.quadraticCurveTo(w * .5 + d * 20 * s, ground + (h - ground) * .4, w * .5 + d * 420 * s, ground - 5 * s); g.lineTo(w * .5 + d * 350 * s, ground - 5 * s); g.quadraticCurveTo(w * .5 - d * 40 * s, ground + (h - ground) * .3, w * .5 + 74 * s, h); g.closePath(); g.fillStyle = 'rgba(150,176,176,.09)'; g.fill() }
        blades(g, -PAD, w + PAD, ground - 3 * s, 17 * s, 9, ['#1f3436', '#152529', '#2c4644'])
      }, 7]],
    sprites: () => ({ mote: drawDot('255,205,120') }),
    live(g, L, t, S) {
      const { w, s, ground } = L; g.fillStyle = '#0b1116'
      for (let i = 0; i < 2; i++) { const u = (t * .016 + i * .035) % 1.3; raven(g, w * (u * 1.1 - .1), ground * (.3 + i * .05) + Math.sin(t * .6 + i) * 9 * s, (1 + i * .2) * s, Math.sin(t * 4.4 + i * 1.6)) }
      for (let i = 0; i < 4; i++) { const x = ((t * (6 + i * 2) + i * 520) % (w + 1100)) - 550; g.save(); g.translate(x, ground - (16 + i * 34) * s); g.scale(1, .12); glow(g, 0, 0, 480 * s, '164,196,202', .2); g.restore() }
      for (const [a, b, , d] of S.bits.slice(0, 16)) { const z = (1.6 + d * 2.4) * s; g.globalAlpha = Math.max(0, Math.sin(t * (.5 + d) + a * 20)) * .8; g.drawImage(S.mote, a * w + Math.sin(t * .4 + d * 9) * 16 - z, ground - b * 120 * s - z, z * 2, z * 2) } g.globalAlpha = 1
    },
  },
}

// Legends: a hall of high seats, with the fire between them
function throne(g, x, y, k, d, lit, sign) { // d: which way it is turned; lit: how much firelight reaches it
  put(g, x, y, k, () => {
    g.save(); g.transform(1, d * .05, 0, 1, 0, 0)
    const wood = (a, b, c) => { const f = g.createLinearGradient(-60, 0, 60, 0); f.addColorStop(d > 0 ? 1 : 0, a); f.addColorStop(.5, b); f.addColorStop(d > 0 ? 0 : 1, c); return f }
    const oak = wood('#1a0f12', '#33201f', '#6d4a34')
    // the tall back under its little gable
    poly3(g, [[-50, 0], [-50, -196], [0, -244], [50, -196], [50, 0]], oak, BRASS(.35 + lit * .3), 1.4)
    g.save(); g.beginPath(); g.moveTo(-36, -84); g.lineTo(-36, -174); g.quadraticCurveTo(-34, -208, 0, -212); g.quadraticCurveTo(34, -208, 36, -174); g.lineTo(36, -84); g.closePath(); g.fillStyle = down(g, -212, -84, '#6a1f33', '#3a1120'); g.fill(); g.strokeStyle = BRASS(.55); g.lineWidth = 1.6; g.stroke(); g.restore()
    g.save(); g.globalAlpha = .55 + lit * .4; emblem(g, sign, -150, 17, '#f0cd92', 2.3); g.restore()
    for (const e of [-1, 1]) { g.fillStyle = oak; g.beginPath(); g.moveTo(e * 62, -186); g.lineTo(0, -256); g.lineTo(0, -238); g.lineTo(e * 58, -174); g.closePath(); g.fill(); g.strokeStyle = BRASS(.6); g.lineWidth = 1.2; g.stroke(); dragon(g, e * 56, -186, e, .42) }
    // seat, cushion, arms, step
    g.fillStyle = '#2a181a'; g.fillRect(-60, -66, 120, 66); g.save(); g.translate(0, -30); plait(g, u => [u - 54, 0, 0, 1], 108, 7, 27, 2.8, '#b18a5a', '#1c0f13'); g.restore()
    g.fillStyle = down(g, -84, -62, '#94314a', '#531a2b'); g.beginPath(); g.moveTo(-50, -64); g.quadraticCurveTo(-52, -84, -36, -84); g.lineTo(36, -84); g.quadraticCurveTo(52, -84, 50, -64); g.closePath(); g.fill()
    for (const e of [-1, 1]) { g.fillStyle = oak; g.fillRect(e * 56 - 8, -116, 16, 116); g.strokeStyle = BRASS(.5); g.lineWidth = 1; g.strokeRect(e * 56 - 8, -116, 16, 116); g.fillStyle = BRASS(.85); g.beginPath(); g.arc(e * 56, -120, 7.5, 0, TAU); g.fill() }
    g.fillStyle = '#1c1115'; g.fillRect(-74, -4, 148, 14); g.fillStyle = BRASS(.45); g.fillRect(-74, -4, 148, 1.4)
    g.restore()
  })
}
const GARNET = { wall: ['#0f080c', '#231219', '#3a1e28', '#28141b'], grain: '235,170,150', roof: '#0a0508', beam: '#33201f', floor: ['#2f1a20', '#1c1015', '#110a0e'] }
const SIGNS = ['alfheim', 'midgard', 'valhalla', 'jotunheim']
const bowl = (g, x, y, k) => put(g, x, y, k, () => { poly3(g, [[-4, 0], [-3, -74], [3, -74], [4, 0]], '#1b1216', BRASS(.5)); poly3(g, [[-22, 4], [0, -16], [22, 4]], '#1b1216', BRASS(.4)); poly3(g, [[-27, -92], [27, -92], [15, -70], [-15, -70]], '#4a3527', BRASS(.85)) })
PLACES.legends = {
  at(L) {
    const wide = L.w > 760, cx = L.mid || L.cx, floor = L.h * (wide ? .84 : .8)
    // from the far end toward us, on both sides of the fire
    const seats = [.62, .86, 1.2].flatMap((z, i) => [-1, 1].map(d => ({ d, i, x: cx + d * (190 + i * 150 * (1 + i * .14)) * L.s * (wide ? 1 : .62), y: floor + (i * 24 + i * i * 9) * L.s, k: z * L.s * (wide ? 1.05 : .74) })))
    return { ...L, cx, floor, wide, seats }
  },
  layers: [[(g, L) => {
    const { w, h, s, cx, floor, seats } = L; room(g, L, GARNET); glow(g, cx, h * .42, 520 * s, '255,170,110', .26)
    // shields hung along the wall
    for (const d of [-1, 1]) for (let i = 0; i < 4; i++) { const x = cx + d * (268 + i * 176) * s, y = h * .3 + i * 7 * s, R = 32 * s; if (Math.abs(x - w / 2) > w / 2 + R) continue; g.beginPath(); g.arc(x, y, R, 0, TAU); g.fillStyle = ['#5c2331', '#27414a', '#5a4220', '#3b2c58'][(i + (d > 0 ? 1 : 0)) % 4]; g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, 0, Math.PI / 2); g.moveTo(x, y); g.arc(x, y, R, Math.PI, Math.PI * 1.5); g.fill(); g.strokeStyle = BRASS(.6); g.lineWidth = 3 * s; g.beginPath(); g.arc(x, y, R, 0, TAU); g.stroke(); g.fillStyle = BRASS(.8); g.beginPath(); g.arc(x, y, 6.5 * s, 0, TAU); g.fill() }
    // a woven runner up to the seat of honour
    g.save(); g.beginPath(); g.moveTo(cx - 92 * s, floor); g.lineTo(cx + 92 * s, floor); g.lineTo(cx + 250 * s, h); g.lineTo(cx - 250 * s, h); g.closePath(); g.fillStyle = down(g, floor, h, '#5a1b2d', '#34101b'); g.fill(); g.strokeStyle = BRASS(.55); g.lineWidth = 2; g.stroke(); g.restore()
    for (const q of seats) { g.fillStyle = 'rgba(0,0,0,.42)'; g.beginPath(); g.ellipse(q.x, q.y + 6 * q.k, 96 * q.k, 15 * q.k, 0, 0, TAU); g.fill(); throne(g, q.x, q.y, q.k, q.d, 1 - q.i * .25, SIGNS[(q.i * 2 + (q.d > 0 ? 1 : 0)) % 4]) }
    for (let i = 0; i < 2; i++) { const q = (150 + i * 30) * s; g.fillStyle = ['#4a2b2c', '#2c181d'][i]; g.fillRect(cx - q, floor + i * 12 * s, q * 2, 13 * s); g.fillStyle = BRASS(.55 - i * .15); g.fillRect(cx - q, floor + i * 12 * s, q * 2, 1.3) }
    for (const d of [-1, 1]) bowl(g, cx + d * 176 * s * (L.wide ? 1 : .86), floor + 34 * s, s * 1.1)
  }, 0]],
  front: L => (L.wide ? [[drawRib(L, L.k, L.w / 2 - 6, 88 * L.s, true), 16]] : []),
  sprites: warmSprites,
  live(g, L, t, S) {
    const { w, h, s, cx, floor } = L
    for (const d of [-1, 1]) { const x = cx + d * 176 * s * (L.wide ? 1 : .86), y = floor - 66 * s; firelight(g, x, y - 20 * s, 250 * s, t + d, .32); drawFlames(g, S.ember, x, y, .22 * s, t + d * 3) }
    embers(g, S, t, cx, h, w, h * .8, 34, s)
  },
}
