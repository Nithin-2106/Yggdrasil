// The hall of realms, drawn live: the camera stands by the fire, looking at four
// doors, and walks through the one you choose until its world fills the screen.
import { clamp, drawShip, lerp, rng } from '../bifrost/art'
import { DOORS, M, VH, VW, archPath, drawAwake, drawCurtain, drawDot, drawHearth, drawRib, drawWall, drawWorld } from './art'
import { AH, AW, layout } from './layout'

const MAX_PIXELS = 3e6, TRAVEL_MS = 2300
const SPAN = AH - AW * .3
const smooth = t => t * t * (3 - 2 * t), out = t => 1 - Math.pow(1 - clamp(t), 3)

/**
 * still: one picture, no movement. It draws nothing until setActive(true).
 */
export function createHall(cv, { still = false } = {}) {
  const g = cv.getContext('2d', { alpha: false }); let L, k, wall, ribs, worlds, awake, big = {}, raf = 0, last = 0, t0 = performance.now(), active = false, dead = false, quality = 1, slow = 0, crawl = 0
  let tx = 0, ty = 0, px = 0, py = 0, hot = -1, go = null
  const heat = [0, 0, 0, 0]
  let hearth, ship, dots, lights
  // The drawings that don't depend on the size of the screen
  function gather() {
    hearth = drawHearth(); ship = drawShip()
    dots = { alfheim: drawDot('150,255,215'), valhalla: drawDot('255,150,60'), midgard: drawDot('190,230,255'), jotunheim: drawDot('235,230,255'), ember: drawDot('255,140,50') }
    lights = { alfheim: [drawCurtain('90,245,185', '225,255,240', 1), drawCurtain('120,200,255', '225,245,255', 4)], jotunheim: [drawCurtain('165,125,255', '240,230,255', 2)] }
  }
  const r = rng(12), bits = Array.from({ length: 60 }, () => [r(), r(), r(), r()])
  // Hands a drawing's memory back at once instead of whenever the browser tidies up
  const free = list => list.flat(3).forEach(c => { if (c) c.width = c.height = 0 })
  function build() {
    const w = window.innerWidth, h = window.innerHeight, dpr = Math.min(window.devicePixelRatio || 1, 2); L = layout(w, h); k = Math.min(dpr, Math.sqrt(MAX_PIXELS / (w * h))) * quality
    cv.width = Math.round(w * k); cv.height = Math.round(h * k)
    free([wall, ribs?.map(q => q.c), worlds, awake, Object.values(big)])
    wall = drawWall(L, k); const a = L.half * L.s
    ribs = L.tall ? [{ c: drawRib(L, k, a - 4 * L.s, 40 * L.s, true), z: .5 }] : [{ c: drawRib(L, k, a - 78 * L.s, 54 * L.s, false), z: .66 }, { c: drawRib(L, k, a - 4 * L.s, 104 * L.s, true), z: .42 }]
    L.k0 = AH * 1.1 * L.s / VH; worlds = DOORS.map(d => drawWorld(d.id, L.k0 * k * 1.15)); awake = DOORS.map(d => drawAwake(d, L.s * k)); big = {}
  }
  // the full-size drawing of a world, made one layer at a time so nothing stutters
  const warm = i => { if (big[i]) return; free(Object.values(big)); big = {}; const set = big[i] = [], q = Math.min(1.25, Math.max(L.w / VW, L.h / VH) * k), next = () => { if (dead || big[i] !== set) return; set.push(drawWorld(DOORS[i].id, q, set.length)); if (set.length < 3) setTimeout(next, 40) }; next() }
  // one world, centred on (x, y) at v pixels per unit
  function world(i, set, x, y, v, t, mx, my) {
    const id = DOORS[i].id, layer = (n, dep) => { const q = v * (1 + (dep - .2) * (go ? go.e * .1 : 0)); g.drawImage(set[n], x - VW * q / 2 + mx * dep, y - VH * q / 2 + my * dep, VW * q, VH * q) }
    const P = (X, Y) => [x + (X - VW / 2) * v + mx, y + (Y - VH / 2) * v + my], dot = (X, Y, s, a, sp = dots[id]) => { const [a1, b1] = P(X, Y); g.globalAlpha = clamp(a); g.drawImage(sp, a1 - s * v, b1 - s * v, s * v * 2, s * v * 2) }
    layer(0, .2)
    if (lights[id]) { g.globalCompositeOperation = 'lighter'; lights[id].forEach((c, n) => { const [a, b] = P(300 + n * 190 + Math.sin(t * .11 + n * 2) * 130, (n ? -10 : -60) + Math.sin(t * .17 + n) * 18); g.globalAlpha = .72 + .28 * Math.sin(t * .5 + n * 2.2); g.drawImage(c, a, b, 1000 * v * (1 + .06 * Math.sin(t * .23)), 560 * v) }); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over' }
    layer(1, .7)
    if (id === 'midgard') { const [a, b] = P(800 + Math.sin(t * .12) * 26, 800 + Math.sin(t * .9) * 5), q = v * 1.25; g.save(); g.translate(a, b); g.rotate(Math.sin(t * .7) * .018); g.globalAlpha = .28; g.save(); g.scale(1, -.45); g.drawImage(ship, -110 * q, -10 * q - 116 * q * .9 + 12 * q, 220 * q, 140 * q); g.restore(); g.globalAlpha = 1; g.drawImage(ship, -110 * q, -116 * q, 220 * q, 140 * q); g.restore() }
    layer(2, 1.3); g.globalCompositeOperation = 'lighter'
    for (const [a, b, c, d] of bits) {
      if (id === 'jotunheim') dot(500 + ((a + t * .012 * (1 + c) + Math.sin(t * .5 + d * 9) * .01) % 1) * 600, ((b + t * (.035 + c * .05)) % 1) * 1000, 5 + c * 9, .3 + c * .6)
      else if (id === 'valhalla') { const u = (b + t * (.04 + c * .05)) % 1; dot(500 + a * 600 + Math.sin(t * .8 + d * 9) * 26 + u * 60, 960 - u * 800, 5 + c * 7, Math.sin(u * Math.PI) * (.5 + .5 * Math.sin(t * 5 * d + a * 9))) }
      else if (id === 'alfheim' && c < .7) dot(500 + a * 600 + Math.sin(t * .4 + d * 9) * 40, 640 + b * 330 + Math.cos(t * .5 + a * 9) * 24, 8 + d * 9, .5 + .5 * Math.sin(t * (.8 + d) + a * 20))
      else if (id === 'midgard' && c < .6) dot(620 + a * 360, 660 + b * 320, 6 + d * 8, Math.max(0, Math.sin(t * (1 + d * 2) + a * 20)) * .8)
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'
  }
  // flames: tongues that lean, stretch and break away, three colours deep
  const TONGUES = [[-104, 26, 74], [-62, 34, 118], [-14, 42, 176], [34, 36, 140], [78, 30, 104], [112, 20, 62], [10, 26, 120], [-36, 22, 92]]
  function flames(x, y, s, t) {
    g.save(); g.translate(x, y); g.scale(s, s); g.globalCompositeOperation = 'lighter'; g.drawImage(dots.ember, -210, -190, 420, 260); g.globalCompositeOperation = 'source-over'
    for (const [q, c] of [[1, '#c9441a'], [.76, '#f0802c'], [.52, '#ffbe5c'], [.28, '#fff0c4']]) { g.fillStyle = c; g.globalAlpha = q === 1 ? .72 : .9; g.beginPath()
      TONGUES.forEach(([X, W0, H0], i) => { const a = t * (2.1 + i * .23) + i * 1.9, H = H0 * 1.45 * (.82 + .22 * Math.sin(a) + .1 * Math.sin(a * 2.7)) * (.3 + q * .7), W = W0 * (.35 + q * .65), b = Math.sin(a * .9 - 1) * 18 * q, d = Math.sin(a * 1.3) * 26 * q
        g.moveTo(X, 6 * q); g.bezierCurveTo(X - W * 1.5, 0, X - W * 1.15 + b * .2, -H * .42, X - W * .25 + b, -H * .62); g.bezierCurveTo(X + b, -H * .78, X + b + d * .3, -H * .9, X + b * .6 + d, -H); g.bezierCurveTo(X + W * .5 + b + d * .4, -H * .72, X + W * .55 + b * .6, -H * .55, X + W * .95, -H * .34); g.bezierCurveTo(X + W * 1.35, -H * .12, X + W * .8, 6 * q, X, 6 * q) }); g.fill() }
    g.globalAlpha = 1; g.restore()
  }
  function render(now) {
    const t = still ? 6 : now / 1000, since = still ? 9 : (now - t0) / 1000, { w, h, s, cx, eye, floor } = L
    let S = 1 - .07 * (1 - out(since / 2.2)) , cam = px * 13 * s, cay = py * 7 * s, eyeTo = eye, e = 0
    if (go) { e = go.e; const d = L.doors[go.i], end = Math.max(w / (AW * s), h / (SPAN * s)) * 1.7; S *= Math.exp(Math.log(end) * e); const m = smooth(clamp(e * 1.9)); cam = lerp(cam, d.x - cx, m); cay = lerp(cay, d.y - AH * s * .5 - eye, m); eyeTo = lerp(eye, h / 2, m) }
    const c = 1 - 1 / S, X = x => cx + (x - cx - cam) * S, Y = y => eyeTo + (y - eye - cay) * S
    g.setTransform(k, 0, 0, k, 0, 0); g.fillStyle = '#05060a'; g.fillRect(0, 0, w, h)
    L.doors.forEach((d, i) => { if (go && i !== go.i && e > .55) return; g.save(); g.translate(X(d.x), Y(d.y)); g.scale(S * s, S * s); archPath(g, AW / 2 + 1, AH + 1); g.restore(); g.save(); g.clip(); const mine = go?.i === i, kf = Math.max(w / VW, h / VH) * 1.05, near0 = L.k0 * (1 + heat[i] * .06) * S, v = mine ? Math.pow(Math.pow(near0, -10) + Math.pow(kf, -10), -.1) : near0, up = mine ? Math.max(0, VH * v - h) * .17 * smooth(clamp(e * 2 - 1)) : 0
      world(i, mine && e > .12 && big[i]?.length === 3 ? big[i] : worlds[i], X(d.x), Y(d.y - AH * s * .5) - up, v, t, -px * 9 * s * (1 - e), -py * 5 * s * (1 - e))
      const dark = clamp(1 - (since - .35 - i * .22) / .9) + (hot >= 0 && hot !== i ? .34 * heat[hot] : 0); if (dark > 0) { g.fillStyle = `rgba(6,7,11,${clamp(dark)})`; g.fillRect(0, 0, w, h) } g.restore() })
    if (e < .97) {
      g.drawImage(wall, X(-w * (M - 1) / 2), Y(-h * (M - 1) / 2), w * M * S, h * M * S)
      g.globalCompositeOperation = 'lighter'
      L.doors.forEach((d, i) => { const wake = clamp((since - .5 - i * .22) / .9), a = (.45 + .55 * heat[i]) * wake * (hot >= 0 && hot !== i ? .6 : 1), rgb = DOORS[i].rgb
        g.globalAlpha = clamp(heat[i] * 1.05 + .22 * wake); g.drawImage(awake[i], X(d.x - 150 * s), Y(d.y - 490 * s), 300 * s * S, 520 * s * S); g.globalAlpha = 1
        if (d.y !== floor) { const f = g.createRadialGradient(X(d.x), Y(d.y), 0, X(d.x), Y(d.y), 120 * s * S); f.addColorStop(0, `rgba(${rgb},${.42 * a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.save(); g.beginPath(); g.rect(0, Y(d.y), w, 90 * s * S); g.clip(); g.fillRect(0, 0, w, h); g.restore(); return }
        const z = 3.2, y1 = eye + (floor - eye) * z, F = (x, q) => cx + (x - cx) * q; for (let n = 0; n < 4; n++) { const hw = AW * s / 2, f = g.createLinearGradient(0, Y(floor), 0, Y(y1)); f.addColorStop(0, `rgba(${rgb},${.2 * a})`); f.addColorStop(.3, `rgba(${rgb},${.085 * a})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.beginPath(); g.moveTo(X(d.x - hw), Y(floor + 1)); g.lineTo(X(d.x + hw), Y(floor + 1)); g.lineTo(X(F(d.x + hw * (1 + n * .16), z)), Y(y1)); g.lineTo(X(F(d.x - hw * (1 + n * .16), z)), Y(y1)); g.fill() } })
      g.globalCompositeOperation = 'source-over'
    }
    // the hearth and its light
    const fx = cx, fz = .46, fs = L.tall ? 0 : (L.flat ? .3 : .4) * s, fy = h * (L.flat ? .93 : .915), Z = z => z / Math.max(.001, z - c), near = z => c < z - .05
    if (near(fz) && fs) { const q = Z(fz), hx = cx + (fx - cx - cam / fz) * q, hy = eyeTo + (fy - eye - cay / fz) * q, fl = 1 + .06 * Math.sin(t * 7.1) + .05 * Math.sin(t * 11.7); g.globalAlpha = clamp((fz - c) * 6)
      g.globalCompositeOperation = 'lighter'; const R = 430 * s * q * fl, f = g.createRadialGradient(hx, hy - 20 * s, 0, hx, hy - 20 * s, R); f.addColorStop(0, 'rgba(255,140,60,.34)'); f.addColorStop(.4, 'rgba(255,120,50,.1)'); f.addColorStop(1, 'rgba(255,110,40,0)'); g.fillStyle = f; g.fillRect(hx - R, hy - R, R * 2, R * 2); g.globalCompositeOperation = 'source-over'
      g.drawImage(hearth, hx - 450 * fs * q, hy - 60 * fs * q, 900 * fs * q, 300 * fs * q); flames(hx, hy + 50 * fs * q, fs * q, t)
      g.globalCompositeOperation = 'lighter'; for (const [a, b, m, n] of bits.slice(0, 26)) { const u = (b + t * (.09 + m * .1)) % 1, z = (4 + n * 5) * s; g.globalAlpha = (1 - u) * (.5 + .5 * Math.sin(t * 9 * n + a * 9)); g.drawImage(dots.ember, hx + (a - .5) * 250 * fs * q + Math.sin(t + n * 9) * 22 * s * u - z, hy - u * 330 * s * q - z, z * 2, z * 2) } g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1 }
    for (const rb of ribs) if (near(rb.z)) { const q = Z(rb.z); g.globalAlpha = clamp((rb.z - c) * 7); g.drawImage(rb.c, cx + (-w * (M - 1) / 2 - cx - cam / rb.z) * q, eyeTo + (-h * (M - 1) / 2 - eye - cay / rb.z) * q, w * M * q, h * M * q); g.globalAlpha = 1 }
    // shade behind the title, and the edges
    if (!go) { const f = g.createLinearGradient(0, 0, 0, h * .3); f.addColorStop(0, 'rgba(5,6,10,.72)'); f.addColorStop(1, 'rgba(5,6,10,0)'); g.fillStyle = f; g.fillRect(0, 0, w, h * .3) }
    if (!still && since < 1.5) { g.fillStyle = `rgba(255,243,214,${Math.pow(1 - since / 1.5, 2)})`; g.fillRect(0, 0, w, h) }
  }
  function frame(now) {
    if (dead) return
    raf = requestAnimationFrame(frame)
    const wait = (now - last) / 1000 || .016, dt = Math.min(.05, wait); last = now
    px += (tx - px) * dt * 3; py += (ty - py) * dt * 3
    for (let i = 0; i < 4; i++) heat[i] += ((hot === i || go?.i === i ? 1 : 0) - heat[i]) * Math.min(1, dt * 6)
    if (go) go.e = smooth(clamp((now - go.t) / TRAVEL_MS))
    render(now)
    if (go) return
    // A device that can't keep up gets a softer picture, and at worst a still one.
    crawl = wait > .15 ? crawl + 1 : 0
    if (crawl > 3) { settle(); return }
    if (now - t0 < 3000) return
    slow = dt > .024 ? slow + 1 : Math.max(0, slow - 1)
    if (slow <= 50) return
    slow = 0
    if (quality > .55) { quality *= .8; build() } else if (dt >= .05) settle()
  }
  function settle() { still = true; run() }
  // Draws once when still, or keeps drawing while the hall is on screen.
  function run() {
    cancelAnimationFrame(raf)
    if (dead || !active || document.hidden) return
    if (still) { for (let i = 0; i < 4; i++) heat[i] = hot === i ? 1 : 0; render(0); return }
    last = performance.now(); raf = requestAnimationFrame(frame)
  }
  const onPointer = e => { tx = e.clientX / window.innerWidth * 2 - 1; ty = e.clientY / window.innerHeight * 2 - 1 }
  let resizing
  const onResize = () => { clearTimeout(resizing); resizing = setTimeout(() => { if (window.innerWidth === L.w && window.innerHeight === L.h) return; build(); run() }, 120) }
  if (!still && window.matchMedia('(hover: hover)').matches) window.addEventListener('pointermove', onPointer, { passive: true })
  window.addEventListener('resize', onResize)
  document.addEventListener('visibilitychange', run)
  // The graphics chip may reset (a phone switching apps, a driver restart), which
  // wipes every canvas: draw them all again.
  const onRestored = () => { if (dead) return; gather(); build(); run() }
  cv.addEventListener('contextrestored', onRestored)
  gather(); build()
  return {
    setActive(v) { if (v === active) return; active = v; if (v) { go = null; hot = -1; t0 = performance.now() } run() },
    // i is the door being pointed at, or -1
    setHot(i) { if (go) return; hot = i; if (still) run(); else if (i >= 0) setTimeout(() => !dead && warm(i), 90) },
    // Walks through door i; returns how long that takes
    enter(i) { if (still || dead) return 0; warm(i); hot = i; go = { i, t: performance.now(), e: 0 }; return TRAVEL_MS },
    destroy() {
      dead = true; cancelAnimationFrame(raf); clearTimeout(resizing); cv.removeEventListener('contextrestored', onRestored)
      free([wall, ribs.map(q => q.c), worlds, awake, Object.values(big), hearth, ship, Object.values(dots), Object.values(lights)])
      window.removeEventListener('pointermove', onPointer); window.removeEventListener('resize', onResize); document.removeEventListener('visibilitychange', run)
    },
  }
}
