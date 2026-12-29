// Jörmungandr, swimming under the voyage: one long body winding down the sea,
// from its tail near the horizon to its head in the open water at the foot of
// the page. Drawn on a canvas a little taller than the window, which is moved
// along as you scroll, so only what is in sight is drawn.
import { PALETTE, PHONE } from './scenery'

const STEP = 7      // px between the points of the body
const PAD = 180     // px of canvas above and below the window
const TAU = Math.PI * 2
const between = (a, b, v) => { const k = Math.max(0, Math.min(1, (v - a) / (b - a))); return k * k * (3 - 2 * k) }

/**
 * The line the body rests on, as evenly spaced points { x, y, c, s, w }:
 * place, direction (cos, sin) and half the body's width. It turns the way
 * rivers and snakes do, its heading swinging from side to side, and no two
 * bends are quite alike. The last point is where the neck meets the head.
 */
function serpentLine(W, H, horizon) {
  const phone = W < PHONE, top = horizon + (phone ? 90 : 120), foot = H - (phone ? 104 : 128), fall = foot - top
  if (fall < 240) return []
  const bends = Math.max(1, Math.round(fall / (phone ? 760 : 1050))) + .25, N = 1600
  let x = 0, y = 0, low = 0, high = 0
  const rough = [[0, 0]]
  for (let i = 1; i <= N; i++) {
    const u = i / N, swing = 1.42 + .2 * Math.sin(u * bends * 4.1 + 1)
    const way = swing * Math.sin(TAU * (bends * u + .05 * Math.sin(TAU * u * bends * .43)) - TAU * .05 * Math.sin(TAU * bends * .43) * u)
    x += Math.sin(way); y += Math.cos(way)
    low = Math.min(low, x); high = Math.max(high, x)
    rough.push([x, y])
  }
  const wide = phone ? W * .84 : Math.min(W * .84, 1240), kx = wide / (high - low), ky = fall / y
  const at = rough.map(([a, b]) => [(W - wide) / 2 + (a - low) * kx, top + b * ky])

  // The same line again, in even steps
  const line = []
  let left = 0
  for (let i = 1; i < at.length; i++) {
    const [ax, ay] = at[i - 1], [bx, by] = at[i], d = Math.hypot(bx - ax, by - ay)
    while (left <= d) { line.push({ x: ax + (bx - ax) * left / d, y: ay + (by - ay) * left / d }); left += STEP }
    left -= d
  }
  const most = phone ? 19 : 33, n = line.length
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 2)], b = line[Math.min(n - 1, i + 2)], d = Math.hypot(b.x - a.x, b.y - a.y) || 1
    p.c = (b.x - a.x) / d
    p.s = (b.y - a.y) / d
    const fromTail = i * STEP, toHead = (n - 1 - i) * STEP
    p.w = most * (.04 + .96 * between(0, Math.min(n * STEP * .55, 1500), fromTail) ** .8) * (1 - .34 * between(most * 11, most * 1.5, toHead))
  })
  return line
}

/** Where the body is at time t (ms): a slow wave runs down it, tail to head. */
const swim = (line, from, to, t, reach) => {
  const out = []
  for (let i = from; i <= to; i++) {
    const p = line[i], end = 1 - .75 * between(line.length - 60, line.length - 1, i)
    const o = reach * end * Math.sin(i * STEP / (reach * 13) - t / 1500), turn = Math.cos(i * STEP / (reach * 13) - t / 1500) * end / 13
    out.push({ x: p.x - p.s * o, y: p.y + p.c * o, c: p.c - p.s * turn, s: p.s + p.c * turn, w: p.w, i })
  }
  return out
}

// `deep`: the paint of the body itself, faint far down and clear near the
// surface. All the rest is laid only where that paint is, as faint as it is.
// `every`: how many points apart the diamonds are.
function body(g, pts, { stone, edge }, deep, every) {
  // A ribbon from a to b, as shares of the half width either side of the spine
  const ribbon = (a, b) => {
    g.beginPath()
    pts.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](p.x - p.s * p.w * a, p.y + p.c * p.w * a))
    for (let i = pts.length - 1; i >= 0; i--) { const p = pts[i]; g.lineTo(p.x - p.s * p.w * b, p.y + p.c * p.w * b) }
    g.closePath()
  }
  g.fillStyle = deep; ribbon(1, -1); g.fill()
  g.globalCompositeOperation = 'source-atop'
  g.fillStyle = stone[0]
  for (const [a, alpha] of [[.86, .4], [.66, .5], [.42, .6]]) { g.globalAlpha = alpha; ribbon(a, -a); g.fill() }

  // Scales: curved rows across the back
  g.strokeStyle = edge; g.lineWidth = 1; g.globalAlpha = .2
  g.beginPath()
  for (const p of pts) {
    if (p.w < 4) continue
    const x = p.x, y = p.y, w = p.w * .94
    g.moveTo(x - p.s * w, y + p.c * w)
    g.quadraticCurveTo(x + p.c * w * .62, y + p.s * w * .62, x + p.s * w, y - p.c * w)
  }
  g.stroke()

  // Diamonds down the spine, linked like a chain
  for (const p of pts) {
    if (p.i % every || p.w < 5) continue
    const l = every * STEP * .47, w = p.w * .56, diamond = k => {
      g.beginPath()
      g.moveTo(p.x + p.c * l * k, p.y + p.s * l * k)
      g.lineTo(p.x - p.s * w * k, p.y + p.c * w * k)
      g.lineTo(p.x - p.c * l * k, p.y - p.s * l * k)
      g.lineTo(p.x + p.s * w * k, p.y - p.c * w * k)
      g.closePath()
    }
    g.fillStyle = stone[2]; g.globalAlpha = .62; diamond(1); g.fill()
    g.globalAlpha = .5; g.stroke()
    g.fillStyle = edge; g.globalAlpha = .28; diamond(.36); g.fill()
  }

  // Moonlight along one flank, shadow along the other
  g.fillStyle = edge; g.globalAlpha = .5; ribbon(-.93, -1); g.fill()
  g.fillStyle = stone[2]; g.globalAlpha = .5; ribbon(.72, 1); g.fill()
  g.globalAlpha = 1
  g.globalCompositeOperation = 'source-over'
}

// The head from above, looking along +x; w: half the neck's width
function head(g, p, w, t, { stone, edge }) {
  g.save()
  g.translate(p.x, p.y)
  g.rotate(Math.atan2(p.s, p.c))
  g.scale(w, w)
  g.lineJoin = g.lineCap = 'round'
  const both = draw => { draw(1); draw(-1) }

  // The tongue, now and then
  const beat = t % 5200, out = beat < 900 ? Math.sin(beat / 900 * Math.PI) : 0
  if (out > .02) {
    const flick = Math.sin(t / 45) * .14
    g.strokeStyle = '#ff7a6b'; g.lineWidth = .13
    g.beginPath(); g.moveTo(3.7, 0); g.lineTo(3.7 + out, flick)
    both(k => { g.moveTo(3.7 + out, flick); g.lineTo(3.7 + out * 1.55, flick + k * .34 * out) })
    g.stroke()
  }

  // Feelers trailing from the snout, and horns swept back
  both(k => {
    const sway = Math.sin(t / 900 + k) * .3
    g.strokeStyle = edge; g.globalAlpha = .75; g.lineWidth = .1
    g.beginPath(); g.moveTo(3.1, k * .62); g.bezierCurveTo(3.5, k * 1.7, 2.1, k * 2.3 + sway, 1.2, k * 2.2 + sway * 1.6); g.stroke()
    g.globalAlpha = 1
    g.fillStyle = stone[1]; g.lineWidth = .07
    g.beginPath(); g.moveTo(1.35, k * 1.02); g.bezierCurveTo(.5, k * 1.75, -.7, k * 1.95, -1.9, k * 1.6); g.bezierCurveTo(-.8, k * 1.5, -.1, k * 1.15, .35, k * .85); g.closePath(); g.fill(); g.stroke()
  })

  const skull = () => {
    g.beginPath()
    g.moveTo(-.35, -.98)
    g.bezierCurveTo(.2, -1.06, .5, -1.5, 1.1, -1.48)
    g.bezierCurveTo(1.9, -1.44, 2.2, -.86, 3, -.74)
    g.bezierCurveTo(3.7, -.66, 3.95, -.36, 3.95, 0)
    g.bezierCurveTo(3.95, .36, 3.7, .66, 3, .74)
    g.bezierCurveTo(2.2, .86, 1.9, 1.44, 1.1, 1.48)
    g.bezierCurveTo(.5, 1.5, .2, 1.06, -.35, .98)
    g.closePath()
  }
  const shade = g.createLinearGradient(0, -1.4, 0, 1.4)
  shade.addColorStop(0, edge); shade.addColorStop(.16, stone[0]); shade.addColorStop(.6, stone[0]); shade.addColorStop(1, stone[1])
  g.fillStyle = shade; skull(); g.fill()
  g.strokeStyle = edge; g.lineWidth = .08; g.globalAlpha = .9; g.stroke(); g.globalAlpha = 1

  // Brow ridges, carved lines and nostrils
  g.strokeStyle = stone[2]; g.lineWidth = .1
  both(k => {
    g.beginPath(); g.moveTo(.1, k * .52); g.bezierCurveTo(.9, k * .95, 1.7, k * .6, 3.1, k * .34); g.stroke()
    g.beginPath(); g.moveTo(.75, k * 1.24); g.quadraticCurveTo(1.35, k * 1.2, 1.7, k * .98); g.stroke()
    g.fillStyle = stone[2]
    g.beginPath(); g.ellipse(3.42, k * .3, .15, .08, k * .5, 0, TAU); g.fill()
  })
  g.fillStyle = stone[2]; g.globalAlpha = .75
  g.beginPath(); g.moveTo(1.75, 0); g.lineTo(.85, .42); g.lineTo(-.1, 0); g.lineTo(.85, -.42); g.closePath(); g.fill()
  g.globalAlpha = 1; g.strokeStyle = edge; g.lineWidth = .06; g.stroke()

  // Eyes, that blink
  const lid = t % 7300 > 7120 ? .12 : 1
  both(k => {
    g.save()
    g.translate(1.98, k * .82); g.rotate(k * -.5)
    g.shadowColor = '#ffb84a'; g.shadowBlur = 12
    g.fillStyle = '#ffd98a'
    g.beginPath(); g.ellipse(0, 0, .32, .19 * lid, 0, 0, TAU); g.fill()
    g.shadowBlur = 0
    g.fillStyle = '#1a0f05'
    g.beginPath(); g.ellipse(.03, 0, .07, .17 * lid, 0, 0, TAU); g.fill()
    g.restore()
  })
  g.restore()
}

/** Keeps the serpent swimming on `canvas`, inside a world W × H; returns what stops it. */
export function swimSerpent(canvas, realm, W, H, horizon, calm) {
  const g = canvas.getContext('2d'), line = serpentLine(W, H, horizon)
  if (!g || !line.length) return () => {}
  const Q = PALETTE[realm], phone = W < PHONE, reach = phone ? 7 : 12
  const every = Math.max(4, Math.round(Math.max(...line.map(p => p.w)) * 2.6 / STEP))
  let tall = 0, top = -1, last = 0, frame = 0, drawn = false
  let k = Math.min(window.devicePixelRatio || 1, phone ? 1.75 : 1.25), pause = 33, before = 0, slow = 0, quickest = 1000
  const fit = () => {
    tall = Math.min(H, window.innerHeight + PAD * 2)
    canvas.width = Math.round(W * k); canvas.height = Math.round(tall * k)
    canvas.style.width = `${W}px`; canvas.style.height = `${tall}px`
    top = -1
  }
  const draw = now => {
    frame = requestAnimationFrame(draw)
    // On a device that can't keep up, it is drawn coarser and less often. (A
    // screen that only shows 30 a second, to save power, does keep up.)
    const gap = now - before
    if (before && gap < 400) { slow = slow * .96 + gap * .04; quickest = Math.min(quickest, gap) }
    before = now
    if (!calm && slow > (quickest > 25 ? 40 : 27) && pause < 100) { slow = 0; pause *= 1.5; k = Math.min(k, Math.max(1, k * .75)); fit() }
    const want = Math.max(0, Math.min(H - tall, Math.round(window.scrollY) - PAD)), far = top < 0 || Math.abs(want - top) > PAD * .6
    if (!far && (calm || now - last < pause)) return
    last = now
    if (far) { top = want; canvas.style.transform = `translate3d(0,${top}px,0)` }
    const near = p => p.y > top - 60 && p.y < top + tall + 60
    let from = line.findIndex(near), to = line.length - 1
    while (to > from && !near(line[to])) to--
    if (from < 0) { if (drawn) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, canvas.width, canvas.height); drawn = false } return }
    drawn = true
    from = Math.max(0, from - 1)
    g.setTransform(k, 0, 0, k, 0, -top * k)
    g.clearRect(0, top, W, tall)
    const t = calm ? 2000 : now, pts = swim(line, from, to, t, reach)
    const foot = line.at(-1).y, deep = g.createLinearGradient(0, foot - (phone ? 420 : 520), 0, foot - (phone ? 60 : 90))
    deep.addColorStop(0, `${Q.stone[1]}6b`); deep.addColorStop(1, `${Q.stone[1]}f2`)
    body(g, pts, Q, deep, every)
    if (to === line.length - 1) head(g, pts.at(-1), pts.at(-1).w * 1.3, t, Q)
  }
  fit()
  window.addEventListener('resize', fit)
  frame = requestAnimationFrame(draw)
  return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', fit) }
}
